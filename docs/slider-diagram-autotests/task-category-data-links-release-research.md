# 28552 / 28622 / 28484: независимые категории и изменение ширины привязки

Дата: 07–08.10.2026. Текущий статус28552: **PASS,19/19 типов кромеGantt**.
Ниже сохранён research и история предпосылок; статусы28622/28484 отдельные.
GUI при первоначальной подготовке документа и теста не запускался; последующие
receipt записаны ниже. Эти проверки относятся
к Р‑7; клиентский MS PowerPoint сценарий не переименовывается в Р‑7.

## Требования и независимый expected

- 28552 «Диаграммы. Не работает обновление привязки (Эфес)»,1029680:
  любая диаграмма кроме Ганта; отдельно привязать строку категорий и данные,
  изменить категории, обновить связи. Меняются только категории, числовые
  данные сохраняются. Это конкретный независимый oracle.
- 28622 «ДИАГРАММЫ. Ошибка после перепривязки источника данных из excel»,
  1035632: каскадная диаграмма, связанный диапазон содержит больше колонок
  исходной диаграммы, обновление получает данные без ошибки. Сообщение
  явно заканчивается «MS PowerPoint (windows 11)»; позднее ФР отредактирован
  на «данные обновлены, ошибок нет». Общий алгоритм проверяется в Р‑7 как
  shared regression; оригинальный host остаётся отдельным ограничением.
- 28484 «Диаграммы. Проблема с диаграммой (Райфайзен)»,1026194:
  оригинальную диаграмму не предоставят;1033612 связывает решение с28622.
  Успех синтетического regression не доказывает устранение причины в
  неизвестном клиентском файле/корпоративном окружении.

Core source `eb5c5c51`, desktop `8a987e15` обновлены основным агентом.
Полные commits и payload manifest — общее release evidence; source →
payload commit **UNKNOWN**. Р‑7 Desktop2025.4.1.1604.

Ожидаемые категории и числа задаются test fixture, не вычисляются из
обновляемого алгоритма. Независимость диапазонов означает, что сбой либо
изменение одного не стирает соседние данные/связь. Cancel менеджера без
применения сохраняет модель. Источник данных второго диапазона не изменяется
продуктом: его SHA контролируется.

## SocratiCode, поток и blast radius

Health PASS, core green3437chunks, graph1143/4201, watcher активен.
Context search вернул требования/реестр; includeLinked source search нашёл
R7 data-links-manager, chartJS adapter, existing refresh helper. Search был
медленным, но завершился; прямое чтение ограничено найденными/точными
идентификаторами. Full reindex/остановка watchers не выполнялись.

Symbols ChartLinksManager7; flow refreshDataLinks → updateChartDataFromLink
→ batchProcessLinks → adapter updateFromLinkData → notifyDataChanged.
Graph ChartLinksManager10imports/2consumers; impact chartDataUtils depth2 —
32 файла, включая nativeMS/R7editor/migration/update-all/copy-style paths.
AST Butterfly begin/end — **DYNAMIC_RUNTIME candidate**, не утверждение,
что каждый обновляемый график является «Бабочкой». Generic spreadsheet adapter
имеет ранее отмеченный AST_EXTRACTION_GAP; exact source обязателен.

Exact source:
- `src/views/svelte/buttonsPanel/TopPanel.svelte`: штатная кнопка
  refreshLink → linksManager.refreshDataLinks; externalLink → manager.open.
- `src/views/svelte/DataLinksManager.svelte`: links.update, закрытие modal
  без применения; `Modal.svelte` даёт штатную button__close.
- `src/controllers/dataLinks/chartLinksManager.ts:140`: refresh вызывает
  общий updateChartDataFromLink, с LoadingScreen и finally cleanup.
- `src/utils/chartDataUtils.ts:94`: каждому link читаются source data,
  hash/hidden/CF; changed range → updateFromLinkData; в конце notifyDataChanged.
  Ошибки собираются и показываются отдельно. Это ветви для тест-дизайна,
  не expected, скопированный в тест.
- Existing `refreshBarDataLinkFromXlsx` вызывает editor.updateDataLinks через
  API, поэтому не используется как доказательство GUI refresh нового теста.
- Existing28802 отделяет category A1:C1 positionrow0 и numbers A2:C2 row1;
  эта подготовительная seam сохраняет штатные link metadata из XLSX import.

## Пять техник и матрица

| Техника | Новый isolated regression |
| --- | --- |
| Эквивалентность | Категории отдельно от чисел, unchanged числовой источник; bar/groupedBar/line/waterfall; valid/missing sheet |
| Доменное | link role × chart family × native update × cancel/error/restore × save/restart |
| Граничные | Исходные2 категории waterfall и linked1/2/3; первая/последняя категория; значения positive/negative/zero;1/2 независимые связи |
| Позитивное | Категории меняются точно на заданные, числа7/-9/0 сохраняются; waterfall100/200/300 →101/201/301; durable OLE/restart |
| Негативное | Закрытие менеджера не меняет модель; missing category sheet не очищает числовую связь; неперекрытый хвост N−1 сохраняется |

