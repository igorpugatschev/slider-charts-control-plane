import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import {
  LOADED_MODULES,
  findConsentViolations,
  inspectLoadedModules,
} from '../../opencode/telemetry-consent-policy.mjs';
import { readConfig } from '../../agent-telemetry/storage-policy.mjs';

const ROOT = path.resolve(import.meta.dirname, '../../..');

test('загружаемый код не переключает согласие на телеметрию', async () => {
  const violations = findConsentViolations(await inspectLoadedModules(ROOT));
  assert.deepEqual(violations, []);
});

test('согласие включает только явная запись enabled:true, по умолчанию выключено', () => {
  // macOS tmpdir может содержать системный /var -> /private/var.
  // Канонизируем только тестовый корень, production symlink guard сохраняется.
  const home = mkdtempSync(path.join(realpathSync(os.tmpdir()), 'telemetry-consent-'));
  try {
    assert.equal(readConfig(home).enabled, false);
    writeFileSync(path.join(home, 'config.json'), '{"schema_version":1,"enabled":true}');
    assert.equal(readConfig(home).enabled, true);
    writeFileSync(path.join(home, 'config.json'), '{"schema_version":1,"enabled":false}');
    assert.equal(readConfig(home).enabled, false);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('mutation control: автовключение в загружаемом коде обнаруживается', () => {
  const injected = LOADED_MODULES.map(file => ({
    path: file,
    text: file === 'scripts/agent-telemetry/observer.mjs'
      ? 'setEnabled(true, home);\nexport const observer = 1;\n'
      : 'export const value = 1;\n',
  }));
  assert.deepEqual(findConsentViolations(injected), [
    { path: 'scripts/agent-telemetry/observer.mjs', rule: 'CONSENT_MUTATION_IN_LOADED_CODE' },
  ]);
});

test('канонический тестовый tmp не отменяет запрет symlink-предка telemetry home', () => {
  const dir = mkdtempSync(path.join(realpathSync(os.tmpdir()), 'telemetry-symlink-'));
  try {
    const target = path.join(dir, 'target');
    mkdirSync(target);
    symlinkSync(target, path.join(dir, 'link'), process.platform === 'win32' ? 'junction' : 'dir');
    assert.throws(() => readConfig(path.join(dir, 'link/home')), error => error.code === 'HOME_ANCESTOR_IS_SYMLINK');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('mutation control: автовыключение тоже нарушает политику', () => {
  assert.deepEqual(findConsentViolations([{ path: '.opencode/plugins/charts-qa.js', text: 'setEnabled(false);' }]), [
    { path: '.opencode/plugins/charts-qa.js', rule: 'CONSENT_MUTATION_IN_LOADED_CODE' },
  ]);
});

test('определение функции setEnabled не считается нарушением', () => {
  assert.deepEqual(findConsentViolations([{
    path: 'scripts/agent-telemetry/telemetry.mjs',
    text: 'export function setEnabled(enabled, home = telemetryHome()) { return enabled; }',
  }]), []);
});
