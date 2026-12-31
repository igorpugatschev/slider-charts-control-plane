import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { WorkspaceError } from './workspace.mjs';

const REVISION = /^(?:ABSENT|sha256:[a-f0-9]{64}:(?:0|[1-9]\d*))$/;
const HEAD = /^[a-f0-9]{40,64}$/;
const MAX_OUTPUT = 1024 * 1024;
const WINDOWS_RENAME_RETRY_DELAYS_MS = [50, 100, 200, 400, 800, 1600, 3200];

function fail(code) { throw new WorkspaceError(code); }
function comparePath(left, right) { return left < right ? -1 : left > right ? 1 : 0; }
function sameList(left, right) {
  return left.length === right.length && left.every((item, index) => item === right[index]);
}
function revisionOf(bytes) {
  return `sha256:${crypto.createHash('sha256').update(bytes).digest('hex')}:${bytes.length}`;
}
function nulPaths(buffer) {
  return buffer.toString('utf8').split('\0').filter(Boolean).map(value => value.replaceAll('\\', '/')).sort();
}
const sleep = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));

async function replaceIndex(temporary, indexPath) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      await fs.rename(temporary, indexPath);
      return;
    } catch (error) {
      const delay = WINDOWS_RENAME_RETRY_DELAYS_MS[attempt];
      const retryable = process.platform === 'win32' && error.code === 'EPERM' && error.syscall === 'rename';
      if (!retryable || delay === undefined) throw error;
      await sleep(delay);
    }
  }
}

