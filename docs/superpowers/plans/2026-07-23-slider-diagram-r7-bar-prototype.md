# Прототип регресса Slider Diagram `bar` в Р‑7 — Implementation Plan

> **Для agentic workers:** REQUIRED SUB-SKILL: Use
> `superpowers:subagent-driven-development` (recommended) or
> `superpowers:executing-plans` to implement this plan task-by-task. Steps use
> checkbox (`- [ ]`) syntax for tracking.

**Goal:** Построить Windows-прототип, который выполняет полный регресс
диаграммы `bar` в Slider Diagram 11.0.1 сначала в `FREE`, затем в
`ENTERPRISE`, формирует отдельный `bar.pptx` на роль и проверяет UI, OOXML и
визуальный результат.

**Architecture:** Playwright остаётся test runner, но внутренним CEF Р‑7
управляет собственный CDP 1.3 transport. Доменный Slider Diagram driver
изолирован от Windows launcher; сохранённый PPTX проверяется OOXML-инспектором,
а повторно открытый слайд — CDP-скриншотами. Лицензирование и workbook ключей
выделены в отдельный безопасный слой.

**Tech Stack:** Node.js 20+, TypeScript, `@playwright/test`, `ws`, `zod`,
`fflate`, `exceljs`, PowerShell 7, Р‑7 Office Professional Desktop
2025.4.1.1604, Slider Diagram 11.0.1, CEF 109/CDP 1.3.

## Global Constraints

- Рабочий репозиторий: `C:\work\slider\charts-autotests`, ветка
  `main-charts`.
- Product repos `slider-charts-core` и `slider-charts-ms-office` не изменять.
- Не читать `.env` и `.env.local`; допустим только `.env.example`.
- Тестируемые роли: только `FREE` и `ENTERPRISE`; `BUSINESS` не создаёт
  отдельного прогона.
- До завершения FREE-прогона новый ключ не активировать.
- Значения ключей не выводить в stdout, stderr, traces, screenshots,
  manifests, Markdown и Git.
- Зачёркивать ключ только после подтверждённого перехода UI и persisted state
  в `ENTERPRISE`.
- Логический артефакт роли:
  `artifacts/<run-id>/<role>/bar.pptx`; один тест-кейс — один независимый слайд.
- Эталон `C:\Users\qa\Documents\testPresa-PP.pptx` не изменять.
- Внутренние действия Slider Diagram не выполнять экранными координатами.
- Baselines Windows и будущей macOS хранить раздельно.
- Для desktop-прогона требуется интерактивная Windows-сессия.
- Перед каждым commit выполнять:
  `npm run lint`, `npm run typecheck`, релевантный test target,
  `npm run qa:guard`, `git diff --check`.

---

## Карта создаваемых и изменяемых файлов

### Конфигурация и orchestration

- Modify: `package.json` — зависимости и команды R‑7.
- Modify: `package-lock.json` — зафиксированное дерево зависимостей.
- Modify: `playwright.config.ts` — отдельные unit и `r7-desktop` projects,
  последовательный desktop worker.
- Modify: `.env.example` — несекретные пути и feature flags.
- Create: `src/config/r7-options.ts` — typed runtime configuration.
- Create: `src/fixtures/r7-fixtures.ts` — lifecycle fixtures desktop-прогона.
- Create: `scripts/run-r7-regression.ts` — единый FREE → ENTERPRISE orchestrator.

### CDP и Windows

- Create: `src/r7/cdp/cdp-client.ts` — transport и typed calls.
- Create: `src/r7/cdp/cdp-targets.ts` — discovery page target.
- Create: `tests/helpers/fake-cdp-server.ts` — локальный CDP test double.
- Create: `src/r7/windows/process-backend.ts` — абстракция процессов.
- Create: `src/r7/windows/r7-application.ts` — launch/attach/close.
- Create: `src/r7/windows/r7-paths.ts` — поиск exe и проверка версии.

### Slider Diagram

- Create: `src/r7/slider/selectors.ts` — устойчивые selectors.
- Create: `src/r7/slider/slider-diagram-driver.ts` — доменный API UI.
- Create: `src/r7/slider/bar-actions.ts` — операции `bar`.
- Create: `src/r7/slider/license-driver.ts` — FREE/ENTERPRISE UI.

### Артефакты и assertions

- Create: `src/artifacts/run-layout.ts` — пути run/role.
- Create: `src/artifacts/scenario-manifest.ts` — manifest schema.
- Create: `src/ooxml/pptx-inspector.ts` — ZIP/XML/model extraction.
- Create: `src/ooxml/slider-shape.ts` — marker и JSON schema.
- Create: `scripts/inspect-pptx.ts` — read-only CLI для эталонных PPTX.
- Create: `src/visual/r7-screenshot.ts` — full slide и chart crop.
- Create: `src/visual/watermark-assertion.ts` — role-specific watermark gate.

### Лицензирование

- Create: `src/licensing/key-workbook.ts` — безопасный выбор и зачёркивание.
- Create: `src/licensing/license-transition.ts` — переходы ролей.
- Create: `scripts/create-synthetic-license-fixture.ts` — генератор test workbook.
- Create: `test-data/licensing/synthetic-keys.xlsx` — только synthetic fixture.

### Сценарии и тесты

- Create: `src/scenarios/bar/bar-scenario.ts` — декларативный contract.
- Create: `src/scenarios/bar/bar-catalog.ts` — полный каталог.
- Create: `src/scenarios/bar/bar-runner.ts` — один сценарий на один слайд.
- Create: `tests/unit/**/*.spec.ts` — unit/contract tests новых компонентов.
- Create: `tests/r7-desktop/bar-free.spec.ts` — FREE-прогон.
- Create: `tests/r7-desktop/bar-enterprise.spec.ts` — активация и ENTERPRISE.
- Create: `tests/r7-desktop/license-negative.spec.ts` — негативные ключи.
- Create: `baselines/windows/free/bar/` — FREE PNG baselines.
- Create: `baselines/windows/enterprise/bar/` — ENTERPRISE PNG baselines.
- Create: `scripts/create-linked-data-fixture.ts` — генератор linked-data workbook.
- Create: `fixtures/bar/linked-data.xlsx` — synthetic linked-data fixture.

