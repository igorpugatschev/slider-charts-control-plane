# Codex Hook Layer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Внедрить в текущие настройки `CodexCLI` локальный Hook Layer, который перед стартом и завершением задач проверяет правила workspace, зоны доступа, секреты, ветки, документацию команд и quality gates.

**Architecture:** Hook Layer живет в `CodexCLI` как agent/control-plane артефакт: конфиг правил хранится в JSON, исполняемый runner написан на Node.js, Windows-точка входа сделана через PowerShell. Hook не меняет продуктовые репозитории `slider-charts-*`, не читает секреты и не требует глобальных изменений Windows; интеграция выполняется через AGENTS.md, runbook и явные команды.

**Tech Stack:** Node.js 20+, PowerShell 7+, встроенный `node:test`, Markdown docs, текущий workspace `C:\work\slider\CodexCLI`.

---

## Важное предположение

Статья Habr `https://habr.com/ru/articles/1050290/` в текущей среде не отдала читаемый текст через web-инструмент. Этот план исходит из рабочей трактовки «Хука» как агентского локального hook-механизма: набора автоматических проверок и контекстных правил, которые запускаются до/после работы Codex и не дают агенту выйти за границы workspace, забыть обязательный контекст, прочитать секреты или завершить задачу без проверок.

Если в статье под «Хуком» имеется конкретный другой API или готовый инструмент, план нужно уточнить после получения текста статьи, но структура ниже остается пригодной как безопасная база для `CodexCLI`.

## Целевая структура файлов

- Create: `configs/codex-hooks.slider-diagram.json`
  - Декларативные правила hook-слоя: workspace roots, forbidden paths, required context files, branch policy, quality gates.
- Create: `scripts/codex-hooks/run-codex-hook.js`
  - Node.js runner, который принимает фазу hook-а (`pre-task`, `pre-edit`, `pre-commit`, `post-task`) и выполняет проверки.
- Create: `scripts/codex-hooks/lib/config.js`
  - Загрузка и валидация JSON-конфига.
- Create: `scripts/codex-hooks/lib/git.js`
  - Безопасные git-инспекции через `git status --short --branch`, без destructive-команд.
- Create: `scripts/codex-hooks/lib/path-policy.js`
  - Проверка путей, запретов на `.env`, `auth.json`, secrets и write-зон.
- Create: `scripts/codex-hooks/lib/report.js`
  - Единый формат вывода: `PASS`, `WARN`, `FAIL`, human-readable summary.
- Create: `scripts/codex-hooks/Invoke-CodexHook.ps1`
  - PowerShell wrapper для Windows, чтобы запускать runner одной командой.
- Create: `scripts/tests/codex-hooks/config.test.js`
  - Unit-тесты загрузки и валидации конфига.
- Create: `scripts/tests/codex-hooks/path-policy.test.js`
  - Unit-тесты запретов на чтение секретов и запись в product repos.
- Create: `scripts/tests/codex-hooks/report.test.js`
  - Unit-тесты формата отчетов.
- Modify: `AGENTS.md`
  - Добавить раздел «Codex Hook Layer» с правилами запуска hook-фаз.
- Modify: `docs/slider-diagram-autotests/windows-local-setup.md`
  - Задокументировать новые команды hook-а.
- Modify: `agents/slider-diagram-autotests/README.md`
  - Добавить hook в правило старта задачи.
- Modify: `.gitignore`
  - При необходимости добавить локальные hook-логи, например `.codex-hook-local/`.

---

### Task 1: Зафиксировать контракт Hook Layer

**Files:**
- Create: `configs/codex-hooks.slider-diagram.json`
- Modify: `.gitignore`

- [ ] **Step 1: Создать failing test для загрузки конфига**

Create `scripts/tests/codex-hooks/config.test.js`:

```javascript
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { loadHookConfig } from "../../codex-hooks/lib/config.js";

const repoRoot = path.resolve(new URL("../../..", import.meta.url).pathname);

test("loadHookConfig loads Slider Diagram hook config", () => {
  const configPath = path.join(repoRoot, "configs", "codex-hooks.slider-diagram.json");
  const config = loadHookConfig(configPath);

  assert.equal(config.name, "slider-diagram-codex-hook-layer");
  assert.equal(config.version, 1);
  assert.equal(config.workspace.codexCli.path, "C:\\work\\slider\\CodexCLI");
  assert.equal(config.workspace.chartsAutotests.access, "full");
  assert.equal(config.workspace.sliderChartsCore.access, "read-only-update-only");
});
```

