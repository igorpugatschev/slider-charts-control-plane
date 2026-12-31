# Feature Audit Loop Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Внедрить регулярный ручной и событийный feature audit loop для развития Slider Diagram autotests, сохранив `charts-autotests` чистым проектом автотестов без agent-facing prompts и настроек.

**Architecture:** Все правила управления, prompts, runbook-и, статусы и отчеты живут в `C:\work\slider\CodexCLI`. Репозиторий `C:\work\slider\charts-autotests` остается team-facing deliverable: в него попадают только тесты, fixtures, CI и нейтральная документация фреймворка, если это нужно по итогам loop.

**Tech Stack:** Markdown для operator docs и prompts, CSV для канонического control-plane трекера, Node.js script в `CodexCLI/scripts/charts-autotests` для валидации трекера, PowerShell/git/npm для проверок.

---

## File Structure

Изменения выполняются только в `C:\work\slider\CodexCLI`.

- Create: `agents/slider-diagram-autotests/feature-audit-loop.md`
  - Agent-facing runbook: ручной запуск, событийный запуск, статусы, stop condition, правила записи дефектов.
- Create: `agents/slider-diagram-autotests/prompts/feature-audit-loop.md`
  - Reusable prompt для ручного запуска loop пользователем.
- Modify: `agents/slider-diagram-autotests/README.md`
  - Добавить ссылку на loop и правило auto-trigger при failed tests/bugs/drift.
- Create: `docs/slider-diagram-autotests/feature-audit-process.md`
  - Human-facing описание регулярного процесса: зачем нужен, где живут артефакты, как работает ручной и событийный режим.
- Create: `docs/slider-diagram-autotests/feature-audit-status.csv`
  - Единый control-plane трекер фич, user stories, сценариев, статусов, дефектов и ретестов.
- Create: `docs/slider-diagram-autotests/reports/README.md`
  - Правила хранения отчетов agent audit loop.
- Create: `docs/slider-diagram-autotests/reports/.gitkeep`
  - Сохраняет каталог отчетов в git.
- Modify: `docs/slider-diagram-autotests/qa-process.md`
  - Добавить feature audit loop как регулярный процесс вокруг существующих quality gates.
- Modify: `docs/slider-diagram-autotests/workspace-map.md`
  - Зафиксировать, что prompts и agent settings не добавляются в `charts-autotests`.
- Create: `scripts/charts-autotests/validate-feature-audit-status.js`
  - Локальный валидатор CSV-трекера в `CodexCLI`, без чтения секретов и без записи в product repos.
- Modify: `README.md` или ближайший существующий index-файл `CodexCLI`, если он есть
  - Добавить ссылку на процесс только если в корне уже есть навигационный README. Если такого README нет, пропустить этот пункт.

Файлы, которые не должны изменяться в рамках внедрения процесса:

- `C:\work\slider\charts-autotests\**`
- `C:\work\slider\slider-charts-core\**`
- `C:\work\slider\slider-charts-ms-office\**`

---

### Task 1: Создать agent-facing runbook feature audit loop

**Files:**
- Create: `C:\work\slider\CodexCLI\agents\slider-diagram-autotests\feature-audit-loop.md`
- Modify: `C:\work\slider\CodexCLI\agents\slider-diagram-autotests\README.md`

- [ ] **Step 1: Создать runbook**

Создать файл `agents/slider-diagram-autotests/feature-audit-loop.md` с такой структурой:

```markdown
# Feature audit loop Slider Diagram autotests

## Назначение

Feature audit loop - регулярный agent/operator процесс для развития проекта
автотестов Slider Diagram. Процесс хранится в `CodexCLI` и управляет работой с
`charts-autotests`, но не добавляет в `charts-autotests` prompts, agent settings
или внутренние Codex-инструкции.

## Границы

- `C:\work\slider\CodexCLI` - control-plane: prompts, runbook-и,
  трекеры, отчеты и правила работы агента.
- `C:\work\slider\charts-autotests` - чистый проект автотестов для
  команды: тесты, fixtures, CI, README и нейтральная документация фреймворка.
- `C:\work\slider\slider-charts-core` и
  `C:\work\slider\slider-charts-ms-office` - только read-only/update-only
  source feed.

## Режимы запуска

### Ручной режим

Запускается по запросу пользователя: "запусти feature audit loop",
"проверь user stories", "разбери фэйлы", "обнови audit status".

### Событийный режим

Включается автоматически при обнаружении:

- failed Playwright/npm сценария;
- flaky сценария;
- contract drift между тестами и product source;
- WebView2/Office bridge mismatch;
- UX или logical mismatch;
- непонятного expected behavior;
- дефекта, который нельзя исправлять в product source repos.

## Обязательный цикл

1. Проверить git status в `CodexCLI` и `charts-autotests`.
2. Не читать `.env`, `.env.local`, secret/key/token-файлы.
3. Классифицировать событие или выбранную фичу.
4. Записать или обновить строку в
   `docs/slider-diagram-autotests/feature-audit-status.csv`.
5. Определить expected behavior по коду, существующим docs и здравой
   продуктовой логике. Если источники конфликтуют, отметить конфликт в notes.
6. Исправлять только разрешенную область:
   - можно: `charts-autotests` tests, fixtures, helpers, CI, нейтральные docs;
   - можно: `CodexCLI` control-plane docs, prompts, reports;
   - нельзя: product source repos `slider-charts-*`.
7. Запустить релевантные проверки.
8. Обновить статус, evidence и next action.
9. Сформировать отчет в `docs/slider-diagram-autotests/reports/`, если цикл
   был нетривиальным или пользователь запросил отчет.

## Статусы

- `discovered` - фича или сценарий обнаружены, но еще не специфицированы.
- `specified` - user story и expected behavior описаны.
- `needs-test` - нужен тест или расширение покрытия.
- `covered` - есть автоматизированное покрытие.
- `failed` - сценарий воспроизводимо падает.
- `flaky` - падение нестабильно и требует отдельной стабилизации.
- `fixing` - идет допустимый фикс в `charts-autotests` или `CodexCLI`.
- `retest` - фикс готов, нужен повторный прогон.
- `passed` - проверка прошла.
- `blocked` - продолжение невозможно без внешнего решения.
- `documented-defect` - дефект зафиксирован, вероятно требует product fix, но
  product source repo не изменяется.

## Stop condition

Цикл можно завершить, когда каждая затронутая строка трекера имеет один из
статусов:

- `passed`;
- `blocked` с понятным blocker и next action;
- `documented-defect` с expected, actual, evidence и affected source.
```

- [ ] **Step 2: Обновить README agent layer**

В `agents/slider-diagram-autotests/README.md` добавить раздел после "Правило старта задачи":

```markdown
## Feature audit loop

Для регулярного аудита фич, user stories, failed tests, flaky scenarios,
contract drift и UX/logical mismatch используется
[`feature-audit-loop.md`](feature-audit-loop.md).

Loop запускается вручную по запросу пользователя или событийно, если во время
любой задачи обнаружены баги, падения тестов, drift контрактов или неясное
expected behavior. Все agent-facing prompts, статусы и отчеты хранятся в
`CodexCLI`; в `charts-autotests` попадают только обычные артефакты проекта
автотестов.
```

- [ ] **Step 3: Проверить текст**

Run:

```powershell
git diff -- agents/slider-diagram-autotests/feature-audit-loop.md agents/slider-diagram-autotests/README.md
```

Expected:

- runbook создан в `CodexCLI`;
- README ссылается на runbook;
- нет изменений в `charts-autotests`.

- [ ] **Step 4: Commit**

```powershell
git status --short --branch
git add agents/slider-diagram-autotests/feature-audit-loop.md agents/slider-diagram-autotests/README.md
git commit -m "agents: описать feature audit loop"
```

Expected: commit created on `main-charts`.

---

### Task 2: Создать reusable prompt для ручного запуска

**Files:**
- Create: `C:\work\slider\CodexCLI\agents\slider-diagram-autotests\prompts\feature-audit-loop.md`

