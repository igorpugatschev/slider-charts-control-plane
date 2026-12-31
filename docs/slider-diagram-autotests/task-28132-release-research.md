# 28132: условные форматы, приоритет и повторный импорт

Текущий вердикт 07.10.2026: **FAIL**, [BUG-R7-CF-001](BUG-R7-CF-001-chart-loses-priority-color.md).
Подтверждены два native повтора красного chart E4 вместо priority1 blue.
Полный остаток проверки и ограничения: [вердикт28132](task-28132-r7-verdict.md).

Основание: task 28132 и root 28554/message 1037190. Original attachment
fileId 94964 `conditional.xlsx` прочитан как OOXML. SHA-256
7C646172686B1EE0A6942C24C3E1CE9A2CA0AE61DFABE9152C31FFB9F9E9ABF9.
Две fill-правила: priority2, >2, red, B3:E7 E9 C9; priority1, <6,
blue 5B9BD5, E4. Колонка B скрыта; D9 вне disjoint диапазона первого правила.

Независимый oracle приоритета: меньшее число — более высокий приоритет
[Microsoft](https://learn.microsoft.com/en-us/office/dev/add-ins/excel/excel-add-ins-conditional-formatting).
В исходной E4=5 выполняются оба правила; fill должен быть blue. Значения и
scope правил взяты из исходного XLSX, а не из алгоритма продукта. На границах
используется явная таблица expected, а не вызов CF evaluator для expected.
Пустая ячейка не приравнивается произвольно к числовому нулю:
[Microsoft различает пустые значения и пробелы](https://support.microsoft.com/en-gb/excel/use-conditional-formatting-to-highlight-information-in-excel).
Если нужен blank/comparison oracle, проверять его независимо; неизвестное
поведение не объявлять дефектом.

## Research gate

Актуальная сверка: core eb5c5c51, desktop 8a987e15; payload→commit UNKNOWN.
Исходный research выполнялся на dcbd0ebb; последняя exact-content сверка eb5c5c51
подтвердила описанные ветви. SocratiCode status GREEN3437 chunks/graph1143/4201,
watcher active; age графа в последней проверке8222s. Runtime verdict основан
на установленном payload и independent original OOXML, не на graph freshness.
Linked search нашёл conditionalFormattingRules, xlsxConditionalFormattingParser,
luckysheetConditionalFormatting и importedConditionalFormattingEvaluator.
Symbols/flow applyImportedConditionFormatsToData: default/gradation branch ->
numeric range evaluation -> setCellBackground. Graph evaluator: spreadsheetUtils
и rule types; consumers editor, spreadsheet controller, spreadsheetLinkService.
Impact depth2 8 файлов, включает preview/merger и link update. Exact-content
подтвердил sorting parser, последовательность evaluator и preview driver.

Путь: OOXML sqref/dxf/priority -> imported rules -> crop/offset ranges ->
preview/merge -> Luckysheet и linkedDataCells -> OLE -> reopen/refresh.
Raw source reader не подменяет редактор: постоянная проверка идёт через
XlsxPreviewDriver.importFile, а не подачу матрицы без conditionFormats.
R7 UI canvas и .bg/model — разные observables; pixel/GUI подтверждение при
расхождении обязательно до окончательного defect verdict.

## Пять техник

| Техника | Случаи / expected |
| --- | --- |
| Эквивалентность | одно правило, конфликт двух, ни одного, вне sqref; no-fill и цвет не смешиваются |
| Домен | правило × priority × disjoint range × hidden B × offset B3:E9 × обновление/reopen; E4 blue, C9/E9 red, D9 без условной fill |
| Границы | C4/E4 значения 1/2/3 и 5/6/7; C4 red только для >2; E4 blue при <6, red при >=6 |
| Позитивные | импорт исходного fixture, конкретные цвета/значения, save/restart |
| Негативные | перестановка XML блоков не меняет priority outcome; ячейка вне sqref не наследует fill; повторный импорт/refresh не дублирует правила |

Полный объём также включает редактирование правил в меню, color scales и
открытые источники. Эти строки не закрываются одним overlap fixture.
Статус: **FAIL** по переносу приоритетного цвета; остальные строки остаются
частично выполненными либо NOT_RUN, как указано ниже.

## Проверка оригинального файла 06.10.2026

GUI-проверка conditional-priority-release.spec.ts PASS (14,9 с): значения
C4=3 и E4=5; canvas **таблицы Preview**, C4=[255,0,0], E4=[91,155,213]. Нижнее числовое priority
побеждает при конфликте. Поле модели bg для E4 красное, но пользовательский
canvas Preview синий: одного bg недостаточно для объявления дефекта диаграммы.
Заливка диаграммы «из таблицы» пока NOT_RUN через штатный GUI; эксперимент
с искусственным цветовым состоянием не является доказательством дефекта.

## Actual chart fromTable: дополнительный тест-дизайн 07.10

`charts-autotests/tests/r7-desktop/conditional-chart-colors-release.spec.ts`
выполнен: original native и repeat FAIL; четыре domain случая выполнены,
их дополнительная классификация не завершена. Обычный field.bg не используется как primary
oracle: сравниваются actual raster RGB в центре сегментов C4/E4/D9, значения
модели и сохранённые данные. Метаданные backgroundColor — лишь supporting
evidence. Настройка «Использовать заливку из прикрепленного файла» меняется
настоящим native click в creation settings и восстанавливается в cleanup.
Gradient выключается только для synthetic fixture: это solid-color домен,
не регресс gradient/pattern.

Original attachment копируется в artifacts без изменения правил. Original
SHA проверяется до/после сценария; рабочая копия изменяется только намеренно
для source-update строки. Первый случай не меняет его исходную прямую fill:
C4=3 ожидает красный255/0/0, E4=5 — синий91/155/213. D9=3 находится вне sqref,
но исходный no-fill **не подменён** произвольным chart default RGB — такой
chart fallback oracle UNKNOWN. D9 numeric проверяется, fill в original
наблюдается без самостоятельного colour verdict.

Для граничных/no-rule строк используются контролируемые копии **тех же
двух original CF rules**: в C4/E4/D9 назначена явная base fill00B050; правила,
priority/dxf/sqref не меняются. Это даёт независимый зеленый oracle, когда
CF не применяется, и проверку D9 out-of-scope, не копию evaluator продукта.

| Случай | C4/E4 | Expected C4/E4 | После source update |
| --- | --- | --- | --- |
| Original | 3/5 | red/blue | Без изменения bytes: refresh сохраняет результат |
| Below | 1/5 | green/blue | 3/7 → red/red |
| On | 2/6 | green/red | 3/5 → red/blue |
| Above | 3/7 | red/red | 2/5 → green/blue |
| Reverse XML blocks | 3/5 | red/blue | 1/7 → green/red |

В четырёх controlled строках D9 всегда остаётся direct green и числом3.
Actual OOXML helper проверен **в памяти**, без GUI/файловых изменений:
все пять начальных fixtures и изменения C4/E4 сохранили правильные numeric,
CF priorities2/1 либо1/2 и raw dxf цвета. При reverse меняется XML порядок,
а не priority: итог обязан быть тот же. Первичный слой — E2E с native настройкой,
chart pixels, native Ctrl+S, одной OLE и полным restart; файлы/лист/диапазон
Preview и refreshBarDataLinkFromXlsx — **integration seams**, не native
проверка source picker/обновления и не CF rule editing UI.

После refresh сравнивается число правил с исходными двумя; после повторного
refresh — все данные, после source update — только две намеренно изменённые
ячейки, остальные соседи неизменны. Restart проверяет raw данные, rule count
и actual RGB. Перед colour assertion ожидается settled raster, чтобы не
назвать промежуточную анимацию багом.

Пять техник: одно/два/ни одного правила и outside scope — EP; priority × XML
order × scope × source change × restart — domain;1/2/3 и5/6/7 — BVA;
конкретные RGB/refresh/persistence — positive; out-of-scope/неизменные соседи/
отсутствие дублирования после повторного refresh — negative.

Health PASS, core green3437chunks,1143files/4201edges, watcher active;
source feeds eb5c5c51/8a987e15, CF компоненты не менялись. Повторены linked
search, evaluator symbols23, flow default/gradation, graph2imports/3consumers,
impact depth1 editor/spreadsheet/link service. Exact spreadsheetController
читает rules из getLuckysheetfile()[getWorkBookID()].luckysheet_conditionformat_save;
связь live table→chart по событию остаётся DYNAMIC_RUNTIME. Runtime
payload→source commit UNKNOWN.

Full color-scales, открытый Р‑7 source, native CF меню/editing, все типы
диаграмм, stopIfTrue и перенос диапазона со скрытыми координатами **NOT_RUN**.
Подготовленный тест не закрывает полный28132 и не объявляет продуктовый FAIL
по bg. Typecheck/targeted lint PASS; primary GUI lane исполняет основной агент:

```powershell
$env:SLIDER_R7_RUNNER_ENABLED='true'
npx playwright test --project=r7-desktop tests/r7-desktop/conditional-chart-colors-release.spec.ts --workers=1
```

## Native viewport readiness настроек, 07.10

Повтор 31020 остановился после попытки Settings Save: кнопка имела ненулевой
rect, но находилась ниже viewport; PNG основного агента показывал всё ещё
открытый экран настроек. Прежний line-cell-fill helper использовал DOM click,
поэтому его успешное выполнение не подтверждало native hit в новой версии.
Это ошибка native-target предпосылки, не вердикт CF.

nativeTarget теперь проверяет viewport, clipping scrollable ancestors,
elementFromPoint внутри target и стабильность rect после RAF. До появления
реального hit посылает ограниченные настоящие mouseWheel события внутри
видимой области scrollable ancestor (≤12); нет DOM click, scrollIntoView или
записи scrollTop. Диагностика timeout содержит rect/clip/hit/scrollTop/wheelcount.
После Save проверяется фактически stored theme fromTable. Исходная настройка
считывается **до** переключения и сохраняется для finally; восстановление
может продолжить уже открытый settings screen. Значение восстановления не
задано константой и не подменяет пользовательскую настройку. Checkbox по-прежнему
переключается до создания chart, все CF/XML/RGB expected неизменны.
GUI нового helper подтверждён original/repeat: исходное false восстановлено
в обоих прогонах. Это не закрывает restore в остальных доменах автоматически.

## Количественный runtime checkpoint 07.10

Manifest `release-28554-conditional-chart-original-native-20261007.json` и
`release-28554-conditional-chart-priority-repeat-20261007.json`: два повторных
FAIL одного приоритетного цвета. Original per-case
`conditional-chart-original-1791358585015.json`: C4=3, красный background,
pixel[255,0,0,253]; E4=5, background rgba(255,0,0,0.91), pixel[254,9,3,253]
вместо независимого blue91/155/213. Repeat per-case1791358929010 подтверждает
то же нарушение. Значения, link position0/0 и CF metadata сверены; hidden
rows/columns contexts пусты, неверный crop не подтверждён.

Старый per-case `conditional-priority-1791272958781.json` уже содержал E4
backgroundFF0000 при **Preview pixel91/155/213**. Поэтому старый PASS относится
к Preview, chart в нём явно NOT_RUN. Новый тест впервые проверяет штатную
настройку fromTable и фактический chart color, а не повторяет старый oracle.

Supporting source candidate: `importedConditionalFormattingEvaluator.ts:5–18`
применяет правила последовательно; `setCellBackground:279` перезаписывает bg.
`luckysheetConditionalFormatting.ts:28` отдельно сортирует правила для Preview.
Это объясняет направление расхождения, но не доказывает причину installed
payload. Source не используется для вычисления expected blue.

`release-28554-conditional-chart-domains-20261007.json` содержит четыре
дополнительных случая: numeric guards выполнены; цветовые assertions FAIL.
Base fill и sampling требуют отдельной классификации. Source-update,
повторный refresh, disk/restart остались NOT_RUN после раннего color failure.

## Пересмотр oracle количества внутренних CF entries

XML содержит два правила; красное правило имеет три disjoint ranges,
синее — один. Internal Luckysheet ruleCount4 может быть представлением этих
четырёх областей и не является доказанным дублированием. Assertion count2
в текущем spec ещё не исправлен; после устранения color failure он может дать
ложный отказ. Следующий дизайн должен сравнивать семантическое множество
condition/threshold/format/scope с нормализацией разбиения ranges, затем
проверять отсутствие новых одинаковых entries после repeat/refresh. Нельзя
объявлять product FAIL только по различию XML ruleCount и internal entryCount.

## Повтор маршрута SocratiCode основным агентом 07.10

Health PASS; coregreen3437chunks, graph1143/4201, последний catch-up0changed,
watcher active; product commiteb5c5c51 не изменялся. Context search с include
linked artifact вернул requirements и старый Preview-only status: эта версия
контекстного артефакта **INDEX_STALE** относительно нынешнего verdict, поэтому
точное содержание сверено с текущими документами. Source search includeLinked
с fileFilter evaluator дал NO_RESULT; это не означает отсутствия исходника
или недоступности MCP.

Symbols нашёл setCellBackground в evaluator:278; flow ведёт к toHexColor→parseRgb.
Impact depth2:8 files (chartEditor/chartSpreadsheetController/spreadsheetLinkService,
SpreadsheetLinkController/chartEditorWithSpreadsheet/ChartSpreadsheet/DataMerger/
SheetSelection). Graph evaluator:2imports — spreadsheetUtils/conditionalFormattingRules;
3consumers — chartEditor/chartSpreadsheetController/spreadsheetLinkService.
Exact source: applyImportedConditionFormatsToData перебирает rules и вызываемые
ветви, setCellBackground безусловно присваивает cell.bg. Это supporting
candidate влияния на импорт/merge/refresh, не доказательство mapping installed
payload или подтверждение всех динамических callers.