### Документация

- Modify: `README.md` — команды и граница R‑7.
- Modify: `docs/dev_guide/tech_stack.md` — CDP 1.3 и зависимости.
- Modify: `docs/dev_guide/writing_tests.md` — role/scenario правила.
- Create: `docs/dev_guide/r7-desktop-regression.md` — setup/runbook.

---

### Task 1: Конфигурационный foundation для R‑7 desktop

**Files:**

- Modify: `package.json`
- Modify: `package-lock.json`
- Modify: `playwright.config.ts`
- Modify: `.env.example`
- Create: `src/config/r7-options.ts`
- Create: `tests/unit/config/r7-options.spec.ts`

**Interfaces:**

- Produces:
  `loadR7Options(env?: NodeJS.ProcessEnv): R7Options`.
- `R7Options` содержит `enabled`, `executablePath`, `debugPort`,
  `keysWorkbookPath`, `artifactRoot`, `startupTimeoutMs`.

- [ ] **Step 1: Написать failing tests конфигурации**

```ts
import { expect, test } from "@playwright/test";
import { loadR7Options } from "../../../src/config/r7-options.js";

test("R7 desktop выключен по умолчанию", () => {
  expect(loadR7Options({}).enabled).toBe(false);
});

test("секретный workbook обязателен только для enterprise-прогона", () => {
  const options = loadR7Options({
    SLIDER_R7_RUNNER_ENABLED: "true",
    SLIDER_R7_EXECUTABLE:
      "C:\\Program Files\\R7-Office\\Editors-2025.4.1\\DesktopEditors.exe",
    SLIDER_R7_KEYS_WORKBOOK: "C:\\secure\\1DAY Slider Ai Key.xlsx"
  });
  expect(options.debugPort).toBe(8080);
  expect(options.keysWorkbookPath).toBe(
    "C:\\secure\\1DAY Slider Ai Key.xlsx"
  );
});
```

- [ ] **Step 2: Проверить ожидаемое падение**

Run:

```powershell
npx playwright test tests/unit/config/r7-options.spec.ts
```

Expected: FAIL с `Cannot find module .../r7-options.js`.

- [ ] **Step 3: Добавить зависимости и минимальную конфигурацию**

Run:

```powershell
npm install --save-dev ws @types/ws fflate exceljs
```

Создать:

```ts
// src/config/r7-options.ts
import path from "node:path";

export interface R7Options {
  enabled: boolean;
  executablePath: string;
  debugPort: number;
  keysWorkbookPath?: string;
  artifactRoot: string;
  startupTimeoutMs: number;
}

export function loadR7Options(
  env: NodeJS.ProcessEnv = process.env
): R7Options {
  return {
    enabled: env.SLIDER_R7_RUNNER_ENABLED === "true",
    executablePath:
      env.SLIDER_R7_EXECUTABLE ??
      "C:\\Program Files\\R7-Office\\Editors-2025.4.1\\DesktopEditors.exe",
    debugPort: Number(env.SLIDER_R7_DEBUG_PORT ?? "8080"),
    keysWorkbookPath: env.SLIDER_R7_KEYS_WORKBOOK,
    artifactRoot: path.resolve(env.SLIDER_R7_ARTIFACT_ROOT ?? "artifacts"),
    startupTimeoutMs: Number(env.SLIDER_R7_STARTUP_TIMEOUT_MS ?? "30000")
  };
}
```

В `playwright.config.ts` добавить project `unit` и последовательный project:

```ts
{
  name: "unit",
  testMatch: /tests\/unit\/.*\.spec\.ts/
},
{
  name: "r7-desktop",
  testMatch: /tests\/r7-desktop\/.*\.spec\.ts/,
  fullyParallel: false,
  workers: 1
}
```

На верхнем уровне конфигурации зафиксировать:

```ts
snapshotPathTemplate: "{testDir}/../baselines/{arg}"
```

В `.env.example` добавить только имена и безопасные примеры переменных.
Добавить npm scripts `test:unit`, `test:r7:free`, `test:r7:enterprise` и
`test:r7`. Последняя команда запускает `scripts/run-r7-regression.ts`, а не
вызывает два независимых Playwright-процесса без общего run id.

- [ ] **Step 4: Запустить config gates**

Run:

```powershell
npm run test:unit -- tests/unit/config/r7-options.spec.ts
npm run typecheck
npm run lint
```

Expected: все команды завершаются с exit code `0`.

- [ ] **Step 5: Commit**

```powershell
git add package.json package-lock.json playwright.config.ts .env.example src/config/r7-options.ts tests/unit/config/r7-options.spec.ts
git commit -m "test: add R7 desktop configuration"
```

---

### Task 2: Собственный CDP 1.3 transport

**Files:**

- Create: `src/r7/cdp/cdp-client.ts`
- Create: `src/r7/cdp/cdp-targets.ts`
- Create: `tests/helpers/fake-cdp-server.ts`
- Create: `tests/unit/r7/cdp-client.spec.ts`
- Create: `tests/unit/r7/cdp-targets.spec.ts`

**Interfaces:**

- Produces:
  `CdpClient.connect(url): Promise<CdpClient>`,
  `client.call<TResult>(method, params): Promise<TResult>`,
  `client.evaluate<T>(expression): Promise<T>`,
  `findPresentationTarget(port): Promise<CdpTarget>`.

- [ ] **Step 1: Написать tests transport и target discovery**

```ts
test("сопоставляет CDP response с исходным request", async () => {
  const server = await FakeCdpServer.start();
  const client = await CdpClient.connect(server.url);
  await expect(client.evaluate<number>("21 * 2")).resolves.toBe(42);
  await client.close();
  await server.close();
});

test("выбирает только page target презентации", async () => {
  const target = selectPresentationTarget([
    { type: "page", url: "file:///index.html", title: "Hello" },
    {
      type: "page",
      url: "file:///documents/index.html?doctype=presentation",
      title: "R7-OFFICE Documents",
      webSocketDebuggerUrl: "ws://127.0.0.1:8080/devtools/page/1"
    }
  ]);
  expect(target.webSocketDebuggerUrl).toContain("/devtools/page/1");
});
```