Достаточность для конкретного FAIL28552: подтверждённые две связи и исходные
числа, native refresh после изменения только категории, наблюдаемая потеря
чисел. Полный PASS28552 требует остальных применимых типов кроме Ганта и
варианта изменения категории в общей таблице; данный набор этого не обещает.
Для28622 shared regression проверяет size branch и update, но исходный MS
кейс и корпоративный28484 не закрывает автоматически.

## Новый тест и команда

Framework `tests/r7-desktop/categories-data-links-release.spec.ts`:
четыре category/data cases и три waterfall width cases. API используется
только для initial picker preparation и split metadata; XLSXPreviewDriver
выбор диапазона/apply исполняет настоящие UI buttons. Native refresh выбирает
кнопку по видимому tooltip «Обновить данные из привязок»; вызова refresh API
в тесте нет. Native manager close, nativeCtrlS и полный restart.

```powershell
$env:SLIDER_R7_RUNNER_ENABLED='true'
npx playwright test --project=r7-desktop tests/r7-desktop/categories-data-links-release.spec.ts --workers=1
```

Запуск из charts-autotests после освобождения общей GUI lane. Все файлы
synthetic и создаются в artifacts; оригинальные клиентские файлы не меняются.
При падении status/error/actual snapshot/screenshot; static gates отдельно
от ещё не выполненного runtime. Tooltip locator/готовность UI подтвердить
первым изолированным прогоном, не интерпретировать TESTABILITY_GAP как баг.

CF priorities/format-only refresh, hidden ranges, source-path relink, actual
MS Excel/PowerPoint и неизвестный клиентский файл28484 — **NOT_RUN** этим
набором. Existing28802 unavailable-open доказательства остаются отдельным
контуром, не выдаются за новую category-only проверку.

Уточнение snapshot после первого native прогона 07.10: редактор добавляет
полностью пустой служебный ряд `[null,null,null]`. В oracle исключаются только
ряды, каждая ячейка которых null/undefined. Все непустые ряды сохраняются целиком,
включая нули, отрицательные значения, пустые отдельные ячейки и исходные индексы
dataset. Индексы и metadata/позиции привязок сравниваются до/после refresh.
Потеря обязательного ряда `[7,-9,0]` даёт нормализованные `[]` и по-прежнему FAIL;
фильтр не скрывает очистку числовых данных. Ошибка первого precondition из-за
добавочного пустого ряда и secondary trace ZIP ENOENT не являются product FAIL.

Canonical five-family прогон: четыре PASS и bubble FAIL в preparation, до
продуктового native refresh. `category-links-bubble-1791363607934.json` содержал
правильные label/point{x:7,y:-9,r:4}/group2, но values=[point,null,null,null].
BubbleAdapter.onBeforeUpdateFromSheet33 вызывает generic pointsCount по четырём
колонкам x/y/r/group; setDatasetValue складывает их в единственный values[0].
Public changeDataPointsCount1 и Dataset.editPointsCount77 задают длину1.

Подготовка исправлена после canonical matrix и после полного XLSX import:
сначала ровно один dataset, точные независимые label/x/y/r/group и строго
null/undefined хвост; затем public changeDataPointsCount(1). Значимый хвост
отклоняется FIXTURE_INVALID, snapshot не фильтруется и native refresh после
подготовки не исправляется API. Existing point/group/links guards сохранены.
Base updateFromLinkData явно не изменяет pointsCount, затем adjustDataSize;
это supporting source, не expected для продуктового сохранения чисел.
SocratiCode flow updateFromSpreadsheetData в BubbleAdapter — NO_SYMBOL
(наследование); exact base/bubble/dataset подтверждён. Новому bubble GUI
прогону ещё предстоит подтвердить category-only behavior.

Следующий bubble/scatter прогон38963 снова завершился в preparation: общий
getDatasets() включал больше одной строки. Exact ChartJSChartDataBase111
по умолчанию добавляет contexts.data.finalsDataset, тогда как
changeDatasetsCount145 меняет только физический data.datasets. Public
getDatasets(false) используется для физического dataset-count oracle;
auxiliary final не удаляется и не переименовывается.

Перед public changeDatasetsCount(1) проверяются все дополнительные физические
строки: label пуст/null, values исключительно null/undefined, group не задан.
Любой значимый ряд/группа блокирует сокращение. Отдельно сохраняются raw/public
counts, null-tail shape и auxiliary-final presence/non-null count в диагностике;
raw модели не копируются. После count1 остаются прежние строгие point/group
assertions. Это fixture correction, не нормализация результата native refresh.
Перед generic point-count сокращением также проверяется null/undefined хвост
auxiliary final: значимые дополнительные значения не могут быть удалены.

