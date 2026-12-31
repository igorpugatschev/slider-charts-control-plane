import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { loadExpected, compareExtensions } from '../../env/extensions.mjs';

const root = path.resolve(fileURLToPath(new URL('../../../', import.meta.url)));
const workRoot = path.join(root, '.reports/environment-unification-orchestration/eu5/test-work');
const hashA = 'a'.repeat(64);
const hashB = 'b'.repeat(64);
const hashC = 'c'.repeat(64);

async function fixture(t) {
  await fs.mkdir(workRoot, { recursive: true });
  const dir = await fs.mkdtemp(path.join(workRoot, 'extensions-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  await fs.mkdir(path.join(dir, 'configs'), { recursive: true });
  return dir;
}
async function writeRegistry(dir, value) {
  const file = path.join(dir, 'configs/global-extensions.json');
  await fs.writeFile(file, typeof value === 'string' ? value : `${JSON.stringify(value, null, 2)}\n`);
  return file;
}
function entry(overrides = {}) {
  return { id: 'project.charts-qa.js', kind: 'plugin', inherited: false,
    path: '$REPO/.opencode/plugins/charts-qa.js', sha256: hashA, ...overrides };
}
const registry = (entries, extra = {}) => ({ contract: 'global-extensions-registry-v1', schemaVersion: 1, entries, ...extra });
const actualItem = (id, sha256, inherited) => ({ id, sha256, inherited });

test('loadExpected читает валидный реестр и сортирует записи по id', async t => {
  const dir = await fixture(t);
  await writeRegistry(dir, registry([
    entry({ id: 'codex.qa-test-design', kind: 'skill', inherited: true, path: '$HOME/.codex/skills/qa-test-design', sha256: hashB, note: 'методология' }),
    entry(),
  ]));
  const expected = await loadExpected(dir);
  assert.equal(expected.contract, 'global-extensions-registry-v1');
  assert.deepEqual(expected.entries.map(item => item.id), ['codex.qa-test-design', 'project.charts-qa.js']);
  assert.equal(expected.entries[0].note, 'методология');
});

test('loadExpected отвергает битый реестр типизированной ошибкой без его содержимого', async t => {
  const dir = await fixture(t);
  const marker = 'EU5_REGISTRY_SENTINEL';
  const invalid = [
    ['не json', `{${marker}`],
    ['чужой контракт', registry([], { contract: 'other-v1' })],
    ['чужая схема', registry([], { schemaVersion: 2 })],
    ['лишний ключ верхнего уровня', registry([], { unknown: marker })],
    ['entries не массив', registry({ marker })],
    ['лишний ключ записи', registry([entry({ extra: marker })])],
    ['пустой id', registry([entry({ id: '' })])],
    ['битый sha256', registry([entry({ sha256: 'XYZ' })])],
    ['битый kind', registry([entry({ kind: 'agent' })])],
    ['inherited не boolean', registry([entry({ inherited: 'yes' })])],
    ['абсолютный путь', registry([entry({ path: `C:\\Users\\${marker}\\plugin.js` })])],
    ['выход за корень', registry([entry({ path: '$REPO/../outside/plugin.js' })])],
    ['дубликат id', registry([entry(), entry({ id: 'project.charts-qa.js', path: '$REPO/.opencode/plugins/copy.js' })])],
    ['обязательная запись без хеша', registry([entry({ inherited: true, sha256: null }), entry({ id: 'project.x.js', kind: 'plugin', inherited: false, path: '$REPO/.opencode/plugins/x.js', sha256: null })])],
  ];
  for (const [label, value] of invalid) {
    await writeRegistry(dir, value);
    await assert.rejects(loadExpected(dir), error => {
      assert.match(error.message, /^ENV_DOCTOR_[A-Z_]+$/, label);
      assert.ok(!error.message.includes(marker), `${label}: ошибка не должна раскрывать содержимое`);
      return true;
    }, label);
  }
  await fs.rm(path.join(dir, 'configs/global-extensions.json'));
  await assert.rejects(loadExpected(dir), error => /^ENV_DOCTOR_NOT_FOUND$/.test(error.message), 'отсутствующий реестр');
});

test('compareExtensions: пустые ожидания и пустой факт дают OK без списков', () => {
  const result = compareExtensions(registry([]), []);
  assert.equal(result.status, 'OK');
  assert.deepEqual(result.extra, []);
  assert.deepEqual(result.missing, []);
  assert.deepEqual(result.modified, []);
  assert.deepEqual(result.incomplete, []);
});

test('compareExtensions: полное совпадение обязательной и унаследованной записи даёт OK', () => {
  const expected = registry([
    entry(),
    entry({ id: 'codex.subagent-orchestrator', kind: 'skill', inherited: true, path: '$HOME/.codex/skills/subagent-orchestrator', sha256: hashB }),
    entry({ id: 'codex.system.imagegen', kind: 'skill', inherited: true, path: '$HOME/.codex/skills/.system/imagegen', sha256: hashC }),
  ]);
  const actual = [
    actualItem('project.charts-qa.js', hashA, false),
    actualItem('codex.subagent-orchestrator', hashB, true),
    actualItem('codex.system.imagegen', hashC, true),
  ];
  const result = compareExtensions(expected, actual);
  assert.equal(result.status, 'OK');
  assert.deepEqual(result.missing, []);
  assert.deepEqual(result.modified, []);
  assert.deepEqual(result.extra, []);
});

test('compareExtensions: EXTRA унаследованной записи получает путь скоупа и не даёт DRIFT', () => {
  const result = compareExtensions(registry([]), [
    actualItem('codex.playwright', hashA, true),
    actualItem('codex.system.skill-creator', hashB, true),
    actualItem('opencode.my-plugin.js', hashB, true),
  ]);
  assert.deepEqual(result.extra, [
    { id: 'codex.playwright', path: '$HOME/.codex/skills/playwright', inherited: true },
    { id: 'codex.system.skill-creator', path: '$HOME/.codex/skills/.system/skill-creator', inherited: true },
    { id: 'opencode.my-plugin.js', path: '$HOME/.config/opencode/plugins/my-plugin.js', inherited: true },
  ]);
  assert.equal(result.status, 'OK');
});

test('реестр проекта закрепляет LF и CRLF одного plugin, но отвергает изменение кода', async () => {
  const expected = await loadExpected(root);
  const plugin = expected.entries.find(item => item.id === 'project.charts-qa.js');
  const bytes = await fs.readFile(path.join(root, '.opencode/plugins/charts-qa.js'), 'utf8');
  const lf = bytes.replaceAll('\r\n', '\n');
  const hash = text => createHash('sha256').update(text).digest('hex');
  assert.equal(plugin.sha256, hash(lf));
  assert.equal(plugin.sha256Crlf, hash(lf.replaceAll('\n', '\r\n')));
  for (const variant of [lf, lf.replaceAll('\n', '\r\n')]) {
    assert.equal(compareExtensions(registry([plugin]), [actualItem(plugin.id, hash(variant), false)]).status, 'OK');
  }
  assert.equal(compareExtensions(registry([plugin]), [actualItem(plugin.id, hash(lf + '// mutation\n'), false)]).status, 'DRIFT');
});

test('sha256Crlf разрешён только как один явный hash проектного plugin', () => {
  const valid = entry({ sha256Crlf: hashB });
  assert.equal(compareExtensions(registry([valid]), [actualItem(valid.id, hashB, false)]).status, 'OK');
  for (const override of [{ sha256Crlf: null }, { sha256Crlf: 'bad' }, { sha256Crlf: hashA },
    { inherited: true }, { kind: 'skill' }, { path: '$HOME/.opencode/plugins/a.js' }]) {
    assert.throws(() => compareExtensions(registry([{ ...valid, ...override }]), []), /SCHEMA_INVALID/);
  }
});

test('compareExtensions: EXTRA не-унаследованной записи даёт DRIFT', () => {
  const result = compareExtensions(registry([]), [actualItem('project.unknown.js', hashA, false)]);
  assert.deepEqual(result.extra, [{ id: 'project.unknown.js', path: '$REPO/.opencode/plugins/unknown.js', inherited: false }]);
  assert.equal(result.status, 'DRIFT');
});

test('compareExtensions: MISSING обязательной записи даёт DRIFT, унаследованной — только список', () => {
  const expected = registry([
    entry(),
    entry({ id: 'codex.pdf', kind: 'skill', inherited: true, path: '$HOME/.codex/skills/pdf', sha256: hashB }),
  ]);
  const result = compareExtensions(expected, []);
  assert.deepEqual(result.missing, [
    { id: 'codex.pdf', path: '$HOME/.codex/skills/pdf', inherited: true },
    { id: 'project.charts-qa.js', path: '$REPO/.opencode/plugins/charts-qa.js', inherited: false },
  ]);
  assert.equal(result.status, 'DRIFT');

  const inheritedOnly = compareExtensions(registry([
    entry({ id: 'codex.pdf', kind: 'skill', inherited: true, path: '$HOME/.codex/skills/pdf', sha256: hashB }),
  ]), []);
  assert.equal(inheritedOnly.missing.length, 1);
  assert.equal(inheritedOnly.status, 'OK', 'унаследованное отсутствие не влияет на вердикт');
});

test('compareExtensions: MODIFIED фиксирует оба хеша; DRIFT только для обязательной записи', () => {
  const expected = registry([
    entry(),
    entry({ id: 'codex.qa-test-design', kind: 'skill', inherited: true, path: '$HOME/.codex/skills/qa-test-design', sha256: hashB }),
  ]);
  const result = compareExtensions(expected, [
    actualItem('project.charts-qa.js', hashC, false),
    actualItem('codex.qa-test-design', hashC, true),
  ]);
  assert.deepEqual(result.modified, [
    { id: 'codex.qa-test-design', path: '$HOME/.codex/skills/qa-test-design', inherited: true, expectedSha256: hashB, actualSha256: hashC },
    { id: 'project.charts-qa.js', path: '$REPO/.opencode/plugins/charts-qa.js', inherited: false, expectedSha256: hashA, actualSha256: hashC },
  ]);
  assert.equal(result.status, 'DRIFT');

  const inheritedOnly = compareExtensions(registry([
    entry({ id: 'codex.qa-test-design', kind: 'skill', inherited: true, path: '$HOME/.codex/skills/qa-test-design', sha256: hashB }),
  ]), [actualItem('codex.qa-test-design', hashC, true)]);
  assert.equal(inheritedOnly.modified.length, 1);
  assert.equal(inheritedOnly.status, 'OK', 'изменение унаследованной записи не влияет на вердикт');
});

test('compareExtensions: INCOMPLETE при отсутствии хеша или источника с обеих сторон', () => {
  const expected = registry([
    entry({ id: '@example-org/example-org-opencode-plugin', kind: 'plugin', inherited: true, path: '$HOME/.cache/opencode/node_modules/@example-org/example-org-opencode-plugin', sha256: null }),
    entry({ id: 'codex.orphan', kind: 'skill', inherited: true, path: null, sha256: hashB }),
  ]);
  const result = compareExtensions(expected, [
    actualItem('@example-org/example-org-opencode-plugin', null, true),
    actualItem('codex.orphan', hashB, true),
    actualItem('mystery.unknownscope', hashA, true),
  ]);
  assert.deepEqual(result.extra, [{ id: 'mystery.unknownscope', path: null, inherited: true }]);
  assert.deepEqual(result.incomplete, [
    { id: '@example-org/example-org-opencode-plugin', path: '$HOME/.cache/opencode/node_modules/@example-org/example-org-opencode-plugin', inherited: true, reason: 'HASH_UNAVAILABLE' },
    { id: 'codex.orphan', path: null, inherited: true, reason: 'SOURCE_UNKNOWN' },
    { id: 'mystery.unknownscope', path: null, inherited: true, reason: 'SOURCE_UNKNOWN' },
  ]);
  assert.equal(result.status, 'INCOMPLETE');
});

test('compareExtensions: DRIFT приоритетнее INCOMPLETE, null-хеш не считается совпадением', () => {
  const result = compareExtensions(registry([entry()]), [
    actualItem('project.charts-qa.js', null, false),
    actualItem('codex.broken', null, true),
  ]);
  assert.equal(result.incomplete.some(item => item.id === 'project.charts-qa.js' && item.reason === 'HASH_UNAVAILABLE'), true);
  assert.equal(result.status, 'DRIFT');
});

test('compareExtensions: дубликаты id в фактическом inventory дают INCOMPLETE без решения об изменении', () => {
  const expected = registry([
    entry({ id: 'codex.pdf', kind: 'skill', inherited: true, path: '$HOME/.codex/skills/pdf', sha256: hashB }),
  ]);
  const result = compareExtensions(expected, [
    actualItem('codex.pdf', hashB, true),
    actualItem('codex.pdf', hashC, true),
  ]);
  assert.equal(result.modified.length, 0, 'неоднозначный источник не может дать ни match, ни modified');
  assert.deepEqual(result.incomplete, [
    { id: 'codex.pdf', path: '$HOME/.codex/skills/pdf', inherited: true, reason: 'DUPLICATE_ID' },
  ]);
  assert.equal(result.status, 'INCOMPLETE');
});

test('compareExtensions: неканонические входы отвергаются без молчаливого OK', () => {
  const badActuals = [
    ['не массив', 'nope'],
    ['запись с лишним ключом', [actualItem('codex.pdf', hashA, true), { id: 'codex.x', sha256: hashA, inherited: true, extra: 1 }]],
    ['нет inherited', [{ id: 'codex.x', sha256: hashA }]],
    ['путь вместо хеша', [{ id: 'codex.x', sha256: '$HOME/x', inherited: true }]],
  ];
  for (const [label, actual] of badActuals) {
    assert.throws(() => compareExtensions(registry([]), actual), error => {
      assert.match(error.message, /^ENV_DOCTOR_SCHEMA_INVALID$/, label);
      return true;
    }, label);
  }
  assert.throws(() => compareExtensions({ contract: 'other' }, []), /ENV_DOCTOR_SCHEMA_INVALID/, 'неотвалидированный реестр');
});
