import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const repoRoot = fileURLToPath(new URL('../../../', import.meta.url));
const workspaceURL = pathToFileURL(path.join(repoRoot, 'scripts/shared-checkout/workspace.mjs')).href;
const gitURL = pathToFileURL(path.join(repoRoot, 'scripts/shared-checkout/git.mjs')).href;
const fixtureBase = path.join(repoRoot, '.reports/environment-unification-orchestration/shared-checkout-sc2/fixtures');

function git(root, args, expected = 0) {
  const result = spawnSync('git', args, { cwd: root, encoding: 'utf8', windowsHide: true });
  if (result.status !== expected) throw new Error(`git ${args.join(' ')}: ${result.status}\n${result.stderr}`);
  return result.stdout.trim();
}

async function fixture(t, { identity = true } = {}) {
  await fs.mkdir(fixtureBase, { recursive: true });
  const root = await fs.mkdtemp(path.join(fixtureBase, 'git-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  git(root, ['init', '--quiet']);
  await fs.mkdir(path.join(root, 'work'));
  await Promise.all([
    fs.writeFile(path.join(root, 'work/a.txt'), 'A0\n'),
    fs.writeFile(path.join(root, 'work/b.txt'), 'B0\n'),
    fs.writeFile(path.join(root, 'work/c.txt'), 'C0\n'),
    fs.writeFile(path.join(root, 'work/foreign.txt'), 'F0\n'),
  ]);
  git(root, ['add', '--', 'work']);
  git(root, ['-c', 'user.name=SC2 Fixture', '-c', 'user.email=sc2@example.invalid', 'commit', '--quiet', '-m', 'base']);
  if (identity) {
    git(root, ['config', 'user.name', 'SC2 Fixture']);
    git(root, ['config', 'user.email', 'sc2@example.invalid']);
  } else {
    git(root, ['config', 'user.name', '']);
    git(root, ['config', 'user.email', '']);
  }
  return { root, stateRoot: path.join(root, '.reports/shared-checkout/v1'), head: git(root, ['rev-parse', 'HEAD']) };
}

async function modules() {
  const [{ createWorkspace }, { commitExact }] = await Promise.all([import(workspaceURL), import(gitURL)]);
  return { createWorkspace, commitExact };
}

async function registered(createWorkspace, root, stateRoot, sessionID, taskID = sessionID) {
  const ws = createWorkspace({ root, stateRoot, sessionID, taskID, allowedRoots: [root] });
  await ws.register({ scope: ['work/**'], report: `.reports/${taskID}.md`, ttlMs: 60_000 });
  return ws;
}

function onceMessage(child) {
  return new Promise((resolve, reject) => {
    child.once('message', resolve);
    child.once('error', reject);
    child.once('exit', code => { if (code !== null && code !== 0) reject(new Error(`child exit ${code}`)); });
  });
}

function commitChild({ root, stateRoot, sessionID, taskID, options }, t) {
  const script = `import {createWorkspace} from ${JSON.stringify(workspaceURL)};
import {commitExact} from ${JSON.stringify(gitURL)};
const ws=createWorkspace(${JSON.stringify({ root, stateRoot, sessionID, taskID, allowedRoots: [root] })});
try{const value=await commitExact(ws,${JSON.stringify(options)});process.send({ok:true,value});}
catch(error){process.send({ok:false,code:error.code});}
process.disconnect();`;
  const child = spawn(process.execPath, ['--input-type=module', '-e', script], {
    stdio: ['ignore', 'pipe', 'pipe', 'ipc'], windowsHide: true,
  });
  let stderr = '';
  child.stderr.setEncoding('utf8'); child.stderr.on('data', chunk => { stderr += chunk; });
  t.after(() => { if (child.exitCode === null) child.kill(); });
  return { child, stderr: () => stderr };
}

async function waitUntil(check, timeoutMs = 3000) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    if (await check()) return;
    if (Date.now() >= deadline) throw new Error('condition timeout');
    await new Promise(resolve => setTimeout(resolve, 10));
  }
}

