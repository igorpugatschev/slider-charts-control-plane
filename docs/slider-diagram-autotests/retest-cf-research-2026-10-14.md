# Ретест условного форматирования — 14.10.2026

Основание: [ответы разработчиков](task-28554-update-2026-10-14.md), сообщения
1042134 (заявлены исправления), 1042702 (сложные правила, включая формулы,
отложены), 1042956 и 1042960–1043150 (обсуждение предупреждения), 1042058
(стрелки приоритета). Это source/test-design аудит. GUI, установка и runtime
не выполнялись этим агентом; вердикт нового payload **NOT_RETESTED**.

## Версии, свежесть и маршрут исследования

- Core: `36c00b5c63e02a6f6a188bb069a2471e722a4423`, база delta
  `9d4c1204016dbae3cdc1c1fbd6e2cf1ee772d017`.
- Desktop: `2855c8374574c6d5cff44056a25d521ee457d851`, база `b3ad513d`.
- Mapping устанавливаемого payload к этим commits: **UNKNOWN**, устанавливает
  основной агент. Старые FAIL не являются результатами нового пакета.
- Реальный `codebase_health`: Docker/Qdrant и external Ollama доступны.
  `codebase_status`: core GREEN, 3703 chunks, 1184 files / 4357 edges;
  desktop GREEN, 2434 chunks, 194 / 268. Watchers активны. Последняя операция
  incremental completed, 0 changed files; графы age 421/426 секунд при запросе.
- `codebase_context_search` нашёл прежний аудит CF и независимые oracles;
  новый документ 14.10 прочитан точно, поскольку retrieval вернул старые срезы.
- `codebase_search(includeLinked:true)` нашёл новую реализацию и product tests
  priority manager, parser, typed comparisons и прежние regression specs.
- `codebase_symbols(conditionalCellValue.ts)` — 6 функций;
  `codebase_symbol(prepareSheetConditionalFormats)` — строки13–87, 2 callers
  (XLSXController и unit test), 4 статически разрешённых/частично unresolved callees.
- `codebase_flow(applyImportedConditionalFormats)` показывает только
  normalizeDefaultFormat: vendor API и callbacks динамические, **DYNAMIC_RUNTIME**,
  неполный граф не означает отсутствия вызовов.
- `codebase_flow(prepareSheetConditionalFormats, depth3)`:
  prepare → imported evaluator → default/colorGradation → matchesCellValueCondition,
  applyBackground; отдельно subtractRange. Разрешённые `min/max` связи графа
  имеют неоднозначные кандидаты, их не объявляем доказанными бизнес-вызовами.
- `codebase_impact(conditionalCellValue, depth2)` — 16 файлов: 6 direct
  consumers, затем XLSXController, editor, spreadsheet controllers, R‑7 adapter,
  manager plugin, link service и tests. Для xlsxConditionalFormatting — 5 файлов.
- `codebase_graph_query`: luckysheetConditionalFormatting — 3 imports/3 consumers;
  xlsxConditionalFormatting — 5 imports/2 consumers; R7 parser — 4 imports/2 consumers.
  Точные найденные участки затем прочитаны; продуктовые файлы не изменялись.

Карта FW прочитана: `docs/codemap/codemap.lock` с commit abb35e8 и dirty snapshot,
узел developer-cf-comments-release и зависимость XlsxPreviewDriver присутствуют.
Новая правка сохраняет существующие границы и зависимости; перегенерация карты
остаётся у основного агента вместе с финальными общими изменениями.

## Delta и существенные узлы/рёбра

### CF-001: приоритет и пересечение правил