`FakeCdpServer` поднимается только на loopback через `WebSocketServer` из
пакета `ws`, возвращает `Runtime.evaluate` с тем же `id` и закрывает listener
в `close()`:

```ts
export class FakeCdpServer {
  static start(): Promise<FakeCdpServer>;
  readonly url: string;
  close(): Promise<void>;
}
```

- [ ] **Step 2: Проверить RED**

Run:

```powershell
npx playwright test tests/unit/r7/cdp-client.spec.ts tests/unit/r7/cdp-targets.spec.ts
```

Expected: FAIL из-за отсутствующих exports.

- [ ] **Step 3: Реализовать transport с timeout и CDP errors**

```ts
export class CdpProtocolError extends Error {
  constructor(
    readonly method: string,
    readonly code: number,
    message: string
  ) {
    super(`${method}: CDP ${code}: ${message}`);
  }
}

export class CdpClient {
  private sequence = 0;
  private readonly pending = new Map<
    number,
    { resolve(value: unknown): void; reject(error: Error): void }
  >();

  async evaluate<T>(expression: string): Promise<T> {
    const response = await this.call<{
      result: { value?: T; subtype?: string; description?: string };
      exceptionDetails?: { text: string };
    }>("Runtime.evaluate", {
      expression,
      returnByValue: true,
      awaitPromise: true
    });
    if (response.exceptionDetails || response.result.subtype === "error") {
      throw new Error(
        response.result.description ?? response.exceptionDetails?.text
      );
    }
    return response.result.value as T;
  }
}
```

`call` обязан удалять pending request при response, timeout, socket close и
ошибке. В логах допускаются method и request id, но не expression целиком.

- [ ] **Step 4: Проверить transport**

Run:

```powershell
npx playwright test tests/unit/r7/cdp-client.spec.ts tests/unit/r7/cdp-targets.spec.ts
npm run typecheck
```

Expected: PASS; тест socket-close не оставляет pending promises.

- [ ] **Step 5: Commit**

```powershell
git add src/r7/cdp tests/unit/r7/cdp-client.spec.ts tests/unit/r7/cdp-targets.spec.ts
git commit -m "test: add R7 CDP transport"
```

---

### Task 3: Windows application adapter и lifecycle fixture

**Files:**

- Create: `src/r7/windows/process-backend.ts`
- Create: `src/r7/windows/r7-paths.ts`
- Create: `src/r7/windows/r7-application.ts`
- Create: `src/fixtures/r7-fixtures.ts`
- Create: `tests/unit/r7/r7-application.spec.ts`
- Create: `tests/r7-desktop/launch-smoke.spec.ts`

**Interfaces:**

- Consumes: `R7Options`, `findPresentationTarget`, `CdpClient`.
- Produces:
  `R7Application.launchNewPresentation(): Promise<R7Session>`,
  `R7Application.openPresentation(path): Promise<R7Session>`,
  `R7Session.close({ save: boolean }): Promise<void>`.

- [ ] **Step 1: Написать unit tests аргументов и cleanup**

```ts
test("запускает новую презентацию с debug flag", async () => {
  const backend = new RecordingProcessBackend();
  const app = new R7Application(options, backend, targetDiscovery);
  await app.launchNewPresentation();
  expect(backend.lastArgs).toEqual([
    "--ascdesktop-support-debug-info",
    "--new:slide"
  ]);
});

test("не завершает чужой процесс на debug port", async () => {
  targetDiscovery.ownerExecutable = "other.exe";
  await expect(app.launchNewPresentation()).rejects.toThrow(
    "порт 8080 занят не Р‑7"
  );
  expect(backend.killedPids).toEqual([]);
});
```

- [ ] **Step 2: Проверить RED**

Run:

```powershell
npx playwright test tests/unit/r7/r7-application.spec.ts
```

Expected: FAIL из-за отсутствующего `R7Application`.

- [ ] **Step 3: Реализовать adapter**

```ts
export interface ProcessBackend {
  exists(path: string): Promise<boolean>;
  launch(executable: string, args: string[]): Promise<{ pid: number }>;
  executableForPid(pid: number): Promise<string | undefined>;
  terminate(pid: number): Promise<void>;
}

export interface R7Session {
  pid: number;
  cdp: CdpClient;
  close(options: { save: boolean }): Promise<void>;
}
```

Startup polling использует deadline, а не фиксированный sleep. Adapter
подключается только к target с `doctype=presentation`. Cleanup завершает только
PID, запущенный текущей fixture.

- [ ] **Step 4: Добавить controlled desktop smoke**

```ts
r7Test("открывает пустую презентацию в режиме отладки", async ({
  r7Session
}) => {
  const state = await r7Session.cdp.evaluate<string>("document.readyState");
  expect(state).toBe("complete");
});
```

Тест пропускается с
`SKIP(reason: SLIDER_R7_RUNNER_ENABLED is not true; ...)`, если flag выключен.

- [ ] **Step 5: Проверить unit и реальный smoke**

Run:

```powershell
npx playwright test tests/unit/r7/r7-application.spec.ts
$env:SLIDER_R7_RUNNER_ENABLED="true"
npx playwright test --project=r7-desktop tests/r7-desktop/launch-smoke.spec.ts
```

Expected: unit PASS; desktop smoke PASS на текущем ПК и закрывает созданную
сессию.

- [ ] **Step 6: Commit**

```powershell
git add src/r7/windows src/fixtures/r7-fixtures.ts tests/unit/r7/r7-application.spec.ts tests/r7-desktop/launch-smoke.spec.ts
git commit -m "test: add R7 Windows lifecycle"
```

---

### Task 4: Slider Diagram DOM driver

**Files:**

- Create: `src/r7/slider/selectors.ts`
- Create: `src/r7/slider/slider-diagram-driver.ts`
- Create: `src/r7/slider/bar-actions.ts`
- Create: `tests/unit/r7/slider-selectors.spec.ts`
- Create: `tests/r7-desktop/slider-ui-smoke.spec.ts`

**Interfaces:**

- Consumes: `CdpClient`.
- Produces:
  `openSliderTab()`, `openCreateChart()`,
  `selectChartType("bar")`, `setCreationOptions(options)`,
  `createChart()`, `saveAndCloseEditor()`, `readEditorState()`.

