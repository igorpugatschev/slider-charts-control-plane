# Быстрый headless-регресс — исследование 20.10.2026

## Проверенная база и ограничения

Исследованы charts-autotests aa3b84c, core c9cee597 и текущие playwright.config.ts, package.json, rstest.config.ts. Это source/config research, новые тестовые прогоны здесь **NOT_RUN**. Установленный Windows payload rc.3 не имеет доказанной привязки к core commit; package core по-прежнему содержит version12.0.0-rc.1. Headless PASS не заменяет ретест установленного Р-7/PowerPoint/Excel.

SocratiCode health: Docker/Qdrant/Ollama OK. Core green3725 chunks, graph1190/4382, watcher active; последнее incremental completed0files. FW green2515, watcher active, incremental building graph18/18: **INDEX_STALE** для текущих FW изменений, поэтому результаты поиска подтверждены exact-content чтением. includeLinked search `webview browser headless editor smoke static contract source payload tests` нашёл webview suites. Graph: `editor-bootstrap.spec.ts → ChartEditorPage → config/paths.ts`; impact ChartEditorPage — один bootstrap caller. Symbol flow для файла не разрешён (**NO_SYMBOL**); цепочка проверена точным source, runtime bridge — **DYNAMIC_RUNTIME**. Исследование не останавливает watchers и не читает env-файлы.

## Уже исполняемые быстрые слои

Команды из C:/home/qa/slider/charts-autotests. Для одновременных процессов нужен уникальный run-id/каталог; `--reporter=line` исключает коллизии общих HTML/JUnit отчётов. Можно запускать независимо от native GUI:

```powershell
npx playwright test --project=unit --reporter=line --output=artifacts/headless-unit-<run-id>
npx playwright test --project=contract --project=inventory --project=config --reporter=line --output=artifacts/headless-contract-<run-id>
npx playwright test --project=webview-chromium --reporter=line --output=artifacts/headless-webview-<run-id>
npm run typecheck
npm run lint
```

Playwright fullyParallel=true; CI ограничен2workers. В webview используется Chromium без --headed, отдельного webServer нет. `editor-bootstrap.spec.ts` требует уже доступный SLIDER_EDITOR_BASE_URL (default127.0.0.1:5173), иначе SKIP; он проверяет только загрузку/URL/console. `webview-bridge-mock.spec.ts` и `error-forwarding.spec.ts` работают с data:text/html и mock postMessage. Их PASS доказывает bridge harness, а не редактор установленного payload.

Contract suites browser-message/office-shape/rpc проверяют схемы и локальные fixtures. Inventory проверяет source layout/metadata. Unit проверяет helpers/oracles/guards. Ни один из этих слоёв сам по себе не доказывает COM/VSTO, SDK, OLE, SaveAs, полный host restart или native picker. Проекты desktop-office/r7-desktop/r7-macos нельзя включать в headless lane по одному признаку Playwright: они управляют реальным приложением; r7-desktop уже ограничен1worker. Для desktop-office конфигурация сама не обеспечивает GUI exclusivity.

## Core/component слой, который уже существует

Core `npm test` = `rstest run`; jsdom, Sass/Svelte plugins, setup localStorage. Include src/**/*.test.ts и svelte-gantt/src/**/*.test.ts; customannotations исключены TODO. Приоритетные существующие файлы:

- CF: src/utils/conditionalFormattingRules.test.ts; src/utils/xlsxConditionalFormattingParser.test.ts; src/tests/utils/conditionalFormatting.test.ts.
- Импорт/состояния: src/controllers/spreadsheet/XLSXPreviewSpreadsheetController.test.ts; src/controllers/spreadsheet/chartSpreadsheetController.test.ts.
- Формулы: src/tests/utils/luckysheetFormula.test.ts; warning: src/views/warningWindow.test.ts.
- TEXT parsing/templates: src/utils/richLabelTextUtils.test.ts; src/utils/templatesUtils.test.ts.

