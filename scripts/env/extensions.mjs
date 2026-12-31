// EU5: реестр ожидаемых глобальных расширений и контроль расхождений.
// loadExpected читает только configs/global-extensions.json через bounded I/O
// (safety.mjs); compareExtensions — чистая функция без чтения домашнего каталога.
// Формат фактического inventory совпадает с probes.mjs (skills.global +
// plugins.global): { id, sha256, inherited }. Пути скоупов нужны только для
// человекочитаемого вывода EXTRA и повторяют структуру probes, без обращений
// к файловой системе.
import path from 'node:path';
import { readJson, fail } from './safety.mjs';

const idPattern = /^(?:@[a-z0-9_.-]+\/)?[a-z0-9_.-]{1,100}$/i;
const hashPattern = /^[a-f0-9]{64}$/;
const pathPattern = /^\$(?:REPO|HOME)(?:\/[a-zA-Z0-9_@.-]+)+$/;
const scopes = {
  codex: '$HOME/.codex/skills',
  agents: '$HOME/.agents/skills',
  opencode: '$HOME/.config/opencode/skills',
  'opencode-legacy': '$HOME/.config/opencode/plugin',
  project: '$REPO/.opencode/plugins',
};
const codeFile = /\.(?:js|mjs|cjs|ts)$/;
const unscopedPackageId = /^[a-z0-9_-]+$/i;
const scopedPackageId = /^@[a-z0-9_.-]+\/[a-z0-9_.-]+$/i;

function portablePath(value) {
  if (typeof value !== 'string' || !pathPattern.test(value)) return false;
  return value.split('/').slice(1).every(segment => segment !== '.' && segment !== '..');
}

function validateEntry(entry) {
  if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) fail('SCHEMA_INVALID');
  const keys = Object.keys(entry);
  for (const key of ['id', 'kind', 'inherited', 'path', 'sha256']) if (!keys.includes(key)) fail('SCHEMA_INVALID');
  if (!keys.every(key => ['note', 'sha256Crlf', 'id', 'kind', 'inherited', 'path', 'sha256'].includes(key))) fail('SCHEMA_INVALID');
  if (!idPattern.test(entry.id)) fail('SCHEMA_INVALID');
  if (!['skill', 'plugin'].includes(entry.kind)) fail('SCHEMA_INVALID');
  if (typeof entry.inherited !== 'boolean') fail('SCHEMA_INVALID');
  if (entry.path !== null && !portablePath(entry.path)) fail('SCHEMA_INVALID');
  if (entry.sha256 !== null && !hashPattern.test(entry.sha256)) fail('SCHEMA_INVALID');
  // Обязательная запись (inherited: false) влияет на вердикт и обязана быть
  // закреплена: без хеша или источника её нельзя проверить, и молчаливый OK
  // скрыл бы это. Унаследованная запись может остаться незакреплённой — тогда
  // compareExtensions вернёт INCOMPLETE, а не ложное совпадение.
  if (!entry.inherited && (entry.sha256 === null || entry.path === null)) fail('SCHEMA_INVALID');
  // Только два заранее закреплённых побайтовых варианта проектного plugin.
  // Никакой нормализации фактического содержимого или wildcard-хешей.
  if (Object.hasOwn(entry, 'sha256Crlf') && (
    entry.kind !== 'plugin' || entry.inherited || !entry.path?.startsWith('$REPO/') ||
    entry.sha256 === null || !hashPattern.test(entry.sha256Crlf ?? '') || entry.sha256Crlf === entry.sha256
  )) fail('SCHEMA_INVALID');
  if (entry.note !== undefined && (typeof entry.note !== 'string' || entry.note.length > 240 || /[\x00-\x1f]/.test(entry.note))) fail('SCHEMA_INVALID');
}

function validateRegistryShape(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) fail('SCHEMA_INVALID');
  const keys = Object.keys(value);
  if (keys.length !== 3 || !keys.every(key => ['contract', 'schemaVersion', 'entries'].includes(key))) fail('SCHEMA_INVALID');
  if (value.contract !== 'global-extensions-registry-v1' || value.schemaVersion !== 1) fail('SCHEMA_INVALID');
  if (!Array.isArray(value.entries) || value.entries.length > 4000) fail('SCHEMA_INVALID');
  for (const entry of value.entries) validateEntry(entry);
  if (new Set(value.entries.map(entry => entry.id)).size !== value.entries.length) fail('SCHEMA_INVALID');
  return { contract: value.contract, schemaVersion: value.schemaVersion,
    entries: [...value.entries].sort((a, b) => a.id.localeCompare(b.id)) };
}

// Читает и валидирует ожидаемый реестр. Ошибки типизированы ENV_DOCTOR_* и не
// раскрывают содержимое реестра.
export async function loadExpected(root) {
  try {
    return validateRegistryShape(await readJson(path.join(root, 'configs/global-extensions.json')));
  } catch (error) {
    if (/^ENV_DOCTOR_[A-Z_]+$/.test(error?.message ?? '')) throw error;
    fail(error?.code === 'ENOENT' ? 'NOT_FOUND' : 'READ_FAILED');
  }
}