## Полный типовой denominator 28552 — 07.10

Постановка `28552/1029680`: «любая диаграмма (кроме Ганта)», две независимые
связи категорий/чисел; после изменения категорий числа не стираются. Каталог
`USER_CHART_TYPE_CATALOG` содержит20 пользовательских типов. Scope19 исключает
только gantt. `table` отмечен внутренним типом, создаётся отдельной кнопкой;
обсуждение1034540 касается клиентской таблицы неизвестной версии. Его scope
для именно category-row сценария — ORACLE_REQUIRED, не автоматически PASS
или NOT_APPLICABLE. Поддержка Table adapter сама по себе это не разрешает.

Основной агент сообщил новый runtime30888: bar/groupedBar/line/waterfall
native refresh, manager close/cancel, missing source, restore/disk/restart PASS.
Ранее четыре manager-close падения являлись native animation precondition;
ожидание header/animation/hit target исправлено без ослабления data oracle.

| Класс риска | Типы | Fixture/пользовательский expected | Статус расширения |
| --- | --- | --- | --- |
| Обычная category/series матрица | bar, groupedBar, waterfall, waterfallDesc, mekkoNonPercent, compositeBar, compositeGroupedBar, line, areaUnstacked, area, radar | Заголовки меняются; `[7,-9,0]` остаётся целиком, те же индексы/связи | Первые4 PASS; остальные NOT_RUN |
| Дополнительная100%= строка | 100percent, 100percentArea, mekko | Заголовки row0; числовая связь row1/2 согласно настоящей позиции; total100 сохраняет нормальный вход | NOT_RUN |
| XY tuples | scatter, bubble | Имя точки A2; point `{x:7,y:-9,r:4}` и group2 сохраняются; schema headers фиксированы | NOT_RUN |
| Два контроллера/листа | butterflyBar | Основной `[7,-9,0]`, вторичный `[17,19,0]`; оба independent fixtures | NOT_RUN; runtime seam нужно подтвердить |
| Circular | pie, doughnut | Пользовательские имена в первой колонке; независимые `[[7],[9],[0]]`, rendered segment labels;100%= не изменяется | NOT_RUN, отдельный family fixture |

Новая команда полного denominator:

```powershell
$env:SLIDER_CATEGORY_TYPES='all'
npx playwright test --project=r7-desktop tests/r7-desktop/categories-data-links-release.spec.ts --workers=1
```

`SLIDER_CATEGORY_TYPES` также принимает явный comma-separated список типов
из каталога кроме gantt. По умолчанию прежние4, oracle их PASS сохранён.
`all` регистрирует19 category cases без circular skip. Дополнительные waterfall
width cases остаются отдельными. Generic fixture не выдаётся за circular.

Research: core commit `eb5c5c517bc8caa65647275c3a285a94d1a2ff02`, desktop
`8a987e158eb777218bfce7378eb870ccef9abe88`; installed lineage UNKNOWN.
SocratiCode status green3437, incremental complete, graph1143/4201, watcher
active; product source после catch-up не изменён. Symbols нашли adapters:
Bubble, Butterfly, Doughnut, HundredPercent, Table, Waterfall. Graph Bubble:
5 imports; HundredPercent:6 imports и3 consumers. Impact Bubble depth2:6 файлов,
включая chartSpreadsheetController/editor/DataMerger/SheetSelection.
Flow updateChartDataFromLink→batchProcessLinks→SpreadsheetLinkController.batchGetData;
полиморфные Butterfly begin/end в AST — DYNAMIC_RUNTIME candidate, а не
утверждение типа всех вызовов. Linked search `spreadsheet adapter chart data
category rows bubble scatter doughnut table updateFromLinkData` завершён:
найдены Doughnut adapter, generic adapter, Bubble и Doughnut controller;
их точное содержимое сверено отдельно.

Exact evidence: `chartJSChartSpreadsheetAdapter.ts:10–16` обычные offsets1/1;
`hundredPercentChartSpreadsheetAdapter.ts:13–15` top2/1 по useTotalDataRow;
`bubbleChartSpreadsheetAdapter.ts:8–9,90–120` x/y/r/group;
`butterflyChartData.ts:133–139,336–340` subcontrollers и flatMap links;
`chartDataUtils.ts:462–487` обновляет links именно subcontroller adapter.
Поэтому second link fixture добавляется владельцу main, а не в временный
root flatMap массив. `DoughnutChartSpreadsheetAdapter.dataOffsetTop`0/1,
CATEGORY_LABEL при100%= записывает stacksSum, не обычные имена.
DoughnutChartController.update:85 использует getDatasets().map(dataset.label)
для chart.data.labels; строковые имена сегментов находятся в первой колонке. `tableChartSpreadsheetAdapter.ts`
имеет top/left0, raw cells; общий datasets oracle к нему неприменим.

