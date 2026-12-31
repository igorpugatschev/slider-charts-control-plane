# Исходники и эквивалентность решений — основа платформенного переноса

Дата: 29.10.2026. Это структурное и точное source-исследование для [плана](platform-parity-plan.md), не аттестация идентичности всех установленных пакетов.

## Context gate

Fetch четырёх repositories повторён. CP/main `a6b3c477`, FW/main `d45d89c7`; новых удалённых commits этих main не обнаружено. CP dirty содержит наш предыдущий аудит. Remote PROJECT_STATUS прочитан в предыдущем аудите, текущая локальная Windows-запись — его дополнение. Product roots чистые, detached; изменения в них не вносились.

| Graphify repository | Source SHA | Fingerprint sha256 | Nodes / edges |
|---|---|---|---:|
| charts-autotests | d45d89c7090ea45286a3586e64d422181fce1fb1 | 0868fba02ef4f3e46d133c44091ccbc0f1557aa9a59a0fe8cf437fa3d0bb3e06 | 6582 / 16785 |
| slider-charts-core | 77b9dd9a8079c775b931be8cc1a03ce4c071ffa9 | a036054c1966af1dcda0225289c2611e4ca709fa56a73874351dce682bb28426 | 10661 / 28500 |
| slider-charts-ms-office | 57fed5f9374def82c64c5c0c55f3c7003effe305 | 4525b1b7df482cbb322a86d7ad3d1dd2652f275bad401b3b92d92b6820c64015 | 5226 / 11950 |

Ensure каждого графа READY; CP refreshed из-за новых docs, 4281 узел. Project paths: `.reports/graphify/workspace/<repository>` относительно control-plane; source roots — соответствующие отдельные checkout, не каталог графа. Исторические абсолютные Windows paths остаются только в ignored receipts/локальном registry.

Реальные MCP query receipts сохранены локально в `.reports/platform-parity-20261029/graphify-receipts.json` (13 query_graph). graph_stats core: 10661 nodes, 28500 edges, 97% EXTRACTED/3% INFERRED. Запросы: `rsbuild.config.ts`, `registerDefaultCharts`, `R7ExcelAdapter`, `MSOfficeExcelAdapter`, `externalLegendController`, `GanttChartController`, `ChartEditorControllerFabric`, `runOwnedWindowsHost`, `transformWindowsCandidate`, `selectArchitectureNodes`, `withLinuxRunSessions`, а также два широких entry queries. Последние и Gantt были TRUNCATED, поэтому не использовались как полный inventory зависимостей; точные исходники прочитаны. Запрос по несуществующему `r7-specific/plugin.ts` дал соседние узлы; фактический entry установлен из build config как `src/r7-specific/plugins/main/plugin.ts`, совпадение query не выдаётся за точное разрешение пути.

Для ранее установленного exact node `classifyInventory` дополнительно получены node/neighbors: runner/import/call и тест `async-test-architecture.spec.ts`. Graphify связи перечислены как EXTRACTED/INFERRED по tool receipt; native callbacks/IPC/поставка — DYNAMIC_RUNTIME. Codemap locks прочитаны: CP target 1ef6bda, FW b7bf178 с dirty snapshots; они не подтверждают текущую полноту. Код/границы modules этой задачей не менялись, новые semantic рёбра в карту не добавлялись.

## Подтверждённые source-маршруты

| Решение | Source entry / build | Подтверждение и следствие |
|---|---|---|
| Р7 | rsbuild `configs.default`: plugins/main, loader, copy-style, data-links-manager, update-all и другие | Один Р7 entry profile без отдельных Windows/Mac/Linux entry в прочитанном build config. Это SAME_SOURCE_ROUTE, а не доказательство одинаковых поставленных bundles |
| MS Windows | rsbuild `configs.lib`: ms-office-specific editor/server/client/account | Общий core, отдельный host protocol. `ChartEditorControllerFabric` разделяет editor, Excel, links и background controllers |
| OfficeJS | rollup LIB_ONLY+OFFICE_JS: src/index.ts, web-office-specific loginView/dataLinksView | Другой build route: CSS/browser target Safari>=15/chrome>=100 в getPlugins, отсутствуют !officeJS client/server entries. Связь именно с установленным Mac package пока PAYLOAD_UNBOUND |
| Общий core | src/index.ts::registerDefaultCharts | Одни и те же chart controllers/data classes регистрируются в этом source snapshot; IS_DEMO может ограничивать registry. Состав UI denominator и роль надо проверять на целевом bundle |

Прочитаны `rsbuild.config.ts`, `rollup/config.js`, `package.json` (core version 12.0.1), `src/index.ts`, Р7 main plugin, Р7 Excel adapter, MS editor/update service/utils/nativeBridge, C# controller factory и указанные ниже условные ветви. Активные env-файлы и значения секретов не читались, build scripts не запускались: они содержат deploy/copy эффекты.

## Значимые различия, влияющие на тесты

