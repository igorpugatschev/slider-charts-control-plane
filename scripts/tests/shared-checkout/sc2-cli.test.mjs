import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const repoRoot = fileURLToPath(new URL('../../../', import.meta.url));
const cli = path.join(repoRoot, 'scripts/shared-checkout/cli.mjs');
const fixtureBase = path.join(repoRoot, '.reports/environment-unification-orchestration/shared-checkout-sc2/fixtures');
const b64 = value => Buffer.from(JSON.stringify(value)).toString('base64');

function run(args, cwd = repoRoot) {
  const result = spawnSync(process.execPath, [cli, ...args], { cwd, encoding: 'utf8', windowsHide: true, maxBuffer: 8 * 1024 * 1024 });
  let value; try { value = JSON.parse(result.stdout.trim()); } catch { value = null; }
  return { ...result, value };
}

function git(root, args) {
  const result = spawnSync('git', args, { cwd: root, encoding: 'utf8', windowsHide: true });
  assert.equal(result.status, 0, result.stderr); return result.stdout.trim();
}

test('CLI commit/test-run используют единый versioned JSON contract', async t => {
  await fs.mkdir(fixtureBase, { recursive: true });
  const root = await fs.mkdtemp(path.join(fixtureBase, 'cli-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  git(root, ['init', '--quiet']);
  git(root, ['config', 'user.name', 'SC2 Fixture']); git(root, ['config', 'user.email', 'sc2@example.invalid']);
  await fs.mkdir(path.join(root, 'work')); await fs.writeFile(path.join(root, 'work/a.txt'), 'A0\n');
  git(root, ['add', '--', 'work/a.txt']); git(root, ['commit', '--quiet', '-m', 'base']);
  const common = ['--root', root, '--session', 'cli-sc2', '--task', 'cli-sc2'];
  assert.equal(run(['register', ...common, '--scope', 'work/**', '--report', '.reports/cli-sc2.md']).status, 0);
  await fs.writeFile(path.join(root, 'work/a.txt'), 'A1\n');
  const read = run(['read', ...common, '--path', 'work/a.txt']); assert.equal(read.status, 0, read.stdout);
  const committed = run([
    'commit', ...common, '--head', git(root, ['rev-parse', 'HEAD']),
    '--inputs-base64', b64([{ path: 'work/a.txt', revision: read.value.revision }]),
    '--message-base64', Buffer.from('cli commit').toString('base64'),
  ]);
  assert.equal(committed.status, 0, committed.stdout);
  assert.equal(committed.value.command, 'commit');
  const tested = run([
    'test-run', ...common,
    '--inputs-base64', b64([{ path: 'work/a.txt', revision: committed.value.revisions[0].revision }]),
    '--command-base64', b64({ executable: process.execPath, args: ['-e', 'process.exit(0)'] }),
  ]);
  assert.equal(tested.status, 0, tested.stdout);
  assert.equal(tested.value.command, 'test-run');
  assert.equal(tested.value.result.status, 'PASS');
});
