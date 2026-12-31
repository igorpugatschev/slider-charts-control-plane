import { createHash, randomUUID } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, mkdirSync, realpathSync, openSync, closeSync, unlinkSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { comparePayload } from './compare-payload.mjs';

const digest = file => createHash('sha256').update(readFileSync(file)).digest('hex');
const assert = (ok, message) => { if (!ok) throw new Error(message); };
const controlRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

// План содержит только пути и идентификаторы проверок, не команды и не ключи.
export function prepare(plan, listOnly = false) {
  assert(/^[a-zA-Z0-9_-]+$/.test(plan.task_id ?? ''), 'Нужен безопасный идентификатор задачи');
  const root = realpathSync(plan.framework);
  assert(Array.isArray(plan.tests) && plan.tests.length > 0, 'Нужен непустой список тестов');
  const tests = [...new Set(plan.tests)].map(test => {
    assert(typeof test === 'string' && /^tests\/r7-desktop\/[\w/-]+\.spec\.ts$/.test(test), 'Разрешены только файлы tests/r7-desktop/*.spec.ts');
    const absolute = realpathSync(path.join(root, test));
    const relative = path.relative(root, absolute);
    assert(!relative.startsWith('..') && !path.isAbsolute(relative), 'Тест находится вне фреймворка');
    // Playwright принимает регулярные выражения, поэтому экранируем имя файла.
    return test.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$';
  });
  const cli = path.join(root, 'node_modules/@playwright/test/cli.js');
  assert(existsSync(cli), 'Во фреймворке не установлен Playwright');
  return {root, command:process.execPath, args:[cli, 'test', ...tests,
    '--project=r7-desktop', '--workers=1', '--retries=0', '--reporter=list,json',
    ...(listOnly ? ['--list'] : [])]};
}

export function summarize(report) {
  const result = {passed:0, failed:0, expected_failure:0, skipped:0, total:0};
  function visit(suite) {
    for (const spec of suite.specs ?? []) for (const test of spec.tests ?? []) {
      result.total++;
      if (test.status === 'skipped') result.skipped++;
      else if (test.status === 'expected' && test.expectedStatus === 'failed') result.expected_failure++;
      else if (test.status === 'expected' && test.expectedStatus === 'passed') result.passed++;
      else result.failed++;
    }
    for (const child of suite.suites ?? []) visit(child);
  }
  visit(report);
  return result;
}

function git(root, ...args) {
  const result = spawnSync('git', ['-c', `safe.directory=${root.replaceAll('\\','/')}`, '-C', root, ...args], {encoding:'utf8'});
  assert(result.status === 0, 'Не удалось проверить состояние Git фреймворка');
  return result.stdout.trim();
}

function processes() {
  assert(process.platform === 'win32', 'GUI-проверка предназначена для Windows');
  const result = spawnSync('pwsh', ['-NoProfile', '-Command',
    "$ErrorActionPreference='Stop'; @(Get-Process -Name editors,DesktopEditors -ErrorAction SilentlyContinue | Select-Object Id,@{n='started_at';e={$_.StartTime.ToUniversalTime().ToString('o')}}) | ConvertTo-Json -Compress"], {encoding:'utf8'});
  assert(result.status === 0, 'Не удалось проверить процессы Р-7');
  const value = JSON.parse(result.stdout.trim() || '[]');
  return Array.isArray(value) ? value : [value];
}