`importedConditionalFormattingEvaluator.ts:7` восстанавливает прежнюю базовую
заливку только если пользователь её не заменил явно. Строки30–37 сортируют
правила по возрастанию priority и не позволяют слабому правилу перезаписывать
уже применённую CF-заливку; stopIfTrue блокирует последующие правила отдельно.
Цепочка: XLSX → parser/sqref/dxf → cropped rules → link service/evaluator →
cell.bg → chart rendering. Это исправление прежней причины, но не runtime PASS.
Независимый oracle исходной E4=5 остаётся BLUE5B9BD5 по priority1 `<6`,
несмотря на RED priority2 `>2`; C4 — независимый RED контроль.

### CF-002 и CF-003: отрицательные условия и сброс

`conditionalCellValue.ts:32–82` теперь единый comparator для positive/negative
условий; range-условия получают два operands, NaN/error cells не сравниваются.
Типы не склеиваются: number < string < boolean, строки сравниваются без учёта
регистра; quoted operand сохраняет строковый тип. Это source evidence,
а numeric expected вычисляется из независимых исходных условий.
`luckysheetConditionalFormatting.ts:25` передаёт priority и stopIfTrue в vendor;
строки86–95 больше не снимают quotes с numeric-looking strings.

CF-002: notEqual5 при4.999 RED, при5 baseGREEN; notBetween4/6 при3.999/6.001 RED,
на4/6 baseGREEN. CF-003: после native изменения4.999→5 цвет возвращается к base,
число и typed rule действительно достигнуты; нельзя принимать stale input за баг.
Проверить table + actual chart, repeated refresh, explicit direct fill change,
save/restart. Старые numeric specs не требуют ослабления.

### DEV-07: новый snapshot вместо обязательного live rule

`XLSXController.ts:69/102/167` теперь читает полный workbook, чтобы ссылки на
последующий лист были доступны; `:209` вызывает prepareSheetConditionalFormats.
`xlsxConditionalFormatting.ts:13–87`: crop rules → найти cross-sheet references →
разрешить их по полному workbook → вычислить snapshot оформления → перенести
результат в явный cell.bg → удалить live rules только внутри snapshot ranges.
`getConditionReference:89` разбирает quoted sheet names и absolute/relative адреса;
`resolveConditionReference:102` возвращает NaN для отсутствующей/error ссылки;
`subtractRange:115` сохраняет непересекающиеся области правил.

Следствие: старый assert «C3 standard + C4 x14 обязаны дать ровно2 runtime rules»
**ошибочен для новой реализации**. C4 может иметь корректный RGB без live CF.
Число/имя записей rules сохраняется как diagnostic. Строгими остаются:
независимый Excel RGB C3/C4, обычные typed значения, все видимые именованные листы,
Sheet3 sentinel и независимое E2 правило. Скрытый пустой служебный defaultSheet
не считается листом исходника и не является дефектом.

Различать четыре проверки:
1. Live: numeric/self rule реагирует на редактирование собственной ячейки.
2. Snapshot: cross-sheet цвет корректен на момент чтения полного workbook;
   отсутствие живого выражения внутри snapshot не FAIL само по себе.
3. Rebind/refresh: после изменения исходного Sheet2 C3 5→6 заново читается XLSX,
   цвет должен соответствовать новому независимому Excel readback; ручное изменение
   только временного Preview-листа не эквивалентно обновлению внешнего источника.
4. Durability: сохранённые числа/заливка/другие листы не теряются после save/restart.
   Current preview-only test не закрывает эту строку; нужен отдельный runtime gate.

Desktop ExcelAdapter изменил <=/>= mapping и обработку range/fill Color типов;
это MS bridge, не доказательство поведения закрытого XLSX или R‑7 API. R‑7 parser
имеет собственные mappings xlNotEqual/notBetween и fallback на internal rules.
Нельзя покрытие MS tests выдавать за R‑7 regression.

## Поддержанные и отложенные CF