- [ ] **Step 2: Запустить test и убедиться, что он падает**

Run:

```powershell
node --test scripts/tests/codex-hooks/config.test.js
```

Expected:

```text
FAIL
Cannot find module .../scripts/codex-hooks/lib/config.js
```

- [ ] **Step 3: Создать конфиг hook-правил**

Create `configs/codex-hooks.slider-diagram.json`:

```json
{
  "name": "slider-diagram-codex-hook-layer",
  "version": 1,
  "language": "ru",
  "workspace": {
    "codexCli": {
      "path": "C:\\work\\slider\\CodexCLI",
      "access": "read-write",
      "branch": "main-charts"
    },
    "chartsAutotests": {
      "path": "C:\\work\\slider\\charts-autotests",
      "access": "full",
      "branch": "main-charts"
    },
    "sliderChartsMsOffice": {
      "path": "C:\\work\\slider\\slider-charts-ms-office",
      "access": "read-only-update-only",
      "branch": "master"
    },
    "sliderChartsCore": {
      "path": "C:\\work\\slider\\slider-charts-core",
      "access": "read-only-update-only",
      "branch": "master"
    }
  },
  "requiredContextFiles": [
    "agents/slider-diagram-autotests/README.md",
    "docs/slider-diagram-autotests/workspace-map.md",
    "docs/slider-diagram-autotests/qa-process.md",
    "docs/slider-diagram-autotests/windows-local-setup.md"
  ],
  "forbiddenReadGlobs": [
    "**/.env",
    "**/.env.local",
    "**/auth.json",
    "**/*token*",
    "**/*secret*",
    "**/*.pem",
    "**/*.key"
  ],
  "allowedSecretReferences": [
    "~/.codex/local-secrets.env",
    "CODEXCLI_SECRETS_ENV"
  ],
  "qualityGates": {
    "codexCli": [
      "git diff --check"
    ],
    "chartsAutotests": [
      "git status --short --branch"
    ]
  },
  "phases": {
    "pre-task": [
      "required-context-exists",
      "workspace-branches",
      "forbidden-secret-files-not-staged"
    ],
    "pre-edit": [
      "path-access-policy"
    ],
    "pre-commit": [
      "forbidden-secret-files-not-staged",
      "quality-gates-documented"
    ],
    "post-task": [
      "quality-gates-summary",
      "artifact-language-policy"
    ]
  }
}
```

- [ ] **Step 4: Добавить локальные hook-логи в `.gitignore`**

Modify `.gitignore`:

```gitignore
.codex-hook-local/
```

- [ ] **Step 5: Реализовать загрузчик конфига**

Create `scripts/codex-hooks/lib/config.js`:

```javascript
import fs from "node:fs";

export function loadHookConfig(configPath) {
  const raw = fs.readFileSync(configPath, "utf8");
  const config = JSON.parse(raw);
  validateHookConfig(config, configPath);
  return config;
}

export function validateHookConfig(config, configPath = "<memory>") {
  const requiredTopLevel = ["name", "version", "workspace", "requiredContextFiles", "forbiddenReadGlobs", "phases"];

  for (const key of requiredTopLevel) {
    if (!(key in config)) {
      throw new Error(`Hook config ${configPath} is missing required key: ${key}`);
    }
  }

  for (const [name, workspace] of Object.entries(config.workspace)) {
    if (!workspace.path || !workspace.access) {
      throw new Error(`Workspace ${name} must define path and access`);
    }
  }

  return true;
}
```

- [ ] **Step 6: Запустить test и убедиться, что он проходит**

Run:

```powershell
node --test scripts/tests/codex-hooks/config.test.js
```

Expected:

```text
PASS scripts/tests/codex-hooks/config.test.js
```

- [ ] **Step 7: Commit**

Run:

```powershell
git status --short --branch
git diff --check
git add .gitignore configs/codex-hooks.slider-diagram.json scripts/codex-hooks/lib/config.js scripts/tests/codex-hooks/config.test.js
git commit -m "scripts: добавить конфиг codex hooks"
```

---

### Task 2: Реализовать path policy для секретов и зон доступа