test('commitExact коммитит только выбранные bytes и оставляет независимый working path', async t => {
  const { createWorkspace, commitExact } = await modules();
  const { root, stateRoot, head } = await fixture(t);
  const ws = await registered(createWorkspace, root, stateRoot, 'commit-a');
  await fs.writeFile(path.join(root, 'work/a.txt'), 'A1\n');
  await fs.writeFile(path.join(root, 'work/b.txt'), 'B1-uncommitted\n');
  const a = await ws.read('work/a.txt');
  const result = await commitExact(ws, {
    expectedHead: head, inputs: [{ path: 'work/a.txt', revision: a.revision }], message: 'commit a',
  });
  assert.match(result.commit, /^[a-f0-9]{40,64}$/);
  assert.deepEqual(result.paths, ['work/a.txt']);
  assert.equal(git(root, ['show', '--format=', '--name-only', 'HEAD']), 'work/a.txt');
  assert.equal(await fs.readFile(path.join(root, 'work/b.txt'), 'utf8'), 'B1-uncommitted\n');
  assert.equal(git(root, ['status', '--short', '--untracked-files=no']), 'M work/b.txt');
});

test('commitExact не запускает repo hooks и не позволяет post-commit amend foreign path', async t => {
  const { createWorkspace, commitExact } = await modules();
  const { root, stateRoot, head } = await fixture(t);
  const ws = await registered(createWorkspace, root, stateRoot, 'hooks-disabled');
  await fs.writeFile(path.join(root, 'work/a.txt'), 'A1-selected\n');
  await fs.writeFile(path.join(root, 'work/foreign.txt'), 'F1-foreign\n');
  const marker = path.join(root, 'hook-ran');
  const hook = path.join(root, '.git/hooks/post-commit');
  await fs.writeFile(hook, [
    '#!/bin/sh',
    `printf hook > ${JSON.stringify(marker.replaceAll('\\', '/'))}`,
    'rm -f .git/hooks/post-commit',
    'git add -- work/foreign.txt',
    'git commit --amend --no-verify --quiet -m "fixture-hook"',
    '',
  ].join('\n'));
  await fs.chmod(hook, 0o755);
  const selected = await ws.read('work/a.txt');

  const result = await commitExact(ws, {
    expectedHead: head,
    inputs: [{ path: 'work/a.txt', revision: selected.revision }],
    message: 'only selected',
  });

  assert.equal(git(root, ['rev-parse', 'HEAD']), result.commit);
  assert.equal(git(root, ['rev-parse', 'HEAD^']), head);
  assert.equal(git(root, ['show', '--format=', '--name-only', 'HEAD']), 'work/a.txt');
  assert.equal(git(root, ['show', 'HEAD:work/foreign.txt']), 'F0');
  assert.equal(await fs.readFile(path.join(root, 'work/foreign.txt'), 'utf8'), 'F1-foreign\n');
  await assert.rejects(fs.access(marker), error => error.code === 'ENOENT');
});

test('foreign staged вызывает typed отказ и index остаётся побайтно прежним', async t => {
  const { createWorkspace, commitExact } = await modules();
  const { root, stateRoot, head } = await fixture(t);
  const ws = await registered(createWorkspace, root, stateRoot, 'foreign-stage');
  await fs.writeFile(path.join(root, 'work/foreign.txt'), 'F1-staged\n');
  git(root, ['add', '--', 'work/foreign.txt']);
  const indexPath = path.join(root, '.git/index');
  const indexBefore = await fs.readFile(indexPath);
  await fs.writeFile(path.join(root, 'work/a.txt'), 'A1\n');
  const a = await ws.read('work/a.txt');
  await assert.rejects(
    commitExact(ws, { expectedHead: head, inputs: [{ path: 'work/a.txt', revision: a.revision }], message: 'must fail' }),
    error => error.code === 'FOREIGN_STAGED',
  );
  assert.deepEqual(await fs.readFile(indexPath), indexBefore);
  assert.equal(git(root, ['diff', '--cached', '--name-only']), 'work/foreign.txt');
  assert.equal(git(root, ['rev-parse', 'HEAD']), head);
});

