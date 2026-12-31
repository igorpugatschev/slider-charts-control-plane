# DEV01/DEV04: исследование и runtime дизайн — 09.10.2026

Исходники core `9d4c1204016dbae3cdc1c1fbd6e2cf1ee772d017`, desktop
`b3ad513d45a6eca8676d56affa06e5a3b46ea56a`; установленный Р-7 2025.4.1.1604,
plugin 11.0.1. Payload → source commit UNKNOWN. GUI выполняет основной агент
последовательно; данный документ фиксирует DESIGN, а не новый product verdict.

## Основание и независимые ожидания

[Сценарии](developer-comments-test-scenarios-2026-10-09.md), сообщения 1041608,
1041834/1041836. Открытое окно размещения не должно позволять менять основную
диаграмму посредством Alt. При copy завершённой формулы в следующую строку
относительные ссылки изменяются: B2+C2=30 → B3+C3=5; абсолютные остаются 30.
Dependency highlights относятся к режиму редактирования формулы. Штатная copy
range рамка не считается дефектом. Источник не меняется, формулы сохраняются.
Ожидание исходит из принятого сообщения разработчика и независимых арифметических
чисел, а не воспроизводит реализацию.

## SocratiCode и точная сверка

`codebase_health`: Docker/Qdrant/native Ollama/embedding OK. Core status GREEN 3554
chunks, watcher active, graph 1162 files / 4254 edges. `codebase_context_search` core:
контекстные artifacts отсутствуют, поэтому requirements exact-content verification
в CP сценарии/передаче. Linked search выполнен для placement и formula/copy;
широкие запросы давали нерелевантные chart positioners, сужены до
`btApplyRangeMerge/openXLSXSpreadsheetPreview`.

`codebase_symbols` chartEditor: ChartEditor.openXLSXSpreadsheetPreview 125,
openLinksMergeWindow 288, getNewRange 252. `codebase_flow` от openXLSXSpreadsheetPreview:
SpreadsheetLinkController.getData → remapImportedFormulaCells →
openLinksMergeWindow → ChartSpreadsheetController.applyChanges/
syncCurrentSheetConditionalFormatsToContext → spreadsheetAdapter.updateFromSpreadsheetData.
XLSX preview: XLSXController.getFileSheetsData → addSheet. Это реальный путь подготовки
окна размещения; просто скрыть основную диаграмму в тесте запрещено.

Graph chartEditor 24 imports/4 consumers: chartEditorFactory, chartEditorWithSpreadsheet,
editor/index, saveOnlyChartEditor. Graph chartSpreadsheetController 12 imports/1 barrelconsumer.
Impact DataMerger depth 2=0; точная сверка показала активный маршрут ChartSpreadsheet,
поэтому отсутствие consumers не трактуется как отсутствие функции размещения.
Symbols ContextMenuController: constructor/createEventsListeners; arrow onKeydown:
NO_SYMBOL, поэтому flow onKeydown не найден. Impact ContextMenuController depth 1=0:
это ограничение графа, не доказательство изоляции runtime listeners.

Exact source: chartEditor 288–347 создаёт `btApplyRangeMerge`/`btBreakRangeMerge`,
заголовок setLocationLinks, cleanup controller.destroy + merger.destroy + afterInit.
ContextMenuController 26–90 слушает document mousemove/keydown, отслеживает последний
pointer и AltLeft; suppress при ignoreEvents/isLuckysheetDialogOpen. Перед открытием
меню проверяет bounds основной диаграммы и dispatch контекстного PointerEvent.
Сохранённые pointer координаты и focus после клика по заголовку являются доменом.

Formula overlay — vendor runtime DYNAMIC_RUNTIME, AST символов в core нет.
Точный bundled source map `plugin/vendor/luckysheet/luckysheet.umd.js.map`,
source `../src/global/formula.js`:1008–1054 создаёт
`.luckysheet-formula-functionrange-highlight`,1971–1984 cancelNormalSelected
удаляет эти overlays;1987 hide селектора. `../src/controllers/formulaBar.js`:202/235
подписывает mousedown move/resize. Эти DOM overlays отличны от copy-range рамки.
Fallback_reason: runtime vendor closure не имеет индексированных символов; source-map
exact-content verification после SocratiCode поиска. Не переносить vendor алгоритм в test.

## Модель покрытия

Primary layer UI, persistence supporting E2E. Spec
`charts-autotests/tests/r7-desktop/developer-focus-formula-comments-release.spec.ts`.

| Сценарий | Классы и домен | Границы | Позитивный контроль | Негативный контроль |
| --- | --- | --- | --- | --- |
| DEV01 | cell/header focus × hover table × placement open | первый/повторный Alt, down/up, cancel/apply | диапазон 10/20/30 применился | chart menu отсутствует; отмена сохраняет данные и links |
| DEV04 | scalar/relative/absolute × source/destination × edit/copy | finished Enter, paste, Esc, новый edit, restart | relative 5/absolute 30/scalar 30; edit формулы показывает dependency overlay | вне edit overlay отсутствует, source неизменен, recovery очищает |

Карточки skill: K-TANG-KEYBOARD-FOCUS-PATH, K-SAVIN-REPRO-STEPS,
K-TANG-VISUAL-STABLE-PROPERTIES, K-COPELAND-EQUIVALENCE-VALID-INVALID,
K-COPELAND-BOUNDARY-TRIPLE. Taxonomy keyboard-focus-semantics,
minimal-counterexample-and-neighbors, geometry-boundary-overlap,
representative-per-equivalence-class; conflicts пустой. Последовательная граница
используется для Enter/Esc/Alt переходов; числовой below/on/above NOT_APPLICABLE
для transient overlay и фокуса.

