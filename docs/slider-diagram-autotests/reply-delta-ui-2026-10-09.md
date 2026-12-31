# Переоценка LINE/GANTT после ответов разработчиков — 09.10.2026

PROJECT_STATUS и [ответы1041592–1041924](task-28554-developer-replies-2026-10-09.md) прочитаны. Это анализ существующего evidence, без нового GUI, установки или публикации. Skill codebase-exploration применён. Продуктовый source не менялся; установленный payload → source commit UNKNOWN.

| Находка | Классификация после ответов | Изменение сценария |
| --- | --- | --- |
| LINE-002 /28434 | Остаётся подтверждённым отказом изменения цвета пятой линии в прежнем runtime; NOT_RETESTED на новой сборке | Проверять populated line с5рядами ×4категории; не очищать данные и не использовать refresh через ленту.1041784 описывает другую толщину линии после empty recovery, не иной expected цвета |
| GANTT-001 /28304 | Остаётся нарушением подтверждённого требования наследования последней изменённой вехи; NOT_RETESTED на новой сборке | Менять именно заливку marker существующей вехи, создавать первую новую веху через меню строки. Не путать заливку marker, линию, шрифт и цвет задачи |
|1041784|DEVELOPER_REPORTED / NOT_RETESTED, отдельный сценарий|populated→empty→save→ribbon refresh→populated; сравнить толщину до/после и после editor open/save. Не считать это LINE-002 или снятым LINE-001 |
|1041834/1041836|DEVELOPER_REPORTED / NOT_RETESTED, отдельный selection-state сценарий|После завершения ввода формулы Ctrl+C/Ctrl+V; наблюдать подсветку зависимостей. Не смешивать с отсутствием вычисления/обновления значения |

## Почему старые FAIL не снимаются

LINE-002: receipt `C:/home/qa/slider/charts-autotests/artifacts/line-legend-5-1791448733549.json`:5рядов/4категории, первые4изменения проходят, native selection Линия5/origin.datasetIndex4/order4. Выбран RGB91/155/213, фактически RGB68/114/196, TypeError undefined.forEach/dropped0. Контроль4рядов — `line-legend-4-1791448675466.json`. Ранее неправильный selection/DOM-click исключён. Ограничение пользователя line≥2точек соблюдено. Подготовка данных/straight style через API — ограничение сценария, поэтому новый ретест начинать с ручного ввода и сравнения состава options, а не добавлять отсутствующие arrays ради PASS.

GANTT-001: контракт28304/1013958 — перенос **всех настроек последней изменённой вехи**, включая показ даты. Отдельного ответа, исключающего marker color, в новом интервале нет. Receipt `milestone-creation-1791354822577.json`: native изменение accent2/RGB237/125/49, первая native новая веха accent1/RGB91/155/213. Source подтверждает причину-кандидат: callback цвета не обновляет defaults, а создание заново заменяет marker цветом explicit model либо theme default. Это совпадение source/runtime не отменяет явный контракт. Другие параметры наследования этим receipt не аттестованы.

## Уточнённые ручные сценарии

**LINE-002:** в чистой line ввести4категории,5рядов: `[10,13,16,19]`, `[20,23,26,29]`, `[30,33,36,39]`, `[40,43,46,49]`, `[50,53,56,59]`. Включить легенду, выключить градиент, убедиться в видимости5линий. По очереди через меню каждой записи легенды выбрать другой явный цвет; закрывать меню Escape, фиксировать название записи и цвет линии до/после. Expected — изменяется именно выбранная линия и соответствующая легенда, соседи/данные сохраняются. Ошибка подготовки — если выбран не тот origin, меню осталось открытым или палитра не получила native click. После успешного изменения5й отдельно save/restart. Прежний FAIL не доказывает этот ещё не исполненный persistence.

**GANTT-001:** создать Гант и существующую веху; через меню её marker изменить заливку на оранжевую, закрыть меню и убедиться в изменении. Через RMB свободной строки добавить **первую** новую веху. Expected — оранжевый marker. Не включать в verdict последующие создания, импорт spreadsheet, изменение цвета линии/шрифта или theme reset. Контроли: новая веха без предварительного изменения получает theme default; отмена палитры не изменяет last modified state. Границы — первая новая веха, тот же/другой row; последующие и другие marker properties отдельный регресс.

## Research evidence

MCP health Docker/Qdrant/native external Ollama/nomic OK. Core GREEN3462chunks, watcher active, incremental завершён;1146files4215edges, graph старше суток, source commit `dc11d699ad34cb9ea553e546594891e882e8f7a3`. Context search вернул LINE-002/GANTT-001 и прошлый audit; linked source search нашёл GanttService, MilestoneMenu и LINE-report.

Symbols: GanttService.createMilestoneModel106, LegendItemMenu.getContext49, getAllLineSegmentIndices60/updateColor65. Flow milestone→roundToMagnetUnit/locale/getDefaultFontColor/getDefaultColor; impact GanttService depth1: spreadsheet adapter, GanttChartController, web utils. Graph MilestoneMenu18imports/index importer; legend13imports/index importer. Legend flow обнаружен, но polymorphic `update` содержит TableChartController: это статическая неоднозначность, не runtime вызов Table; impact legend0 при index consumer — AST gap. Menu dispatch/renderer — DYNAMIC_RUNTIME.

Exact source: `src/menus/legend/legendItemMenu.ts:49–103` origin→setDatasetOption→setSegmentOption→update; ограничение числа рядов не найдено. `src/controllers/chart/base/lineChartControllerBase.ts:155–192` pointBackgroundColor/pointBorderColor.forEach без guards — кандидат, не доказанная строка installed stack. `src/menus/ganttChart/ganttMilestoneMenu.ts:157` mutation marker→updateMilestone без setDefaults; `src/services/ganttService.ts:106–130` clone defaults→marker overwrite. Исторические receipts читаются как exact evidence. Никакого нового runtime PASS/FAIL не получено.

Пять техник сохранены: классы4/5/6рядов и default/modified/cancelled marker; домен origin×menu×style×state; границы5я линия/первая новая веха; позитивные4рядов/изменение существующего marker; негативные отмена и сохранность соседей. CP map/lock прочитаны; документ не вводит модульных зависимостей. Pre-edit PASS. Итоговые maps/Git выполняет основной агент.