Все19 реализованных family scenarios сохраняют native refresh/close/error,
проверку исходного XLSX SHA, точные links/indexes/все непустые значения и
restart. Added XY group включён в snapshot, поэтому защищён и при восстановлении.
Границы -9/0/7 и классы signed/zero покрываются обычными матрицами; XY
использует положительный радиус, а не подменяет invalid bubble geometry
проверкой привязок. Полного PASS28552 до закрытия всех обязательных классов нет.

Дополнительное circular исследование: SocratiCode symbols показал
DoughnutChartController.update77/getDatasets183; graph20imports включает
segmentLegendController, pieChartUtils, hideColsAndRowsService; consumer
doughnut/index. Первый flow запрос полного имени вернул NO_SYMBOL несмотря
на symbols; exact read update77–118 подтвердил data.labels→dataset.label и
segmentLegendAnnotations. Эта source связь определяет адрес входа, а норма
независима: переименовать пользовательские сегменты, сохранить выбранные7/9/0.
Circular fixture имеет category-column A[start]:A[end], numeric-column
B[start]:B[end]; native refresh изменяет только имена. renderer labels
должны равняться независимым новым именам. optional100%= сохраняется; raw
категориальная строка100%= для circular NOT_APPLICABLE к шагу переименования.
Не отключаем useTotalDataRow и не создаём fake options. Первоначальный API fixture использовал
Luckysheet clearRange/setRangeValue; после71889 заменён canonical adapter
updateFromSpreadsheetData (см. ниже). Универсальный Slider.setData
форсирует cornerA1=null, но circularA1 может быть именем первого сегмента.
Перед широкой матрицей основной агент запускает по одному случаю каждого
нового adapter:100percent, bubble, butterflyBar, pie/doughnut; seam failures
классифицируются отдельно. Все новые типы пока NOT_RUN.

## Исправление distinct предпосылок после71889

Первый focused run:100percent PASS; Bubble/Butterfly/Doughnut fixture FAIL;
Pie native category rename и числа7/9/0 корректны, затем renderer guard
увидел дополнительное пустое имя. Эти четыре ошибки не являются product FAIL.
В Doughnut исходная fixture callback не изменила default случайные4 ряда
26/79/129/15; Butterfly сохранял default ширину5 второй стороны; Bubble
сохранял10 default points и сравнивал field headers с data labels ошибочно.

Исправленный canonical fixture вызывает только preparation API
`spreadsheetAdapter.updateFromSpreadsheetData` с явными размерами и заданными
числами, notifyDataChanged/update; refresh/cancel/missing остаются native.
Это полноценный подготовленный input, а не fake chart options или handlers.
Source `chartJSChartSpreadsheetAdapterBase:85–113` задаёт число рядов/точек
по полной матрице; BubbleAdapter очищает предыдущий point перед записью.
Для Butterfly публичные changeDataPointsCount3/changeDatasetsCount1 применены
к обеим сторонам, затем canonical sheetIndex1/0: main `[7,-9,0]`, secondary
`[17,19,0]`. Оба ряда теперь имеют независимый oracle, а не только first-row
slice. Вторая side/link отсутствует в изменяемом диапазоне и сохраняется.

XY пользовательский input — имя точки dataset.label в A2, координаты/радиус/
группа в B2:E2. Заголовки x/y/r/group остаются полями schema, не присваиваются
data.dataLabels ради совпадения теста. Новое имя «НоваяТочка» меняется через
отдельный linked A2, point `{x:7,y:-9,r:4}` и group2 не меняются. Symbols/graph
BubbleChartController подтвердили класс47,16imports; exact update создаёт
chart.data.datasets, group legend на331 использует dataset.options.group,
point labels формирует label service. Изменение имени точки не выдаётся за
изменение имени группы, это отдельный домен для дальнейшей проверки.

Pie renderer guard сопоставляет label index с raw getDatasets index — source
Doughnut.update85 использует именно этот порядок. Исключается только индекс,
у которого весь raw values массив null/undefined (тот же placeholder rule,
что snapshot). Значение0 обязательно сохраняется; пустое имя с числом,
неизвестный индекс или malformed extra не исключаются. Широкого trim/filter
по пустой строке нет. Добавленные failures содержали только пустой placeholder
после трёх корректных непустых рядов. Текущий retest ещё не выполнялся.

### 07.10.2026: Bubble — незавершённое подтверждение обновления

`category-links-bubble-1791364826994.json` фиксирует старое имя в raw
`currentChartData` после20s, при сохранённых x7/y−9/r4/group2. Чтение реального
XLSX подтверждает A2=`НоваяТочка`; числовая связь B2:E2 не включает старое
имя A2 второго файла. Идентичный Scatter сценарий прошёл. Однако screenshot
Bubble показывает открытый штатный менеджер «Привязки» с кнопкой «Обновить»:
действие пользователя не завершено, поэтому product FAIL не подтверждён.

