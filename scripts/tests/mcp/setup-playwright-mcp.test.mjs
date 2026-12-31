import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { effectiveBrowsersPath, ensureCaseInsensitiveBrowsers, repoBrowsersPath } from '../../playwright-mcp-runtime.mjs';

function fsutil(args) {
  return spawnSync('fsutil', args, { encoding: 'utf8' });
}

test('launcher предпочитает repo-local каталог браузеров, если он есть', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pw-path-'));
  try {
    const fallback = effectiveBrowsersPath(root);
    assert.notEqual(fallback, repoBrowsersPath(root));
    fs.mkdirSync(repoBrowsersPath(root), { recursive: true });
    assert.equal(effectiveBrowsersPath(root), repoBrowsersPath(root));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('кэш браузеров на Windows не остаётся case-sensitive', t => {
  if (process.platform !== 'win32') { t.skip('только Windows: флаг case sensitivity'); return; }
  if (fsutil(['file', 'queryCaseSensitiveInfo', os.tmpdir()]).status !== 0) { t.skip('fsutil недоступен'); return; }
  // Фикстура внутри репозитория: включить case sensitivity можно только в
  // каталоге, у которого родитель уже case-sensitive.
  const repoRoot = path.resolve(import.meta.dirname, '../../..');
  const reports = path.join(repoRoot, '.reports');
  fs.mkdirSync(reports, { recursive: true });
  const root = fs.mkdtempSync(path.join(reports, 'pw-case-'));
  try {
    const browsers = repoBrowsersPath(root);
    fs.mkdirSync(path.join(browsers, 'chromium-1247', 'chrome-win64'), { recursive: true });
    fsutil(['file', 'setCaseSensitiveInfo', browsers, 'enable']);
    const before = fsutil(['file', 'queryCaseSensitiveInfo', browsers]).stdout;
    if (!/is enabled/i.test(before)) { t.skip('в этой файловой системе нельзя включить case sensitivity для фикстуры'); return; }
    const result = ensureCaseInsensitiveBrowsers(root);
    assert.equal(result.ok, true, result.message);
    const after = fsutil(['file', 'queryCaseSensitiveInfo', path.join(browsers, 'chromium-1247', 'chrome-win64')]).stdout;
    assert.match(after, /is disabled/i);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
