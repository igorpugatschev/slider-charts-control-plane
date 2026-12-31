# Конвейер обработки данных диаграмм Slider Diagram: граф узлов, рёбер, входы и выходы

Дата анализа: 22.10.2026. Хост анализа: macOS 27.2 (26B5112a) arm64.
Источник истины по коду: `slider-charts-core` (read-only), ветка `build/v12`, коммит `16f632f3` (2026-10-20).
Хост-часть: `slider-charts-ms-office` (read-only), ветка `dev-charts`, коммит `21ec720` (2026-10-15).
Тестовые оракулы: `charts-autotests` (write), ветка `main`.

Назначение документа: дать карту «какие алгоритмы обработки данных предполагает продукт» для
регресса привязки наборов данных Excel к диаграммам Slider в Excel и PowerPoint. Документ
не является продуктовым контрактом: каждое утверждение подтверждено кодом и помечено ссылкой
`file:line`. Что не подтверждено — помечено `UNKNOWN`.

## 1. Границы анализа

В охвате (подтверждено чтением исходников):

- снятие выделения хоста и превращение его в привязку (Excel/Р‑7);
- чтение данных по привязке и обновление модели диаграммы;
- перенос условного форматирования (CF) из Excel в правила диаграммы;
- сериализация модели и обратная связь «хост изменился → обновить диаграмму»;
- вывод: наборы данных Chart.js, сохранённая модель, статус привязок в UI.

Вне охвата (не реализовано в core или не проверяемо этим анализом):

- веб-редактор (`src/web-specific`) и редактор Р‑7 как самостоятельные оболочки — используют
  те же узлы ядра, но с собственными адаптерами источника;
- расчёт шкал и геометрии (`src/chartjs/utils/scaleUtils.ts`, `src/menus/options/base/toggleCompositeScale/*`),
  это слой отображения, а не конвейер данных;
- лицензирование и телеметрия.

## 2. Метод и evidence

| Шаг | Инструмент | Результат |
| --- | --- | --- |
| `codebase_health` | SocratiCode one-shot CLI | GREEN: Docker-Qdrant running, Ollama (external) reachable, `nomic-embed-text` доступен |
| `codebase_list_projects` | тот же | `slider-charts-core`: 1226 файлов, граф 1189 файлов / 4373 ребра; `slider-charts-ms-office`: 204 файла, граф 194 / 268 |
| `codebase_graph_query` | тот же | граф зависимостей по 12 узлам конвейера (см. §4) |
| `codebase_search` | тот же | подтверждение семантики: локализация `dataLinks.*` (`linkTypes.currentFile/otherFile/openFile`), состояния `dataIsChanges/dataIsActual/notCheck/updateAll` |
| точечное чтение | `sed`/`grep` по core и ms-office | контракты I/O узлов |

Ограничения источника (честно):

- `TOOL_UNAVAILABLE`: MCP-инструменты `mcp__socraticode__*` в этой сессии OpenCode не
  зарегистрированы; использовался документированный one-shot CLI
  `scripts/socraticode/call-tool.mjs` (read-only инструменты).
- `INDEX_STALE`: граф core построен 15.10, индекс файлов обновлён 21.10, а коммит
  `16f632f3` от 20.10 в него не входит. Полная переиндексация не запускалась сознательно:
  машина 8 ГБ RAM, swap занят на 86 %, GUI-прогон Р‑7 в работе. Поэтому по файлам, изменённым
  в `16f632f3` (например, `toggleCompositeScale`), выводы делались прямым чтением.
- `NOT_APPLICABLE`: `codebase_impact`/`codebase_flow` для входа в конвейер не дали полезного
  результата (точки входа — Svelte-компоненты UI, а не вычислительные узлы), поэтому
 blast radius считался по `Imported by` из `codebase_graph_query`.
- `payload → source commit` для установленного 12.0.0-rc.3: `UNKNOWN` (подпись пакета
  отсутствует, соответствие сборки коммиту не аттестовано).

## 3. Диаграмма потока (узлы и рёбра)