- [ ] **Step 1: Зафиксировать selectors contract**

```ts
export const sliderSelectors = {
  editorFrame: 'iframe[name="frameEditor"]',
  tab: 'li[data-layout-name="toolbar-slider-diagram"]',
  tabLink: 'a[data-tab="slider-diagram"]',
  panel: "#slider-diagram-panel",
  createChart: "#btn-create-chart button",
  pluginEditorFrame: 'iframe[name="pluginFrameEditor"]'
} as const;
```

Test запрещает selectors с `asc-gen\d+` и проверяет обязательные ключи.

- [ ] **Step 2: Проверить RED**

Run:

```powershell
npx playwright test tests/unit/r7/slider-selectors.spec.ts
```

Expected: FAIL из-за отсутствующего module.

- [ ] **Step 3: Реализовать driver с postcondition каждого действия**

```ts
export interface CreateBarOptions {
  direction: "up" | "down" | "left" | "right";
  rounded: boolean;
  gradient: boolean;
  axes: boolean;
  embedTheme: boolean;
}

export class SliderDiagramDriver {
  constructor(private readonly cdp: CdpClient) {}

  async openSliderTab(): Promise<void> {
    const active = await this.cdp.evaluate<boolean>(openSliderTabExpression);
    if (!active) throw new Error("вкладка Slider Diagram не стала активной");
  }
}
```

Expressions возвращают только компактные состояния. После `createChart`
driver ждёт UI editor и подтверждает `chartType === "bar"`.

- [ ] **Step 4: Реальный UI smoke без сохранения**

```ts
r7Test("открывает окно создания и выбирает bar", async ({ slider }) => {
  await slider.openSliderTab();
  await slider.openCreateChart();
  await slider.selectChartType("bar");
  expect(await slider.readSelectedChartType()).toBe("bar");
});
```

- [ ] **Step 5: Проверить**

Run:

```powershell
npx playwright test tests/unit/r7/slider-selectors.spec.ts
npx playwright test --project=r7-desktop tests/r7-desktop/slider-ui-smoke.spec.ts
```

Expected: PASS; на слайде не остаётся созданной диаграммы.

- [ ] **Step 6: Commit**

```powershell
git add src/r7/slider tests/unit/r7/slider-selectors.spec.ts tests/r7-desktop/slider-ui-smoke.spec.ts
git commit -m "test: add Slider Diagram DOM driver"
```

---

### Task 5: Run layout, scenario manifest и каталог `bar`

**Files:**

- Create: `src/artifacts/run-layout.ts`
- Create: `src/artifacts/scenario-manifest.ts`
- Create: `src/scenarios/bar/bar-scenario.ts`
- Create: `src/scenarios/bar/bar-catalog.ts`
- Create: `tests/unit/artifacts/run-layout.spec.ts`
- Create: `tests/unit/scenarios/bar-catalog.spec.ts`
- Modify: `.gitignore`

**Interfaces:**

- Produces:
  `createRunLayout(root, runId): RunLayout`,
  `BarScenario`,
  `BAR_SCENARIOS`,
  `writeScenarioManifest(path, manifest)`.

- [ ] **Step 1: Написать contract tests каталога**

```ts
test("каждый scenario id уникален и выполняется в двух ролях", () => {
  expect(new Set(BAR_SCENARIOS.map(x => x.id)).size).toBe(
    BAR_SCENARIOS.length
  );
  for (const scenario of BAR_SCENARIOS) {
    expect(scenario.roles).toEqual(["FREE", "ENTERPRISE"]);
  }
});

test("каталог покрывает четыре направления и все feature groups", () => {
  const covered = new Set(BAR_SCENARIOS.flatMap(x => x.coverage));
  const expected = [
    "creation",
    "data",
    "columns",
    "labels",
    "axes",
    "legend",
    "annotations",
    "links",
    "persistence",
    "license"
  ];
  expect([...covered]).toEqual(expect.arrayContaining(expected));
});
```

- [ ] **Step 2: Проверить RED**

Run:

```powershell
npx playwright test tests/unit/artifacts/run-layout.spec.ts tests/unit/scenarios/bar-catalog.spec.ts
```

Expected: FAIL из-за отсутствующих contracts.

- [ ] **Step 3: Реализовать schema**

```ts
export type SliderRole = "FREE" | "ENTERPRISE";

export interface BarScenario {
  id: string;
  title: string;
  roles: readonly ["FREE", "ENTERPRISE"];
  coverage: readonly BarCoverage[];
  setupData: readonly (readonly (string | number | null)[])[];
  actions: readonly BarAction[];
  expectedModel: Record<string, unknown>;
  expectedVisual: {
    fullSlide: string;
    chartCrop: string;
  };
}
```

Каталог содержит отдельные сценарии для всех групп утверждённой спецификации.
Pairwise creation cases задаются явным массивом; генератор случайных комбинаций
не используется.

- [ ] **Step 4: Реализовать layout**

```ts
export function createRunLayout(
  root: string,
  runId: string,
  role: SliderRole
) {
  const roleRoot = path.join(root, runId, role.toLowerCase());
  return {
    roleRoot,
    pptxPath: path.join(roleRoot, "bar.pptx"),
    manifestPath: path.join(roleRoot, "bar.manifest.json"),
    screenshotsRoot: path.join(roleRoot, "screenshots")
  };
}
```

Добавить `artifacts/` в `.gitignore`.

- [ ] **Step 5: Проверить**

Run:

```powershell
npx playwright test tests/unit/artifacts tests/unit/scenarios
npm run typecheck
```

Expected: PASS; каталог не содержит дубликатов и полностью покрывает feature
groups.

- [ ] **Step 6: Commit**

```powershell
git add .gitignore src/artifacts src/scenarios tests/unit/artifacts tests/unit/scenarios
git commit -m "test: define bar regression catalog"
```

---

### Task 6: OOXML inspector Slider Diagram

**Files:**

- Create: `src/ooxml/slider-shape.ts`
- Create: `src/ooxml/pptx-inspector.ts`
- Create: `scripts/inspect-pptx.ts`
- Create: `tests/unit/ooxml/pptx-inspector.spec.ts`
- Create: `test-data/ooxml/bar-minimal.pptx`