Это реальные source tests, но **NOT_RUN здесь**: node_modules/.bin/rstest.cmd отсутствует. Coverage включён и пишет отчёты; read-only source feed нельзя превращать в рабочий build/test checkout. После отдельной подготовки разрешённого writable окружения базовая команда `npm test`; точечные CLI-флаги сначала проверить по установленному rstest, не предполагать совместимость с Vitest. Нынешние jsdom tests используют программные события/DOM и не доказывают native keyboard или реальную геометрию canvas/шрифтов.

`npm run build` генерирует validators и запускает rsbuild; rsbuild config загружает environments/*.env и вычисляет output в установленный R7 sdkjs-plugins и MS ChartEditorWeb. Поэтому build/dev не запускались. Ни безопасный immutable bundle server, ни полноценный browser product harness сейчас не квалифицированы. Подготовка такого слоя требует отдельного разрешённого writable build окружения, SHA payload, явного host bridge contract и начальной квалификации по native результатам; mock не выдавать за host.

## Приоритет fast-layer регресса

| Поведение | Что уже переиспользовать | Что ещё доказать |
| --- | --- | --- |
| CF inclusive | Parser/rules/vendor jsdom tests; FW ms-cf-fixtures, ms-cf-artifact-verifier и snapshot-oracle unit | На независимых входах equalMean5 проверить parser→normalization→crop→evaluator; затем actual bundle browser. Текущий native FAIL не превращается в PASS от unit |
| CF top/bottom percent | Те же source tests и qualified edges fixtures/native Excel reference | Минимальная непустая группа для10% трёх значений; отдельно границы/дубликаты. Не писать универсальный ceil oracle без независимого Excel подтверждения |
| CF manager persistence | FW tests/unit/ms-cf-priority-transition-oracle.spec.ts и чистый verifyPriorityTransitions | Component roundtrip Confirm→serialization→restore с независимым user-order oracle; native restart остаётся отдельным host gate. Synthetic unit проверяет verifier, а не исправление продукта |
| TEXT height | richLabelTextUtils/templates source tests; FW multiline-label-evaluate-syntax unit | jsdom не измеряет настоящую высоту. Browser layer должен загрузить реальные шрифты/DOM/canvas; mixed20/18/20/20, uniform20, повторное редактирование. Native full restart/OLE отдельно |
| Формулы/уведомление | luckysheetFormula source tests; FW unsupported-formula-warning-fixture, warning-observer, r7/hint-keyboard-probe unit | Pure validator SUM/XLOOKUP и корректность fixture отдельно от видимого warning/once-per-preview; prefix suggestions отдельно от calc. Browser trusted keyboard и caret должны быть квалифицированы; host import и persistence не подменять |

Изолированные целевые FW unit можно запускать перечислением фактических spec paths с `--project=unit --reporter=line --output=...`. Проверки fixtures/oracles должны отвергать неверный SHA, host/chart ID, пустые/перекрытые samples и несовпадающие данные; expected нельзя вычислять тем же product evaluator. Подтверждённые ранее native reference и ручной Confirm — независимая база; прямое повторение source алгоритма не является oracle.

## Порядок выполнения

1. Сейчас параллельно native lane запускать FW unit и contract/inventory/config с раздельными output. Проверять число PASS/SKIP и причины, не только exit0.
2. Отдельно запускать webview harness; отсутствие editor URL учитывать как SKIP, не acceptance.
3. Подготовить writable core test окружение и выполнить существующие jsdom suites, не меняя read-only feed/installed payload.
4. По пробелам CF/TEXT/formulas спроектировать actual-bundle browser/component tests с независимыми oracle; связать source/payload SHA. Это пока **NOT_IMPLEMENTED/NOT_RUN**, а не готовый регресс.
5. Native четыре host сохраняют эксклюзивность GUI, документ/SDK/OLE/restart gates. Headless результаты присоединять как отдельный слой, не отменяя подтверждённых rc.3 CF FAIL.