Core eb5c5c5: `TopPanel.svelte:146` вызывает direct refresh,
`DataLinksManager.svelte:138` предоставляет `.bt_update`, а
`ChartLinksManager.ts:100–102` закрывает менеджер и запускает refresh при
`links.update`. Тестовый helper теперь при открытом менеджере нажимает эту
реальную кнопку native CDP и ждёт закрытия. Все независимые expected имена,
числа, группа и ограничения связей сохранены. Возможный stale tooltip target
остаётся testability candidate; причиной product defect он не объявляется.
SocratiCode health PASS; источник неизменён, exact-content verification
уточняет ранее найденный flow. Payload→source commit UNKNOWN. Новый GUI
retest ещё не выполнен; общий denominator19 остаётся незакрытым.

Дополнительный source gate: `views/svelte/tooltip/tooltip.ts:17–62` создаёт
собственный `.tippy-box` без `_tippy` и `aria-describedby`, показывает его
синхронно на `mouseenter`, скрывает на `mouseleave`; `getElementRoot`
помещает box в dialog либо body. Поэтому поиск ANY visible tooltip не
доказывал связь с текущей кнопкой. Helper теперь перед каждым кандидатом
делает native mouseleave в (0,0), ждёт отсутствие видимых tooltip, проверяет
hit/disabled и после native hover требует `button.matches(':hover')` и
ровно один новый visible tooltip с нужным текстом. Манипуляции tooltip DOM,
вызовы show/handler или API refresh не используются. Manager-submit branch
сохранён как подтверждённый штатный flow. GUI retest всё ещё NOT_RUN.

## 07.10: bounded Butterfly CF cardinality и denominator19

Core statusgreen3437/graph1143files4201edges watcheractive, commit eb5c5c5.
Symbol ButterflyChartSpreadsheetAdapter10 найден; graph6imports/1consumer
ButterflyChartData, dynamicProxy runtime links остаются DYNAMIC_RUNTIME.
Exact adapter20–22 возвращает sheetsCount=2; ButterflyChartData133 возвращает
два внутренних dataControllers. ChartEditor.getSerializedData107–114 выполняет
syncCF для i=0,1 на root adapter; унаследованный updateSpreadsheetConditionFormats
создаёт root contexts.spreadsheet и conditionFormats[i]=[] для empty sheet.
Поэтому ONLY absent root spreadsheet для chartType butterflyBar ожидается
{conditionFormats:[[],[]],sizes:[]}. Все остальные типы остаются[[]], существующий
spreadsheet/null/nonempty arrays не нормализуются. Runtime readonly seed guard
обязан подтвердить sheetsCount2 для butterflyBar и1 для остальных типов.
Negative expected никогда не расширяется до null/[] без evidence. Actual
full disk/restart exact guard сохраняется. GUI Butterfly ещё NOT_RUN.

Точные19 типов: bar,100percent,waterfall,waterfallDesc,groupedBar,mekko,
mekkoNonPercent,compositeBar,compositeGroupedBar,butterflyBar,line,areaUnstacked,
area,100percentArea,bubble,scatter,pie,doughnut,radar. Gantt исключён постановкой;
internal table не входит в пользовательский catalog denominator. Для
waterfallDesc source registry525 использует WaterfallChartData+Controller;
context.order='desc' меняет renderer iteration/total placement, а adapter/raw
категории и числа остаются в input column order. Поэтому generic raw expected
[7,−9,0] не разворачивается по source алгоритму. Дополнительный independent
invariant требует order=desc до/после rename; total bar не считается четвёртой
пользовательской категорией. Это rename/merge regression, не полный numerical
waterfall geometry oracle. Каталог готов к guards-driven прогону; возможные
fixture/testability failures других ещё не выполненных типов не классифицируются
продуктовыми. Полный PASS по19 заранее не заявляется.

## 07.10: актуальный XY durable-seed13858 — 2 PASS

`release-28554-category-xy-durable-seed-20261007.json`: expected2, unexpected0,
skipped0, flaky0; duration153770ms. Bubble72767ms и Scatter75046ms passed.
Артефакты category-links-bubble-1791373015226.json и
category-links-scatter-1791373088005.json подтверждают ИсходнаяТочка→НоваяТочка,
точку x7/y−9/r4 и group2; missing-source dialog указывает Источник!A2:A2.
Нативный менеджер cancel, native refresh/штатный submit, независимые links,
неизменный numeric source hash, ошибка отсутствующего листа/restore, initial
exact1OLE seed и final exactdisk/newmtime/fullrestart прошли. Предыдущий Bubble
stale-name вывод не является продуктовым дефектом: завершённый user flow
прошёл. Исследуемый payload→source commit UNKNOWN сохраняется.

