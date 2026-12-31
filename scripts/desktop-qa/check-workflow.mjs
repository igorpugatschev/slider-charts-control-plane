import {readFileSync} from 'node:fs';
import {fileURLToPath, pathToFileURL} from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = relative => readFileSync(path.join(root, relative), 'utf8');

const PHASE_COMMANDS = ['context-review', 'product-testing', 'release-regression', 'publication-review'];
const LIFECYCLE = [
  'CONTEXT_REVIEW',
  'TEST_BASIS_APPROVED',
  'PRODUCT_TESTING',
  'PRODUCT_VERDICT_READY',
  'RELEASE_REGRESSION',
  'REGRESSION_RESULT_READY',
  'USER_REVIEW',
  'PUBLICATION_APPROVED',
  'PUBLISHED_AND_READ_BACK'
];

// Проверка остаётся текстовой: она подтверждает согласованность prompt, документа и кода,
// а не работоспособность продукта. Это не заменяет валидатор состояния и не даёт вердикт.
export function checkWorkflow(readFile = read) {
  const prompt = readFile('agents/slider-diagram-autotests/prompts/desktop-qa-task-loop.md');
  const guide = readFile('docs/slider-diagram-autotests/desktop-task-runner.md');
  const state = readFile('scripts/desktop-qa/validate-state.mjs');
  const stateV3 = readFile('scripts/desktop-qa/state-v3.mjs');
  const issues = [];

  for (const mode of ['context-review', 'testing', 'retest']) {
    if (!prompt.includes('`' + mode + '`') || !state.includes("'" + mode + "'")) issues.push(`Нет режима ${mode}`);
  }
  for (const command of ['validate-state.mjs', 'run-tests.mjs']) {
    if (!prompt.includes(command) || !guide.includes(command)) issues.push(`Нет команды ${command}`);
  }
  for (const term of ['--summary', 'source_id', 'sha256']) {
    if (!prompt.includes(term) || !state.includes(term)) issues.push(`Нет контракта ${term}`);
  }
  if (!prompt.includes('один владелец сеанса Р-7')) issues.push('Не задан один владелец GUI-сеанса');

  for (const command of PHASE_COMMANDS) {
    if (!prompt.includes('`' + command + '`')) issues.push(`Нет команды фазы ${command}`);
    if (!guide.includes(command)) issues.push(`Нет описания фазы ${command} в desktop-task-runner.md`);
  }
  for (const phase of LIFECYCLE) {
    if (!stateV3.includes(`'${phase}'`)) issues.push(`Нет фазы жизненного цикла ${phase}`);
    if (!prompt.includes(phase)) issues.push(`Нет фазы ${phase} в prompt`);
  }
  if (!stateV3.includes('state-v3') && !stateV3.includes('STATE_V3_CONTRACT')) issues.push('Нет контракта state v3');
  if (!prompt.includes('не запускает следующую')) issues.push('Не задан запрет автозапуска следующей фазы');
  if (!stateV3.includes('REGRESSION_OWNS_VERDICT')) issues.push('Регрессия не отделена от вердикта продукта');
  if (!stateV3.includes('PUBLICATION_WITHOUT_READ_BACK')) issues.push('Публикация без read-back не отклоняется');
  return issues;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const issues = checkWorkflow();
  console.log(issues.length ? issues.join('\n') : 'Цикл desktop-задачи согласован');
  if (issues.length) process.exitCode = 1;
}
