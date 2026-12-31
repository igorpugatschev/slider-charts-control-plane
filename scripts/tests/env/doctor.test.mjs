import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const cli = path.join(root, 'scripts/env/doctor.mjs');
const base = path.join(root, '.reports/env/test-work');
const marker = 'EU1_SECRET_SENTINEL_DO_NOT_PRINT';
async function fixture(t) {
  await fs.mkdir(base, { recursive: true });
  const dir = await fs.mkdtemp(path.join(base, 'doctor-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  await fs.mkdir(path.join(dir, '.reports/env'), { recursive: true });
  return dir;
}
function run(dir, args, extra = {}) {
  return spawnSync(process.execPath, [cli, ...args], {
    cwd: dir, encoding: 'utf8', windowsHide: true, timeout: 45000,
    env: { ...process.env, USERPROFILE: path.join(dir, 'home'), HOME: path.join(dir, 'home'),
      NODE_OPTIONS: '', ...extra }, maxBuffer: 2 * 1024 * 1024,
  });
}
const observed = (value, policy = 'EXACT') => ({ status: 'OBSERVED', reason: null,
  origin: { kind: 'FILE', source: '$REPO/fixture' }, policy, value });
// Независимый формат, не производимый snapshot/helper под тестом.
const fixtureIds = {
  'runtime.node': 'v22.22.0', 'runtime.npm': '10.9.4', 'runtime.git': '2.50.0',
  'runtime.platform': 'win32', 'runtime.arch': 'x64', 'runtime.osRelease': '10.0.1',
  'repos.controlPlane': { sha: 'a'.repeat(40), dirty: false },
  'repos.chartsAutotests': { sha: 'b'.repeat(40), dirty: false },
  'dependencies.framework': { lockSha256: 'a'.repeat(64), manifestSha256: 'a'.repeat(64), installedSha256: '1'.repeat(64), packages: 10, engines: { node: '>=20' }, nvmrc: null },
  'dependencies.bitrix': { lockSha256: 'b'.repeat(64), manifestSha256: 'b'.repeat(64), installedSha256: '2'.repeat(64), packages: 5, engines: { node: '>=22' }, nvmrc: null },
  'dependencies.playwright': { lockSha256: 'c'.repeat(64), manifestSha256: 'c'.repeat(64), installedSha256: '3'.repeat(64), packages: 6, engines: { node: '>=20' }, nvmrc: null },
  'graphify.pin': { version: '0.9.102', requirementsSha256: 'd'.repeat(64) },
  'graphify.installed': '0.9.102', 'graphify.receipt': { schemaVersion: 2, freshness: 'CURRENT', extraction: 'PARTIAL', sourceSha: 'a'.repeat(40) },
  'clients.versions': [{ id: 'opencode', version: '2.0.0' }],
  'clients.mcpDeclarations': [{ id: 'graphify', enabled: true, type: 'local' }],
  'clients.mcpConnections': [], 'skills.project': [{ id: 'graphify-first', sha256: 'e'.repeat(64), inherited: false }],
  'skills.global': [], 'plugins.global': [],
  'hooks.phases': { sha256: 'f'.repeat(64), phases: ['pre-task', 'pre-edit', 'pre-commit', 'post-task'] },
  'disks.state': 'LOCAL', 'disks.reports': 'LOCAL',
};
function snapshot() {
  const expected = new Set(['runtime.platform', 'runtime.arch', 'runtime.osRelease']);
  return { contract: 'environment-snapshot-v1', schemaVersion: 1, capturedAt: '2026-11-06T07:00:00.000Z', hostId: 'a'.repeat(16),
    observations: Object.fromEntries(Object.entries(fixtureIds).map(([id, value]) => [id, observed(structuredClone(value), expected.has(id) ? 'PLATFORM' : 'EXACT')])) };
}
async function pair(dir, a, b) {
  const names = ['a.json', 'b.json'].map(name => path.join(dir, '.reports/env', name));
  await Promise.all(names.map((name, i) => fs.writeFile(name, JSON.stringify(i ? b : a))));
  return names;
}

test('compare: runtime, locks и content hashes дают существенный drift', async t => {
  const dir = await fixture(t), a = snapshot(), b = snapshot();
  b.observations['runtime.node'].value = 'v26.12.0';
  b.observations['dependencies.framework'].value.lockSha256 = '9'.repeat(64);
  b.observations['skills.project'].value[0].sha256 = '8'.repeat(64);
  const result = run(dir, ['compare', ...await pair(dir, a, b)]);
  assert.equal(result.status, 2, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.equal(report.status, 'DRIFT');
  assert.deepEqual(report.drift.map(item => item.id).sort(), ['dependencies.framework', 'runtime.node', 'skills.project']);
  assert.equal(report.platformVerdict, 'NOT_ASSESSED');
});

test('compare: различия ОС/архитектуры ожидаемы, происхождение не даёт path drift', async t => {
  const dir = await fixture(t), a = snapshot(), b = snapshot();
  b.hostId = 'b'.repeat(16);
  b.observations['runtime.platform'].value = 'darwin';
  b.observations['runtime.arch'].value = 'arm64';
  b.observations['runtime.osRelease'].value = '27.2';
  b.observations['runtime.node'].origin.source = '$HOME/fixture';
  const result = run(dir, ['compare', ...await pair(dir, a, b)]);
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.equal(report.status, 'COMPARABLE');
  assert.equal(report.expectedDifferences.length, 3);
  assert.equal(report.drift.length, 0);
});

test('compare: два UNKNOWN не означают унификацию, полное равенство сравнимо', async t => {
  const dir = await fixture(t), a = snapshot();
  const files = await pair(dir, a, a);
  assert.equal(run(dir, ['compare', ...files]).status, 0);
  a.observations['graphify.installed'] = { ...observed(null), status: 'UNKNOWN', reason: 'NOT_FOUND' };
  const result = run(dir, ['compare', ...await pair(dir, a, a)]);
  assert.equal(result.status, 3, result.stderr);
  assert.equal(JSON.parse(result.stdout).incomplete[0].id, 'graphify.installed');
});

test('compare: null checksum/unknown receipt/unknown enabled нельзя выдать за известные совпадающие данные', async t => {
  const dir = await fixture(t);
  const mutations = [
    value => { value.observations['skills.project'].value[0].sha256 = null; },
    value => { value.observations['graphify.receipt'].value.freshness = 'UNKNOWN'; },
    value => { value.observations['clients.mcpDeclarations'].value[0].enabled = null; },
  ];
  for (const mutate of mutations) {
    const a = snapshot(); mutate(a);
    const result = run(dir, ['compare', ...await pair(dir, a, a)]);
    assert.equal(result.status, 1, 'самозаявленный OBSERVED не должен скрывать неполные значения');
    assert.match(result.stderr, /ENV_DOCTOR_SCHEMA_INVALID/);
  }
});

test('compare: malformed/missing/schema/policy/duplicate и unsafe inputs отвергаются без содержимого', async t => {
  const dir = await fixture(t), a = snapshot(), files = await pair(dir, a, a);
  const invalids = [marker, JSON.stringify({ ...a, auth: marker }), JSON.stringify({ ...a, observations: {} }),
    JSON.stringify({ ...a, observations: { ...a.observations, 'runtime.node': { ...a.observations['runtime.node'], policy: 'PLATFORM' } } }),
    '{"contract":"environment-snapshot-v1","contract":"environment-snapshot-v1"}',
  ];
  for (const content of invalids) {
    await fs.writeFile(files[1], content);
    const result = run(dir, ['compare', ...files]);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /^ENV_DOCTOR_[A-Z_]+\s*$/);
    assert.ok(!(result.stdout + result.stderr).includes(marker));
  }
  await fs.rm(files[1]);
  assert.equal(run(dir, ['compare', ...files]).status, 1);
  const hard = path.join(dir, '.reports/env/hard.json'); await fs.link(files[0], hard);
  assert.equal(run(dir, ['compare', hard, hard]).status, 1);
  const outside = path.join(dir, '.reports/env/linked');
  await fs.symlink(path.dirname(files[0]), outside, process.platform === 'win32' ? 'junction' : 'dir');
  assert.equal(run(dir, ['compare', path.join(outside, 'a.json'), files[0]]).status, 1);
  await fs.unlink(outside);
});

test('snapshot: bounded safe выборка, unavailable probes typed, запись только в ignored .reports/env', async t => {
  const dir = await fixture(t);
  await fs.mkdir(path.join(dir, 'configs'), { recursive: true });
  await fs.writeFile(path.join(dir, 'opencode.json'), JSON.stringify({ mcp: { servers: {
    graphify: { type: 'local', disabled: false, headers: { Authorization: marker }, env: { TOKEN: marker } },
  } }, provider: { key: marker } }));
  await fs.writeFile(path.join(dir, '.env'), marker);
  await fs.writeFile(path.join(dir, 'auth.json'), marker);
  const lock = path.join(dir, '.reports/graphify/workspace/.registry.lock');
  await fs.writeFile(path.join(dir,'requirements-tools.txt'),'graphifyy[mcp,sql]==0.9.102\nmcp==2.3.0\n');
  await fs.mkdir(path.dirname(lock), { recursive: true }); await fs.writeFile(lock, 'foreign-lock');
  await fs.writeFile(path.join(dir, 'configs/codex-hooks.slider-diagram.json'), JSON.stringify({ phases: { 'pre-task': ['check'], 'post-task': [] }, secret: marker }));
  const before = await fs.readFile(path.join(dir, 'opencode.json'), 'utf8');
  const result = run(dir, ['snapshot', '--output', '.reports/env/one.json'], { PATH: '', NPM_TOKEN: marker });
  assert.equal(result.status, 0, result.stderr);
  const saved = await fs.readFile(path.join(dir, '.reports/env/one.json'), 'utf8');
  assert.ok(!(saved + result.stdout + result.stderr).includes(marker));
  const parsed = JSON.parse(saved);
  assert.equal(parsed.schemaVersion, 1);
  assert.equal(parsed.observations['runtime.git'].status, 'DEGRADED');
  assert.equal(parsed.observations['graphify.pin'].value?.version,'0.9.102');
  assert.equal(parsed.observations['clients.mcpConnections'].status, 'UNKNOWN');
  assert.equal(parsed.observations['hooks.phases'].status, 'DECLARED');
  assert.deepEqual(parsed.observations['clients.mcpDeclarations'].value, [{ id: 'graphify', enabled: true, type: 'local' }]);
  assert.equal(await fs.readFile(path.join(dir, 'opencode.json'), 'utf8'), before);
  assert.equal(run(dir, ['snapshot', '--output', 'outside.json']).status, 1);
  assert.equal(run(dir, ['snapshot', '--output', '.reports/env/one.json']).status, 1); // не перезаписывать
  assert.equal(await fs.readFile(path.join(dir, '.env'), 'utf8'), marker);
  assert.equal(await fs.readFile(path.join(dir, 'auth.json'), 'utf8'), marker);
  assert.equal(await fs.readFile(lock, 'utf8'), 'foreign-lock');
});

test('snapshot: global npm plugins перечислены с code hash, runtime package drift виден', async t => {
  const dir = await fixture(t), home = path.join(dir, 'home');
  const config = path.join(home, '.config/opencode');
  const plugin = path.join(home, '.cache/opencode/node_modules/example-plugin');
  await fs.mkdir(config, { recursive: true }); await fs.mkdir(plugin, { recursive: true });
  await fs.writeFile(path.join(config, 'opencode.json'), JSON.stringify({ plugin: ['example-plugin@1.0.0'], apiKey: marker,
    mcp: { remote: { type: 'remote', url: `https://invalid.example/${marker}` } } }));
  await fs.writeFile(path.join(plugin, 'package.json'), JSON.stringify({ name: 'example-plugin', version: '1.0.0', main: 'index.js' }));
  await fs.writeFile(path.join(plugin, 'index.js'), 'export default { value: 1 };');
  const tool = path.join(dir, 'tools/bitrix-runtime'); await fs.mkdir(path.join(tool, 'node_modules/example'), { recursive: true });
  const manifest = { dependencies: { example: '1.0.0' }, engines: { node: '>=22' } };
  await fs.writeFile(path.join(tool, 'package.json'), JSON.stringify(manifest));
  await fs.writeFile(path.join(tool, 'package-lock.json'), JSON.stringify({ lockfileVersion: 3, packages: { '': {}, 'node_modules/example': { version: '1.0.0' } } }));
  await fs.writeFile(path.join(tool, 'node_modules/example/package.json'), JSON.stringify({ name: 'example', version: '1.0.0' }));
  const first = run(dir, ['snapshot', '--output', '.reports/env/first.json'], { PATH: '' });
  assert.equal(first.status, 0, first.stderr);
  const a = JSON.parse(await fs.readFile(path.join(dir, '.reports/env/first.json'), 'utf8'));
  const installed = a.observations['plugins.global'].value.find(item => item.id === 'example-plugin');
  assert.ok(installed, 'имя объявленного глобального plugin не теряется');
  assert.equal(installed.inherited, true);
  assert.ok(a.observations['clients.mcpDeclarations'].value.some(item => item.id === 'remote'));
  await fs.writeFile(path.join(plugin, 'index.js'), 'export default { value: 2 };');
  await fs.writeFile(path.join(tool, 'node_modules/example/package.json'), JSON.stringify({ name: 'example', version: '2.0.0' }));
  const second = run(dir, ['snapshot', '--output', '.reports/env/second.json'], { PATH: '' });
  assert.equal(second.status, 0, second.stderr);
  const b = JSON.parse(await fs.readFile(path.join(dir, '.reports/env/second.json'), 'utf8'));
  assert.notEqual(installed.sha256, b.observations['plugins.global'].value.find(item => item.id === 'example-plugin').sha256);
  assert.notDeepEqual(a.observations['dependencies.bitrix'].value, b.observations['dependencies.bitrix'].value);
  assert.ok(!JSON.stringify(b).includes(marker));
});

test('snapshot: unsafe config/skills не разыменовываются; compare не пишет, oversized и invalid status закрыты', async t => {
  const dir = await fixture(t), skills = path.join(dir, '.agents/skills');
  await fs.mkdir(skills, { recursive: true });
  const privateDir = path.join(dir, 'private-fixture'); await fs.mkdir(privateDir);
  await fs.writeFile(path.join(privateDir, 'SKILL.md'), marker);
  const link = path.join(skills, 'linked');
  await fs.symlink(privateDir, link, process.platform === 'win32' ? 'junction' : 'dir');
  const run1 = run(dir, ['snapshot', '--output', '.reports/env/safety.json'], { PATH: '' });
  assert.equal(run1.status, 0, run1.stderr);
  const a = JSON.parse(await fs.readFile(path.join(dir, '.reports/env/safety.json'), 'utf8'));
  assert.equal(a.observations['skills.project'].status, 'DEGRADED');
  assert.deepEqual(a.observations['skills.project'].value, [{ id: 'project.linked', sha256: null, inherited: false }]);
  assert.ok(!JSON.stringify(a).includes(marker));
  await fs.unlink(link);
  const files = await pair(dir, snapshot(), snapshot());
  const before = await fs.readdir(path.join(dir, '.reports/env'));
  assert.equal(run(dir, ['compare', ...files]).status, 0);
  assert.deepEqual(await fs.readdir(path.join(dir, '.reports/env')), before);
  await fs.writeFile(files[1], ' '.repeat(4 * 1024 * 1024 + 1));
  const large = run(dir, ['compare', ...files]); assert.equal(large.status, 1); assert.match(large.stderr, /INPUT_TOO_LARGE/);
  const b = snapshot(); b.observations['runtime.node'] = { ...observed(null), status: 'OBSERVED' };
  await fs.writeFile(files[1], JSON.stringify(b));
  assert.equal(run(dir, ['compare', ...files]).status, 1);
});

test('snapshot: JSONC global config выбирает только разрешённые поля, disabled MCP не повышается', async t => {
  const dir = await fixture(t), config = path.join(dir, 'home/.config/opencode');
  await fs.mkdir(config, { recursive: true });
  await fs.writeFile(path.join(config, 'opencode.jsonc'), `{
    // Комментарии и trailing comma допустимы для config, но не snapshot.
    "plugins": ["unavailable-plugin@2.0.0",],
    "mcp": { "servers": { "global-mcp": { "type": "remote", "disabled": true, "url": "https://invalid/${marker}", }, }, },
    "providers": { "apiKey": "${marker}", },
  }`);
  const codex = path.join(dir, 'home/.codex'); await fs.mkdir(codex, { recursive: true });
  await fs.writeFile(path.join(codex, 'config.toml'), `[mcp_servers.off]\nenabled = false\nurl = "https://invalid/${marker}"\n[mcp_servers.other]\ncommand = "node"\n`);
  const result = run(dir, ['snapshot', '--output', '.reports/env/jsonc.json'], { PATH: '' });
  assert.equal(result.status, 0, result.stderr);
  const a = JSON.parse(await fs.readFile(path.join(dir, '.reports/env/jsonc.json'), 'utf8'));
  assert.ok(a.observations['plugins.global'].value.some(item => item.id === 'unavailable-plugin' && item.sha256 === null));
  const servers = a.observations['clients.mcpDeclarations'].value;
  assert.equal(servers.find(item => item.id === 'global-mcp')?.enabled, false);
  assert.equal(servers.find(item => item.id === 'codex.off')?.enabled, false);
  assert.equal(servers.find(item => item.id === 'codex.other')?.enabled, null);
  assert.ok(!JSON.stringify(a).includes(marker));
});