**Interfaces:**

- Produces:
  `inspectSliderShapes(pptxPath): Promise<SliderShape[]>`,
  `findShapeByScenarioId(shapes, id): SliderShape`.

- [ ] **Step 1: Добавить failing extraction tests**

```ts
test("извлекает bar JSON из cNvPr title", async () => {
  const shapes = await inspectSliderShapes(
    "test-data/ooxml/bar-minimal.pptx"
  );
  expect(shapes).toHaveLength(1);
  expect(shapes[0]).toMatchObject({
    slideNumber: 1,
    chartType: "bar"
  });
  expect(shapes[0].shapeName).toMatch(/^SLIDERAIWATERFALLCHART!/);
});

test("сообщает номер слайда при повреждённом JSON", async () => {
  await expect(inspectSliderShapes(corruptFixture)).rejects.toThrow(
    "slide1.xml"
  );
});
```

- [ ] **Step 2: Проверить RED**

Run:

```powershell
npx playwright test tests/unit/ooxml/pptx-inspector.spec.ts
```

Expected: FAIL из-за отсутствующего inspector.

- [ ] **Step 3: Реализовать ZIP/XML extraction**

```ts
export const SLIDER_SHAPE_PREFIX = "SLIDERAIWATERFALLCHART!";

export interface SliderShape {
  slideNumber: number;
  shapeName: string;
  chartType: string;
  schemaVersion: number;
  editorVersion: string;
  model: Record<string, unknown>;
}
```

Использовать `unzipSync` из `fflate`. Для XML реализовать узкий parser
`cNvPr` attributes с корректным decode `&quot;`, `&amp;`, `&lt;`, `&gt;` и
`&#...;`; сторонний full DOM parser не добавлять. Слайды сортировать численно.

`scripts/inspect-pptx.ts` принимает ровно один путь и флаг `--summary`, вызывает
`inspectSliderShapes`, выводит только количество shapes, уникальные chart types
и версии редактора. Модели и `title` целиком CLI не печатает.

- [ ] **Step 4: Добавить meaningful model assertion**

```ts
export function expectModelSubset(
  actual: Record<string, unknown>,
  expected: Record<string, unknown>
): void {
  expect(actual).toMatchObject(expected);
}
```

Не сравнивать GUID и полный JSON побайтово.

- [ ] **Step 5: Проверить на fixture и эталоне**

Run:

```powershell
npx playwright test tests/unit/ooxml/pptx-inspector.spec.ts
npx tsx scripts/inspect-pptx.ts "C:\Users\qa\Documents\testPresa-PP.pptx" --summary
```

Expected: unit PASS; summary сообщает `23` shapes и `12` chart types, не
перезаписывая файл.

- [ ] **Step 6: Commit**

```powershell
git add src/ooxml tests/unit/ooxml test-data/ooxml scripts/inspect-pptx.ts
git commit -m "test: inspect Slider Diagram OOXML"
```

---

### Task 7: Visual assertions в Р‑7

**Files:**

- Create: `src/visual/r7-screenshot.ts`
- Create: `src/visual/watermark-assertion.ts`
- Create: `tests/unit/visual/watermark-assertion.spec.ts`
- Create: `tests/r7-desktop/visual-smoke.spec.ts`
- Create: `baselines/windows/free/bar/.gitkeep`
- Create: `baselines/windows/enterprise/bar/.gitkeep`

**Interfaces:**

- Consumes: `CdpClient`, `SliderRole`, scenario baseline names.
- Produces:
  `captureSlide(): Promise<Buffer>`,
  `captureChartCrop(): Promise<Buffer>`,
  `assertRoleWatermark(role, model, screenshot): Promise<void>`.

- [ ] **Step 1: Написать failing watermark policy tests**

```ts
test("FREE требует водяной знак", () => {
  expect(watermarkExpectation("FREE")).toEqual({ required: true });
});

test("ENTERPRISE запрещает водяной знак", () => {
  expect(watermarkExpectation("ENTERPRISE")).toEqual({ required: false });
});
```

- [ ] **Step 2: Проверить RED**

Run:

```powershell
npx playwright test tests/unit/visual/watermark-assertion.spec.ts
```

Expected: FAIL из-за отсутствующего module.

- [ ] **Step 3: Реализовать CDP screenshot**

```ts
export async function capturePng(
  cdp: CdpClient,
  clip?: { x: number; y: number; width: number; height: number; scale: 1 }
): Promise<Buffer> {
  const result = await cdp.call<{ data: string }>("Page.captureScreenshot", {
    format: "png",
    fromSurface: true,
    ...(clip ? { clip } : {})
  });
  return Buffer.from(result.data, "base64");
}
```

Bounding box диаграммы получать из фактического объекта/canvas после повторного
открытия. Нулевая ширина или высота — инфраструктурная ошибка.

- [ ] **Step 4: Подключить Playwright snapshot assertions**

```ts
expect(fullSlide).toMatchSnapshot(
  path.join("windows", role.toLowerCase(), "bar", `${scenario.id}-slide.png`)
);
expect(chartCrop).toMatchSnapshot(
  path.join("windows", role.toLowerCase(), "bar", `${scenario.id}-chart.png`)
);
```

Initial baseline создаётся только явным запуском с `--update-snapshots` и
проверяется вручную перед commit.

- [ ] **Step 5: Проверить**

Run:

```powershell
npx playwright test tests/unit/visual
npx playwright test --project=r7-desktop tests/r7-desktop/visual-smoke.spec.ts
```

Expected: unit PASS; desktop smoke сохраняет full slide и chart crop, actual
размеры ненулевые.

- [ ] **Step 6: Commit**

```powershell
git add src/visual tests/unit/visual tests/r7-desktop/visual-smoke.spec.ts baselines/windows
git commit -m "test: add R7 visual assertions"
```

---

### Task 8: Безопасный workbook ключей и переход ролей

**Files:**

- Create: `src/licensing/key-workbook.ts`
- Create: `src/licensing/license-transition.ts`
- Create: `src/r7/slider/license-driver.ts`
- Create: `tests/unit/licensing/key-workbook.spec.ts`
- Create: `tests/unit/licensing/license-transition.spec.ts`
- Create: `scripts/create-synthetic-license-fixture.ts`
- Create: `test-data/licensing/synthetic-keys.xlsx`

