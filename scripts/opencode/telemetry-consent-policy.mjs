// Политика согласия на пользовательскую телеметрию (Windows и все платформы).
//
// Согласие — это явная запись `enabled: true`, сделанная человеком через
// `scripts/agent-telemetry/cli.mjs enable`. Загружаемый код (plugin, observer,
// storage-policy, outbox) не имеет права переключать это состояние: ни включать
// сбор при загрузке, ни отключать его молча. Иначе обновление репозитория или
// сторонний writer меняет политику без решения владельца.
//
// Модуль намеренно чистый: он не читает домашний каталог и не влияет на runtime.
import { readFile } from 'node:fs/promises';
import path from 'node:path';

export const LOADED_MODULES = Object.freeze([
  '.opencode/plugins/charts-qa.js',
  'scripts/opencode/plugin-compat.mjs',
  'scripts/agent-telemetry/observer.mjs',
  'scripts/agent-telemetry/telemetry.mjs',
  'scripts/agent-telemetry/outbox.mjs',
  'scripts/agent-telemetry/storage-policy.mjs',
]);

// Только вызовы с литеральным значением: `export function setEnabled(enabled, …)`
// определением не считается.
const CONSENT_MUTATION = /\bsetEnabled\s*\(\s*(?:true|false)\b/;

export function findConsentViolations(entries) {
  const violations = [];
  for (const entry of entries) {
    if (!LOADED_MODULES.includes(entry.path)) continue;
    if (!CONSENT_MUTATION.test(entry.text)) continue;
    violations.push({ path: entry.path, rule: 'CONSENT_MUTATION_IN_LOADED_CODE' });
  }
  return violations;
}

export async function inspectLoadedModules(root) {
  const entries = [];
  for (const file of LOADED_MODULES) {
    entries.push({ path: file, text: await readFile(path.join(root, file), 'utf8') });
  }
  return entries;
}
