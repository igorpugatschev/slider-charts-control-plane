import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const repoRoot = fileURLToPath(new URL('../../../', import.meta.url));
const cli = path.join(repoRoot, 'scripts/shared-checkout/cli.mjs');
const fixtureBase = path.join(repoRoot, '.reports/environment-unification-orchestration/shared-checkout-sc1/fixtures');
const session = 'ses_sc1_cli_a';

async function fixture(t) {
  await fs.mkdir(fixtureBase, { recursive: true });
  const root = await fs.mkdtemp(path.join(fixtureBase, 'cli-'));
  await fs.mkdir(path.join(root, 'work'), { recursive: true });
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  return root;
}

function run(args, options = {}) {
  const result = spawnSync(process.execPath, [cli, ...args], {
    cwd: repoRoot,
    encoding: 'utf8',
    windowsHide: true,
    maxBuffer: 8 * 1024 * 1024,
    ...options,
  });
  let value;
  try { value = JSON.parse(result.stdout.trim()); } catch { value = null; }
  return { ...result, value };
}

function common(root, task = 'cli-task') {
  return ['--root', root, '--session', session, '--task', task];
}

function register(root, task = 'cli-task', scope = 'work/**') {
  return run(['register', ...common(root, task), '--scope', scope, '--report', '.reports/sc1.md', '--ttl-ms', '60000']);
}

test('CLI register/status/read/write/delete сохраняет versioned JSON и revision фактических bytes', async t => {
  const root = await fixture(t);
  const registered = register(root);
  assert.equal(registered.status, 0, registered.stderr || registered.stdout);
  assert.deepEqual(
    [registered.value.contract, registered.value.schemaVersion, registered.value.command, registered.value.status],
    ['shared-checkout-v1', 1, 'register', 'OK'],
  );

  const status = run(['status', '--root', root]);
  assert.equal(status.status, 0, status.stderr || status.stdout);
  assert.equal(status.value.tasks[0].taskID, 'cli-task');
  assert.equal(status.value.tasks[0].effectiveStatus, 'ACTIVE');

  const content = Buffer.from('первая версия\n');
  const written = run(['write', ...common(root), '--path', 'work/a.txt', '--expected', 'ABSENT', '--content-base64', content.toString('base64')]);
  assert.equal(written.status, 0, written.stderr || written.stdout);
  assert.match(written.value.revision, /^sha256:[a-f0-9]{64}:\d+$/);

  const read = run(['read', ...common(root), '--path', 'work/a.txt']);
  assert.equal(read.status, 0, read.stderr || read.stdout);
  assert.equal(read.value.revision, written.value.revision);
  assert.deepEqual(Buffer.from(read.value.contentBase64, 'base64'), content);

  const removed = run(['delete', ...common(root), '--path', 'work/a.txt', '--expected', read.value.revision]);
  assert.equal(removed.status, 0, removed.stderr || removed.stdout);
  assert.equal(removed.value.revision, 'ABSENT');
  const absent = run(['read', ...common(root), '--path', 'work/a.txt']);
  assert.equal(absent.status, 0, absent.stderr || absent.stdout);
  assert.equal(absent.value.revision, 'ABSENT');
  assert.equal(absent.value.contentBase64, null);
});

test('CLI ошибки bounded: malformed revision/content не отражают вход и не меняют файл', async t => {
  const root = await fixture(t);
  assert.equal(register(root).status, 0);
  const marker = 'DO_NOT_ECHO_PRIVATE_INPUT';
  for (const args of [
    ['write', ...common(root), '--path', 'work/a.txt', '--expected', marker, '--content-base64', 'YQ=='],
    ['write', ...common(root), '--path', 'work/a.txt', '--expected', 'ABSENT', '--content-base64', `%%%${marker}`],
  ]) {
    const result = run(args);
    assert.equal(result.status, 1);
    assert.equal(result.value.contract, 'shared-checkout-v1');
    assert.equal(result.value.status, 'ERROR');
    assert.ok(['INVALID_REVISION', 'INVALID_CONTENT'].includes(result.value.code));
    assert.ok(!result.stdout.includes(marker));
    assert.ok(result.stdout.length < 512);
  }
  await assert.rejects(fs.access(path.join(root, 'work/a.txt')));
});

test('CLI неизвестный action не отражается в error envelope', () => {
  const marker = 'SC1_SYNTHETIC_PRIVATE_MARKER';
  const result = run([marker]);
  assert.equal(result.status, 1);
  assert.equal(result.value.contract, 'shared-checkout-v1');
  assert.equal(result.value.command, 'unknown');
  assert.equal(result.value.status, 'ERROR');
  assert.equal(result.value.code, 'CLI_USAGE');
  assert.ok(!result.stdout.includes(marker));
  assert.ok(result.stdout.length < 512);
});

test('scope, secret, traversal, alias и product read-only root не обходят guards', async t => {
  const root = await fixture(t);
  assert.equal(register(root).status, 0);
  const attempts = [
    ['work/.env', 'SECRET_PATH_BLOCKED'],
    ['other/out.txt', 'SCOPE_BLOCKED'],
    ['../escape.txt', 'PATH_OUTSIDE_ROOT'],
  ];
  for (const [target, code] of attempts) {
    const result = run(['write', ...common(root), '--path', target, '--expected', 'ABSENT', '--content-base64', 'eA==']);
    assert.equal(result.status, 1, result.stderr || result.stdout);
    assert.equal(result.value.code, code);
  }

  const outside = await fs.mkdtemp(path.join(fixtureBase, 'outside-'));
  t.after(() => fs.rm(outside, { recursive: true, force: true }));
  await fs.symlink(outside, path.join(root, 'work/alias'), process.platform === 'win32' ? 'junction' : 'dir');
  const alias = run(['write', ...common(root), '--path', 'work/alias/out.txt', '--expected', 'ABSENT', '--content-base64', 'eA==']);
  assert.equal(alias.status, 1, alias.stderr || alias.stdout);
  assert.equal(alias.value.code, 'PATH_OUTSIDE_ROOT');
  await assert.rejects(fs.access(path.join(outside, 'out.txt')));

  const productRoot = path.resolve(repoRoot, '../slider-charts-core');
  const product = run(['status', '--root', productRoot]);
  assert.equal(product.status, 1, product.stderr || product.stdout);
  assert.equal(product.value.code, 'ROOT_NOT_WRITABLE');
});

test('разные case-sensitive paths не объединяются lower-case canonicalization', async t => {
  const root = await fixture(t);
  assert.equal(register(root).status, 0);
  const upper = run(['write', ...common(root), '--path', 'work/Case.txt', '--expected', 'ABSENT', '--content-base64', Buffer.from('UPPER').toString('base64')]);
  const lower = run(['write', ...common(root), '--path', 'work/case.txt', '--expected', 'ABSENT', '--content-base64', Buffer.from('lower').toString('base64')]);
  assert.equal(upper.status, 0, upper.stderr || upper.stdout);
  assert.equal(lower.status, 0, lower.stderr || lower.stdout);
  assert.notEqual(upper.value.revision, lower.value.revision);
  assert.deepEqual((await fs.readdir(path.join(root, 'work'))).filter(name => /case\.txt/i.test(name)).sort(), ['Case.txt', 'case.txt']);
});