| Класс | Acceptance | Что остаётся строгим |
| --- | --- | --- |
| Numeric, quoted numeric/text literals, original greaterThan `"0.5"` | Независимые Excel COM value/type/RGB + исходный OOXML; commit853f92e1 направлен именно на literals | Значения/типы, цвета, named sheets, независимые controls |
| Boolean operand `TRUE`, computed operand `SUM(...)` | Сложные правила отложены; полный Excel цвет — diagnostic, не обязательный FAIL | Обычные значения/типы, все листы, E2 GREEN, возможность безопасной привязки и сохранения |
| Missing sheet reference | Семантика сравнения неподдержанной ссылки не предполагается | Никакой потери независимых последующих листов/данных, контролируемое продолжение |
| Предупреждение | Точный UX/текст/частота **ORACLE_REQUIRED** | Нельзя выдавать скрытую потерю данных за безопасный fallback |

Вендорный commit665fb4f4 переводит всплывающие ошибки в логи; metadata и bundled
JS проверены, sourcemap не используется как единственное подтверждение всех
runtime alert branches. Отсутствие модалки не доказывает исправление loader;
наличие console error без потери доступности/данных не считается crash.
Предпочтение владельца о предупреждении не равно окончательно утверждённому UX.
Проверить unsupported на первом и последующем листах, supported-only без ложного
предупреждения, продолжение обычной привязки и повторное открытие.

## Стрелки приоритета

Bundled Luckysheet и `src/tests/utils/conditionalFormatting.test.ts:289–365`
содержат Up/Down, ограничения first/last, перестановку clone, подтверждение и
Cancel. Handler `.rulePriorityButtons button` меняет местами выбранное правило
с соседом, перенумеровывает priority=index+1, сохраняет selection и data-item.
Применение после confirm; закрытие без confirm сохраняет исходный порядок.
Edit/delete после move работают по обновлённому индексу, metadata stopIfTrue
и ranges должны оставаться у исходного правила. Vendor не представлен полным
AST-графом: **DYNAMIC_RUNTIME**, вызовы подтверждены bundled source и tests.

Рекомендованный native runtime charter: 3 различимых цвета/rules с перекрытием;
first↑ disabled/first↓ enabled, middle↑↓ enabled, last↓ disabled; move/reverse;
Cancel без изменения цвета; Confirm меняет именно выбранный rule и видимый цвет;
Edit/Delete moved rule; сохранение/restart. Отдельно1 rule и0 rules как границы.
Это новый regression scope, а не ретроспективный FAIL отсутствовавшей кнопки.
Product tests не запускались агентом и не являются независимым UI PASS.

## Изменения тестов, методология и остаток

После pre-edit PASS изменён только owned
`tests/r7-desktop/developer-cf-comments-release.spec.ts`:
- DEV07 raw rule count превращён в diagnostic при snapshot semantics;
- computed/boolean точный CF цвет диагностический, ordinary values/types и все
  прежние положительные controls остаются строгими;
- numeric/quoted/original literal Excel RGB не ослаблен; timeouts не менялись.
Fixtures, oracle sidecars и исходные XLSX не пересоздавались. Excel sidecars
привязаны SHA256 к исходникам; при несовпадении — PRECONDITION_FAILED.

Применены ранее прочитанные qa-test-design/codebase-exploration. Risk/state model:
import → Preview → bind → edit/refresh → save → reopen; CF conflict/type/priority,
соседние листы и recovery. Техники для каждого класса:
- эквивалентность: numeric/text/boolean/computed, valid/missing references;
- домен: operand × cell type × sheet order × live/snapshot × output layer;
- границы:4.999/5/5.001,4/6, первый/средний/последний rule и sheet;
- позитив: supported numeric/literal/self, независимые E2 и Sheet3;
- негатив: deferred/missing input, Cancel, false-condition reset, no data loss.
Oracles не вызывают product comparator для expected. Карточки методологии из
исходного дизайна: state integration, async convergence, stable visual properties,
reproducible steps и keyboard focus. Достаточность требует отдельных результатов
для supported formatting, safe fallback, loader completeness, реального chart,
refresh и disk/restart. Preview PASS не закрывает всю карточку.