Эти2types входят в denominator19 текущей версии; повторять их вместе с
оставшимися17 не требуется, если source/testкод не менялся в XY branch.
Общее source/runtime regression состояние пока не объявляется19PASS.
Remaining17:
bar,100percent,waterfall,waterfallDesc,groupedBar,mekko,mekkoNonPercent,
compositeBar,compositeGroupedBar,butterflyBar,line,areaUnstacked,area,
100percentArea,pie,doughnut,radar.

```powershell
$env:SLIDER_CATEGORY_TYPES='bar,100percent,waterfall,waterfallDesc,groupedBar,mekko,mekkoNonPercent,compositeBar,compositeGroupedBar,butterflyBar,line,areaUnstacked,area,100percentArea,pie,doughnut,radar'
npx playwright test --project=r7-desktop tests/r7-desktop/categories-data-links-release.spec.ts --grep '28552:' --workers=1
```

### Single99707: завершение28552

08.10 manifest `release-28554-category-mekko-native-reenter-20261008.json`:
expected1/unexpected0/skipped0/flaky0,115320ms. Per-case
category-links-mekko-1791426314899.json task28552/mekko statuspassed.
Новое положительное7/9/0 прошло native re-enter/leave и весь business flow,
включая cancel/missing/restore/exactdisk/fullrestart. Union уникальных
типов теперь19/19 кромеGantt. Окончательный ограниченный PASS:
[вердикт28552](task-28552-r7-verdict.md). Paint labels отдельно проверены
только circular; остальные raw semantic/fullmodel/disk проверки не являются
обещанием всех renderer/geometry outputs.

### Batch75632 и оставшийся Mekko

Manifest `release-28554-category-nine-sdk-ready-20261007.json`: expected8,
unexpected1/skipped0/flaky0,660668ms (11,0min). Вместе с прежними receipt
union18/19: Mekko на новом положительном входе7/9/0 остаётся NOT_VERIFIED.
Его остановка — native leave TESTABILITY_GAP: trusted CANVAS pointer599,513,
hoveredbuttons=[], scale1/transformnone, но refresh tooltip trulyvisible.
Это не подтверждённый дефект обновления данных.

После завершения batch добавлен ограниченный native recovery: реальный
re-enter последней кнопки, ранее подтверждённой exact tooltip/hover; затем
реальный уход на canvas. Пассивная capture telemetry фиксирует trusted
mouseenter/mouseleave текущей попытки, максимум30 событий. Подсказка должна
сама скрыться; API hide/show, synthetic events и handlers не используются.
SDK/doc/model/disk oracles неизменны. Recovery GUI пока NOT_RUN.

Следующий focused запуск: `SLIDER_CATEGORY_TYPES=mekko`, та же команда
Playwright для `categories-data-links-release.spec.ts --grep '28552:'`.

### Single12854: подтверждённый WaterfallDesc

Manifest `release-28554-category-desc-canonical-sha-smoke-20261007.json`:
expected1, unexpected/skipped/flaky0,81293ms (1,4min), full PASS после
canonical-key SHA. Подтверждены native refresh/cancel, missing source/restore,
exact disk и full restart. Текущий union10 типов подтверждён; остальные9
проверяет основной в75632. Полный PASS28552 ещё не заявляется. Category spec
заморожен до окончания batch.

### Прерванный retry78325: готовность документа

Основной остановил batch после WaterfallDesc: предпосылка после durable seed
restart, до `openExistingChart`, получила SDK модель `100percent` вместо
`waterfallDesc`. Manifest не записан после Ctrl+C; apparent PASS Waterfall
не считается подтверждённым результатом целого receipt. Per-case
`category-links-waterfallDesc-1791377441609.json` содержит один видимый host,
но не содержит SDK title/model identity; plugin ещё отсутствует. Причина
чужой модели и гипотеза скрытого экземпляра остаются UNKNOWN.
Дополнительное ограниченное чтение old error основным подтвердило:
URL title совпадает с fixture, но SDK содержит 13 слайдов вместо одного.
Title сам по себе не подтверждает загруженный документ. Exact source
`R7Application.waitForDocumentComplete` проверяет только внешний
`document.readyState`, без SDK load identity. В framework нет исходников
SDK Р‑7; механизм кэша и внутренний original filename остаются UNKNOWN.
Single89270 прошёл SDK load guard, но остановился на SHA при одинаковых
title/slides1/count1/type WaterfallDesc. Для identity JSON теперь рекурсивно
сортируются только ключи объектов; порядок массивов, значения и присутствие
полей не изменяются. Это устраняет зависимость SHA от порядка ключей,
не нормализует модель и не заменяет последующее точное сравнение. Истинная
модельная разница по-прежнему не допускается. Повтор GUI пока NOT_RUN.
Перед проверкой полной identity добавлен отдельный read-only poll SDK
`isDocumentLoadComplete === true`. Если значение — функция, вызывается
только этот getter; scalar property читается напрямую. Отсутствие getter,
ошибка чтения или non-scalar значение фиксируются ограниченной диагностикой,
без догадки о готовности. В том же snapshot читаются только безопасные
DocInfo flags Format/OfflineApp/ViewMode/ReadOnly/IsLocalFile. Load flag не
заменяет проверку filename/slides/OLE SHA и последующее полное сравнение.