**Interfaces:**

- Produces:
  `findNextUnusedKey(path): Promise<KeyHandle>`,
  `markKeyUsed(handle): Promise<void>`,
  `LicenseTransition.toEnterprise(): Promise<void>`,
  `LicenseTransition.toFree(): Promise<void>`.
- `KeyHandle` не сериализуется и не реализует `toJSON`.

- [ ] **Step 1: Создать synthetic workbook и failing tests**

Сначала создать воспроизводимую fixture:

```ts
const workbook = new ExcelJS.Workbook();
const sheet = workbook.addWorksheet("Keys");
sheet.getCell("A2").value = "SYNTHETIC-USED";
sheet.getCell("A2").font = { strike: true };
sheet.getCell("A3").value = "SYNTHETIC-KEY";
sheet.getCell("A4").value = "SYNTHETIC-NEXT";
await workbook.xlsx.writeFile("test-data/licensing/synthetic-keys.xlsx");
```

Run: `npx tsx scripts/create-synthetic-license-fixture.ts`.

```ts
test("выбирает первую незачёркнутую ячейку", async () => {
  const handle = await findNextUnusedKey(syntheticWorkbook);
  expect(handle.cellAddress).toBe("A3");
  expect(JSON.stringify(handle)).not.toContain("SYNTHETIC-KEY");
});

test("зачёркивает только подтверждённый ключ", async () => {
  const handle = await findNextUnusedKey(copyOfSyntheticWorkbook);
  await markKeyUsed(handle);
  expect(await readStrike(copyOfSyntheticWorkbook, "A3")).toBe(true);
  expect(await readStrike(copyOfSyntheticWorkbook, "A4")).toBe(false);
});
```

- [ ] **Step 2: Проверить RED**

Run:

```powershell
npx playwright test tests/unit/licensing/key-workbook.spec.ts
```

Expected: FAIL из-за отсутствующего workbook service.

- [ ] **Step 3: Реализовать workbook service**

```ts
export class KeyHandle {
  constructor(
    readonly workbookPath: string,
    readonly sheetName: string,
    readonly cellAddress: string,
    private readonly secret: string
  ) {}

  value(): string {
    return this.secret;
  }

  toJSON(): { sheetName: string; cellAddress: string } {
    return {
      sheetName: this.sheetName,
      cellAddress: this.cellAddress
    };
  }
}
```

`exceljs` загружает существующий workbook и меняет только
`cell.font = { ...cell.font, strike: true }`. Сохранение выполняется через
временный sibling-файл с явно вычисленным и проверенным родительским каталогом
и атомарную замену исходного только после успешной записи. Временный файл
удаляется при ошибке. Значение ключа не попадает в exception, reporter или
manifest.

- [ ] **Step 4: Реализовать license transition**

```ts
async toEnterprise(): Promise<void> {
  const key = await this.workbook.findNextUnusedKey();
  await this.ui.activate(key.value());
  await this.ui.expectRole("ENTERPRISE");
  await this.restartAndExpectRole("ENTERPRISE");
  await this.workbook.markKeyUsed(key);
}
```

Ни один catch/log не включает `key.value()`. `toFree` деактивирует лицензию,
перезапускает Р‑7 и подтверждает `FREE`.

- [ ] **Step 5: Проверить**

Run:

```powershell
npx playwright test tests/unit/licensing
npm run typecheck
```

Expected: PASS; synthetic secret отсутствует в test output и JSON handle.

- [ ] **Step 6: Commit**

```powershell
git add src/licensing src/r7/slider/license-driver.ts tests/unit/licensing test-data/licensing
git commit -m "test: add secure license transitions"
```

---

### Task 9: Создание роли-специфичного `bar.pptx` и повторное открытие

**Files:**

- Create: `src/scenarios/bar/bar-runner.ts`
- Create: `scripts/run-r7-regression.ts`
- Create: `tests/r7-desktop/bar-free.spec.ts`
- Create: `tests/r7-desktop/bar-enterprise.spec.ts`
- Modify: `src/fixtures/r7-fixtures.ts`

**Interfaces:**

- Consumes: `BAR_SCENARIOS`, `SliderDiagramDriver`, `RunLayout`,
  `inspectSliderShapes`, visual assertions, `LicenseTransition`.
- Produces:
  `runBarRole(role, scenarios): Promise<BarRunResult>`,
  единый `SLIDER_R7_RUN_ID` для обеих ролей.

- [ ] **Step 1: Написать failing orchestration unit test**

```ts
test("каждый сценарий начинает на новом слайде", async () => {
  await runBarRole("FREE", [scenarioA, scenarioB], harness);
  expect(harness.events).toEqual([
    "new-slide:bar.creation.a",
    "create:bar.creation.a",
    "save:bar.creation.a",
    "new-slide:bar.creation.b",
    "create:bar.creation.b",
    "save:bar.creation.b"
  ]);
});
```

- [ ] **Step 2: Проверить RED**

Run:

```powershell
npx playwright test tests/unit/scenarios/bar-runner.spec.ts
```

Expected: FAIL из-за отсутствующего runner.

- [ ] **Step 3: Реализовать orchestration**

```ts
for (const scenario of scenarios) {
  await presentation.addBlankSlide(scenario.id);
  await slider.createBar(scenario.creation);
  await slider.setData(scenario.setupData);
  for (const action of scenario.actions) {
    await barActions.execute(action);
  }
  await slider.saveAndCloseEditor();
  manifest.addScenario(scenario);
}
await presentation.saveAs(layout.pptxPath);
await session.close({ save: true });
```

После повторного открытия runner для каждого слайда выполняет OOXML subset,
full slide snapshot, chart crop snapshot и watermark assertion.

- [ ] **Step 4: Реализовать FREE spec**

```ts
r7Test.describe.serial("bar FREE regression", () => {
  r7Test("выполняет каталог и сохраняет bar.pptx", async ({ barHarness }) => {
    await barHarness.license.expectRole("FREE");
    const result = await barHarness.runRole("FREE", BAR_SCENARIOS);
    expect(result.pptxPath).toMatch(/[\\/]free[\\/]bar\.pptx$/);
  });
});
```