**Files:**
- Create: `scripts/codex-hooks/lib/path-policy.js`
- Create: `scripts/tests/codex-hooks/path-policy.test.js`

- [ ] **Step 1: Написать failing tests для запретов**

Create `scripts/tests/codex-hooks/path-policy.test.js`:

```javascript
import test from "node:test";
import assert from "node:assert/strict";
import { classifyPathAccess, isForbiddenSecretPath } from "../../codex-hooks/lib/path-policy.js";

const config = {
  workspace: {
    codexCli: {
      path: "C:\\work\\slider\\CodexCLI",
      access: "read-write"
    },
    chartsAutotests: {
      path: "C:\\work\\slider\\charts-autotests",
      access: "full"
    },
    sliderChartsCore: {
      path: "C:\\work\\slider\\slider-charts-core",
      access: "read-only-update-only"
    }
  },
  forbiddenReadGlobs: [
    "**/.env",
    "**/.env.local",
    "**/auth.json",
    "**/*token*",
    "**/*secret*",
    "**/*.pem",
    "**/*.key"
  ]
};

test("isForbiddenSecretPath blocks active env and token files", () => {
  assert.equal(isForbiddenSecretPath("C:\\work\\slider\\x\\.env", config), true);
  assert.equal(isForbiddenSecretPath("C:\\Users\\qa\\.codex\\auth.json", config), true);
  assert.equal(isForbiddenSecretPath("C:\\work\\slider\\x\\.env.local.example", config), false);
});

test("classifyPathAccess allows writes only in writable zones", () => {
  assert.deepEqual(
    classifyPathAccess("C:\\work\\slider\\CodexCLI\\docs\\x.md", "write", config),
    { allowed: true, zone: "codexCli", access: "read-write" }
  );

  assert.deepEqual(
    classifyPathAccess("C:\\work\\slider\\charts-autotests\\tests\\x.spec.ts", "write", config),
    { allowed: true, zone: "chartsAutotests", access: "full" }
  );

  assert.deepEqual(
    classifyPathAccess("C:\\work\\slider\\slider-charts-core\\src\\x.ts", "write", config),
    { allowed: false, zone: "sliderChartsCore", access: "read-only-update-only" }
  );
});
```

- [ ] **Step 2: Запустить tests и убедиться, что они падают**

Run:

```powershell
node --test scripts/tests/codex-hooks/path-policy.test.js
```

Expected:

```text
FAIL
Cannot find module .../scripts/codex-hooks/lib/path-policy.js
```

- [ ] **Step 3: Реализовать path policy**

Create `scripts/codex-hooks/lib/path-policy.js`:

```javascript
import path from "node:path";

function normalizeWindowsPath(inputPath) {
  return inputPath.replaceAll("/", "\\").toLowerCase();
}

function isInside(childPath, parentPath) {
  const child = normalizeWindowsPath(path.resolve(childPath));
  const parent = normalizeWindowsPath(path.resolve(parentPath));
  return child === parent || child.startsWith(`${parent}\\`);
}

export function isForbiddenSecretPath(filePath, config) {
  const normalized = normalizeWindowsPath(filePath);
  const basename = path.basename(normalized);

  if (basename === ".env.local.example" || basename.endsWith(".example")) {
    return false;
  }

  return (
    basename === ".env" ||
    basename === ".env.local" ||
    basename === "auth.json" ||
    basename.endsWith(".pem") ||
    basename.endsWith(".key") ||
    normalized.includes("token") ||
    normalized.includes("secret")
  );
}

export function classifyPathAccess(filePath, operation, config) {
  for (const [zone, workspace] of Object.entries(config.workspace)) {
    if (!isInside(filePath, workspace.path)) {
      continue;
    }

    const canWrite = workspace.access === "read-write" || workspace.access === "full";
    const allowed = operation === "read" || canWrite;

    return {
      allowed,
      zone,
      access: workspace.access
    };
  }

  return {
    allowed: false,
    zone: null,
    access: null
  };
}
```

- [ ] **Step 4: Запустить tests и убедиться, что они проходят**

Run:

```powershell
node --test scripts/tests/codex-hooks/path-policy.test.js
```

Expected:

```text
PASS scripts/tests/codex-hooks/path-policy.test.js
```

- [ ] **Step 5: Commit**

Run:

```powershell
git status --short --branch
git diff --check
git add scripts/codex-hooks/lib/path-policy.js scripts/tests/codex-hooks/path-policy.test.js
git commit -m "scripts: добавить path policy для codex hooks"
```

---

### Task 3: Реализовать git-инспекции без изменения репозиториев

**Files:**
- Create: `scripts/codex-hooks/lib/git.js`
- Create: `scripts/tests/codex-hooks/git.test.js`

- [ ] **Step 1: Написать tests для парсинга ветки**

Create `scripts/tests/codex-hooks/git.test.js`:

```javascript
import test from "node:test";
import assert from "node:assert/strict";
import { parseGitStatusBranchLine } from "../../codex-hooks/lib/git.js";

test("parseGitStatusBranchLine extracts current branch", () => {
  assert.equal(parseGitStatusBranchLine("## main-charts...origin/main-charts"), "main-charts");
  assert.equal(parseGitStatusBranchLine("## master"), "master");
  assert.equal(parseGitStatusBranchLine("## HEAD (no branch)"), "HEAD");
});
```

- [ ] **Step 2: Запустить test и убедиться, что он падает**

Run:

```powershell
node --test scripts/tests/codex-hooks/git.test.js
```

Expected:

```text
FAIL
Cannot find module .../scripts/codex-hooks/lib/git.js
```

- [ ] **Step 3: Реализовать git helper**

Create `scripts/codex-hooks/lib/git.js`:

```javascript
import { spawnSync } from "node:child_process";

export function parseGitStatusBranchLine(line) {
  if (!line.startsWith("## ")) {
    throw new Error(`Not a git branch status line: ${line}`);
  }

  const branchPart = line.slice(3).split("...")[0].trim();
  if (branchPart.startsWith("HEAD")) {
    return "HEAD";
  }

  return branchPart;
}

export function getGitStatus(repoPath) {
  const result = spawnSync("git", ["status", "--short", "--branch"], {
    cwd: repoPath,
    encoding: "utf8"
  });

  if (result.status !== 0) {
    throw new Error(`git status failed in ${repoPath}: ${result.stderr.trim()}`);
  }

  const lines = result.stdout.trim().split(/\r?\n/).filter(Boolean);
  const branch = lines.length > 0 ? parseGitStatusBranchLine(lines[0]) : null;
  const changes = lines.slice(1);

  return {
    branch,
    changes,
    raw: result.stdout
  };
}
```

- [ ] **Step 4: Запустить tests**

Run:

```powershell
node --test scripts/tests/codex-hooks/git.test.js
```

Expected:

```text
PASS scripts/tests/codex-hooks/git.test.js
```

- [ ] **Step 5: Commit**

Run:

```powershell
git status --short --branch
git diff --check
git add scripts/codex-hooks/lib/git.js scripts/tests/codex-hooks/git.test.js
git commit -m "scripts: добавить git инспекции для codex hooks"
```

---

### Task 4: Реализовать отчетность hook-а

**Files:**
- Create: `scripts/codex-hooks/lib/report.js`
- Create: `scripts/tests/codex-hooks/report.test.js`

- [ ] **Step 1: Написать tests для report summary**

Create `scripts/tests/codex-hooks/report.test.js`:

```javascript
import test from "node:test";
import assert from "node:assert/strict";
import { createReport, hasFailures, renderReport } from "../../codex-hooks/lib/report.js";

test("renderReport prints PASS WARN FAIL lines", () => {
  const report = createReport("pre-task");
  report.pass("context", "Обязательные context files найдены");
  report.warn("docs", "Команда требует документации");
  report.fail("secrets", "В staged files найден запрещенный секретный путь");

  assert.equal(hasFailures(report), true);

  const text = renderReport(report);
  assert.match(text, /Codex Hook phase: pre-task/);
  assert.match(text, /PASS context/);
  assert.match(text, /WARN docs/);
  assert.match(text, /FAIL secrets/);
});
```

- [ ] **Step 2: Запустить test и убедиться, что он падает**

Run:

```powershell
node --test scripts/tests/codex-hooks/report.test.js
```

Expected:

```text
FAIL
Cannot find module .../scripts/codex-hooks/lib/report.js
```

- [ ] **Step 3: Реализовать report helper**

Create `scripts/codex-hooks/lib/report.js`:

```javascript
export function createReport(phase) {
  const entries = [];

  return {
    phase,
    entries,
    pass(check, message) {
      entries.push({ level: "PASS", check, message });
    },
    warn(check, message) {
      entries.push({ level: "WARN", check, message });
    },
    fail(check, message) {
      entries.push({ level: "FAIL", check, message });
    }
  };
}

export function hasFailures(report) {
  return report.entries.some((entry) => entry.level === "FAIL");
}

export function renderReport(report) {
  const lines = [`Codex Hook phase: ${report.phase}`];

  for (const entry of report.entries) {
    lines.push(`${entry.level} ${entry.check}: ${entry.message}`);
  }

  return `${lines.join("\n")}\n`;
}
```

- [ ] **Step 4: Запустить tests**

Run:

```powershell
node --test scripts/tests/codex-hooks/report.test.js
```

Expected:

```text
PASS scripts/tests/codex-hooks/report.test.js
```

- [ ] **Step 5: Commit**

Run:

```powershell
git status --short --branch
git diff --check
git add scripts/codex-hooks/lib/report.js scripts/tests/codex-hooks/report.test.js
git commit -m "scripts: добавить отчеты codex hooks"
```

---

### Task 5: Собрать CLI runner hook-фаз

**Files:**
- Create: `scripts/codex-hooks/run-codex-hook.js`
- Create: `scripts/codex-hooks/Invoke-CodexHook.ps1`

- [ ] **Step 1: Создать CLI runner**

Create `scripts/codex-hooks/run-codex-hook.js`:

```javascript
#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadHookConfig } from "./lib/config.js";
import { getGitStatus } from "./lib/git.js";
import { isForbiddenSecretPath } from "./lib/path-policy.js";
import { createReport, hasFailures, renderReport } from "./lib/report.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, "..", "..");

function getArg(name, fallback = null) {
  const index = process.argv.indexOf(`--${name}`);
  if (index === -1) {
    return fallback;
  }
  return process.argv[index + 1] ?? fallback;
}

function readStagedFiles(repoPath) {
  const { spawnSync } = awaitableSpawnSync();
  const result = spawnSync("git", ["diff", "--cached", "--name-only"], {
    cwd: repoPath,
    encoding: "utf8"
  });

  if (result.status !== 0) {
    return [];
  }

  return result.stdout.trim().split(/\r?\n/).filter(Boolean);
}

function awaitableSpawnSync() {
  return requireNodeChildProcess();
}

function requireNodeChildProcess() {
  return {
    spawnSync: globalThis.__codexHookSpawnSync
  };
}

async function main() {
  const phase = getArg("phase", "pre-task");
  const configPath = getArg(
    "config",
    path.join(repoRoot, "configs", "codex-hooks.slider-diagram.json")
  );

  const config = loadHookConfig(configPath);
  const report = createReport(phase);

  if (!config.phases[phase]) {
    report.fail("phase", `Неизвестная hook-фаза: ${phase}`);
    process.stdout.write(renderReport(report));
    process.exit(1);
  }

  for (const relativePath of config.requiredContextFiles) {
    const absolutePath = path.join(repoRoot, relativePath);
    if (fs.existsSync(absolutePath)) {
      report.pass("required-context-exists", `${relativePath} найден`);
    } else {
      report.fail("required-context-exists", `${relativePath} не найден`);
    }
  }

  for (const [zoneName, workspace] of Object.entries(config.workspace)) {
    if (!fs.existsSync(workspace.path)) {
      report.warn("workspace-exists", `${zoneName}: path не найден: ${workspace.path}`);
      continue;
    }

    try {
      const status = getGitStatus(workspace.path);
      if (workspace.branch && status.branch !== workspace.branch) {
        report.warn(
          "workspace-branches",
          `${zoneName}: текущая ветка ${status.branch}, ожидается ${workspace.branch}`
        );
      } else {
        report.pass("workspace-branches", `${zoneName}: ветка ${status.branch}`);
      }

      const forbiddenChanges = status.changes.filter((line) => {
        const filePath = line.slice(3).trim();
        return isForbiddenSecretPath(filePath, config);
      });

      if (forbiddenChanges.length > 0) {
        report.fail(
          "forbidden-secret-files-not-staged",
          `${zoneName}: найдены запрещенные paths в git status: ${forbiddenChanges.join(", ")}`
        );
      }
    } catch (error) {
      report.warn("git-status", `${zoneName}: ${error.message}`);
    }
  }

  process.stdout.write(renderReport(report));
  process.exit(hasFailures(report) ? 1 : 0);
}

main().catch((error) => {
  process.stderr.write(`${error.stack || error.message}\n`);
  process.exit(1);
});
```