test('pre-existing staged выбранного path не перезаписывается без owner metadata', async t => {
  const { createWorkspace, commitExact } = await modules();
  const { root, stateRoot, head } = await fixture(t);
  const ws = await registered(createWorkspace, root, stateRoot, 'selected-staged');
  await fs.writeFile(path.join(root, 'work/a.txt'), 'A1-staged\n');
  git(root, ['add', '--', 'work/a.txt']);
  const indexPath = path.join(root, '.git/index');
  const indexBefore = await fs.readFile(indexPath);
  await fs.writeFile(path.join(root, 'work/a.txt'), 'A2-working\n');
  const a = await ws.read('work/a.txt');
  await assert.rejects(
    commitExact(ws, { expectedHead: head, inputs: [{ path: 'work/a.txt', revision: a.revision }], message: 'must preserve staged' }),
    error => error.code === 'FOREIGN_STAGED',
  );
  assert.deepEqual(await fs.readFile(indexPath), indexBefore);
  assert.equal(git(root, ['show', ':work/a.txt']), 'A1-staged');
  assert.equal(await fs.readFile(path.join(root, 'work/a.txt'), 'utf8'), 'A2-working\n');
  assert.equal(git(root, ['rev-parse', 'HEAD']), head);
});

test('Git clean normalization не выдаётся за commit ожидаемых working bytes', async t => {
  const { createWorkspace, commitExact } = await modules();
  const fixtureState = await fixture(t);
  const { root, stateRoot } = fixtureState;
  await fs.writeFile(path.join(root, '.gitattributes'), 'work/a.txt text eol=lf\n');
  git(root, ['add', '--', '.gitattributes']);
  git(root, ['commit', '--quiet', '-m', 'attributes']);
  const head = git(root, ['rev-parse', 'HEAD']);
  const ws = await registered(createWorkspace, root, stateRoot, 'normalized-bytes');
  await fs.writeFile(path.join(root, 'work/a.txt'), Buffer.from('A1\r\n'));
  const a = await ws.read('work/a.txt');
  const indexBefore = await fs.readFile(path.join(root, '.git/index'));
  await assert.rejects(
    commitExact(ws, { expectedHead: head, inputs: [{ path: 'work/a.txt', revision: a.revision }], message: 'must not normalize' }),
    error => {
      if (error.code === 'INDEX_RESTORE_FAILED') {
        console.error(JSON.stringify({
          code: error.code,
          operation: error.operation,
          causeCode: error.causeCode,
          causeSyscall: error.causeSyscall,
        }));
      }
      return error.code === 'INDEX_BYTES_MISMATCH';
    },
  );
  assert.deepEqual(await fs.readFile(path.join(root, '.git/index')), indexBefore);
  assert.equal(await fs.readFile(path.join(root, 'work/a.txt'), 'utf8'), 'A1\r\n');
  assert.equal(git(root, ['rev-parse', 'HEAD']), head);
});