- [ ] **Step 5: Реализовать ENTERPRISE spec с prerequisite FREE**

ENTERPRISE test проверяет наличие завершённого FREE manifest текущего run id.
Если его нет, тест завершается явной ошибкой
`FREE regression must complete before activation`, а не активирует ключ.

`scripts/run-r7-regression.ts` создаёт `SLIDER_R7_RUN_ID` один раз (или
использует переданный), запускает `test:r7:free`, проверяет код `0` и только
затем запускает `test:r7:enterprise` с тем же environment. При падении FREE
скрипт возвращает его exit code и не читает workbook ключей.

```ts
const runId = process.env.SLIDER_R7_RUN_ID ?? createRunId();
await runPlaywright("test:r7:free", { SLIDER_R7_RUN_ID: runId });
await runPlaywright("test:r7:enterprise", { SLIDER_R7_RUN_ID: runId });
```

- [ ] **Step 6: Проверить на минимальном catalog slice**

Run:

```powershell
$env:SLIDER_R7_RUNNER_ENABLED="true"
npx playwright test --project=r7-desktop tests/r7-desktop/bar-free.spec.ts --grep "creation smoke"
```

Expected: PASS; создан
`artifacts/<run-id>/free/bar.pptx` с одним Slider shape.

- [ ] **Step 7: Commit**

```powershell
git add src/scenarios/bar/bar-runner.ts src/fixtures/r7-fixtures.ts scripts/run-r7-regression.ts tests/unit/scenarios/bar-runner.spec.ts tests/r7-desktop/bar-free.spec.ts tests/r7-desktop/bar-enterprise.spec.ts
git commit -m "test: orchestrate role-based bar regression"
```

---

### Task 10: Реализовать полный набор действий `bar`

**Files:**

- Modify: `src/r7/slider/bar-actions.ts`
- Modify: `src/scenarios/bar/bar-catalog.ts`
- Create: `scripts/create-linked-data-fixture.ts`
- Create: `fixtures/bar/linked-data.xlsx`
- Create: `tests/unit/scenarios/bar-coverage.spec.ts`
- Modify: `tests/r7-desktop/bar-free.spec.ts`

**Interfaces:**

- Consumes: `BarAction`, `SliderDiagramDriver`.
- Produces:
  `BarActions.execute(action): Promise<void>` для каждого action kind каталога.

- [ ] **Step 1: Добавить exhaustive type test**

До теста создать воспроизводимый файл для сценариев data links:

```ts
const workbook = new ExcelJS.Workbook();
const sheet = workbook.addWorksheet("Data");
sheet.addRows([
  ["Категория", "План", "Факт"],
  ["A", 10, 12],
  ["B", 20, 18],
  ["C", 30, 31]
]);
await workbook.xlsx.writeFile("fixtures/bar/linked-data.xlsx");
```

Run: `npx tsx scripts/create-linked-data-fixture.ts`.

```ts
export function assertNever(value: never): never {
  throw new Error(`Неизвестное действие bar: ${JSON.stringify(value)}`);
}

switch (action.kind) {
  case "set-data":
  case "transpose-data":
  case "transpose-chart":
  case "toggle-total-row":
  case "set-fill":
  case "set-border":
  case "set-shadow":
  case "set-bar-width":
  case "set-category-width":
  case "set-rounded":
  case "set-label":
  case "set-axis":
  case "set-grid":
  case "set-legend":
  case "set-data-table":
  case "add-annotation":
  case "edit-annotation":
  case "delete-annotation":
  case "set-data-link":
  case "undo":
  case "redo":
    break;
  default:
    assertNever(action);
}
```

Coverage test сопоставляет каждый `BarAction["kind"]` как минимум одному
scenario ID.

- [ ] **Step 2: Проверить RED для ещё не реализованных actions**

Run:

```powershell
npx playwright test tests/unit/scenarios/bar-coverage.spec.ts
```

Expected: FAIL со списком непокрытых action kinds.

- [ ] **Step 3: Реализовать actions группами с postconditions**

Порядок групп:

1. creation и data;
2. columns и categories;
3. labels;
4. axes и grid;
5. legend и data table;
6. annotations;
7. data links;
8. persistence и undo/redo.

Каждый handler после DOM-действия читает compact state и сравнивает его с
запрошенным значением. Handler не делает повторный click после неизвестного
состояния.

- [ ] **Step 4: После каждой группы запускать unit и один desktop scenario**

Run pattern:

```powershell
npx playwright test tests/unit/scenarios/bar-coverage.spec.ts
npx playwright test --project=r7-desktop tests/r7-desktop/bar-free.spec.ts --grep "@labels"
```

Expected: PASS для реализованной группы; OOXML subset подтверждает изменение.

- [ ] **Step 5: Проверить полный FREE-каталог**

Run:

```powershell
npm run test:r7:free
```

Expected: PASS; `bar.manifest.json` содержит каждый scenario ID ровно один раз,
число Slider shapes равно числу выполненных сценариев.

- [ ] **Step 6: Commit**

```powershell
git add src/r7/slider/bar-actions.ts src/scenarios/bar/bar-catalog.ts scripts/create-linked-data-fixture.ts tests/unit/scenarios/bar-coverage.spec.ts tests/r7-desktop/bar-free.spec.ts fixtures/bar
git commit -m "test: cover complete bar functionality"
```

---

### Task 11: Негативные лицензии и полный ENTERPRISE-прогон

**Files:**

- Create: `tests/r7-desktop/license-negative.spec.ts`
- Modify: `tests/r7-desktop/bar-enterprise.spec.ts`
- Modify: `src/licensing/license-transition.ts`

**Interfaces:**

- Consumes: `KeyWorkbook`, `LicenseDriver`, FREE completion manifest.
- Produces: role transition report без ключа.

- [ ] **Step 1: Написать негативные role scenarios**