```mermaid
flowchart LR
    H1["N1 Хост: выделение\nExcel (C#) / Р-7 (AscApi)"]
    H2["N2 Ядро: создание привязки\nChartDataLinksController.add"]
    S1["N3 Чтение данных\nSpreadsheetLinkService.getData"]
    S2["N4 Батчинг ссылок\ndataLinkUtils.batchLinks"]
    X1["N3a Файл XLSX\nXLSXController.getFileSheetData"]
    X2["N3b Р-7 API\nr7ExcelAdapter.getData"]
    A1["N5 Адаптер данных\nchartSpreadsheetAdapterBase"]
    C1["N6 Условное форматирование\nimportedConditionalFormattingEvaluator"]
    M1["N7 Модель диаграммы\nChartDataBase.resolve / events"]
    O1["N8 Вывод в Chart.js\nchartJSChartDataBase"]
    O2["N9 Сериализация модели\nchartDataSerializer"]
    B1["N10 Обратная связь Office\nchartsUpdateService / rpcClient"]
    U1["N11 UI привязок\ndataLinksView / DataLinksManager"]

    H1 -->|"SpreadsheetDataLink + CellObject[][]"| H2
    H2 -->|"ExternalDataLink{id,hash,position,conditionFormats}"| M1
    M1 -->|"getDataLinks / getLinkedRanges"| S1
    S2 -->|"file / generic / xldb батчи"| S1
    S1 -->|"data, hideConfig, conditionFormats"| A1
    S1 -->|"conditionFormats"| C1
    X1 -->|"ячейки + скрытые строки/столбцы"| S1
    X2 -->|"ячейки + скрытые + CF Р-7"| S1
    A1 -->|"updateFromLinkData / updateFromSpreadsheetData"| M1
    C1 -->|"цвета ячеек (colorCells)"| M1
    M1 -->|"datasets + contexts"| O1
    M1 -->|"JSON модели + dataLinks"| O2
    O2 -->|"сериализованная модель в документ"| B1
    B1 -->|"checkAll / updateAll / editPath"| M1
    M1 -->|"статусы привязок (changed/no_changes/error)"| U1
    B1 -->|"статусы и списки связей"| U1
```

Легенда рёбер (вход → выход):

| № | Ребро | Что передаётся |
| --- | --- | --- |
| E1 | N1 → N2 | `SpreadsheetDataLink` (`path`, `sheet`, `range`) + данные выделения `CellObject[][]` |
| E2 | N2 → N7 | `ExternalDataLink { id, hash, position:{row,column}, conditionFormats, type/path/sheet/range }` |
| E3 | N7 → N3 | список `dataLinks` (выборка для чтения) |
| E4 | N4 → N3 | батчи: `file` (по файлу+лист+диапазон), `generic` (`updatable === false` или `path === 'local'`), `xldb` |
| E5 | N3 → N5 | `{ data: CellObject[][], hideConfig, conditionFormats }` |
| E6 | N3 → N6 | `conditionFormats: ImportedConditionFormatRule[]` (правила, снятые с источника) |
| E7 | N5 → N7 | нормализованные данные + layout, событие `data` |
| E8 | N6 → N7 | вычисленные цвета/стили ячеек (`colorCells`) |
| E9 | N7 → N8 | наборы данных и контексты диаграммы → Chart.js |
| E10 | N7 → N9 | сериализованная модель (в т. ч. `dataLinks`) для вставки в документ |
| E11 | N10 → N7 | результат проверки/обновления привязок после изменения файла |
| E12 | N7/N10 → N11 | статусы привязок и списки источников для UI |

## 4. Узлы: входы и выходы

