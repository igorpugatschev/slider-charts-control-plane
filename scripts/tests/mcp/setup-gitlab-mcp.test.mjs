import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const run = promisify(execFile);
const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '..', '..', '..');
const script = path.join(repo, 'scripts', 'setup-gitlab-mcp.mjs');

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'gitlab-mcp-setup-'));
}

async function runScript(args) {
  try {
    const { stdout, stderr } = await run(process.execPath, [script, ...args], { cwd: repo });
    return { code: 0, stdout, stderr };
  } catch (error) {
    return { code: error.code ?? 1, stdout: error.stdout ?? '', stderr: error.stderr ?? '' };
  }
}

test('vault-значение попадает в файл доступа без CRLF и без утечки в вывод', async () => {
  const dir = tempDir();
  const vault = path.join(dir, 'vault.env');
  const target = path.join(dir, 'gitlab-token');
  const secret = 'test-token';
  fs.writeFileSync(vault, `GITLAB_TOKEN="${secret}"\nOTHER=1\n`);

  const result = await runScript(['--env-path', vault, '--out', target]);
  assert.equal(result.code, 0, result.stderr);
  const written = fs.readFileSync(target, 'utf8');
  assert.equal(written, secret);
  assert.ok(!written.includes('\r'));
  assert.ok(!result.stdout.includes(secret), 'значение не должно попадать в stdout');
  assert.ok(!result.stderr.includes(secret), 'значение не должно попадать в stderr');
  if (process.platform !== 'win32') {
    assert.equal(fs.statSync(target).mode & 0o777, 0o600);
  }
});

test('base64-значение из vault декодируется', async () => {
  const dir = tempDir();
  const vault = path.join(dir, 'vault.env');
  const target = path.join(dir, 'gitlab-token');
  const secret = 'test-token';
  fs.writeFileSync(vault, `GITLAB_TOKEN_B64=${Buffer.from(secret, 'utf8').toString('base64')}\n`);

  const result = await runScript(['--env-path', vault, '--out', target]);
  assert.equal(result.code, 0, result.stderr);
  assert.equal(fs.readFileSync(target, 'utf8'), secret);
});

test('отсутствие значения даёт ненулевой код и понятное сообщение', async () => {
  const dir = tempDir();
  const vault = path.join(dir, 'vault.env');
  const target = path.join(dir, 'gitlab-token');
  fs.writeFileSync(vault, 'OTHER=1\n');

  const result = await runScript(['--env-path', vault, '--out', target]);
  assert.notEqual(result.code, 0);
  assert.ok(!fs.existsSync(target), 'файл не должен создаваться без значения');
  assert.match(result.stderr, /не найден/i);
});

test('режим --check не пишет файл и сигналит о 401-риске', async () => {
  const dir = tempDir();
  const vault = path.join(dir, 'vault.env');
  const target = path.join(dir, 'gitlab-token');
  fs.writeFileSync(vault, 'OTHER=1\n');

  const result = await runScript(['--check', '--env-path', vault, '--out', target]);
  assert.notEqual(result.code, 0);
  assert.ok(!fs.existsSync(target));
  assert.match(result.stderr, /401/);
});