- [ ] **Step 1: Создать каталог prompts**

```powershell
New-Item -ItemType Directory -Force -Path agents/slider-diagram-autotests/prompts
```

Expected: каталог существует.

- [ ] **Step 2: Создать prompt**

Создать файл `agents/slider-diagram-autotests/prompts/feature-audit-loop.md`:

```markdown
# Prompt: feature audit loop

Используй `agents/slider-diagram-autotests/feature-audit-loop.md`.

Цель: провести feature audit loop для Slider Diagram autotests.

Обязательные границы:

- Все agent-facing артефакты, статусы и отчеты вести в `CodexCLI`.
- Не добавлять prompts, agent settings и внутренние Codex-инструкции в
  `charts-autotests`.
- `charts-autotests` менять только как чистый проект автотестов: tests,
  fixtures, helpers, CI, README и нейтральные docs.
- `slider-charts-core` и `slider-charts-ms-office` читать только как source
  feed; не изменять product source.
- Не читать `.env`, `.env.local`, token/key/secret-файлы.

Шаги:

1. Определи режим запуска: ручной полный audit, частичный audit или событийная
   обработка фэйла.
2. Проверь git status в `CodexCLI` и `charts-autotests`.
3. Обнови `docs/slider-diagram-autotests/feature-audit-status.csv`.
4. Если нужен отчет, создай Markdown-файл в
   `docs/slider-diagram-autotests/reports/`.
5. Если нужен фикс, внеси его только в разрешенную область.
6. Запусти релевантные проверки.
7. Обнови статус, evidence и next action.
8. Кратко сообщи итог пользователю.
```

- [ ] **Step 3: Проверить diff**

Run:

```powershell
git diff -- agents/slider-diagram-autotests/prompts/feature-audit-loop.md
```

Expected: prompt находится только в `CodexCLI`.

- [ ] **Step 4: Commit**

```powershell
git add agents/slider-diagram-autotests/prompts/feature-audit-loop.md
git commit -m "agents: добавить prompt feature audit loop"
```

Expected: commit created on `main-charts`.

---

### Task 3: Описать human-facing процесс в docs

**Files:**
- Create: `C:\work\slider\CodexCLI\docs\slider-diagram-autotests\feature-audit-process.md`
- Modify: `C:\work\slider\CodexCLI\docs\slider-diagram-autotests\qa-process.md`
- Modify: `C:\work\slider\CodexCLI\docs\slider-diagram-autotests\workspace-map.md`

- [ ] **Step 1: Создать описание процесса**

Создать `docs/slider-diagram-autotests/feature-audit-process.md`:

```markdown
# Feature audit process Slider Diagram autotests

## Назначение

Feature audit process - регулярный способ поддерживать связь между фичами
Slider Diagram, user stories, автотестами, найденными дефектами и ретестами.

Процесс является частью control-plane `CodexCLI`. Он управляет развитием
`charts-autotests`, но не является частью передаваемого команде тестового
фреймворка.

## Артефакты

| Артефакт | Путь | Назначение |
| --- | --- | --- |
| Agent runbook | `agents/slider-diagram-autotests/feature-audit-loop.md` | Правила работы агента |
| Manual prompt | `agents/slider-diagram-autotests/prompts/feature-audit-loop.md` | Быстрый ручной запуск |
| Status tracker | `docs/slider-diagram-autotests/feature-audit-status.csv` | Единый control-plane статус |
| Reports | `docs/slider-diagram-autotests/reports/` | Отчеты отдельных циклов |

## Режимы

### Ручной

Используется для планового обзора покрытия, подготовки регрессии, ревизии
feature backlog или проверки всех user stories перед передачей команде.

### Событийный

Используется каждый раз, когда при работе появляется сигнал качества: failed
test, flaky scenario, drift контракта, UX/logical mismatch, неясное expected
behavior или product defect.

## Где могут появляться изменения

В `CodexCLI`:

- runbook-и;
- prompts;
- трекеры;
- отчеты;
- вспомогательные валидаторы процесса.

В `charts-autotests`:

- тесты;
- fixtures;
- helpers;
- CI;
- README и нейтральная документация фреймворка.

В `slider-charts-*`:

- изменения запрещены;
- допустимы только read-only анализ и безопасное обновление с remote по
  правилам workspace.

## Регулярность

Ручной полный audit рекомендуется запускать:

- перед крупным изменением тестовой стратегии;
- после заметного изменения product source;
- перед передачей очередной версии `charts-autotests` команде;
- после серии событийных дефектов, чтобы обновить общую картину покрытия.

Событийный audit запускается немедленно при обнаружении качественного сигнала.
```