// Выводит путь по id фактической записи по структуре скоупов probes.mjs.
// Чистая функция: обращений к файловой системе нет.
function derivedPath(id) {
  const scope = id.split('.')[0];
  if (Object.hasOwn(scopes, scope)) {
    let rest = id.slice(scope.length + 1);
    if (!rest) return null;
    if (/^system\./.test(rest)) rest = `.system/${rest.slice('system.'.length)}`;
    const base = scope === 'opencode' && codeFile.test(rest) ? '$HOME/.config/opencode/plugins'
      : scope === 'project' && !codeFile.test(rest) ? '$REPO/.agents/skills'
      : scopes[scope];
    return `${base}/${rest}`;
  }
  if (unscopedPackageId.test(id) || scopedPackageId.test(id)) return `$HOME/.cache/opencode/node_modules/${id}`;
  return null;
}

function validateActual(actual) {
  if (!Array.isArray(actual) || actual.length > 8000) fail('SCHEMA_INVALID');
  for (const item of actual) {
    if (item === null || typeof item !== 'object' || Array.isArray(item)) fail('SCHEMA_INVALID');
    const keys = Object.keys(item);
    if (keys.length !== 3 || !['id', 'sha256', 'inherited'].every(key => keys.includes(key))) fail('SCHEMA_INVALID');
    if (!idPattern.test(item.id)) fail('SCHEMA_INVALID');
    if (item.sha256 !== null && !hashPattern.test(item.sha256)) fail('SCHEMA_INVALID');
    if (typeof item.inherited !== 'boolean') fail('SCHEMA_INVALID');
  }
}

// Сравнивает ожидаемый реестр с фактическим inventory. Статусы:
// - DRIFT — любое расхождение по обязательной (не унаследованной) записи,
//   включая невозможность её проверить; прецедент над INCOMPLETE (как в
//   contract.mjs compareSnapshots);
// - INCOMPLETE — у ожидаемой или фактической записи нет хеша или источника;
// - OK — расхождения возможны только по унаследованным записям: они не
//   влияют на вердикт QA, но перечисляются явно (plan EU5: их изменения
//   фиксируются в PROJECT_STATUS.md платформенной секцией).
export function compareExtensions(expected, actual) {
  const registry = validateRegistryShape(expected);
  validateActual(actual);
  const result = { status: 'OK', extra: [], missing: [], modified: [], incomplete: [] };
  const incomplete = (id, itemPath, inherited, reason) => result.incomplete.push({ id, path: itemPath, inherited, reason });
  const byId = new Map();
  for (const item of [...actual].sort((a, b) => a.id.localeCompare(b.id))) {
    if (!byId.has(item.id)) byId.set(item.id, []);
    byId.get(item.id).push(item);
  }
  for (const entry of registry.entries) {
    const found = byId.get(entry.id);
    if (found === undefined) {
      result.missing.push({ id: entry.id, path: entry.path, inherited: entry.inherited });
      if (entry.path === null) incomplete(entry.id, null, entry.inherited, 'SOURCE_UNKNOWN');
      continue;
    }
    if (found.length > 1) { incomplete(entry.id, entry.path, entry.inherited, 'DUPLICATE_ID'); continue; }
    const item = found[0];
    if (entry.path === null) incomplete(entry.id, null, entry.inherited, 'SOURCE_UNKNOWN');
    if (entry.sha256 === null || item.sha256 === null) incomplete(entry.id, entry.path, entry.inherited, 'HASH_UNAVAILABLE');
    else if (entry.sha256 !== item.sha256 && entry.sha256Crlf !== item.sha256) result.modified.push({
      id: entry.id, path: entry.path, inherited: entry.inherited,
      expectedSha256: entry.sha256, actualSha256: item.sha256,
    });
  }
  const expectedIds = new Set(registry.entries.map(entry => entry.id));
  for (const [id, found] of byId) {
    if (expectedIds.has(id)) continue;
    const item = found[0];
    const derived = derivedPath(id);
    result.extra.push({ id, path: derived, inherited: item.inherited });
    if (found.length > 1) incomplete(id, derived, item.inherited, 'DUPLICATE_ID');
    if (derived === null) incomplete(id, null, item.inherited, 'SOURCE_UNKNOWN');
    if (item.sha256 === null) incomplete(id, derived, item.inherited, 'HASH_UNAVAILABLE');
  }
  result.extra.sort((a, b) => a.id.localeCompare(b.id));
  result.missing.sort((a, b) => a.id.localeCompare(b.id));
  result.modified.sort((a, b) => a.id.localeCompare(b.id));
  result.incomplete.sort((a, b) => a.id.localeCompare(b.id) || a.reason.localeCompare(b.reason));
  const drift = ['extra', 'missing', 'modified', 'incomplete'].some(list => result[list].some(item => !item.inherited));
  result.status = drift ? 'DRIFT' : result.incomplete.length ? 'INCOMPLETE' : 'OK';
  return result;
}