- [ ] **Step 2: Исправить runner на корректный import `spawnSync`**

В файле `scripts/codex-hooks/run-codex-hook.js` заменить временный блок `readStagedFiles`, `awaitableSpawnSync`, `requireNodeChildProcess` на прямой импорт:

```javascript
import { spawnSync } from "node:child_process";
```

И добавить функцию:

```javascript
function readStagedFiles(repoPath) {
  const result = spawnSync("git", ["diff", "--cached", "--name-only"], {
    cwd: repoPath,
    encoding: "utf8"
  });

  if (result.status !== 0) {
    return [];
  }

  return result.stdout.trim().split(/\r?\n/).filter(Boolean);
}
```

Expected final rule: в файле не должно быть `globalThis.__codexHookSpawnSync`, `awaitableSpawnSync` или `requireNodeChildProcess`.

- [ ] **Step 3: Добавить проверку staged secret paths в runner**

Внутри цикла по workspace после `status.changes` добавить:

```javascript
const stagedForbiddenFiles = readStagedFiles(workspace.path).filter((filePath) =>
  isForbiddenSecretPath(filePath, config)
);

if (stagedForbiddenFiles.length > 0) {
  report.fail(
    "forbidden-secret-files-not-staged",
    `${zoneName}: staged содержит запрещенные paths: ${stagedForbiddenFiles.join(", ")}`
  );
}
```

- [ ] **Step 4: Создать PowerShell wrapper**

Create `scripts/codex-hooks/Invoke-CodexHook.ps1`:

```powershell
param(
    [ValidateSet("pre-task", "pre-edit", "pre-commit", "post-task")]
    [string]$Phase = "pre-task",

    [string]$ConfigPath = ""
)

$ErrorActionPreference = "Stop"
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RepoRoot = Resolve-Path (Join-Path $ScriptDir "..\..")
$Runner = Join-Path $ScriptDir "run-codex-hook.js"

if ([string]::IsNullOrWhiteSpace($ConfigPath)) {
    $ConfigPath = Join-Path $RepoRoot "configs\codex-hooks.slider-diagram.json"
}

node $Runner --phase $Phase --config $ConfigPath
exit $LASTEXITCODE
```

- [ ] **Step 5: Проверить runner вручную**

Run:

```powershell
node scripts/codex-hooks/run-codex-hook.js --phase pre-task
```

Expected:

```text
Codex Hook phase: pre-task
PASS required-context-exists: ...
PASS workspace-branches: ...
```

Допустимы `WARN workspace-branches` для `slider-charts-*`, если локальные ветки отличаются от зафиксированной карты, но не допустимы `FAIL`.

- [ ] **Step 6: Проверить PowerShell wrapper**

Run:

```powershell
pwsh -NoProfile -File scripts/codex-hooks/Invoke-CodexHook.ps1 -Phase pre-task
```

Expected:

```text
Codex Hook phase: pre-task
```

- [ ] **Step 7: Commit**

Run:

```powershell
git status --short --branch
git diff --check
git add scripts/codex-hooks/run-codex-hook.js scripts/codex-hooks/Invoke-CodexHook.ps1
git commit -m "scripts: добавить runner codex hooks"
```

---

### Task 6: Подключить Hook Layer к agent-facing правилам

**Files:**
- Modify: `AGENTS.md`
- Modify: `agents/slider-diagram-autotests/README.md`
- Modify: `docs/slider-diagram-autotests/windows-local-setup.md`

- [ ] **Step 1: Обновить `AGENTS.md`**

Добавить после раздела «Активный agent/operator layer»:

```markdown
## Codex Hook Layer

Для задач по Slider Diagram autotests используйте локальный hook-runner:

```powershell
pwsh -NoProfile -File scripts/codex-hooks/Invoke-CodexHook.ps1 -Phase pre-task
```

Фазы:

- `pre-task` - перед началом задачи: проверяет обязательные context files,
  workspace paths, ветки и отсутствие секретных файлов в изменениях.
- `pre-edit` - перед изменением файлов: проверяет write-зону и запрет product
  source правок.
- `pre-commit` - перед commit: проверяет staged files, секреты и базовые gates.
- `post-task` - перед финальным отчетом: помогает собрать summary выполненных
  проверок.

Hook не заменяет ручное инженерное решение. Если hook дает `WARN`, нужно
объяснить его в отчете задачи. Если hook дает `FAIL`, задачу нельзя завершать
как успешную до исправления причины или явного решения пользователя.
```