| Зона | Exact source | Различие / требование переноса |
|---|---|---|
| Сохранение | R7 plugins/main/plugin.ts: plugin.button(0), createOleObject, mm2px/px2mm; MS editor.ts: pasteChart/mediator | Смысл сохранения общий, host transaction/units/identity разные; нужен независимый disk read-back и прежний object ID |
| Spreadsheet | R7ExcelAdapter vs MSOfficeExcelAdapter | Одинаковые canAccessCurrentFile/canAccessOpenedFiles роли cell/slide и Excel/PowerPoint; чтение/ошибки через Asc API против native bridge. Переносить сценарий, отдельно квалифицировать adapter |
| Ошибки bridge | ms-office-specific/nativeBridge.ts | Typed failures: Excel busy/disconnected, workbook/sheet/range unavailable, cancellation/timeout. Отдельные host variants, не общий timeout catch |
| Таблица | controllers/chart/tableChartController.ts: targetSize && (isSaveOnly || IS_R7) | Даже общий controller содержит host/build branch. Resize expectations требуют проверки целевого профиля |
| Внешняя легенда | externalLegendController.ts::getBase64Image | При OFFICE_JS отличается ожидание requestAnimationFrame перед domToImage; отдельный export/readiness риск |
| Gantt | ganttChartController.ts::getBase64Image | frame wait условен по OFFICE_JS/isSaveOnly. Равенство source класса не доказывает одинаковый export lifecycle |
| Сеть/файлы | services/fileSystemAdapterBase.ts::readFile | UNC arraybuffer/server path включён только при IS_R7; Windows UNC нельзя механически переносить как POSIX path |
| Лицензирование | r7-specific/utils/userUtils.ts; index.ts | FREE_LICENSE_NAME зависит от IS_LIB: demo/free; IS_DEMO и OFFICE_JS/CONCURRENT_LICENSES меняют доступный runtime. Сравнивать права и результат, не строку роли |
| Тема/локаль | index.ts, localization/locale.ts и host config | Общая логика, host-provided fonts/theme/locale; данные и semantic oracle сохраняются, pixel baselines квалифицируются отдельно |

## Что требуется изменить во framework

Graphify `transformWindowsCandidate` подтверждает callers: candidate CLI/bundle и unit guards. Этот путь уже сохраняет исходные assertions и является базой Mac, а не кодом для удаления. `selectArchitectureNodes` связан с runner/validation/tests — расширение Linux затрагивает эти callers и registry validation. `withLinuxRunSessions` связан с type runner, qualification и diagnostics; менять cleanup semantics без этих проверок нельзя. `runOwnedWindowsHost` связан с CLI/qualification/unit tests: использовать имеющийся lifecycle, не копировать его.

Точное чтение показало следующие seams:

- `src/fixtures/r7-fixtures.ts` создаёт Windows R7Application; shared fixture сейчас не portable.
- SliderDiagramDriver ищет controller через Р7 host/plugin iframe selectors во многих evaluate scripts. Нужен EditorContext/transport adapter, а не только замена executable.
- `savePresentation()` уже имеет nativeDocumentSave extension; его можно переиспользовать, но disk completion и semantic proof остаются обязательными.
- CLI wrappers выбирают Windows project и задают chartType/role/sequence через env. Простое копирование specs потеряет эти варианты.
- Mac AST mapping сохраняет assertions, recordWindowsExpectedFailure не выдаёт Windows xfail за Mac expected failure. Однако crash/discovery seam явно не реализован.
- Linux текущая owned-session завершает own process через terminate; для полного parity необходимо отдельно доказать normal close/restart, не переименовывая TERM.

## Идентичность версий: фактический вердикт

**Общая source lineage подтверждена для перечисленных маршрутов. Идентичность версий всех решений не установлена.** Graphify анализирует выбранное дерево исходников, а не содержимое установленных `.msi/.pkg/.deb/.rpm` и не может самостоятельно доказать source SHA поставки.

Текущие известные признаки не позволяют назвать версии одинаковыми: core checkout package12.0.1, Windows последний MSI internal11.0.2, Linux исторически12.0.0, Mac исторический R7 plugin11.0.1 и отдельные Office package versions. Эти числа относятся к разным компонентам и моментам; порядок «новее/старее» по ним не определяется. Предыдущая source-to-payload связь Mac UNKNOWN сохраняется.

После fetch core origin/build/v12 `ad0da132` отличается от local pin одной строкой rpcClient. Сравнение актуальной релизной ветки с default origin/HEAD не подменяется. Mac-pins отличались и раньше: точные source refs надо получить по каждой поставке. Native OfficeJS/Mac packaging host integration не представлена отдельным подтверждённым source checkout среди двух product feeds: наличие web-office-specific кода не закрывает весь Mac host слой.

Для завершения анализа версии требуется таблица каждого target: package SHA → installed manifest → bundle hashes → exact source/build flags → host/runtime. Порядок получения и критерии заданы в разделе8 плана; Mac-писатель собирает свою часть локально. Пока нет evidence, статус PAYLOAD_UNBOUND остаётся явным, а переносимый test basis проходит target qualification.