R7Application уже проверяет отсутствие процессов/занятого debug port до
запуска, выбирает target по filename и завершает owned PIDs. Индекс framework
во время проверки выполнял incremental update; точное чтение этих методов —
fallback для текущего кода. Исправлен только объём диагностики: host poll
сравнивает title/slides/OLE count/types/SHA; полное сравнение выполняется
после совпадения identity. Никаких повторных запусков вместо ошибки,
подмены модели или ослабления disk/type oracle не добавлено. Наблюдение
классифицировано TEST_PRECONDITION, а не дефект обновления категорий.

Фокусированный следующий прогон: `SLIDER_CATEGORY_TYPES=waterfallDesc`,
та же команда Playwright. GUI этого повтора пока NOT_RUN.

Независимые expected: обычные raw категории Новая1/2/3 и numbers7/−9/0;
Butterfly дополнительно untouched secondary17/19/0; circular segment names
Новая1/2/3 при values7/9/0 и неизменном optional100%=; normalizedrenderer
арифметика этой проверки не является oracle raw merge. WaterfallDesc сохраняет
desc, rawinput order не меняется. Каждыйcase требует cancel без изменений,
missing sheet без clearing numeric link, восстановление и full persistence.
Fullcategory verdict только после union2+17 receipts с зафиксированной версией.

## 07.10: текущие remaining17 — только readonly классификация предпосылок

Waterfall case1791374362345 и Desc1791374531821 прошли native rename/cancel/
missing/restore и exact disk перед restart. Disk OLE1, raw labels3; точные
contexts.scales.x.ticks.colors/fonts/templates length8 allnull; y arrays0.
Asc restart diff удаляет1null каждого массива8→7, Desc —5null8→3. Это уточняет
раннюю приблизительную оценку7→6. Meaningful tickstyle изменений не найдено.
Full persistence assertion не прошла, semantic restart check ещё не достигнут;
продуктовый дефект только по этой default metadata delta не объявляется.

Socratic symbolWaterfallBarDataContextService11, graph5imports/1consumer
factory; qualified setContextflow NO_SYMBOL. Impact0 противgraph1consumer
AST gap, не используется какдоказательство нулевоговлияния. Source63–94
setContext('scales') отделяетtotalBarindexstyle черезspliceascindexdataLabelsCount
илиdescindex0, еслиcolors.length превышаетrawcategorycount;109–124 строит
cached/derivedtickview сtotal. Proposed fixture ONLYallnull arrayslen>3 →3
черезpubliccontextService.setContext доnativebusiness; wholemodeldelta только
три названных массива. Explicitnullfield/nonarrays/meaningful arrays остаются
защищёнными, output/restart не нормализуются. Правка ещё не выполнена, batch
продолжается на одной версии.

MekkoNonPercent1791374850159 остановился наsafe native mouseleave target.
ReadonlyPNG показывает chart axes/labels7/−9/0 и открытый editor, неdialog;
активный refreshtooltip. SourceChartJSController118–133 создаётcanvas для
Mekko иNP; отдельный SVG branch не найден. Native3diagonalpoints не являются
доказательством отсутствия доступного canvas: будущийdensegrid вviewportclip
сpollanimation/hittest обязан сохранятьactualelementFromPoint===canvas и
no button. Безruntimehitdiagnostic rootcauseUNKNOWN/TESTABILITY_GAP.
MekkoScale115 применяетstack.sum дляwidth; NPвыключаетusePercentage вservice34.
Постановка не задаётnegativewidthcontract. Для VALID merge regression7/9/0
предпочтительнее;7/−9/0 negative rendering пока characterization/ORACLE_REQUIRED,
неproductFAIL. Batch spec не изменён во время GUI.

### 07.10: дополнительные precondition gates во время95027

CompositeBar/CompositeGrouped nativebusiness+exactdisk прошли, restart удаляет
толькоunusedLine segment style tails6→3. CompositeBarChartData.resolve40
вызывает ensureLineSegmentStyleArrays лишьдляdataset.options.type==='line'.
Будущий fixture gate должен применятьpublicresize3+resolve доbusiness,
проверяя prefix3colors/segmentstyles толькореальныхline datasets; Bar dataset
не обязан иметьline-specific arrays. Rawvalues/neighborlines protected,
restartoutput не фильтруется. Spec остаётсянеизменным доbatchDONE.

