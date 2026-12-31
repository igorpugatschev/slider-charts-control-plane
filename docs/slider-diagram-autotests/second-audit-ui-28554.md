# Повторный аудит определения LINE/GANTT/TEXT — 28554

08.10.2026. Проверено заново, мог ли FAIL быть ошибкой домена, сценария,
ожидания или данных. GUI в этой независимой подзадаче не запускался; использованы
сохранённые квитанции и exact source. Ничего не публиковалось в Битрикс.

Basis: core `dc11d699ad34cb9ea553e546594891e882e8f7a3`, desktop
`b3ad513d45a6eca8676d56affa06e5a3b46ea56a`; установленный Р‑7
2025.4.1.1604. **Installed payload → source commit UNKNOWN**: source
подтверждает устройство и кандидатов причин, но не конкретную строку runtime.
Принятое пользователем ограничение line ≥2 точек соблюдается в LINE-002
(четыре категории); снятие LINE-001 не распространяется на количество рядов.

| Проверка | Новый результат определения | Почему это не прежняя ошибка |
| --- | --- | --- |
| LINE-002 /28434 | Остаётся подтверждённым отказом изменения цвета установленного runtime; точная причина UNKNOWN | Native повтор 08.10 выбирает именно Линию5/origin.datasetIndex4, реальную видимую палитру, но цвет остаётся прежним и возникает TypeError. Четыре ряда проходят. Исторические неверные selections и DOM-click исключены из основания |
| GANTT-001 /28304 | Остаётся нарушением явного контракта наследования цвета | Сообщение1013958 прямо говорит «все настройки последней измененной вехи». Первой новой вехи достаточно: предыдущая изменена native, а новая получает исходный синий вместо выбранного оранжевого |
| TEXT-001 /28536 | Не подтверждённый баг GUI, INSUFFICIENT_EVIDENCE | Несколько запросов по одному CDP socket не являются независимыми проверками отзывчивости. Сохраняется protocol observation, а не вердикт зависания приложения |

## LINE-002: домен и путь данных

В `tests/r7-desktop/line-legend-color-release.spec.ts:18–29` создаются4/5/6
рядов, по4 числовые категории, gradient=false; smooth выключается через
подготовительный API. Значения `10+i*10+c*3` конечные, положительные и дают
больше двух точек каждому ряду. Ограничения «до четырёх рядов» в найденном
алгоритме нет; существующий контракт28434 специально относится к пятой линии.
Это не сценарий одной точки и не сравнение полного радиуса/градиента.

Путь: native hit легенды → exact text/origin → ChangeFillStyleOption →
`LegendItemMenu.getContext`, `setColorFillProp` → dataset и segment options →
update → canvas. Current source `src/menus/legend/legendItemMenu.ts:49–103`
использует origin, определяет line по pointStyle и синхронизирует все segments.
Массив индексов строится из числа значений, без порога пятого ряда.

Receipt `C:/home/qa/slider/charts-autotests/artifacts/line-legend-5-1791448733549.json`:
count5/categoryCount4, четыре завершённых изменения; lastAttempt.index4,
selection.type=legend/text=Линия5/datasetIndex4/order4; выбран RGB91/155/213,
фактически RGB68/114/196, TypeError undefined.forEach, dropped0.
Контроль `line-legend-4-1791448675466.json` PASS. После исправления Escape
передаёт также code=Escape; driver подтверждает закрытие selection/menu,
mouseout, hovered exact origin, текущий hitbox/iframe hit и native click.
Таким образом, ранние ошибки неверной легенды не используются как баг.

**Новый кандидат, не доказанная root cause:**
`src/controllers/chart/base/lineChartControllerBase.ts:155–192` перед вызовом
base выполняет `dataset.options.pointBackgroundColor.forEach` и
`pointBorderColor.forEach` без проверки существования. Поэтому гипотеза только
`dataset.colors.forEach` в base716–739 неполна. В старой диагностике colors
существовали, но это не исключает отсутствие point arrays. Для атрибуции нужно
readonly сохранить эти поля/stack конкретного установленного bundle; не
добавлять их API в fixture ради прохождения. Методы generic base имеют AST gap.

Ограничения: данные/straight-line подготовлены через API, не полный ручной ввод;
градиент, все перестановки рядов и persistence5/6 после сбоя NOT_RUN. Эти
ограничения сужают покрытие, не отменяют отказ native изменения цвета.
Ручная независимая проверка: обычным GUI ввести5рядов ×4категории, убедиться,
что линии видны, последовательно менять цвет через соответствующую легенду.
На каждой попытке фиксировать название линии и цвет до/после. Если GUI
проходит, сначала сравнить payload, point style и подготовку с receipt.

## GANTT-001: ожидаемый результат имеет явное основание

Exact `.reports/bitrix-context/28554/28304.json`, сообщение1013958:
«При создании новых вех, на новую переносятся все настройки последней измененной
вехи (в том числе и скрытие/показ даты)». Это шире скрытия даты; цвет marker
не равен отдельным неопределённым правилам цвета **задач** Ганта.