- [ ] **Step 2: Обновить QA process**

В `docs/slider-diagram-autotests/qa-process.md` после "Минимальный workflow задачи" добавить:

```markdown
## Регулярный feature audit loop

Для ручной и событийной обработки фич, user stories, failed tests, flaky
scenarios, drift контрактов и UX/logical mismatch используется
[`feature-audit-process.md`](feature-audit-process.md).

Процесс и его agent-facing артефакты находятся в `CodexCLI`. `charts-autotests`
остается чистым проектом автотестов; в него вносятся только team-facing
изменения тестового фреймворка.
```

- [ ] **Step 3: Обновить workspace map**

В `docs/slider-diagram-autotests/workspace-map.md` в раздел "Политика source repos" или после него добавить:

```markdown
## Политика agent-facing артефактов

Prompts, agent settings, внутренние Codex runbook-и, control-plane трекеры и
отчеты feature audit loop хранятся только в `CodexCLI`.

`charts-autotests` не должен содержать agent-facing инструкции. Это чистый
проект автотестов, который можно передать команде без внутреннего слоя
управления Codex.
```

- [ ] **Step 4: Проверить diff**

Run:

```powershell
git diff -- docs/slider-diagram-autotests/feature-audit-process.md docs/slider-diagram-autotests/qa-process.md docs/slider-diagram-autotests/workspace-map.md
```

Expected: docs описывают процесс и явно запрещают agent-facing артефакты в `charts-autotests`.

- [ ] **Step 5: Commit**

```powershell
git add docs/slider-diagram-autotests/feature-audit-process.md docs/slider-diagram-autotests/qa-process.md docs/slider-diagram-autotests/workspace-map.md
git commit -m "docs: описать feature audit process"
```

Expected: commit created on `main-charts`.

---

### Task 4: Создать канонический control-plane tracker

**Files:**
- Create: `C:\work\slider\CodexCLI\docs\slider-diagram-autotests\feature-audit-status.csv`
- Create: `C:\work\slider\CodexCLI\docs\slider-diagram-autotests\reports\README.md`
- Create: `C:\work\slider\CodexCLI\docs\slider-diagram-autotests\reports\.gitkeep`

- [ ] **Step 1: Создать каталог reports**

```powershell
New-Item -ItemType Directory -Force -Path docs/slider-diagram-autotests/reports
```

Expected: каталог существует.

- [ ] **Step 2: Создать CSV tracker**

Создать `docs/slider-diagram-autotests/feature-audit-status.csv`:

```csv
id,feature,user_story,scenario,layer,status,priority,expected,actual,evidence,source_refs,last_checked,next_action,owner_notes
FA-0001,Control-plane loop,"Как QA/operator, я хочу запускать feature audit loop вручную и событийно, чтобы фэйлы и дефекты обрабатывались единообразно","Runbook and tracker exist in CodexCLI",control-plane,specified,P1,"Agent-facing process lives in CodexCLI; charts-autotests remains clean","Design approved by user on 2026-06-23","Current implementation plan","CodexCLI agents/docs","2026-06-23","Implement runbook, prompt, tracker and validator","Initial bootstrap record"
```

- [ ] **Step 3: Создать README reports**

Создать `docs/slider-diagram-autotests/reports/README.md`:

```markdown
# Feature audit reports

Этот каталог хранит отчеты отдельных запусков feature audit loop.

Имена файлов:

```text
YYYY-MM-DD-feature-audit-<short-topic>.md
```

Отчет создается, если:

- пользователь запросил отчет;
- цикл обработал failed/flaky/documented-defect сценарий;
- цикл изменил `charts-autotests`;
- цикл выявил blocker или product defect.

Отчеты не должны содержать значения секретов, token-ов, key-файлов, `.env` или
`.env.local`.
```

- [ ] **Step 4: Создать `.gitkeep`**

Создать пустой файл:

```text
docs/slider-diagram-autotests/reports/.gitkeep
```

- [ ] **Step 5: Проверить diff**

Run:

```powershell
git diff -- docs/slider-diagram-autotests/feature-audit-status.csv docs/slider-diagram-autotests/reports/README.md docs/slider-diagram-autotests/reports/.gitkeep
```

Expected: tracker и каталог отчетов созданы в `CodexCLI`.

- [ ] **Step 6: Commit**

```powershell
git add docs/slider-diagram-autotests/feature-audit-status.csv docs/slider-diagram-autotests/reports/README.md docs/slider-diagram-autotests/reports/.gitkeep
git commit -m "docs: добавить tracker feature audit"
```

Expected: commit created on `main-charts`.

---

### Task 5: Добавить валидатор tracker в CodexCLI

**Files:**
- Create: `C:\work\slider\CodexCLI\scripts\charts-autotests\validate-feature-audit-status.js`
- Modify: `C:\work\slider\CodexCLI\docs\slider-diagram-autotests\feature-audit-process.md`

- [ ] **Step 1: Проверить каталог scripts**

Run:

```powershell
Get-ChildItem -Force -Path scripts/charts-autotests
```

Expected: каталог существует или команда показывает, что его нужно создать.

- [ ] **Step 2: Создать каталог, если он отсутствует**

```powershell
New-Item -ItemType Directory -Force -Path scripts/charts-autotests
```

Expected: каталог существует.

- [ ] **Step 3: Создать валидатор**

Создать `scripts/charts-autotests/validate-feature-audit-status.js`:

```javascript
import fs from "node:fs";
import path from "node:path";

const repoRoot = process.cwd();
const trackerPath = path.join(
  repoRoot,
  "docs",
  "slider-diagram-autotests",
  "feature-audit-status.csv",
);

const requiredHeaders = [
  "id",
  "feature",
  "user_story",
  "scenario",
  "layer",
  "status",
  "priority",
  "expected",
  "actual",
  "evidence",
  "source_refs",
  "last_checked",
  "next_action",
  "owner_notes",
];

const allowedStatuses = new Set([
  "discovered",
  "specified",
  "needs-test",
  "covered",
  "failed",
  "flaky",
  "fixing",
  "retest",
  "passed",
  "blocked",
  "documented-defect",
]);

function parseCsvLine(line) {
  const cells = [];
  let current = "";
  let inQuotes = false;

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    const next = line[index + 1];

    if (char === '"' && next === '"') {
      current += '"';
      index += 1;
      continue;
    }

    if (char === '"') {
      inQuotes = !inQuotes;
      continue;
    }

    if (char === "," && !inQuotes) {
      cells.push(current);
      current = "";
      continue;
    }

    current += char;
  }

  cells.push(current);
  return cells;
}

function fail(message) {
  console.error(`[feature-audit-status] ${message}`);
  process.exitCode = 1;
}

if (!fs.existsSync(trackerPath)) {
  fail(`Tracker not found: ${trackerPath}`);
  process.exit();
}

const content = fs.readFileSync(trackerPath, "utf8").trim();

if (content.length === 0) {
  fail("Tracker is empty");
  process.exit();
}

const lines = content.split(/\r?\n/);
const headers = parseCsvLine(lines[0]);
const missingHeaders = requiredHeaders.filter((header) => !headers.includes(header));

if (missingHeaders.length > 0) {
  fail(`Missing headers: ${missingHeaders.join(", ")}`);
}

const statusIndex = headers.indexOf("status");
const idIndex = headers.indexOf("id");
const ids = new Set();
const summary = new Map();

for (const [lineOffset, line] of lines.slice(1).entries()) {
  const lineNumber = lineOffset + 2;
  const cells = parseCsvLine(line);
  const id = cells[idIndex];
  const status = cells[statusIndex];

  if (!id) {
    fail(`Line ${lineNumber}: empty id`);
  } else if (ids.has(id)) {
    fail(`Line ${lineNumber}: duplicate id ${id}`);
  } else {
    ids.add(id);
  }

  if (!allowedStatuses.has(status)) {
    fail(`Line ${lineNumber}: invalid status ${status}`);
  }

  summary.set(status, (summary.get(status) ?? 0) + 1);
}

console.log("[feature-audit-status] rows:", lines.length - 1);
for (const status of [...summary.keys()].sort()) {
  console.log(`[feature-audit-status] ${status}: ${summary.get(status)}`);
}
```