test('abort во время stage дожидается Git child, восстанавливает index и не создаёт commit', async t => {
  const { createWorkspace, commitExact } = await modules();
  const fixtureState = await fixture(t);
  const { root, stateRoot } = fixtureState;
  await fs.writeFile(path.join(root, '.gitattributes'), 'work/a.txt filter=reviewslow\n');
  git(root, ['add', '--', '.gitattributes']);
  git(root, ['commit', '--quiet', '-m', 'slow filter']);
  const head = git(root, ['rev-parse', 'HEAD']);
  const ws = await registered(createWorkspace, root, stateRoot, 'cancel-stage');
  const script = path.join(root, '.reports/filter.mjs');
  const ready = path.join(root, '.reports/filter-ready');
  await fs.mkdir(path.dirname(script), { recursive: true });
  await fs.writeFile(script, [
    "import fs from 'node:fs/promises';",
    'const chunks=[];',
    'for await(const chunk of process.stdin) chunks.push(chunk);',
    `await fs.writeFile(${JSON.stringify(ready)}, 'ready');`,
    'await new Promise(resolve => setTimeout(resolve, 1200));',
    'process.stdout.write(Buffer.concat(chunks));',
  ].join(''));
  const quote = value => `'${value.replaceAll('\\', '/').replaceAll("'", "'\\''")}'`;
  git(root, ['config', 'filter.reviewslow.clean', `${quote(process.execPath)} ${quote(script)}`]);
  await fs.writeFile(path.join(root, 'work/a.txt'), 'A1\n');
  const selected = await ws.read('work/a.txt');
  const indexBefore = await fs.readFile(path.join(root, '.git/index'));
  const controller = new AbortController();

  const running = commitExact(ws, {
    expectedHead: head,
    inputs: [{ path: 'work/a.txt', revision: selected.revision }],
    message: 'must be cancelled before commit',
    signal: controller.signal,
  });
  await waitUntil(async () => {
    try { await fs.access(ready); return true; } catch { return false; }
  }, 5000);
  controller.abort();

  await assert.rejects(running, error => error.code === 'CANCELLED');
  assert.equal(git(root, ['rev-parse', 'HEAD']), head);
  assert.deepEqual(await fs.readFile(path.join(root, '.git/index')), indexBefore);
  assert.equal(await fs.readFile(path.join(root, 'work/a.txt'), 'utf8'), 'A1\n');
  const fileLease = await ws.acquireFileLease('work/a.txt', { waitMs: 0 }); await fileLease.release();
  const resourceLease = await ws.acquireResourceLease('git-mutate', { waitMs: 0 }); await resourceLease.release();
});

test('HEAD change даёт typed отказ без stage выбранного файла', async t => {
  const { createWorkspace, commitExact } = await modules();
  const { root, stateRoot, head } = await fixture(t);
  const ws = await registered(createWorkspace, root, stateRoot, 'head-change');
  await fs.writeFile(path.join(root, 'work/a.txt'), 'A1\n');
  const a = await ws.read('work/a.txt');
  await fs.writeFile(path.join(root, 'work/b.txt'), 'B1\n');
  git(root, ['add', '--', 'work/b.txt']);
  git(root, ['commit', '--quiet', '-m', 'advance head']);
  await assert.rejects(
    commitExact(ws, { expectedHead: head, inputs: [{ path: 'work/a.txt', revision: a.revision }], message: 'stale head' }),
    error => error.code === 'HEAD_CHANGED',
  );
  assert.equal(git(root, ['diff', '--cached', '--name-only']), '');
  assert.equal(await fs.readFile(path.join(root, 'work/a.txt'), 'utf8'), 'A1\n');
});