Native изменение marker.color → updateMilestone → CRUD.update → SVG.
Native добавление вехи на свободной строке → addMilestoneAtPoint →
GanttService.createMilestoneModel → CRUD.create → SVG. Точка создания и дата
сопоставляются с уже видимой reference, не с копией source snap-formулы.

Current source `src/menus/ganttChart/ganttMilestoneMenu.ts:126–162` сохраняет
defaults для align/font, но color callback только изменяет модель и вызывает
updateMilestone. `src/services/ganttService.ts:106–130` сначала клонирует
milestone defaults, затем целиком заменяет marker цветом explicit model или
getDefaultColor. Таким образом, source логика объясняет наблюдаемое поведение,
но **не отменяет явное требование** наследования.

Receipt `C:/home/qa/slider/charts-autotests/artifacts/milestone-creation-1791354822577.json`:
changed accent2/RGB237/125/49, creation0.added accent1/RGB91/155/213; дата,
resourceId, x и соседи проверены, restart сохраняет неправильный цвет. Только
первая новая веха используется для verdict: нет двусмысленности, считать ли
последующее создание «последним изменением». Reference создаются API, но цвет
выбирается через native меню и новая веха создаётся native RMB действием.
Persistence содержит driver.saveChart seam и native Ctrl+S; не утверждается
полностью native business flow сохранения всех действий.

Ручная проверка: в чистом Ганте изменить существующую веху на явный другой цвет,
закрыть меню, создать **первую** новую веху через меню свободной строки. Сравнить
видимые цвета. Форма marker, тень, fontColor и правила task color этим FAIL не
аттестованы.

## TEXT-001: вывод о GUI был сильнее доказательств

`partial-label-bar-1-1791369445294.json` фиксирует timeout второго mousemove;
последующие Runtime и screenshot используют тот же socket. Source
`charts-autotests/src/r7/cdp/cdp-client.ts:93–109` означает отсутствие ответа
requestid до timeout, а не состояние GUI/Windows. Endpoint hit и локальный
focus подтверждены; полная глобальная iframe трансляция отдельно не аттестована.

Source `src/utils/templatesUtils.ts:411–479` имеет changed guard вокруг
нормализации protected ranges; literal АБВГ не содержит подтверждённых protected
anchors. Поэтому «бесконечный protected loop» не доказан. Keyboard control
57.393s PASS показывает альтернативный рабочий путь, но не закрывает mouse drag.
Нужен отдельный внешний heartbeat и ручной mouse drag prefix→whole mixed text;
до этого freeze не входит в подтверждённые баги.

## Research evidence и границы графа

Применены codebase-exploration и qa-test-design. MCP health: Docker Qdrant,
native Ollama external/nomic OK. Core3462chunks/1146files4215edges, framework
2101chunks/343files872edges, watchers active; при первом status core catch-up
сканировал97%, исходник не изменялся в этой подзадаче. Context search вернул
28304/1013958,28434 и прежние ошибки driver; exact проверка уточняет historical
части и новые receipts. Linked source search завершён: GanttService,
GanttMilestoneMenu/LineMenu/TextMenu и CP LINE-002. Он не подменяет exact
контракт1013958 и новый native receipt.

Symbols: GanttService.createMilestoneModel106; LegendItemMenu.getContext49;
adjustSelection411. Flow createMilestoneModel → roundToMagnetUnit/locale/
getDefaultFontColor/getDefaultColor, impact GanttService depth1 — adapter,
controller, web utils. Legend graph13imports/index consumer, milestone graph
18imports/index consumer; qualified LegendItemMenu.getContext flow NO_SYMBOL.
setDatasetOption flow неоднозначен и не находит generic line/base override:
NO_SYMBOL/AST gap, exact source использован для проверки. Impact legend0 при
наличии index consumer — ограничение AST, не отсутствие использования.
Templates graph6imports/4consumers; flow adjustSelection → getSelectedRange/
isRangeInsideInput/isSelectionBackward/expandSelectionToProtectedRanges/
notifySelectionChange. Impact templates depth2 —46files, включая Table,
menu/input и зависимые типы графиков. LineChartControllerBase graph22imports/
areaChartControllerBase и base index consumers. Runtime Svelte/menu dispatch
DYNAMIC_RUNTIME.
Markdown AST-связи не заявляются. Существующая CP карта9f8ee9d/dirty прочитана;
новый документ не вводит модульных зависимостей; итоговую генерацию делает root.

Техники: классы4/5/6рядов и старый/изменённый/новый marker; домены menu×origin×
state transition×renderer; границы пятая линия/первая новая веха/prefix1/2/whole4;
позитивные контроль4рядов и keyboard; негативные ESC и сохранность соседей.
Неисполненные новые GUI и неподтверждённый heartbeat явно ограничивают verdict.
Pre-edit hook для этого документа PASS. Tests/product/config не менялись.