- [ ] **Step 4: Запустить валидатор**

Run:

```powershell
node scripts/charts-autotests/validate-feature-audit-status.js
```

Expected:

```text
[feature-audit-status] rows: 1
[feature-audit-status] specified: 1
```

- [ ] **Step 5: Документировать команду**

В `docs/slider-diagram-autotests/feature-audit-process.md` добавить раздел:

```markdown
## Проверка tracker

Из корня `CodexCLI`:

```powershell
node scripts/charts-autotests/validate-feature-audit-status.js
```

Команда проверяет структуру `feature-audit-status.csv`, допустимые статусы и
уникальность `id`. Она не читает секреты и не изменяет product repos.
```

- [ ] **Step 6: Commit**

```powershell
git add scripts/charts-autotests/validate-feature-audit-status.js docs/slider-diagram-autotests/feature-audit-process.md
git commit -m "scripts: добавить проверку feature audit tracker"
```

Expected: commit created on `main-charts`.

---

### Task 6: Финальная проверка внедрения

**Files:**
- Verify only: `C:\work\slider\CodexCLI`
- Verify no changes: `C:\work\slider\charts-autotests`

- [ ] **Step 1: Проверить статус CodexCLI**

Run:

```powershell
git status --short --branch
```

Expected: branch `main-charts`; рабочее дерево чистое после коммитов.

- [ ] **Step 2: Проверить отсутствие изменений в charts-autotests**

Run:

```powershell
git -C C:\work\slider\charts-autotests status --short --branch
```

Expected: нет изменений, созданных внедрением operator loop.

- [ ] **Step 3: Проверить whitespace**

Run:

```powershell
git diff --check HEAD~5..HEAD
```

Expected: no output.

- [ ] **Step 4: Проверить tracker validator**

Run:

```powershell
node scripts/charts-autotests/validate-feature-audit-status.js
```

Expected:

```text
[feature-audit-status] rows: 1
[feature-audit-status] specified: 1
```

- [ ] **Step 5: Проверить навигацию документов**

Run:

```powershell
Get-Content -Path agents/slider-diagram-autotests/README.md
Get-Content -Path docs/slider-diagram-autotests/feature-audit-process.md
```

Expected:

- README agent layer ссылается на `feature-audit-loop.md`;
- process doc ссылается на tracker, reports и validator;
- в текстах явно указано, что `charts-autotests` не содержит prompts и agent settings.

- [ ] **Step 6: Push**

Если remote доступен и пользователь не запретил push:

```powershell
git push origin main-charts
```

Expected: branch `main-charts` pushed.

---

## Self-Review

- Spec coverage: план покрывает ручной режим, событийный режим, запрет agent-facing артефактов в `charts-autotests`, control-plane хранение в `CodexCLI`, tracker, reports, валидатор и финальную проверку.
- Placeholder scan: в плане нет `TBD`, `TODO`, "implement later" или неопределенных действий.
- Type consistency: статусы совпадают между runbook, tracker и validator.
- Scope check: план не меняет `charts-autotests` и product source repos; все изменения ограничены `CodexCLI`.