Line1791375300323 и areaUnstacked1791375349636 остановились наnativeleave
barrier: visibletooltipcount1. ReadonlyLinePNG показывает именно видимую
«Обновить данные из привязок», неневидимыйmountednode; manager/dialog нет.
CustomuseTooltip41–53 скрываетwrapper.hidden тольконаmouseleave, собственных
data-state/aria hooks нет. Поэтомуcomputedancestor visibility/opacity/hit
predicate полезен дляточности, но этотконкретный genuinelyvisibletooltip
нельзяигнорировать. Future neutralretry: denseclippednativepoints, actual
button :hover/DOMhit/tooltipgeometry diagnostics после movement; stalevisible
подсказка должна исчезнутьреальнымmouseleave доследующегоcandidate. Никаких
DOMhide/tippy.show/hide/forcedMouseEvent. ЭтиостановкиTESTABILITY_GAP,
не дефект rename/merge. Finalstatusbytype будетсверенпоцеломуreceiptпослеDONE.

## 07.10: завершён95027 remaining17, bounded fixes и retry10

Manifest release-28554-category-remaining-seventeen-20261007.json:
expected8/unexpected9/skipped0/flaky0,1738089ms (29,0min).
PASS: bar,100percent,groupedBar,mekko,butterflyBar,area,100percentArea,pie.
Вместе с актуальнымXY13858 Bubble/Scatter:10 observedPASS из19.
FAIL: waterfall,waterfallDesc (allnullticks), mekkoNonPercent (nativeleave),
compositeBar/compositeGroupedBar (unusedLINEstyles), line/areaUnstacked
(trulyvisibletooltip), doughnut (restartdefaultGrouped/identitygap), radar
(unusedsegmentstyles7→3). ПолныйPASS28552 не заявляется.

После batchDONE применены толькоfixture/readiness исправления:
publiccanonical3point resize+resolve расширен на Radar иComposite actual
options.type=line. SourceRadarChartData import/resolve ensureLineSegmentStyleArrays;
Composite resolve40 — толькоactualLine. Prefix3colors/segmentColor/Dash/Width
обязан сохраниться, newlengths3; business raw expected неизменен.
Waterfall передfirstnative refresh publicsetContext('scales') canonicalizes
ONLYallnull-array x ticktails>rawcount3; wholemodeldelta equality проверяет
толькоthreeallowedarrays. Никакихoutputfilters/meaningfultickstyleочистки.
Mekko/NP теперь VALIDpositive7/9/0 (zero boundary); старое negativeobserved
rendering7/−9/0 остаётсяcharacterization, недоказаннымdomainFAIL.

Native helper требуетeffectivevisible предков (hidden/aria/data-state и
computeddisplay/visibility/opacity), clippedcanvas gridactualhits, nested
measured frameRect/offsetWidth plusborder/viewport proof дляCSSscale.
Пассивный mousemove observer только записывает trusted/clientX/Y/tag;
реальноеCDP движение должно датьreceipt ±2CSSpx, actual button:hover истарый
trulyvisibletooltip должны исчезнуть. Новыйtip принимаетсятолько один,
matchingtext иactualhover/hit конкретногоbutton. НикакихAPI.hide/DOMRange/
forcedevents. Rotated/skewedframes инеподтверждённыйviewporttransform остаются
TESTABILITY_GAP, нетguesscoordinatefallback.

Context теперь требуетuniqueeffectivevisible host/plugin iframe вместоfirst
querySelector. Seed diskblank иhostSDKfilename/slide1/OLEempty; послеpluginSave
иbeforeopenExisting hostactualOLEfullmodelidentity. Restartfullmodel/type
НЕнормализуется. Catchbounded≤5host/pluginframes: rect/client/inner/viewport,
transform/zoom, trustedpointer, hoveredbutton,tooltipstates/modals, chartType,
modelSHA (serializeText не сохраняется). ЕслиDoughnuthost correct, visible
editorincorrect30s — отдельныйloadcandidate, безавтоматическогоproductFAIL.
Currenttypecheck/targetlintPASS;23browserJS templates syntaxcompilePASS.
GUI retry10 NOT_RUN. Nativeleave sharedcode changed; known10results сохраняются
какobservedreceipts, некакновыйall19green suite. Mekko включён в повторный
прогон, поскольку его fixture изменён с 7/−9/0 на 7/9/0. Для текущего набора
входов остаются 9 ранее подтверждённых типов и 10 типов с ожидающим повтором;
исторический результат Mekko сохраняется отдельно от проверки нового входа.

```powershell
$env:SLIDER_CATEGORY_TYPES='waterfall,waterfallDesc,mekko,mekkoNonPercent,compositeBar,compositeGroupedBar,line,areaUnstacked,doughnut,radar'
npx playwright test --project=r7-desktop tests/r7-desktop/categories-data-links-release.spec.ts --grep '28552:' --workers=1
```