| Узел | Файл | Вход | Выход |
| --- | --- | --- | --- |
| N1 Хост: Excel | `slider-charts-ms-office/ExcelAddIn1/Controller/ExcelAdapter.cs:70,80,100` | выделение пользователя | `SpreadsheetDataLink` (`Path`, `Sheet`, `Range`), JSON диапазона, данные ячеек |
| N1 Хост: Р‑7 | `core/src/r7-specific/controllers/r7ExcelAdapter.ts:21,25,35` | выделение в Р‑7 | `{ data, hideConfig, conditionFormats }` через `AscApi` (`GetSheet`/`GetRange`/`GetValue2`) |
| N2 Создание привязки | `core/src/controllers/dataLinks/chartDataLinksController.ts:89` | `link` (`file`/`xldb`), `data`, `position`, `hidden`, `conditionFormats` | `id` ссылки; запись в `chartData.getDataLinks()`; `hash` данных; события `changed`, `count.changed` |
| N2b Изменение привязки | `core/src/controllers/dataLinks/chartDataLinksController.ts:~121` | `id` + частичное описание | обновлённая ссылка, пересчёт `conditionFormats` |
| N2c Статусы привязок | `core/src/controllers/dataLinks/chartDataLinksController.ts:67` | `{id, status, hash}` | актуальный статус (`no_changes`/`changed`/`error`) в UI |
| N3 Чтение по привязке | `core/src/services/spreadsheetLinkService.ts:21` | `MinimalDataLinkInfo` | `{ data, hideConfig, conditionFormats }` |
| N3b Батчевое чтение | `core/src/services/spreadsheetLinkService.ts:~47` | `FileLinksBatch` | `Iterable<{ link, data, hideConfig, conditionFormats }>` |
| N4 Батчинг | `core/src/utils/dataLinkUtils.ts:20` | `ExternalDataLink[]`, лимит `maxRowsDiffInBatch = 2000` | `FileLinksBatch` / `GenericLinksBatch` / `XLDBLinksBatch` |
| N3a Чтение XLSX | `core/src/controllers/dataLinks/XLSXController.ts:44,49,69` | `filePath`, `sheetName`, `range` | `SheetDataWithName[]` / `SheetData` (значения, форматы, CF) |
| N4a Ограничения источников | `core/src/controllers/dataLinks/SpreadsheetLinkController.ts:55,59,63,68,72,85` | состояние хоста | `getLocalLink()`, `getOpenedFileLink()`; проверки `isLocalLinkPossible`, `isExternalLinkPossible`, `isOpenExcelFileLinkPossible` |
| N5 Адаптер данных | `core/src/chartsData/adapters/chartSpreadsheetAdapterBase.ts:11,17,22,25,31,39` | `position`, `CellObject[][]`, `hideConfig` | `preprocessData()` → нормализованные ячейки; `updateFromLinkData()` / `updateFromSpreadsheetData()` → обновлённый layout + событие `data` |
| N6 CF: парсинг | `core/src/r7-specific/utils/conditionalFormattingParser.ts`, `core/src/utils/xlsxConditionalFormattingParser.ts` | правила CF источника | `ImportedConditionFormatRule[]` |
| N6a CF: модель и вычисление | `core/src/utils/conditionalFormattingRules.ts`, `core/src/utils/importedConditionalFormattingEvaluator.ts` | правила + данные | стили/цвета ячеек (`colorCells`) |
| N7 Модель диаграммы | `core/src/chartsData/base/chartDataBase.ts:20,48,67,72,76` | ссылки, данные, контексты | `getDataLinks()`, `getLinkedRanges()`, `resolve(silent)`, события `data`/`theme`/`link` |
| N8 Вывод | `core/src/chartsData/base/chartJSChartDataBase.ts` | модель | наборы данных Chart.js, шкалы, аннотации |
| N9 Сериализация | `core/src/chartsData/serializers/chartDataSerializer.ts`, `core/src/chartsData/base/savedChartData.ts` | модель | JSON сохранённой модели (с `dataLinks`) для вставки в документ |
| N10 Обратная связь Office | `core/src/ms-office-specific/chartsUpdateService.ts:79,94,121,127`, `core/src/ms-office-specific/rpcClient.ts:16,20,24,28,32` | список диаграмм/привязок | `getAll`, `updateAll`, `checkAll`, `update`, `editPath`; статусы ссылок |
| N10a Нативный мост Excel | `core/src/ms-office-specific/nativeBridge.ts:126,150` | ответ нативного хоста | `NativeExcelRangeSnapshot { source{path, workbookName, hasPersistentPath, sheet, range, rows, columns, date1904}, data }`, событие `native.excel.statusChanged` |
| N10b Office (C#) | `slider-charts-ms-office/ExcelAddIn1/ThisAddIn.cs:197`, `Service/ChartLinksService.cs:22,40`, `Service/ExcelLinksManager.cs:53,78`, `Service/WorkbookChangesWatcher.cs` | изменения связей и рабочей книги | `HandleLinksChange`, `DeleteLink`, `UpdateLink`, `OnChartLinksChanged`, `OnLinkedRangesChanged` |
| N11 UI привязок | `core/src/ms-office-specific/dataLinksView.ts`, `core/src/views/svelte/DataLinksManager.svelte`, `core/src/views/svelte/globalLinksManager/GlobalLinksManager.svelte` | модели привязок и их статусы | экран «Ссылки на данные»: источники, статусы `Данные изменены/Актуальны/Не проверялось`, «Обновить всё» |

## 5. Наблюдения и риски (для регресса)

1. **`xldb` не читается.** В `SpreadsheetLinkService.getData` ветка `case 'xldb'` пустая (`break`),
   данные не возвращаются: привязка типа `xldb` сохраняется в модели, но источник данных не
   подтягивается. Это ограничение продукта, его надо либо принять как контракт, либо закрыть
   отдельно. `UNKNOWN`: задумывался ли `xldb` как «данные внутри документа» или как отключённая
   ветка.
2. **Батчинг ограничен 2000 строк** (`maxRowsDiffInBatch`), привязки с разбросом по строкам
   разбиваются на несколько батчей — это влияет на число обращений к хосту и на дедлайны.
3. **CF живёт на ссылке** (`ExternalDataLink.conditionFormats`), а не на наборе данных: при
   перепривязке правила заменяются (`replaceStoredConditionFormats`).
4. **`updatable: false` и `path: 'local'`** уходят в `generic`-батч и не читаются как файл — при
   переносе диаграммы в другой документ связь теряет обновляемость.
5. **Проверка статуса привязок двусторонняя:** ядро шлёт `updateLinksStatus`, хост отвечает
   `checkAll`/`checkLinkChanges`; рассинхронизация статуса — отдельный класс дефектов
   («Данные изменены» без фактического обновления).
6. **Нативный мост Excel требует `hasPersistentPath`**: если у выделения нет устойчивого пути
   файла, привязка к нему невозможна (`validateNativeExcelRangeSource`). Для Mac это критично:
   книга должна быть сохранена на диске.
7. **Р‑7 и Office дают разные входы** при одинаковом ядре: Р‑7 — `PartialCellObject[][]` с
   форматами и CF из своего API; Office — `CellObject[][]` через `SpreadsheetDataLink`/RPC.
   Проверять оба нужно, один PASS другого не заменяет.

## 6. Связь с регрессом «Excel → диаграммы Slider (Excel и PowerPoint)»

| Узел графа | Что проверяем | Готовый оракул в `charts-autotests` |
| --- | --- | --- |
| N1, N10a | выбор диапазона в Excel даёт `path/sheet/range` и данные | `src/desktop-office/ms-cf-artifact-verifier.ts` (`readCfSavedModel` — разбор сохранённой модели из OPC-частей) |
| N2, N3 | привязка сохранена в модели, данные соответствуют источнику | `shared-tests/windows/r7-desktop/cf-four-host-release.support.ts` (проверка `model.dataLinks` как `{path, sheet, range}`) |
| N5, N7 | после обновления источника данные в диаграмме изменились, связь жива | `src/r7/slider/slider-diagram-driver.ts` (отдаёт `model.dataLinks`), `src/scenarios/ms-macos-save-restart.ts` (receipt-оракул) |
| N6, N6a | CF из Excel применён к ячейкам диаграммы | `ms-cf-artifact-verifier.ts` (`verifyCfArtifact` сравнивает `datasets`, `colorCells`, `dataLinks` → `savedDocument` MATCH/MISMATCH/UNQUALIFIED) |
| N8, N9 | после Save/Restart модель и `dataLinks` восстановлены, OLE на месте | `src/ooxml/pptx-inspector.ts` (поиск `oleObject` в PPTX), `ms-macos-save-restart.ts` (18 полей receipt + физические proofs) |
| N10, N10b | хост увидел изменение и обновил диаграмму | `chartsUpdateService.checkAll` + статус `DataLinkStatus` в UI |

Обязательное разделение вердиктов: PASS в Р‑7 не является PASS для Excel/PowerPoint и наоборот
(`PROJECT_STATUS.md`, раздел Mac). Для Excel и PowerPoint нужен отдельный вердикт по каждому хосту.

## 7. Что осталось `UNKNOWN`

- Соответствие установленного payload 12.0.0-rc.3 конкретному коммиту ядра (подпись пакета
  отсутствует, манифест версии 10.1.0.0).
- Семантика ветки `xldb`: неиспользуемая функция или нереализованный сценарий.
- Фактический путь обновления данных в PowerPoint: в исследованной части ms-office найден
  только Excel-адаптер (`ExcelAdapter`, `ChartLinksService`); симметричный PowerPoint-путь
  требует отдельного чтения (`PowerPointAddIn`).
- Фактическое поведение `updateAll` при изменении файла на диске: механизм `WorkbookChangesWatcher`
  найден, но его контракт с `chartsUpdateService` не сверялся построчно.