Остаток у основного агента: идентифицировать новый payload; запустить прежние
CF-001/002/003 и corrected DEV05/07; выполнить warnings/fallback/priority charter,
cross-sheet refresh5→6 и durability. В Bitrix ничего не публиковать.

## Перепроверка CF-001 после первого нового runtime: измерительный oracle

Root receipt `conditional-chart-original-1791966859646.json` показал numeric
inputs3/5 и exact imported/table E4 `#5B9BD5`, приоритеты1/2 верны. Element
background `rgba(91,154,213,.91)` синий, прежнего RED вместо BLUE не наблюдается.
Старый pixel в центре bar попал на оранжевую подпись5 и её фон: alpha253 и
RGB101/152/202. Failure PNG
`charts-autotests/artifacts/conditional-chart-original-1791966859646-failure.png`
подтверждает геометрическое наложение. Этот failure не доказывает возврат CF-001.
Readonly PNG-анализ .NET также отличает чистую область бара от плашки подписи.

Source `src/utils/colorUtils.ts:12–17`: при alpha<100 вызывает
`new Color(value).alpha(alpha/100).lighten(light/100)`, даже при light=0.
Package lock фиксирует @kurkle/color0.3.2. Readonly установленный bundle
scripts/883.js, pure Color module14939 выполнен офлайн в изолированном Node VM,
без приложения: #5B9BD5 с alpha.91 сохраняет91/155/213, но lighten(0) даёт
91/154/213; #00B050 аналогично80→79; RED без изменения. Это supporting evidence
бюджета точности1LSB, не единственный oracle ожидаемого CF цвета.

С разрешения основного агента изменён только
`conditional-chart-colors-release.spec.ts`:
- 16 точек внутри bar (.22/.35/.65/.78 по обеим осям), вне центральной подписи;
  mode выбирается независимо от expected, требуется минимум8 совпадений;
  все координаты/RGBA/modeCount остаются в receipt;
- исходные BLUE91/155/213, GREEN0/176/80, RED255/0/0 не изменены;
- table CF/base fill сравнивается **точно**; CSS и реальный interior RGB имеют
  maximum1LSB/channel, alpha должен быть ненулевым. Нет допуска10–20RGB;
- raw rules/count записываются. Вместо blindcount2 используется exact canonical
  signature(type/operator/operands/fill/priority/stopIfTrue) + union всех покрытых
  cells: два source rules и disjoint ranges обязаны оставаться семантически теми же.
  Split/grouping записей допускается лишь если полная семантика совпадает.
  Бездоказательно hardcodecount4 не добавлялся; actual разбиение проверит runtime.
- native данные, expected значения, timeouts, original XLSX hash, save/restart
  и восстановление fromTable не ослаблены. Sampling не выбирает ближайший
  к expected pixel, поэтому не может скрыть реально красный bar.

Typecheck PASS. Отдельный offline parse нового CDP JS и targeted lint выполняются
без GUI; новый runtime выполняет основной агент в единственной GUI lane.

### Повторный refresh: раздельные color/paint reference

Receipt `conditional-chart-below-1791967939069.json`: первоначальный import
GREEN0/176/79 и BLUE91/154/213, по16 одинаковых samples; после неизменного refresh
числа1/5, table exactGREEN/BLUE и CSS не изменились. Raw canvas стал GREEN0/176/78,
BLUE90/154/212 приalpha232; mode16 (контрольD9 mode12). Это не свидетельство
снова неверного приоритета или потери данных: второй LSB появляется после
уже подтверждённого HSL roundtrip. Например floor(CSS*.91), затем unpremultiply
кalpha232 численно объясняет именно эти значения. Одним расширенным RGBдопуском
это не замаскировано.

