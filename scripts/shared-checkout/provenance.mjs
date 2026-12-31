import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { WorkspaceError } from './workspace.mjs';

const REVISION = /^(?:ABSENT|sha256:[a-f0-9]{64}:(?:0|[1-9]\d*))$/;
const MAX_OUTPUT = 8 * 1024 * 1024;

function fail(code) { throw new WorkspaceError(code); }
function comparePath(left, right) { return left < right ? -1 : left > right ? 1 : 0; }
function sha256(bytes) { return crypto.createHash('sha256').update(bytes).digest('hex'); }
function iso(value = Date.now()) { return new Date(value).toISOString(); }
function inside(child, parent) {
  const relative = path.relative(parent, child);
  return relative === '' || (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative));
}

function validate(options) {
  if (!options || typeof options !== 'object' || Array.isArray(options)) fail('INVALID_RUN');
  if (!Array.isArray(options.inputs) || options.inputs.length < 1 || options.inputs.length > 400) fail('INVALID_INPUTS');
  for (const input of options.inputs) {
    if (!input || typeof input !== 'object' || Array.isArray(input) || typeof input.path !== 'string' || !REVISION.test(input.revision)) fail('INVALID_INPUTS');
  }
  if (typeof options.executable !== 'string' || options.executable.length < 1 || options.executable.length > 1000 || options.executable.includes('\0')) fail('INVALID_COMMAND');
  if (!Array.isArray(options.args) || options.args.length > 200 || options.args.some(arg => typeof arg !== 'string' || arg.length > 10_000 || arg.includes('\0'))) fail('INVALID_COMMAND');
}

async function execute(executable, args, { cwd, signal }) {
  if (signal?.aborted) return { exitCode: null, signal: null, cancelled: true, stdout: Buffer.alloc(0), stderr: Buffer.alloc(0), outputTooLarge: false };
  return new Promise(resolve => {
    let child;
    try { child = spawn(executable, args, { cwd, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true }); }
    catch { return resolve({ exitCode: null, signal: null, cancelled: false, spawnFailed: true, stdout: Buffer.alloc(0), stderr: Buffer.alloc(0), outputTooLarge: false }); }
    const stdout = [], stderr = [];
    let stdoutBytes = 0, stderrBytes = 0, outputTooLarge = false, cancelled = false, settled = false;
    const collect = (chunks, kind) => chunk => {
      if (kind === 'stdout') stdoutBytes += chunk.length; else stderrBytes += chunk.length;
      if (stdoutBytes > MAX_OUTPUT || stderrBytes > MAX_OUTPUT) {
        outputTooLarge = true; child.kill(); return;
      }
      chunks.push(chunk);
    };
    child.stdout.on('data', collect(stdout, 'stdout'));
    child.stderr.on('data', collect(stderr, 'stderr'));
    const abort = () => { cancelled = true; child.kill(); };
    signal?.addEventListener('abort', abort, { once: true });
    const finish = (exitCode, childSignal, spawnFailed = false) => {
      if (settled) return;
      settled = true;
      signal?.removeEventListener('abort', abort);
      resolve({
        exitCode, signal: childSignal, cancelled, spawnFailed,
        stdout: Buffer.concat(stdout), stderr: Buffer.concat(stderr), outputTooLarge,
      });
    };
    child.once('error', () => finish(null, null, true));
    child.once('close', (code, childSignal) => finish(code, childSignal));
  });
}

export async function runWithProvenance(workspace, options) {
  if (!workspace || typeof workspace.readTracked !== 'function' || typeof workspace.root !== 'string' || typeof workspace.stateRoot !== 'string') fail('INVALID_WORKSPACE');
  validate(options);
  const inputs = [];
  for (const requested of options.inputs) {
    const current = await workspace.readTracked(requested.path);
    if (current.revision !== requested.revision) fail('INPUT_STALE');
    inputs.push({ path: current.path, revision: requested.revision, generation: current.generation });
  }
  inputs.sort((left, right) => comparePath(left.path, right.path));
  if (new Set(inputs.map(item => item.path)).size !== inputs.length) fail('DUPLICATE_PATH');

  let cwd = workspace.root;
  if (options.cwd !== undefined) {
    if (typeof options.cwd !== 'string' || options.cwd.includes('\0')) fail('INVALID_COMMAND');
    const candidate = path.resolve(workspace.root, options.cwd);
    let real; try { real = await fs.realpath(candidate); } catch { fail('INVALID_COMMAND'); }
    if (!inside(real, workspace.root)) fail('PATH_OUTSIDE_ROOT');
    cwd = real;
  }
  const started = Date.now();
  const runID = `${started}-${crypto.randomUUID()}`;
  const runsDirectory = path.join(workspace.stateRoot, 'runs');
  await fs.mkdir(runsDirectory, { recursive: true, mode: 0o700 });
  const runDirectory = path.join(runsDirectory, runID);
  await fs.mkdir(runDirectory, { recursive: false, mode: 0o700 });
  const stdoutPath = path.join(runDirectory, 'stdout.log');
  const stderrPath = path.join(runDirectory, 'stderr.log');
  const receiptPath = path.join(runDirectory, 'receipt.json');

  const execution = await execute(options.executable, options.args, { cwd, signal: options.signal });
  await Promise.all([
    fs.writeFile(stdoutPath, execution.stdout, { flag: 'wx', mode: 0o600 }),
    fs.writeFile(stderrPath, execution.stderr, { flag: 'wx', mode: 0o600 }),
  ]);
  const changedInputs = [];
  for (const input of inputs) {
    const current = await workspace.readTracked(input.path);
    if (current.revision !== input.revision || current.generation !== input.generation) {
      changedInputs.push({
        path: input.path,
        expectedRevision: input.revision,
        actualRevision: current.revision,
        expectedGeneration: input.generation,
        actualGeneration: current.generation,
      });
    }
  }
  let status;
  if (execution.cancelled) status = 'CANCELLED';
  else if (changedInputs.length > 0) status = 'INVALIDATED';
  else if (execution.exitCode === 0 && !execution.spawnFailed && !execution.outputTooLarge) status = 'PASS';
  else status = 'FAIL';
  const finished = Date.now();
  const receipt = {
    contract: 'shared-checkout-test-run-v1', schemaVersion: 1,
    runID, inputScope: 'EXPLICIT_INPUTS_ONLY', status,
    startedAt: iso(started), finishedAt: iso(finished), durationMs: finished - started,
    command: { executable: options.executable, args: options.args, cwd },
    inputs, changedInputs,
    exitCode: execution.exitCode, signal: execution.signal, cancelled: execution.cancelled,
    spawnFailed: execution.spawnFailed === true, outputTooLarge: execution.outputTooLarge,
    stdoutSha256: sha256(execution.stdout), stderrSha256: sha256(execution.stderr),
    runDirectory, stdoutPath, stderrPath, receiptPath,
  };
  await fs.writeFile(receiptPath, `${JSON.stringify(receipt, null, 2)}\n`, { flag: 'wx', mode: 0o600 });
  return receipt;
}