```ts
r7Test("зачёркнутый ключ не меняет FREE", async ({ licenseHarness }) => {
  const used = await licenseHarness.keys.firstUsedKey();
  await licenseHarness.ui.activate(used.value());
  await licenseHarness.ui.expectRole("FREE");
  expect(await licenseHarness.keys.isStruck(used)).toBe(true);
});

r7Test("неверный формат не сохраняется", async ({ licenseHarness }) => {
  await licenseHarness.ui.activate("INVALID-SYNTHETIC-FORMAT");
  await licenseHarness.ui.expectRole("FREE");
});
```

Значение реального зачёркнутого ключа не попадает в title и attachments.

- [ ] **Step 2: Проверить negatives в FREE до нового ключа**

Run:

```powershell
npx playwright test --project=r7-desktop tests/r7-desktop/license-negative.spec.ts
```

Expected: PASS; роль остаётся `FREE`, workbook не меняется.

- [ ] **Step 3: Выполнить успешную активацию и точечное зачёркивание**

Run:

```powershell
npx playwright test --project=r7-desktop tests/r7-desktop/bar-enterprise.spec.ts --grep "@activation"
```

Expected: PASS; UI и повторный запуск показывают `ENTERPRISE`; только после
этого одна ранее незачёркнутая ячейка становится зачёркнутой.

- [ ] **Step 4: Выполнить полный ENTERPRISE-каталог**

Run:

```powershell
npx playwright test --project=r7-desktop tests/r7-desktop/bar-enterprise.spec.ts --grep-invert "@activation"
```

Expected: PASS; создан `enterprise/bar.pptx`; все screenshots не содержат
FREE watermark.

- [ ] **Step 5: Проверить деактивацию**

Run:

```powershell
npx playwright test --project=r7-desktop tests/r7-desktop/bar-enterprise.spec.ts --grep "@deactivation"
```

Expected: PASS; после перезапуска роль `FREE`.

- [ ] **Step 6: Secret scan и commit**

Run:

```powershell
git diff --cached
rg -l -i "licenseKey|1DAY|SLIDER_R7_KEYS_WORKBOOK" artifacts test-results playwright-report
```

Expected: поиск не возвращает имён файлов. Команда использует только названия
полей как шаблоны и режим `-l`, поэтому содержимое совпадений не печатается.
Затем:

```powershell
git add tests/r7-desktop/license-negative.spec.ts tests/r7-desktop/bar-enterprise.spec.ts src/licensing/license-transition.ts
git commit -m "test: verify FREE and ENTERPRISE roles"
```

---

### Task 12: Runbook, baselines и итоговые gates

**Files:**

- Modify: `README.md`
- Modify: `docs/dev_guide/tech_stack.md`
- Modify: `docs/dev_guide/writing_tests.md`
- Create: `docs/dev_guide/r7-desktop-regression.md`
- Modify: `.gitlab-ci.yml`
- Modify: `baselines/windows/free/bar/*.png`
- Modify: `baselines/windows/enterprise/bar/*.png`

**Interfaces:**

- Produces документированные команды локального запуска и manual CI job.

- [ ] **Step 1: Описать setup и команды**

Runbook обязан содержать:

```powershell
npm ci
npm run test:unit
$env:SLIDER_R7_RUNNER_ENABLED="true"
$env:SLIDER_R7_EXECUTABLE="C:\Program Files\R7-Office\Editors-2025.4.1\DesktopEditors.exe"
$env:SLIDER_R7_KEYS_WORKBOOK="<локальный путь вне git>"
npm run test:r7:free
npm run test:r7
```

Также описать интерактивную сессию, порт 8080, порядок FREE → ENTERPRISE,
обновление baselines и диагностику.

- [ ] **Step 2: Добавить manual Windows CI job**

Job запускается только на tagged Windows runner и имеет `when: manual`.
Переменная пути workbook задаётся защищённой CI-конфигурацией; значение и файл
не публикуются как artifact. Обычный pipeline выполняет только unit/static
слои.

- [ ] **Step 3: Создать и вручную проверить baselines**

Run:

```powershell
npm run test:r7:free -- --update-snapshots
npm run test:r7 -- --update-snapshots
```

Expected: PNG размещены отдельно в `windows/free/bar` и
`windows/enterprise/bar`. Визуально проверить каждый baseline перед staging.

- [ ] **Step 4: Выполнить полный verification suite**

Run:

```powershell
npm run lint
npm run typecheck
npm run test:unit
npm run test:inventory
npm run test:contract
npm run test:webview
npm run qa:inventory
npm run qa:guard
npm run test:r7
git diff --check
```

Expected:

- все static/unit/contract suites PASS;
- existing webview suites не регрессируют;
- R‑7 suite выполняется последовательно;
- FREE и ENTERPRISE PPTX существуют;
- manifests полны;
- screenshots соответствуют baselines;
- product repos clean.

- [ ] **Step 5: Выполнить Codex hooks из `CodexCLI`**

Run:

```powershell
pwsh -NoProfile -File C:\work\slider\CodexCLI\scripts\codex-hooks\Invoke-CodexHook.ps1 -Phase pre-commit
pwsh -NoProfile -File C:\work\slider\CodexCLI\scripts\codex-hooks\Invoke-CodexHook.ps1 -Phase post-task
```

Expected: нет `FAIL`; каждый `WARN` объяснён в отчёте.

- [ ] **Step 6: Финальный commit и push**

```powershell
git add README.md docs .gitlab-ci.yml baselines package.json package-lock.json
git commit -m "docs: add R7 bar regression runbook"
git push origin main-charts
```

---

## Итоговая трассировка спецификации

| Требование | Tasks |
| --- | --- |
| CDP 1.3 вместо `connectOverCDP` | 2–4 |
| Windows launch/debug lifecycle | 3 |
| Устойчивые DOM selectors | 4 |
| Отдельный слайд на сценарий | 5, 9 |
| Отдельный `bar.pptx` на роль | 5, 9 |
| Полный функционал `bar` | 5, 10 |
| OOXML assertions | 6, 9–10 |
| Full slide и chart crop | 7, 9 |
| FREE/ENTERPRISE и watermark | 7–9, 11 |
| Ключи и зачёркивание | 8, 11 |
| Негативные ключи | 11 |
| Повторное открытие | 9–10 |
| Data links | 10 |
| Подготовка к macOS | границы adapter в 3–4 |
| Runbook и проверки | 12 |