Добавлен независимый detached Canvas2D reference: исходная literal палитра
RED/BLUE/GREEN прежняя, кандидат CSS допускается только внутри1LSB этой палитры.
Reference рисует отдельно literal CSS и разрешённый кандидат с той же измеренной
alpha, снимает RGBA readback и drawImage roundtrip. Ни product comparator, ни
getColorOption для expected не вызываются. Таблица сравнивается точно; CSS
с literal максимум1LSB. Настоящий bar mode сравнивается с canvas reference
максимум1LSB, включая alpha. Literal/candidate CSS, оба readback и roundtrip
записываются. Нет общего допуска2/10RGB, нет выбора ближайшего expected sample.
Это разделение семантики CF, HSL точности и paint/readback точности.

Raw rules4 в below receipt фактически являются двумя одинаковыми BLUE и двумя
одинаковыми RED записями с полными ranges, а не подтверждённым разбиением RED
на три записи. Поэтому термин «легитимный split» к этому наблюдению не применяется.
Canonical gate проверяет эквивалентное оформление/приоритет/coverage, но не
доказывает отсутствие дублирования в storage/UI. Raw duplicate pairs остаются
отдельным characterization; источник overlay duplication и acceptance no-duplicates
не установлен этим аудитом. Не объявлять ни новый баг, ни PASS отсутствия дублей
по одной успешной проверке цветового приоритета.

### После изменённого XLSX: незавершённый lifecycle интеграционного seam

После paint-correction четыре граничных case останавливались уже в updated:
например below receipt1791968591661 — модель3/7 и реальные bars RED/RED верны,
но временная embedded таблица содержит прежние1/5 и GREEN/BLUE. Исходный XML
изменён и подтверждён verifyXml, sourceUpdate.sourceCells содержит новые3/7;
ошибка changeValues не подтверждается. Это не неверный chart color.

Дополнительный SocratiCode search по refreshBarDataLinkFromXlsx, symbols
updateDataLinks и flow ChartEditor.updateDataLinks подтверждены exact source:
FWdriver2200 вызывает внутренний editor.updateDataLinks; ChartEditor354 вызывает
updateChartDataFromLink. ChartSpreadsheetController660–667 по data event только
deferUpdate; SpreadsheetController257–285 хранит pending data и применяет их
через executeDeferredUpdates. Публичный Editor.svelte98–101 вызывает flush при
событии display=true. Graph Editor.svelte:15imports/6consumers; некоторые
полиморфные flowкандидаты Butterfly не объявлены реальными вызовами bar.

Следовательно, внутренний model-refresh seam не завершает lifecycle показа
данных. В spec добавлен native close/open именно панели данных (BottomPanel
первой кнопкой задаёт tablePanel), без вызова private flushAPI. После этого
строго ожидается совпадение всех ordinary embedded значений с обновлённой
моделью; затем прежние exact tableRGB, независимые chart references, полные
CF ranges и save/restart. before/after панели остаются вreceipt.

Это **integration refresh + native public panel lifecycle**, а не pure native
E2E refresh. Старое observation stale table после прямого internalAPI не
объявляется багом публичного workflow без отдельной проверки настоящей UI
команды. Ожидания цветов/данных и timeouts прежних color checks не ослаблены.

### Уточнение публичного close панели

Попытка закрывать повторным нажатием tablePanel была ошибкой сценария:
Editor.svelte67–79 всегда присваивает displayPanel='table'; toggle там нет.
Panel.svelte37–50 явно исключает .panel_button из closeOnOutClick, поэтому
trusted click при уже открытой панели закономерно не меняет selected.
Правильный public close — pointerdown вне панели по actual chart canvas;
Panel.onClick dispatch close → Editor.closePanel → displayPanel='none'.
Теперь только close-target заменён на currentChart.canvas с прежними native
hit/scale/visibility/trusted guards. Затем tablePanel открывает панель;
selectedfalse→true, actual values и все exact CF/color проверки сохранены.
Нет blindretry, programmatic close/flush или увеличенных timeouts. Ошибка
предыдущего panel-close gate не является неисправностью продукта.