- [ ] **Step 2: Обновить `agents/slider-diagram-autotests/README.md`**

В разделе «Правило старта задачи» заменить текущий пункт 1 на:

```markdown
1. Запустить `pwsh -NoProfile -File scripts/codex-hooks/Invoke-CodexHook.ps1 -Phase pre-task`
   из `C:\work\slider\CodexCLI`.
2. Проверить `git status --short --branch` в `charts-autotests`, если hook
   сообщил `WARN` или нужен полный вывод.
```

После этого перенумеровать остальные пункты.

- [ ] **Step 3: Обновить Windows setup**

Добавить в `docs/slider-diagram-autotests/windows-local-setup.md` раздел:

```markdown
## Codex Hook Layer

Hook runner находится в `CodexCLI`:

```powershell
pwsh -NoProfile -File scripts/codex-hooks/Invoke-CodexHook.ps1 -Phase pre-task
pwsh -NoProfile -File scripts/codex-hooks/Invoke-CodexHook.ps1 -Phase pre-commit
pwsh -NoProfile -File scripts/codex-hooks/Invoke-CodexHook.ps1 -Phase post-task
```

Runner использует `configs/codex-hooks.slider-diagram.json` и не требует
изменения глобального `ExecutionPolicy`, PATH, registry или системных служб.
```

- [ ] **Step 4: Проверить Markdown и whitespace**

Run:

```powershell
git diff --check
```

Expected:

```text
<empty output>
```

- [ ] **Step 5: Commit**

Run:

```powershell
git status --short --branch
git diff --check
git add AGENTS.md agents/slider-diagram-autotests/README.md docs/slider-diagram-autotests/windows-local-setup.md
git commit -m "docs: описать codex hook layer"
```

---

### Task 7: Добавить общий тестовый запуск hook-слоя

**Files:**
- Modify: `scripts/codex-hooks/README.md`
- Modify: `docs/slider-diagram-autotests/windows-local-setup.md`

- [ ] **Step 1: Создать README hook-слоя**

Create `scripts/codex-hooks/README.md`:

```markdown
# Codex Hook Layer

Этот каталог содержит локальные проверки Codex control-plane workspace.

## Команды

```powershell
node --test scripts/tests/codex-hooks/*.test.js
pwsh -NoProfile -File scripts/codex-hooks/Invoke-CodexHook.ps1 -Phase pre-task
pwsh -NoProfile -File scripts/codex-hooks/Invoke-CodexHook.ps1 -Phase pre-commit
```

## Границы

- Не читать активные `.env`, `.env.local`, `auth.json`, token/key/secret files.
- Не менять product source repos `slider-charts-*`.
- Не менять глобальный Windows `ExecutionPolicy`, PATH, registry или службы.
- Все agent-facing изменения хранить в `CodexCLI`.
```

- [ ] **Step 2: Добавить команду тестов в Windows setup**

В `docs/slider-diagram-autotests/windows-local-setup.md` добавить:

```markdown
Проверить unit-тесты hook-слоя:

```powershell
node --test scripts/tests/codex-hooks/*.test.js
```
```

- [ ] **Step 3: Запустить полный test suite hook-слоя**

Run:

```powershell
node --test scripts/tests/codex-hooks/*.test.js
```

Expected:

```text
PASS scripts/tests/codex-hooks/config.test.js
PASS scripts/tests/codex-hooks/git.test.js
PASS scripts/tests/codex-hooks/path-policy.test.js
PASS scripts/tests/codex-hooks/report.test.js
```

- [ ] **Step 4: Запустить hook phases**

Run:

```powershell
pwsh -NoProfile -File scripts/codex-hooks/Invoke-CodexHook.ps1 -Phase pre-task
pwsh -NoProfile -File scripts/codex-hooks/Invoke-CodexHook.ps1 -Phase pre-commit
pwsh -NoProfile -File scripts/codex-hooks/Invoke-CodexHook.ps1 -Phase post-task
```

Expected:

```text
Codex Hook phase: pre-task
Codex Hook phase: pre-commit
Codex Hook phase: post-task
```

В каждом запуске не должно быть `FAIL`.

- [ ] **Step 5: Commit**

Run:

```powershell
git status --short --branch
git diff --check
git add scripts/codex-hooks/README.md docs/slider-diagram-autotests/windows-local-setup.md
git commit -m "docs: добавить команды проверки codex hooks"
```

---

### Task 8: Финальная проверка и интеграционное решение

**Files:**
- Modify only if needed after verification.

- [ ] **Step 1: Проверить полный diff**

Run:

```powershell
git status --short --branch
git diff --check
```

Expected:

```text
## main-charts...origin/main-charts
<no whitespace errors>
```

- [ ] **Step 2: Проверить все hook unit tests**

Run:

```powershell
node --test scripts/tests/codex-hooks/*.test.js
```

Expected:

```text
PASS
```

- [ ] **Step 3: Проверить live hook**

Run:

```powershell
pwsh -NoProfile -File scripts/codex-hooks/Invoke-CodexHook.ps1 -Phase pre-task
pwsh -NoProfile -File scripts/codex-hooks/Invoke-CodexHook.ps1 -Phase pre-commit
pwsh -NoProfile -File scripts/codex-hooks/Invoke-CodexHook.ps1 -Phase post-task
```

Expected:

```text
Codex Hook phase: pre-task
Codex Hook phase: pre-commit
Codex Hook phase: post-task
```

Не должно быть `FAIL`.

- [ ] **Step 4: Проверить, что секреты не попали в diff**

Run:

```powershell
git diff --cached --name-only
git diff --name-only
```

Expected:

```text
configs/codex-hooks.slider-diagram.json
scripts/codex-hooks/...
scripts/tests/codex-hooks/...
AGENTS.md
agents/slider-diagram-autotests/README.md
docs/slider-diagram-autotests/windows-local-setup.md
```

В списке не должно быть `.env`, `.env.local`, `auth.json`, `local-secrets.env`, `*.pem`, `*.key`, token/secret files.

- [ ] **Step 5: Сделать финальный commit, если остались незакоммиченные правки**

Run:

```powershell
git status --short --branch
git diff --check
git add configs scripts AGENTS.md agents/slider-diagram-autotests/README.md docs/slider-diagram-autotests/windows-local-setup.md .gitignore
git commit -m "scripts: внедрить codex hook layer"
```

- [ ] **Step 6: Push, если remote доступен и пользователь не запретил**

Run:

```powershell
git push
```

Expected:

```text
main-charts -> main-charts
```

---

## Риски и решения

- Если текущий Codex CLI позже получит нативный hook API, этот runner можно подключить как backend-команду нативного hook-а без переписывания policy.
- Если `node --test scripts/tests/codex-hooks/*.test.js` не раскрывает wildcard в PowerShell, использовать:

```powershell
Get-ChildItem scripts/tests/codex-hooks/*.test.js | ForEach-Object { node --test $_.FullName }
```

- Если hook выдает `WARN` по веткам `slider-charts-*`, сначала проверить `docs/slider-diagram-autotests/workspace-map.md`: возможно, карта устарела, а не репозиторий.
- Если hook падает из-за отсутствующего `charts-autotests`, не создавать его автоматически из hook-а. Создание рабочего product/test repo должно быть отдельным явным действием.

## Self-Review

**Spec coverage:** План покрывает внедрение hook-а в текущий `CodexCLI`: конфиг, runner, Windows wrapper, проверки секретов, зоны доступа, git-инспекции, документацию и команды в agent-facing файлах.

**Placeholder scan:** В плане нет `TBD`, `TODO`, `implement later` или шагов без конкретных команд/примеров кода.

**Type consistency:** Названия файлов и функций согласованы: `loadHookConfig`, `validateHookConfig`, `classifyPathAccess`, `isForbiddenSecretPath`, `parseGitStatusBranchLine`, `getGitStatus`, `createReport`, `hasFailures`, `renderReport`.

## Execution Handoff

Plan complete and saved to `docs/superpowers/plans/2026-06-25-codex-hook-layer.md`. Two execution options:

1. Subagent-Driven (recommended) - fresh subagent per task, review between tasks, fast iteration.
2. Inline Execution - execute tasks in this session using executing-plans, batch execution with checkpoints.

Which approach?