async function git(root, args, { signal } = {}) {
  if (signal?.aborted) fail('CANCELLED');
  return new Promise((resolve, reject) => {
    const child = spawn('git', args, { cwd: root, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    const stdout = [], stderr = [];
    let stdoutBytes = 0, stderrBytes = 0, overflow = false;
    const collect = (chunks, kind) => chunk => {
      if (kind === 'stdout') stdoutBytes += chunk.length; else stderrBytes += chunk.length;
      if (stdoutBytes > MAX_OUTPUT || stderrBytes > MAX_OUTPUT) {
        overflow = true; child.kill(); return;
      }
      chunks.push(chunk);
    };
    child.stdout.on('data', collect(stdout, 'stdout'));
    child.stderr.on('data', collect(stderr, 'stderr'));
    child.once('error', () => reject(new WorkspaceError('GIT_COMMAND_FAILED')));
    child.once('close', (code, childSignal) => {
      if (overflow) return reject(new WorkspaceError('GIT_OUTPUT_TOO_LARGE'));
      resolve({ code, signal: childSignal, stdout: Buffer.concat(stdout), stderr: Buffer.concat(stderr) });
    });
  }).then(result => {
    if (signal?.aborted) fail('CANCELLED');
    return result;
  });
}

async function gitOk(root, args, options) {
  const result = await git(root, args, options);
  if (result.code !== 0) fail('GIT_COMMAND_FAILED');
  return result.stdout;
}

async function readOptional(file) {
  try { return await fs.readFile(file); }
  catch (error) { if (error.code === 'ENOENT') return null; throw error; }
}

async function indexRevision(runGit, file) {
  const entry = await runGit(['ls-files', '--stage', '-z', '--', file]);
  if (entry.length === 0) return 'ABSENT';
  return revisionOf(await runGit(['show', `:${file}`]));
}

async function restoreIndex(indexPath, bytes) {
  if (bytes === null) {
    try { await fs.rm(indexPath, { force: true }); }
    catch (error) { error.restoreOperation = 'remove-index'; throw error; }
    return;
  }
  const temporary = `${indexPath}.${process.pid}.${Date.now()}.shared-checkout-restore`;
  try {
    try { await fs.writeFile(temporary, bytes, { flag: 'wx', mode: 0o600 }); }
    catch (error) { error.restoreOperation = 'write-restore-temp'; throw error; }
    try { await replaceIndex(temporary, indexPath); }
    catch (error) { error.restoreOperation = 'replace-index'; throw error; }
  } finally { await fs.rm(temporary, { force: true }).catch(() => {}); }
}

function validateOptions(options) {
  if (!options || typeof options !== 'object' || Array.isArray(options)) fail('INVALID_COMMIT');
  if (typeof options.expectedHead !== 'string' || !HEAD.test(options.expectedHead)) fail('INVALID_HEAD');
  if (typeof options.message !== 'string' || options.message.length < 1 || options.message.length > 240 || options.message.includes('\0')) fail('INVALID_MESSAGE');
  if (!Array.isArray(options.inputs) || options.inputs.length < 1 || options.inputs.length > 100) fail('INVALID_INPUTS');
  for (const input of options.inputs) {
    if (!input || typeof input !== 'object' || Array.isArray(input) || typeof input.path !== 'string' || !REVISION.test(input.revision)) fail('INVALID_INPUTS');
  }
}

export async function commitExact(workspace, options) {
  if (!workspace || typeof workspace.read !== 'function' || typeof workspace.acquireFileLease !== 'function' ||
      typeof workspace.acquireResourceLease !== 'function' || typeof workspace.root !== 'string') fail('INVALID_WORKSPACE');
  validateOptions(options);
  const prepared = [];
  for (const input of options.inputs) {
    const current = await workspace.read(input.path);
    prepared.push({ path: current.path, revision: input.revision });
  }
  prepared.sort((left, right) => comparePath(left.path, right.path));
  if (new Set(prepared.map(item => item.path)).size !== prepared.length) fail('DUPLICATE_PATH');

  const waitMs = options.waitMs;
  const recoveryGraceMs = options.recoveryGraceMs;
  const signal = options.signal;
  const fileLeases = [];
  let gitLease;
  let indexPath;
  let indexBefore;
  let snapshotTaken = false;
  let committed = false;
  const disabledHooksPath = path.join(
    workspace.stateRoot,
    'disabled-hooks',
    `${process.pid}-${crypto.randomUUID()}-must-not-exist`,
  );
  const gitSafe = (args, { cancellable = true } = {}) => gitOk(workspace.root, [
    '-c', `core.hooksPath=${disabledHooksPath}`,
    '-c', 'core.fsmonitor=false',
    ...args,
  ], { signal: cancellable ? signal : undefined });
  try {
    for (const input of prepared) {
      fileLeases.push(await workspace.acquireFileLease(input.path, { waitMs, recoveryGraceMs, signal }));
    }
    gitLease = await workspace.acquireResourceLease('git-mutate', { waitMs, recoveryGraceMs, signal });

    const repositoryRoot = (await gitSafe(['rev-parse', '--show-toplevel'])).toString('utf8').trim();
    const repositoryReal = await fs.realpath(repositoryRoot);
    if (repositoryReal !== workspace.root) fail('GIT_ROOT_MISMATCH');
    const currentHead = (await gitSafe(['rev-parse', '--verify', 'HEAD'])).toString('utf8').trim();
    if (currentHead !== options.expectedHead) fail('HEAD_CHANGED');

    const selected = prepared.map(item => item.path).sort();
    const stagedBefore = nulPaths(await gitSafe(['diff', '--cached', '--name-only', '-z']));
    if (stagedBefore.length > 0) fail('FOREIGN_STAGED');
    const indexOutput = (await gitSafe(['rev-parse', '--git-path', 'index'])).toString('utf8').trim();
    indexPath = path.isAbsolute(indexOutput) ? indexOutput : path.resolve(workspace.root, indexOutput);
    indexBefore = await readOptional(indexPath);
    snapshotTaken = true;

    const verifyInputs = async () => {
      const revisions = [];
      for (const input of prepared) {
        const current = await workspace.read(input.path);
        if (current.revision !== input.revision) fail('STALE_BASE');
        revisions.push({ path: current.path, revision: current.revision });
      }
      return revisions;
    };
    await verifyInputs();
    await gitSafe(['add', '--', ...selected]);
    const stagedAfter = nulPaths(await gitSafe(['diff', '--cached', '--name-only', '-z']));
    if (!sameList(stagedAfter, selected)) fail('INDEX_PATH_MISMATCH');
    for (const input of prepared) {
      if (await indexRevision(gitSafe, input.path) !== input.revision) fail('INDEX_BYTES_MISMATCH');
    }
    if ((await gitSafe(['rev-parse', '--verify', 'HEAD'])).toString('utf8').trim() !== options.expectedHead) fail('HEAD_CHANGED');
    const revisions = await verifyInputs();

    if (signal?.aborted) fail('CANCELLED');
    await gitSafe(['commit', '--quiet', '--no-verify', '-m', options.message], { cancellable: false });
    committed = true;
    const commit = (await gitSafe(['rev-parse', '--verify', 'HEAD'], { cancellable: false })).toString('utf8').trim();
    const parent = (await gitSafe(['rev-parse', `${commit}^`], { cancellable: false })).toString('utf8').trim();
    const committedPaths = nulPaths(await gitSafe(['diff-tree', '--no-commit-id', '--name-only', '-r', '-z', commit], { cancellable: false }));
    const stagedRemaining = nulPaths(await gitSafe(['diff', '--cached', '--name-only', '-z'], { cancellable: false }));
    if (commit === options.expectedHead || parent !== options.expectedHead || !sameList(committedPaths, selected) || stagedRemaining.length !== 0) {
      fail('COMMIT_UNVERIFIED');
    }
    return { contract: 'shared-checkout-git-commit-v1', schemaVersion: 1, commit, parent, paths: selected, revisions };
  } catch (error) {
    if (snapshotTaken && !committed) {
      try { await restoreIndex(indexPath, indexBefore); }
      catch (cause) {
        const failure = new WorkspaceError('INDEX_RESTORE_FAILED');
        failure.operation = typeof cause?.restoreOperation === 'string' ? cause.restoreOperation : 'restore-index';
        failure.causeCode = typeof cause?.code === 'string' ? cause.code : 'UNKNOWN';
        failure.causeSyscall = typeof cause?.syscall === 'string' ? cause.syscall : 'UNKNOWN';
        throw failure;
      }
    }
    if (error instanceof WorkspaceError) throw error;
    throw new WorkspaceError('GIT_COMMAND_FAILED');
  } finally {
    if (gitLease) await gitLease.release();
    for (const lease of fileLeases.reverse()) await lease.release();
  }
}