test('selected file защищён до commit, независимый file остаётся доступен', async t => {
  const { createWorkspace } = await modules();
  const { root, stateRoot, head } = await fixture(t);
  const blocker = await registered(createWorkspace, root, stateRoot, 'git-blocker');
  const writer = await registered(createWorkspace, root, stateRoot, 'commit-child');
  const other = await registered(createWorkspace, root, stateRoot, 'other-writer');
  await fs.writeFile(path.join(root, 'work/a.txt'), 'A1\n');
  const a = await writer.read('work/a.txt');
  const b = await other.read('work/b.txt');
  const gitLease = await blocker.acquireResourceLease('git-mutate', { waitMs: 0 });
  const running = commitChild({
    root, stateRoot, sessionID: 'commit-child', taskID: 'commit-child',
    options: { expectedHead: head, inputs: [{ path: 'work/a.txt', revision: a.revision }], message: 'protected a', waitMs: 3000 },
  }, t);
  await waitUntil(async () => {
    try { const lease = await other.acquireFileLease('work/a.txt', { waitMs: 0 }); await lease.release(); return false; }
    catch (error) { return error.code === 'LEASE_BUSY'; }
  });
  await assert.rejects(
    other.write('work/a.txt', { expectedRevision: a.revision, bytes: Buffer.from('A2\n'), waitMs: 0 }),
    error => error.code === 'LEASE_BUSY',
  );
  const independent = await other.write('work/b.txt', { expectedRevision: b.revision, bytes: Buffer.from('B1\n'), waitMs: 0 });
  assert.match(independent.revision, /^sha256:/);
  await gitLease.release();
  const outcome = await onceMessage(running.child);
  assert.equal(outcome.ok, true, outcome.code ?? running.stderr());
  assert.equal(git(root, ['show', '--format=', '--name-only', 'HEAD']), 'work/a.txt');
  assert.equal(await fs.readFile(path.join(root, 'work/b.txt'), 'utf8'), 'B1\n');
});

test('два cooperative wrappers сериализуют Git и stale HEAD не даёт второй commit', async t => {
  const { createWorkspace } = await modules();
  const { root, stateRoot, head } = await fixture(t);
  const aWs = await registered(createWorkspace, root, stateRoot, 'wrapper-a');
  const cWs = await registered(createWorkspace, root, stateRoot, 'wrapper-c');
  await fs.writeFile(path.join(root, 'work/a.txt'), 'A1\n');
  await fs.writeFile(path.join(root, 'work/c.txt'), 'C1\n');
  const [a, c] = await Promise.all([aWs.read('work/a.txt'), cWs.read('work/c.txt')]);
  const children = [
    commitChild({ root, stateRoot, sessionID: 'wrapper-a', taskID: 'wrapper-a', options: { expectedHead: head, inputs: [{ path: 'work/a.txt', revision: a.revision }], message: 'wrapper a', waitMs: 3000 } }, t),
    commitChild({ root, stateRoot, sessionID: 'wrapper-c', taskID: 'wrapper-c', options: { expectedHead: head, inputs: [{ path: 'work/c.txt', revision: c.revision }], message: 'wrapper c', waitMs: 3000 } }, t),
  ];
  const results = await Promise.all(children.map(item => onceMessage(item.child)));
  assert.equal(results.filter(item => item.ok).length, 1);
  assert.deepEqual(results.filter(item => !item.ok).map(item => item.code), ['HEAD_CHANGED']);
  assert.equal(Number(git(root, ['rev-list', '--count', 'HEAD'])), 2);
  assert.equal(git(root, ['diff', '--cached', '--name-only']), '');
});

test('ошибка git commit восстанавливает index и освобождает file/resource leases', async t => {
  const { createWorkspace, commitExact } = await modules();
  const { root, stateRoot, head } = await fixture(t, { identity: false });
  const ws = await registered(createWorkspace, root, stateRoot, 'commit-failure');
  await fs.writeFile(path.join(root, 'work/a.txt'), 'A1\n');
  const a = await ws.read('work/a.txt');
  const indexBefore = await fs.readFile(path.join(root, '.git/index'));
  await assert.rejects(
    commitExact(ws, { expectedHead: head, inputs: [{ path: 'work/a.txt', revision: a.revision }], message: 'no identity' }),
    error => error.code === 'GIT_COMMAND_FAILED',
  );
  assert.deepEqual(await fs.readFile(path.join(root, '.git/index')), indexBefore);
  const fileLease = await ws.acquireFileLease('work/a.txt', { waitMs: 0 }); await fileLease.release();
  const resourceLease = await ws.acquireResourceLease('git-mutate', { waitMs: 0 }); await resourceLease.release();
  assert.equal(git(root, ['rev-parse', 'HEAD']), head);
});