export function run(plan, {listOnly = false} = {}) {
  const prepared = prepare(plan, listOnly);
  const directory = path.join(controlRoot, '.reports/desktop-qa', plan.task_id, randomUUID());
  mkdirSync(directory, {recursive:true});
  const reportPath = path.join(directory, 'playwright.json');
  const receiptPath = path.join(directory, 'run.json');
  const receipt = {schema_version:1, task_id:plan.task_id, started_at:new Date().toISOString(),
    mode:listOnly ? 'list' : 'testing', tests:plan.tests, workers:1, retries:0,
    product_verdict:null, review_required:true, runtime_identity:'NOT_VERIFIED'};
  const lockPath = path.join(controlRoot, '.reports/desktop-qa/runner.lock');
  let lock;
  try {
    lock = openSync(lockPath, 'wx');
    writeFileSync(lock, JSON.stringify({pid:process.pid, receipt:receiptPath}));
    receipt.tests_revision = git(prepared.root, 'rev-parse', 'HEAD');
    if (!listOnly) {
      assert(git(prepared.root, 'branch', '--show-current') === 'main', 'Тесты должны находиться в main');
      assert(!git(prepared.root, 'status', '--porcelain'), 'Перед GUI-прогоном зафиксируйте изменения фреймворка');
      assert(/^[a-f0-9]{64}$/i.test(plan.package_sha256 ?? ''), 'Нужен ожидаемый SHA-256 пакета');
      receipt.package_sha256 = digest(plan.package);
      assert(receipt.package_sha256 === plan.package_sha256.toLowerCase(), 'Хэш пакета отличается от плана');
      const hasExpected = Boolean(plan.expected_root);
      const hasInstalled = Boolean(plan.installed_root);
      assert(hasExpected === hasInstalled, 'Для сравнения нужны оба каталога плагина');
      if (hasExpected) {
        assert(realpathSync(plan.expected_root) !== realpathSync(plan.installed_root), 'Сравнивать каталог с самим собой нельзя');
        receipt.payload = comparePayload(plan.expected_root, plan.installed_root);
        assert(receipt.payload.matched, 'Установленные файлы отличаются от извлечённого пакета');
      } else {
        receipt.payload = {status:'not-compared', reason:'Для EXE-пакета не получен извлечённый каталог'};
        receipt.runtime_identity = 'INSTALLATION_USER_CONFIRMED';
      }
      receipt.processes_before = processes();
      assert(receipt.processes_before.length === 0, 'Р-7 уже открыт: пользовательские процессы не закрываются');
    }
    const result = spawnSync(prepared.command, prepared.args, {cwd:prepared.root, stdio:'inherit',
      env:{...process.env, SLIDER_R7_RUNNER_ENABLED:listOnly ? 'false' : 'true',
        PLAYWRIGHT_JSON_OUTPUT_NAME:reportPath}});
    receipt.exit_code = result.status;
    assert(!result.error && !result.signal, 'Запуск тестов прерван или недоступен');
    assert(existsSync(reportPath), 'Playwright не сохранил отчёт');
    const summary = summarize(JSON.parse(readFileSync(reportPath, 'utf8')));
    if (listOnly) receipt.discovered_tests = summary.total;
    else receipt.results = summary;
    receipt.report = {path:reportPath, sha256:digest(reportPath)};
    assert(summary.total > 0, 'Не найдено ни одного теста');
    if (!listOnly) {
      receipt.processes_after = processes();
      receipt.cleanup = receipt.processes_after.length === 0 ? 'no-r7-processes' : 'processes-remain';
      assert(receipt.processes_after.length === 0, 'После прогона остались процессы Р-7; автоматическое завершение неизвестных PID запрещено');
    }
    receipt.execution_status = result.status === 0 ? 'completed' : 'tests-failed';
    return {exitCode:result.status === 0 ? 0 : 1, receiptPath};
  } catch (error) {
    receipt.execution_status = 'blocked';
    receipt.reason = error.message;
    return {exitCode:1, receiptPath};
  } finally {
    receipt.finished_at = new Date().toISOString();
    writeFileSync(receiptPath, JSON.stringify(receipt,null,2) + '\n');
    if (lock !== undefined) { closeSync(lock); unlinkSync(lockPath); }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    const result = run(JSON.parse(readFileSync(process.argv[2], 'utf8')), {listOnly:process.argv.includes('--list')});
    console.log(JSON.stringify(result));
    process.exitCode = result.exitCode;
  } catch (error) { console.error(error.message); process.exitCode=1; }
}