## Seams, ограничения и evidence

Генерация XLSX/исходной матрицы и открытие preview/выбор диапазона — integration
fixture seam. Все исследуемые фокус/hover/клавиши/copy/paste — native CDP Input;
DOM .click и setter подсветки не используются. Restore/openExistingChart применяется
только для supporting persistence через существующий driver, не для keyboard oracle.

JSON checkpoints содержат actual activeElement, dependency overlay DOM/геометрию,
copy-range отдельно, visible chart menus, placement, ошибки. Screenshot на каждом
переходе; исходный PPTX и XLSX в ignored artifacts. Таймаут/отсутствующая цель до
behavior — TEST_PRECONDITION_FAILED. Ошибка действий после начала behavior не
объявляется product FAIL автоматически: нужен checkpoint с независимым расхождением.

Residual risk: изоляция ordinary Alt после закрытия окна не полная; точная поддержка
табличного edit на установленном payload и raster overlays подлежит runtime верификации.
Для DEV04 выполнение Ctrl+V обязано подтвердить формулу/число до анализа highlights;
иначе сценарий недостижим, не маскировать отсутствие paste через setCellValue.
Конвертер и Mac installer исключены по последней команде пользователя.

Дополнение freshness после создания spec: FW GREEN 2110 chunks/348 files / 892 edges,
watcher active; desktop GREEN 2434 chunks/194 files / 267 edges, watcher active.
CP `codebase_context_search` DEV01/DEV04 вернул сценарии размещения и reply-delta-ui:
copy/paste 1041834/36 отдельный UI-кандидат, не BAR024.
Framework карта прочитана: lock f89220a, dirty; новый spec требует собственную
генерацию root перед commit. Source symbols vendor не доступны через AST, отражены
в evidence как DYNAMIC_RUNTIME. Проверки перед передачей root: tsc --noEmit PASS,
ESLint нового spec PASS. GUI NOT_RUN данным субагентом.

После review root native point/cellPoint усилены: qaVisible выбирает единственный
visible host/plugin frame; DOMMatrix rejects skew/rotation; scaleX/Y и border
учитываются на обеих iframe границах; parent/top elementFromPoint подтверждают
реальную цель. В select проверяется exact getRange row/column после trusted click.
Это локальное borrowing проверенного CF helper (существующий helper не изменён).
Таймауты не увеличены; closed-session final probe исключён sessionClosed flag.

Runtime 1 (root): DEV01 placement DOM появилось до окончания loader; header point
получил occluded, поэтому TEST_PRECONDITION_FAILED, Alt не проверен. Добавлен poll
готовности 15 s (тот же native-target budget): visible header, loader.gif alt ожидание
отсутствует, точное попадание; JSON содержит loader/header/hit. Expected неизменён.
DEV04 relative: корректный paste=5; root наблюдал две dependency overlays после paste
и после Esc, это отдельное подтверждённое UI расхождение. Restart первого запуска
не нашёл OLE: прежний savePresentation не доказывал запись файла. Исправлен supporting
persistence: SDK title/load/one OLE, data/formula matrix совпадает до/после Save,
реальный host viewer click+CtrlS, mtime и exact full SDK disk model poll. До повторного
успешного исполнения persistence не объявляется PASS.

Runtime 2 (root): DEV01 native click на placement не меняет luckysheet getRange
(A1 вместо B2); actual activeElement TABLE. Это неверная контрольная предпосылка:
placement установленного payload представляет отдельную HTML table, а обычный
редактор — Luckysheet. Новая DEV01 ветвь выбирает единственную visible table,
содержащую td literals 10/20/30, сохраняет table/td attributes и native hit,
проверяет activeElement принадлежит именно этой table. Hover использует координаты
реального td. DEV04 exact Luckysheet selection неизменён. Если таблица не доступна
или фокус не принадлежит ей, result только TEST_PRECONDITION_FAILED.
Точный fresh-source ChartSpreadsheet реакция mode.changed задаёт isRangesInteractive
(controller.mode='move'); SheetSelection mousedown/up останавливает propagation,
moveRange меняет диапазон; standalone Table.svelte подтверждает наличие табличных
views, но установленный payload → source UNKNOWN. Подмена custom placement
Luckysheet-selection утверждением устранена; Alt expected не меняется.

SocratiCode дополнительная сверка: ChartSpreadsheet graph 8 imports/2 consumers
(chartEditor/Editor); symbols SheetSelection 5 functions, flow onMouseDown → toLocalPoint.
Синтетические cycles в flow не доказывают настоящую рекурсию; source onMouseDown
использует toLocalPoint и listeners. HTML table реального payload — runtime evidence,
не автоматически тот же узел standalone Table.svelte.

Коррекция после точного DOM receipt: вывод о самостоятельной HTML таблице был
ошибочным. `luckysheet-grid-window-2` — focus TABLE wrapper canvas renderer;
TD служат panes, не содержат литералы данных. Предыдущий literal TD selector
снят, его не использовать. DEV01 применяет исходную scaled cellPoint B2 только
для native focus/hover; getRange B2 не проверяет в move режиме. Wrapper единственный
visible внутри #spreadsheet_fullscreenContainer; native click проверяет ownership
activeElement этим wrapper. Подготовка отдельно проверяет Luckysheet raw values
содержат 10/20/30. Exact source ChartSpreadsheetController 73–87 allowEdit зависит от
mode=='edit', setMode 118+ переключает move; ChartSpreadsheet fullscreen скрывает
обычную панель. Поэтому edit-selection oracle здесь был ошибочен, Alt expectation
сохраняется. DEV04 обычный редактор по-прежнему строго проверяет getRange.
