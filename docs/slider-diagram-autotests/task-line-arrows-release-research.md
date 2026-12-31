# Стрелки разницы — research gate 27740/28306

## Итог08.10:28306 закрыта PASS подтверждённого объёма

Новый точный Area LEVEL repeat
`release-28554-area-level-stacked-source-contract-20261008.json`:1PASS1.1min,
skipped/unexpected/flaky0. Предпосылки rawA/B25/55 и rendered80/55 проверены;
caption строго−25, native/cancel/endpoints/data/disk/restart прошли.
StackedArea обратный порядок обрабатывает B55 до A25, поэтому A находится
на уровне80, B на55. По source contract55−80=−25, не обычный Line rawdelta30.
Старое UNKNOWN для этой конкретной fixture снято, прочие Areaпары не обобщаются.

Family19 независимо сверены как uniqueunion9+6+4 completedPASS. Single-series
negative/zero4, crosszero2, zeroinput2, oldLine boundary6/move4 иBar/Grouped4
подтверждены указанными ниже receipts. Native lifecycleTOTAL полностьюPASS;
LEVELsame-target/create/delete отдельный1PASS44.388s, duplicate остаётся
TESTABILITY_GAP. Общий PASS не распространяется на всеformats/Cartesianlayouts.
[Полныйвердикт/checklist](task-28306-r7-verdict.md).

## 08.10: точечный multi-series Area LEVEL source contract

Старый artifact `line-arrow-native-area-0-level-positive-1791376386136.json`
содержит raw A=[20,25,30], B=[50,55,60], runtime A1/B0 и caption−25.
Это соответствует stacked Area, а не raw Line разнице30: StackedAreaController
8–11 включает stacked/reverseDatasetsProcessingOrder; LineDataService87–90
обрабатывает B первым, затем A; AreaDataService62–64 суммирует предыдущий
boundary. В К2 получаются B=55, A=55+25=80. LineBase249–253 берёт rendered
`.value` после origin remap, ABS0 вычисляет55−80=−25. Алгоритмического
расхождения UI нет; отрицательное направление соответствует движению сверху
вниз. Delta eb5→dc11 этих Area/Line service/controller файлов отсутствует.

В старом native spec добавлен только scope area/positive/empty0/start1/LEVEL/
move none: raw[25,55] и rendered[80,55] — строгие предпосылки, numeric caption
ровно[-25]. Остальные Area, Line и форматы не обобщаются и не изменены.
Предыдущий PASS не аттестовал арифметику; новый GUI для этого scope NOT_RUN.

## 08.10: подготовлен native lifecycle рискрегресс — 2 сценария

Обновление после `38749`: TOTAL полностью PASS, включая same-target,
duplicate, delete и restart. LEVEL прошёл same-target/create/+40/draw,
но duplicate остановился на native menu overlap: существующая LEVEL стрелка
перехватила start point. Это TESTABILITY_GAP, не доказанный product defect.
Новый LEVEL scope явно называется same-target/delete и не выполняет duplicate;
evidence отмечает отсутствующее подтверждение, без test.skip или fake PASS.
TOTAL assertions остаются прежними. После успешного LEVEL delete повторного
запуска будет подтверждено5/6 рискпроверок: LEVEL duplicate останется отдельным
неаттестованным остатком. Это не заменяет обязательный family residual10.

`line-arrows-lifecycle-release.spec.ts` добавляет LEVEL/TOTAL на одной серии
[20,25,60]. Каждый сценарий проверяет same-target completion и ESC cleanup
(raw0/full-model unchanged), native создание К1→К3 с литералом `+40`, повтор
той же пары (raw1/тот же id/полная модель), native RMB на фактической подписи
выбранной стрелки → «Удалить» (raw0/вся остальная модель неизменна), exact SDK,
1OLE/newmtime/disk и отсутствие стрелки после полного restart. API используются
только для count/resolve/data fixture, не selection/create/delete. Native delete
требует actual label inRange/canvas hit и selected annotation id перед action.

Source core dc11d699: `ChartJSChartDataBase.addAnnotation`197–210 отклоняет
одинаковые resolved endpoints и идентичную существующую стрелку;
`removeAnnotation`295–317 удаляет только найденный id. `DeleteItemsOption`12–35
вызывает context.deleteItems; `customAnnotationsMenus`581–600 удаляет выбранные
annotations и обновляет chart. SocratiCode symbols DeleteItemsOption найден;
flow addAnnotation — NO_SYMBOL. Graph customAnnotationsMenus45imports/2consumers
содержит DeleteItemsOption, но impact DeleteItemsOption=0 противоречит graph:
AST_EXTRACTION_GAP, не доказательство отсутствия влияния. Runtime menu selection
остаётся DYNAMIC_RUNTIME. Supporting delete-history regression существовал
для100percent; новый Line lifecycle имеет самостоятельные native действия.

Статика: global TypeScript и target ESLint PASS; 19 browser evaluate strings
syntax PASS. GUI NOT_RUN. Если созданная стрелка перекроет endpoint и штатное
меню точки не будет доступно, это TESTABILITY_GAP, а не разрешение вызвать handler.
Команда из framework: `npx playwright test --project=r7-desktop tests/r7-desktop/line-arrows-lifecycle-release.spec.ts --workers=1`.

## 08.10: source-contract PASS и перекрытие zero-input native target

Основной runner сообщил: новый source-contract набор — 4 PASS за 3.7 минуты;
старый signed-input набор — 2 PASS за 1.3 минуты. Это разные домены:
нулевая разница `+0` нового набора уже проверена, а zero-input старого набора
имеет A=[0,0,0], B=[0,5,10], start index1 и ожидаемую разницу5.

Последний zero-input artifact `line-arrow-native-line-2-level-zero-1791438728635.json`
показывает trusted RMB на CANVAS, но selection.type=`annotation`, extras только
`isOnLabel`; screenshot показывает действие «Добавить разрыв» у baseline.
Это неверный native target, не дефект расчёта разницы. До создания стрелки
тест не дошёл; TOTAL не запускался.

Exact source core dc11d699: `chartJSSelectionController`216–223 возвращает
первый найденный hovered item; `annotationSelectionController`17–27 использует
annotation hovered; `interaction.js`87 фильтрует visible annotations через
`inRange`. Native point helper теперь выбирает только actual point.inRange
с отсутствием visible datalabel и annotation collision и canvas DOM hit.
Кандидаты ограничены близкими смещениями0/±2/±4/±6; если весь маркер перекрыт,
результат остаётся TESTABILITY_GAP, без API selection/hover/creation. Bounded
candidate diagnostics сохраняют point/label/annotation/canvas hit flags.
Фикс не изменяет source-contract spec, математические expected и persistence.

Equal-series TOTAL artifact `line-arrow-native-line-2-total-equal-1791439049076.json`
имеет A=B=[20,25,30]. Полученная raw стрелка A0→A2 показывает `+10`, то есть
математика соответствует фактически выбранным endpoints; требуемый тестом B2
имеет те же экранные координаты, что A2. `CreateDiffArrowOption`155–180 получает
конечную точку из `context.getPointMeta(event)` и записывает `data.point`, без
переданного тестом имени серии. Это неоднозначность native target/testability,
а не доказанное расхождение formatter с исходниками. Raw datasetIndex oracle
остаётся строгим; API-подмена выбора не применяется. Нормативный zero-difference
на разных категориях одной серии подтверждён отдельным source-contract набором.

## 08.10: новые native-проверки source contract готовы к запуску

Первый запуск `18794` остановился до business action: raw содержал корректный
`Ряд=[50,35,20]` и безымянный резерв `[null,null,null]`. Это предпосылка теста,
а не дефект стрелок. Initial meaningful guard теперь исключает только строку
с именем строго `''`, длиной строго 3 и всеми значениями строго `null`.
Ноль, именованный пустой ряд, malformed/undefined и любой непустой ряд не
исключаются. Полный raw snapshot, включая резерв, сохраняется в evidence и
сравнениях cancel/create/restart; full-model SDK/disk oracle не фильтруется.
Supporting source: core dc11d699, `chartJSChartSpreadsheetAdapterBase`135
допускает расширение rows при sheet update; `chartJSChartDataBase`649–651
различает содержательный ряд по `label || values.some(x != null)`.
SocratiCode health PASS, core green3462/graph1146/4215/watch active.

Файл `charts-autotests/tests/r7-desktop/line-arrows-source-contract-release.spec.ts`
содержит четыре сценария: единственная серия `[50,35,20]` или `[20,25,20]`,
разные категории К1→К3, по одной проверке LEVEL и TOTAL. Нормативные ожидаемые
подписи — литералы `-30` и `+0`; production formatter не вычисляет expected.
Перед действиями проверяются ABS0, точность 0, стандартный знак и отсутствие
множителя, валюты, постфикса и содержательных шаблонов. Count/resolve/setData —
подготовка fixture; меню, отмена, создание и Ctrl+S — native CDP input.

Отмена сохраняет всю модель и нулевую коллекцию стрелок. Создание требует одну
стрелку между разными индексами, сохранность данных, конечные координаты и
положительную площадь подписи. Нулевая длина среднего вертикального участка
разрешена: целая полилиния сохраняет горизонтальные участки. Пассивная обёртка
`canvas.fillText` делегирует оригиналу при штатном redraw и подтверждает
рисование буквальной подписи; полная модель до/после redraw совпадает.
SDK identity, новый mtime, ровно один OLE, полная disk-модель и восстановление
после перезапуска проверяются строго. Старый native-spec с историческим zero
skip не изменён.

Проверки подготовки: global TypeScript и target ESLint — PASS; синтаксис всех
17 browser evaluate strings — PASS. GUI для этих четырёх сценариев ещё NOT_RUN;
результат готовности тестов не является вердиктом по продукту.

Команда из `C:/home/qa/slider/charts-autotests` при включённом локальном
R7 runner: `npx playwright test --project=r7-desktop tests/r7-desktop/line-arrows-source-contract-release.spec.ts --workers=1`.

## 08.10: принятое source-backed правило знака и нуля

Пользователь разрешил для недокументированных правил28306 считать исходники
истиной, кроме явно нелогичного поведения; расхождение UI с алгоритмом —
баг. Это новая approved policy: прежние negative/zero ORACLE_REQUIRED ниже
сохранены как историческое состояние и заменены следующим oracle для Line.
Фактический expected задаётся фиксированными числами/строками теста, а не
вызовом production formatter одновременно в actual и expected.

Source HEAD dc11d699ad34cb9ea553e546594891e882e8f7a3; exact git diff с
eb5c5c517bc8caa65647275c3a285a94d1a2ff02 для creation/Line controller,
label service/utils, hide mapping и custom annotation renderer пуст,
exit0. Payload→source lineage остаётся UNKNOWN. Health PASS, core green3462
chunks, graph1146files4215edges, watcher активен.

Context retrieval нашёл line research/состояние прежних gates. Linkedsearch
нашёл defaults label.display=true и renderer._visible=true. Symbols:
DiffLabelTypeFormatService5/getStyledDiffLabel13/getDiffArrowPoints390.
Flow getStyledDiffLabel→DiffLabel.format→getAbs/getPercentage подтверждён;
дополнительный Trend.format в AST выдаче — неоднозначный dispatch candidate,
не фактический вызов exact функции. Qualified private beginCreation/
getPercentage NO_SYMBOL. DiffLabel graph3imports2consumers; impact depth2
29files. Renderer graph11imports3consumers. CreateOption graph9imports2
consumers, но impact0: AST gap, не отсутствие влияния.

Точный путь: LinePointContextMenu98–106 берёт raw point.value; source224–258
LineBase getDiffArrow читает оба endpoint.value, отвергая только null,
и передаёт их formatter. CreateDiffArrowOption160–199 отвергает только
неизменённые XY/null/отсутствующий endPoint, не числовой zero difference.
Distinct category indices обеспечивают изменение XY при равных значениях.
При click raw diffArrow с from/to сохраняется; numeric равенство его не
удаляет. Hidden mapping204+ изменяет indices, не подавляет нулевую разницу.
ChartJSChartDataBase.addAnnotation197–210 отдельно отклоняет одинаковые
resolved from/to и duplicate arrow. Поэтому same-target raw0 — другой
негативный класс; distinctindices/equalvalues в предлагаемых fixtures
не попадают в этот guard и должны дать raw1.

DiffLabelTypeFormatService6–35 по умолчанию signFormat='always', ABS id0
означает signed разность в исходных единицах, не Math.abs:50→20 даёт -30;
20→20 даёт +0. LabelTypeFormatServiceBase12–58 форматирует ru-RU и соблюдает
явно выбранные sign/accuracy/templates. Default annotation style может быть
изменён пользователем, поэтому новая fixture обязана подтвердить ABS0,
default accuracy0 и отсутствие пользовательского шаблона/sign override.

| Фиксированная fixture, одна серия | Mode | Normative expected |
|---|---|---|
| КатегорииК1/К2/К3, ряд50/35/20, from0→to2 | LEVEL | raw1, caption -30, finite rendered annotation/label |
| Та же negative fixture | TOTAL | raw1, caption -30, finite visible routed arrow/label |
| Ряд20/25/20, from0→to2 | LEVEL | raw1, caption +0, finite geometry/visible label; middle segment может иметь zero length |
| Та же zero fixture | TOTAL | raw1, caption +0, finite nonempty routed arrow/label |

TOTAL renderer diffArrow390–447 поднимает маршрут относительно обоих point
edges и создаёт4points независимо от value difference. LEVEL584–748 создаёт
4points через center; равные уровни могут дать совпавшие middle points,
но не suppress raw/display/label. elements.toSkip72 проверяет NaN x/y;
plugin.afterUpdate57 видимость зависит от !skip/display. Label.draw84
подавляет только displayfalse/emptycontent/_visiblefalse, не строку+0.
Нельзя требовать positive height средней LEVEL секции при zero. Следует
проверить actual pixel/label bounds отдельно от flags и raw count.

Процентный ABS-independent branch:50→20 при id1 даёт -60%,20→20 +0%.
При base0 source выдаёт '<% от >0' (локальru), а не Infinity/NaN; это защита
математически неопределённого процента, не автоматический баг. Комбинированные
id2/3 добавляют вторую строку в скобках. Это отдельный форматный домен;
текущие четыре native cases намеренно ABS0, чтобы не смешивать выбор формата
с основной проверкой creation/sign/zero.

Рекомендуемый минимальный native прогон4: line×negative/zero×LEVEL/TOTAL,
одна серия и from0→to2. Числа/имена/соседнее значение35 или25 неизменны;
native RMB/меню/Escape/create, actual label/geometry, raw origin, exact disk
и restart. Нет API addAnnotation/select/formatter oracle. Между coincident
datasets одинаковой category hit неоднозначен — такой fixture не нужен.
GUI/unit/source edits в этом исследовании не выполнялись.

## 08.10: точный known numeric caption oracle

В line-arrows-native-release.spec.ts positive и positive native Move больше
не используют substring match:130 не проходит вместо30. Caption разбирается
в числовые tokens; типографический minus и decimal comma нормализуются,
требуется ровно одно число, точно равное независимой константе. Лишние числа,
другой знак/дробная часть или overflow не отбрасываются ради совпадения.
UNKNOWN negative/zero display policy неизменна; endpoint/data/pixel/disk/
restart guards не ослаблены. Ожидания не вычисляются из алгоритма продукта.

Offline audit новым parser подтвердил10 существующих native receipts:
позитивные LEVEL first/middle/last =30/30/30, TOTAL=40/35/30;
MoveFrom middle LEVEL/TOTAL=25/30, MoveTo=35/25. Actual captions ровно
`+30`, `+40`, `+35`, `+25` соответствующих случаев. Primary независимые
входы A20/25/30, B50/55/60; фиксированные move значения сохраняются.
Receipt suffixes boundary3236571/3306547/3370147/3434539/3499317/3563687,
from7605014/7679029, to7796782/7869653 имеют prefix179137 и statuspassed.
Move manifests expected2/unexpected/skipped/flaky0 каждый; actual GUI не
повторялся — проверены сохранённые raw created/moved content, а не старая
substring assertion. Новые четыре counterexample parser и locale-minus
example тоже прошли offline. Это не добавляет покрытие новых GUI состояний.

SocratiCode graph данного spec подтверждает6imports config/blankpresentation/
OOXML/CDPclient/SliderDriver/R7Application; изменение локального oracle не
меняет dependencies. Последние source обновления релиза не используются
как новая source-derived математическая норма: basis — принятой контракт,
независимые константы и сохранённый runtime evidence. Global typecheck и
target ESLint PASS; GUI/unit не запускались.

Р‑7, релиз 28554. Core dcbd0ebb / desktop 77c4e687, payload→commit UNKNOWN.
Контракт 27740: две первые строки данных пустые, разница уровней создаётся
между оставшимися линиями и видна. 1002958: скрытие строк line/area не
смещает привязку; area без пустых/скрытых строк также исправлена.
28306/1014342: общая разница line между двумя точками, регресс иных типов
и разницы уровней. 28554/1037190/1038142 добавляют перенос концов и видимость
общей разницы поверх area. Проверка только создания недостаточна.

## Freshness и путь данных

06.10 MCP health OK, core green 3437 chunks, граф 1143 файла/4201 ребро;
watcher active. Context search получил root/ledger, linked source search —
diffArrow.js/helpers.diffArrow.js. Symbols обнаружил CreateDiffArrowOption,
getDiffArrowPoints, resolveDiffArrowOptionsHides, MoveDiffArrowOption.
Flow beginDiffArrowCreation: временная annotation, event callbacks, store
insert/remove и подтверждение endDiffArrowCreation. AST TableChartController.update
и includes — неоднозначные dynamic dispatch кандидаты, не фактические вызовы.
Flow resolveDiffArrowOptionsHides → getNewAnnotationIndex/target origin.
Graph hideColsAndRowsService: 2 imports, 28 consumers; impact depth2 50 файлов.
Точные source участки подтверждены чтением createDiffArrowOption.ts,
linePointContextMenu.ts, lineChartControllerBase.ts, diffArrow.js и hides helper.

Input numeric/blank/hidden → line data service исключает полностью пустые
ряды и сохраняет origin → native point context menu → временная стрелка
→ mousemove endpoint / click либо Escape → model.diffArrows → hides/order
пересчёт → отображаемый dataset найден по origin → две конечные величины
→ label и linePoints → canvas → host OLE → native Ctrl+S → reopen.
Связь сериализации и GUI выполняется динамически, DYNAMIC_RUNTIME.

CreateDiffArrowOption сохраняет исходный point, а preview использует
resolvedPoint. Пустые и скрытые строки — разные классы преобразований.
LineChartControllerBase.getDiffArrow читает from/to origin до hides и
восстанавливает отображаемый dataset по origin; общая area рисуется
afterDatasetsDraw. Отсутствующий конец отменяет runtime annotation.
Source fallback прежнего индекса при неудачном поиске origin — гипотеза
неверного соседнего ряда, не установленный дефект.

## Независимые oracles и достаточность

| Техника | Сценарий / oracle |
| --- | --- |
| Эквивалентность | обычные/пустые/скрытые ряды; line/area; total/level |
| Домен | тип×0/1/2 начальных пустых рядов×создание/перенос×save/reopen |
| Границы | первая/последняя точка; 0/1/2 пропущенных ряда; рост/спад/равные уровни |
| Позитивное | выбранные именованные концы, конечная видимая геометрия, арифметическая разница |
| Негативное | Escape без новой стрелки, неизменные данные, скрытие постороннего ряда без смены концов |

Для A=20, B=50 абсолютная разница 30; изменение промежуточной точки не
изменяет разницу выбранных концов. Source B−A — supporting evidence,
expected получен арифметически. Цвет/пиксели и геометрия первичны для видимости;
options.display и модель сами по себе не доказывают отрисовку.
Скрытие меняет шкалу: неизменные пиксели не являются oracle, защищаем
идентичность концов и привязку к соответствующим видимым точкам.
Процент от нулевой/отрицательной базы, скрытый endpoint и накопительная area
требуют отдельного oracle; не объявлять дефект по одному source.
Соседние тесты percent-core-runtime/bar-annotations-smoke имеются,
но API addAnnotation не заменяет native создание/перенос этой задачи.

## Независимый анализ

Ограниченный пакет read-only исследован Astra через отдельную OpenCode RouterAI
сессию с разрешения пользователя; секреты и история Codex не переданы.
pending_review проверен Codex точным чтением важных участков. Полезные риски:
origin mapping, перенос после пустых рядов, нулевой уровень и draw order area.
Набор Astra не подменяет обязательные пять техник; неизвестные семантические
контракты остаются UNKNOWN. Product verdict пока отсутствует.

## Проверки 06.10.2026

Integration API слой: line 0/1/2 пустых ряда × level/total — 6 PASS;
area после исправления test precondition — 6 PASS. Реальные пиксели вдоль
linePoints меняются относительно canvas до стрелки; подпись имеет ненулевую
площадь, координаты конечны, данные и именованные endpoints A/B сохранены,
native Ctrl+S и restart прошли. Line: 25→55 =30, 25→60 =35.
Manifest: release-28554-arrow-integration-domains.json (6 line PASS/6 area
ошибочных ожиданий порядка), release-28554-area-arrow-integration-domains.json
(6/6 PASS). Area обрабатывает ряды в обратном порядке; source
LineChartDataService.reverseDatasetsProcessingOrder и runtime labels/origin
подтверждают, что одинаковые числовые индексы line/area были неверным oracle.
Идентичность A/B защищена явно; арифметический oracle накопленной area остаётся
отдельным вопросом. Визуальная совместимость всех типов не объявлена.

GUI creation пока TESTABILITY_GAP: native contextmenu доставляется в canvas,
но нужный пункт не найден. Меню point style перекрывает маркер; обход
перекрытия исправлен, устойчивый полный GUI путь ещё не доказан. Alt также
не дал результата. Прямой addAnnotation явно помечен integration-api и
не подменяет GUI PASS. Перенос концов, скрытие populated row, остальные типы
и граничные first/last endpoints остаются NOT_RUN. Обе задачи открыты.

## Native children и readiness, 07.10

`release-28554-arrows-native-children-20261007.json`: total PASS, level stopped
после restart (1 expected/1 unexpected). В `line-arrow-native-line-2-level-1791353788660.json`
до restart создана видимая вертикальная стрелка A index1 → B index1, labelArea>0,
pixelDelta92. Падение ожидания runtime annotations count=1 получило0; сама
ранняя проверка не подтверждает отсутствие корректно записанного объекта.
Основной агент отдельно проверил сохранённый payload; для нового повторного
прогона добавлен строгий barrier, без объявления дефекта на placeholder модели.

`line-arrows-native-release.spec.ts` до закрытия ждёт ≤30 секунд одну OLE,
mtimeadvance и disk diffArrows + serialized dataset label/values, совпадающие
с состоянием перед save. Explicit fixture guard требует одну serialized arrow,
чтобы undefined не могло ложно пройти сравнение. После открытия существующей
OLE poll ≤30 секунд ждёт все ожидаемые A/B/blank datasets, затем конкретные
from/to/content/isVertical/display стрелки. Исходные numeric expected30/35,
endpoint identity и геометрическая/pixel проверка сохранены.

Безопасно добавлена parametrization `SLIDER_ARROW_NATIVE_STARTS='0,1,2'`:
первая/средняя/последняя категории. Default1 сохраняет прежний состав запуска.
Для line expected разница независимо считается из заданных A20/25/30 и
B50/55/60: level всегда30, total до Bпоследней60 →40/35/30 соответственно.
Area arithmetic по-прежнему ORACLE_REQUIRED (накопление); её индексы выбираются
по именам A/B, native endpoint identity/visibility сохраняются.

## Durable fixture и расширение числовых классов

Основной runtime `release-28554-arrows-native-boundaries-20261007.json`:5 PASS,
один level/middle остановился на diskcount2. Артефакт
`line-arrow-native-line-2-level-1791363003688.json` содержит верную created
стрелку, но первая disk OLE осталась default. Само наблюдение не доказывает
дефект стрелки: create draft/persistence lifecycle смешан с функционалом.
Новая подготовка до arrow fixture: initial save, новый mtime и ровно1 OLE
с exact default datasets/diffArrows → полный restart → openExisting → poll
default payload. Только затем вводятся A/B и выполняется native создание.
Финальные count1/disk/restart guards сохранены, вторую OLE не фильтруем.

`SLIDER_ARROW_NATIVE_VALUES` принимает positive/equal/decreasing/zero/signed.
Для каждой пары A/B вручную заданы level/total numeric constants для0/1/2;
это математические значения заданных точек, не копия production formatting.
По умолчанию остаётся positive. Карточка28306/1014342 задаёт сравнение двух
точек, но не утверждает signed vs absolute отображение отрицательной разницы.
Поэтому отрицательный результат помечен ORACLE_REQUIRED_SIGNED_OR_ABSOLUTE:
проверяются native создание, endpoints, данные и сохранение, минус в подписи
не объявляется нормой. Нулевая разница explicit skip ORACLE_REQUIRED, потому
что контракт ненулевой visible geometry для неё не утверждён. Нулевой
исходный point с ненулевой разницей исполняется. Прохождение этих ограниченных
проверок не закрывает arithmetic-display domain и задачи целиком.

`SLIDER_ARROW_NATIVE_MOVE=from|to` добавляет native drag endpoint только для
positive fixture. Actual annotation.getInteractivePartRoot используется
как readonly collision query: first segment соответствует from, third to;
выбирается доступный canvas hit внутри этого реального сегмента. Trusted
press→12 moves→release идёт к настоящему marker. Проверяются одна прежняя
стрелка/id, новый endpoint, прежний второй endpoint, неизменные данные,
независимые positive constants, disk/restart. API editAnnotation, action,
force selection или annotations mutation не вызываются. Native seam пока
NOT_RUN; недоступный root/hit означает TESTABILITY_GAP, не product FAIL.

SocraticCode graph MoveDiffArrowOption:12imports/1consumer customAnnotationsMenus;
impact0 и пустой class flow/qualified NO_SYMBOL — AST ограничения. Exact
MoveDiffArrowOption43–69 подтверждает root и исключение center/label;
DiffArrowAnnotation.getInteractivePartRoot40–48 — геометрическую классификацию;
customAnnotationsMenus205 регистрирует MoveDiffArrowOption. Core eb5c5c5,
desktop8a987e1; payload lineage UNKNOWN. Основной context search305 остаётся
отдельным запросом; его незавершённость не подменяется результатом.

27740/1002958 явно включает скрытие строк в line/area. Полный PASS поэтому
невозможен без native hidden populated row + restore и area regression.
Факт default/blank rows не закрывает hidden populated. Надёжного native
locator скрытия пока нет; добавление guessed row menu или API context hide
не выполнялось. Hidden endpoint, zero-display policy, negative-display policy
и остальные типы остаются открыты. Новые durable/value/move сценарии GUI
субагентом не исполнялись.

## Native hidden populated row — отдельный исследованный seam

Новый `line-arrows-hide-release.spec.ts` — line/area ×1/2 посторонних заполненных
рядов, optional count0 контроль. Основание27740/1002958 явно требует line/area
hide regression. Matrix задаёт X5/10/15 (второй6/11/16), A20/25/30, B50/55/60;
native level arrow связывает A/B средней категории. API только fixture;
hideRow/showRow, setRangeShow, selection writes и handlers не вызываются.

Health fresh PASS Docker/Qdrant/Ollama; core status green3437/graph1143/4201,
watcher active, sourceeb5c5c5 не менялся; desktop8a987e1, payload lineage UNKNOWN.
Linked `Luckysheet native row contextmenu hide show restore row header rightclick`
и context `27740 hidden populated row native arrow line area` реально вызваны,
оба завершились timeout300s (TOOL_TIMEOUT). `fallback_reason`: exact чтение
подтверждённых controller/adapter файлов и bundled vendor sourceMap, который
не предоставляет такой символ в обычном AST. Это не остановка watcher.
Symbols ChartSpreadsheetController найдены; graph generic adapter6imports/
10consumers подтверждает связь SpreadsheetUtils/chartDataUtils/controller
слоя. AST vendor flow — NOT_APPLICABLE; exact native handlers перечислены ниже.

В `plugin/vendor/luckysheet/luckysheet.umd.js.map` sourcesContent
`../src/controllers/rowColumnOperation.js` подтверждены handlers:
row-header `#luckysheet-rows-h` mousedown/Shift выбирает полные строки;
RMB внутри уже выделенного row span сохраняет диапазон;
`#luckysheet-hide-selected` записывает config.rowhidden для выбранных строк;
`#luckysheet-show-selected` удаляет эти keys, значения ячеек не удаляет.
`../src/global/api.js:getRange` только читает row/column spans.
`../src/locale/ru.js`: «Скрыть выбранные», «Показать выбранные».
Тест использует эти IDs вместе с видимым текстом и реальным center hit.

Coordinates — только реальные row-header bounds, visibledatarow и scrollTop;
после trusted click/Shift getRange обязан совпасть с нужным span. Скрытие
охватывает rows1..count (только X), восстановление — visible span0..A row,
включающий скрытые строки. Нет обращения click к невидимому row. Hidden
config/model должны содержать ровно1..count, после show — пустые списки.
Source generic adapter88–94/200–219 исключает header, преобразует контекст;
обычные line/area без100%= сохраняют тот же rowhidden1..count.

Endpoint invariant сравнивается в **serialized raw diffArrows**: runtime
annotation.options.from/to являются screen ordinals и после hide могут
законно измениться. Artifact1791363003688 имеет runtimefrom0 при disk rawfrom2.
Source/raw indices A=count/B=count+1 остаются неизменны. Отдельный визуальный
oracle проверяет endpoints первой/последней соединительной линии относительно
действительных rendered points A/B (средняя категория, допуск3 chart pixels).
Посторонний ряд не должен стать endpoint. Все raw values, нули и соседние
строки сохраняются. Для line подпись30 сохраняется; area absolute arithmetic UNKNOWN,
но metamorphic подпись до/после hide/restore должна оставаться прежней:
общий посторонний положительный ряд не изменяет разницу тех же A/B.
проверяются origin/attachment/data. Hidden сам endpoint исключён: UNKNOWN.

Durable initial1OLE/restart/openExisting выполняется до подготовки; hidden
состояние и восстановленное состояние отдельно проходят exact1OLE model+
new mtime и полный restart. После model readiness ждём actual annotation,
не сравниваем default placeholder. Каждый catch сохраняет raw/annotations/
hidden/screenshot, finally закрывает сессию. Новый seam ещё NOT_RUN;
недоступные row/menu/geometry считаются TESTABILITY_GAP, не доказанным багом.

Пять техник: classes visible/hidden unrelated populated; domain line/area ×
0/1/2 X × hidden/restored/restarted; boundary1/2 (0 optional control);
positive creation/hide/restore/persistence; negative menu cancel перед hide:
native primary click row header закрывает RMB menu без применения действия
(его mousedown явно скрывает menu в source); hidden списки пусты и данные
неизменны. Дополнительные invariants — X не
заменяет endpoint, данные не очищаются, hidden endpoint не притворяется
проверенным. Запуск только основным агентом в свободной GUI lane:

```powershell
$env:SLIDER_ARROW_HIDE_TYPES='line,area'
$env:SLIDER_ARROW_HIDE_COUNTS='1,2'
npx playwright test --project=r7-desktop tests/r7-desktop/line-arrows-hide-release.spec.ts --workers=1
```

Health/status ранее PASS/green3437/1143files/4201edges, watcheractive, coreeb5c5c51.
Symbols CreateDiffArrowOption.action/begin/onMouseMove/end/onClick найдены,
flow action→begin→end/getTempArrowLabel/getValueAxis/subscribeEvents.
AST polymorphic TableChartController.update не подтверждает runtime Table
для line: DYNAMIC_RUNTIME/точный source. MoveDiffArrowOption exact source
getInteractivePartRoot(event), исключение center/label, origin snapping;
graph12imports/1consumer(customAnnotationsMenus.ts). Это подтверждает отдельные
move ветви, но ещё не безопасный native hit target в installed payload.

Остаточные требования: native drag from/to с независимым новым difference,
скрытие постороннего populated row и restore сохранением A/B origin identity,
hidden endpoint с отдельным контрактом; negative/zero/decreasing/equal values;
area arithmetic; остальные необходимые типы диаграмм. Move/hide не добавлены
угадыванием координат/внутренним editAnnotation, статус NOT_RUN. Создание/cancel
на first/last теперь подготовлено, но новые GUI checks NOT_RUN.

Пять техник сохраняются: equivalence blank/populated/hidden; domain renderer ×
mode × index0/1/2 × save/restart; boundary first/last/0-1-2blank; positive native
создание/арифметика/отрисовка; negative Escape без новой стрелки/изменения данных.
Этого расширения недостаточно для полного PASS27740/28306 до residual.

Запуск из charts-autotests только в свободной общей GUI lane:
`$env:SLIDER_ARROW_NATIVE_STARTS='0,2'` затем
`npx playwright test --project=r7-desktop tests/r7-desktop/line-arrows-native-release.spec.ts --workers=1`.
Убрать переменную после boundary прогона для стандартного middle regression.

## Native границы 07.10: текущий повтор

release-28554-arrows-native-boundaries-20261007.json: 5 PASS, 1 FAIL. Создание/ESC/арифметика и disk/restart прошли для остальных first/middle/last × level/total. Level middle: до записи правильная стрелка30; actual disk count2, first payload начальная Линия10/20 без стрелок. Это unresolved create/save lifecycle, не доказательство ошибки расчёта стрелки. Готовится durable existing OLE предпосылка с теми же строгими expected.

Повтор research: core green3437, graph1143/4201, watcheractive; symbols MoveDiffArrowOption и11symbols файла найдены. Class flow безcalls; qualified methodflow NO_SYMBOL несмотря symbolinventory (AST_EXTRACTION_GAP). Graph12imports/1consumer customAnnotationsMenus; impact0 противоречит graph, поэтому не используется как доказательство нулевого влияния. Context search timeout300s при healthy infrastructure: fallback_reason=semantic timeout; требования проверены exact research/card snapshots. Exact source getExtraContext/canHandle/getSnapPositions подтверждает from/to исключая center/label и visible meta snapping; runtime связи DYNAMIC_RUNTIME.


## 07.10: подготовлен native cross-family regression 28306

Отдельный `bar-arrows-native-release.spec.ts` содержит bar/groupedBar ×
level/total: один независимый ряд20/25/60, первый→последний столбец, ожидаемая
разница40. Один ряд исключает неоднозначность cumulative stack: высота и
сумма столбца совпадают с выбранными входными20/60. Проверки: настоящий RMB,
выбор radial действия, Escape отменяет без изменения модели, создание видимой
стрелки с правильными index0/2 и подписью40, raw данные неизменны, exact disk
одна OLE/mtime/fullmodel и полный restart. Fixture создаётся лишь после
начального durable seed-save/restart/openExisting. API addAnnotation запрещён
и не используется. Координаты берутся из реального BarElement geometry:
center между base и value, native hit canvas и readonly inRange; active
состояние достигается настоящим hover, не присваиванием флага.

SocratiCode core green3437, watcheractive, graph1143/4201; commit eb5c5c5,
desktop8a987e1, payload lineage UNKNOWN. Symbols BarContextMenu76,
GroupedBarContextMenu12/HundredPercentBarContextMenu8 найдены. Graph:
32imports/3consumers; impact file depth3 показывает55 связанных файлов,
включая bar/grouped/waterfall/line/area и editor. Polymorphic runtime edges
DYNAMIC_RUNTIME, не доказательство поддержки всех55. Qualified
CreateDiffArrowOption.action flow NO_SYMBOL (AST_EXTRACTION_GAP); exact source
BarContextMenu92–93 содержит Vertical/Total actions, canHandle822 требует
BarElement. getPointValue557–568 использует верхнюю scale coordinate для
level и числовой value для total; getPointMeta distinguishes stack/segment.
Связанные prior context/linked evidence и timeout fallback описаны выше.

Пять техник: equivalence bar stacked/grouped nonstacked; domain type×mode×
cancel/create/persist/restart; boundary первый/последний из трёх столбцов;
positive difference40; negative Escape без стрелки/изменения данных.
Это минимальный shared-logic regression, не полный denominator всех типов.
Нулевой/отрицательный caption и hidden endpoint остаются отдельными UNKNOWN.
GUI NOT_RUN. Команда в свободной lane:
`npx playwright test --project=r7-desktop tests/r7-desktop/bar-arrows-native-release.spec.ts --workers=1`.

### 07.10: строгая save-нормализация spreadsheet metadata

Hide4case51980 остановились на начальном schema guard: единственная delta —
absent contexts.spreadsheet→{conditionFormats:[[]],sizes:[]}. Это подтверждённая
save-операция ChartEditor.getSerializedData107–114: syncCF каждойsheet перед
serialize; ChartSpreadsheetController680 вызывает adapter.updateSpreadsheetConditionFormats118–127.
Имя collectSpreadsheetContext в текущем source NO_SYMBOL. Helper в hide,
category и bar native specs теперь меняет только expected model, только при
Object.hasOwn(contexts,'spreadsheet')false добавляя точный вышеуказанный object.
Existing/null/nonempty/extra spreadsheet поля не фильтруются. Actual disk и
restart сравниваются целиком с expected; данные/hidden/origin/подпись проверены
независимыми предыдущими guards. Line native projectedPayload сравнивает только
стрелки/ряды, поэтому metadata delta не влияет на его barrier. Эта нормализация
доказана для одноsheetline/area/bar; multi-sheet Butterfly требует отдельно
подтвердить cardinality metadata перед итоговым19type прогоном, расширять
guard без evidence нельзя. Typecheck иtargetlint3files PASS; GUI retest NOT_RUN.

### 07.10: hide canonical-save repeat75569

Все4cases прошли исходный durable1OLE/mtime/exactseed/restart после bounded
spreadsheet нормализации и native arrow creation. Затем4cases остановились
до hide/contextmenu на тестовой ReferenceError: rowPoint browser JS использовал
row без binding. Это TEST_PRECONDITION_FAILURE, не product defect; hide/restore
и persistence hidden-state ещё не проверены. После завершения batch исправлена
только missing declaration `const row=${row}`. Остальные row/first/last параметры
либо interpolated, либо Node-local, либо объявлены в browser callback. Новый
GUI repeat NOT_RUN; предыдущие4fail не превращены в PASS.

### 07.10: hide row-bound repeat58007 и fixture-style cardinality

Все4case прошли native create/cancel/hide, origin attachment, raw data,
неизменную подпись и hidden-state disk exact1OLE/newmtime. Restart остановился
на полной model equality: только неиспользуемые style tails6→3 были обрезаны,
стрелка и значения не изменились. Это fixture normalization failure, не
доказанный product defect. Dataset.editPointsCount78–86 обрезает values/colors,
ChartJSChartDataBase130–140 вызывает этот public resize; resolveDatasets826
обрезает colors при загрузке. LineChartData.resolve89 вызывает
ensureLineSegmentStyleArrays157–184, где сегментные Color/Dash/Width массивы
нормализуются к values.length. Area наследует LineChartData.

Перед setData3 после durable seed теперь public changeDataPointsCount(3)
и resolve(true). Prefix3 colors и всех segment style arrays обязаны точно
сохраниться, lengths values/colors/segmentarrays обязаны стать3. Expected
после hide/restart не фильтрует output. Такой же fixture gate добавлен только
для category line-area family и новый bar native fixture (там colors prefix3
и полные options должны сохраниться). XY/circular и проверенные business
expected не изменены. Новый GUI repeat NOT_RUN, restore ещё не проверен.

### 07.10: hide5952 — два full PASS, остаточные предпосылки count2

Line/count1 и area/count1 full native hide→disk/restart→restore→disk/restart
PASS. Line/count2 initial disk guard вместо ожидаемой одной line нашёл4bar:
ошибка identity/readiness до tested actions, причина UNKNOWN. Area/count2
прошёл native hide/attachment/data/caption/disk exact, restart отличается
только появлением B.options borderColor/pointBackgroundColor/pointBorderColor
{colors:[]}; restore не выполнен. Новые B rows появились после initial
resolve fixture, поэтому требовалась нормализация новых dataset defaults.

Source LineChartData.resolve43–49 вызывает toFillObject для каждого из трёх
полей; colorUtils204–234 для undefined/setTypefalse возвращает ровно{colors:[]}.
Теперь public resolve(true) выполняется после setData, до native arrow.
Полная actual serialize обязана совпасть с cloned expected, где добавлены
ТОЛЬКО absent три названных fill поля; существующие/null/числа/стрелки/options
не фильтруются. Это fixture prep, не подгонка restart output.

Host readiness теперь перед initialcreate требует disk shapes[], exact
location query title==basenamefile, SDK Slides.length1 и OLEmodels[].
После каждого plugin save перед CtrlS host SDK обязан иметь ровно одну OLE
с полной ожидаемой моделью, exactfilename и один slide. Источник readonly
SDK o.m_sData уже использован copy-style multiple seam; Cdp target selector
сам проверяет title query, но отдельный SDK identity gate исключает ещё не
готовый logical document. Wrongdoc rootcause не утверждается. Guards не
удаляют чужие shapes и не игнорируют meaningful styles. Statictypecheck/targetlint
PASS; новый count2 GUI repeat NOT_RUN.

## 07.10: line60978 six native boundary PASS и source-supported families

`release-28554-line-native-boundaries-durable-20261007.json`: expected6,
unexpected/skipped/flaky0, duration393785ms. Line blank2 × level/total ×
first/middle/last прошло native creation/cancel, independentpositivecaption,
raw data, durable disk/mtime/restart. Это6casePASS, не полный28306PASS.

HealthPASS Docker/Qdrant/Ollamaexternal, coregreen3437/graph1143/4201,
commit eb5c5c5; LinePointMenu graph16imports/1consumerindex, PercentMenu5/1,
BarMenu32/3. Предыдущие context/linked evidence и AST methodflow NO_SYMBOL
сохраняются; source exact registry517–542 и native menu registrations уточняют
supported domain. 14 enabled total+level: bar,100percent,waterfall,waterfallDesc,
groupedBar,mekko,mekkoNonPercent,compositeBar,compositeGroupedBar,butterflyBar,
line,areaUnstacked,area,100percentArea. Unsupported5: bubble,scatter,pie,
doughnut — их registered menus не содержат Diff actions; radar — explicit
LinePointMenu46 ternary исключаетCreateDiffArrow/Vertical, RadarContextMenu
contextmenu содержит толькоToggleLegend. Это source-supported capability,
payload lineage UNKNOWN; динамические registered menus DYNAMIC_RUNTIME.

Разные risk paths: GroupedBarMenu12 наследуетBar и переопределяетgetPointMeta;
PercentMenu8 наследуетBar и переопределяетpercentcaption. MekkoController38
подключаетPercentMenu дляобоихvariants, ноPercentDataService34 выключает
usePercentage дляmekkoNonPercent; annotationmenus такжеразные. CompositeBar
BarMenu599 имеетdualaxisconversion; CompositeGrouped наследуетGroupedMenu,
поэтому его nativepointerpath не полностьюэквивалентенобычномуcomposite.
Butterfly используетBarMenu сvalueScale origin каждой стороны; cross-side
acceptance UNKNOWN, проверятьсвои endpointsкаждой стороны. WaterfallDesc
меняетiteration/totalindex, анеисходныечисла. PercentArea наследуетLinePoint
menu сNormalizedPointDataService, этоотдельныйoutput path.

Minimal additional branch plan14cases послеplannedline/bar/move/domains:
waterfall level+total2, waterfallDesc1origin/restart, compositeBar2(dualaxis
приexplicitfixture), compositeGrouped1, butterfly2(пооднойстороне, разные
modes),100percent2, mekko1, mekkoNonPercent1,100percentArea1, area1total.
Этопопарноепокрытиеветвей, не14×2дубликатов. Nativeprepbuilders ещёне готовы;
необоснованныйBarElementtarget долженбытьTESTABILITY_GAP, неforcedselection.
Waterfallincrements20/25/60 имеютcumulativelevels20/45/105,leveldelta85 при
принятойwaterfallsemantics; totalcaptionUNKNOWN безотдельногоcontract.
PercentlevelA20→60 приявномdenominator100 —40percentagepointsматематически;
форматотрицательных/zero/totalcaption невыводитсяизsourceкакединственныйoracle.
Обязательныindependent origin/neighbor/data/cancel/invariance/disk/restart,
дажееслиcaptionметрикаORACLE_REQUIRED. Дляpercent естьexistingruntime
assertPercentDiffArrowLabels268 (visible/%/area), API creation — supporting
integrationevidence, незаменаnativecreation. Full28306вердикт долженназывать
покрытыеветви иостаточныеUNKNOWN явно.

## 07.10: hide9190 bounded PASS и готовый family14 native spec

`release-28554-arrows-hide-two-host-canonical-20261007.json`: expected2,
unexpected/skipped/flaky0,186778ms. Line/count2=93394ms и area/count2=91666ms
full PASS nativecancel/hide/origin/attachment/raw/caption, hiddenexactdisk/mtime/
restart, restore/exactdisk/restart. Count1 previous5952line/area PASS, изменённые
count2 предпосылки описаны выше. Это не закрывает area0level requirement.

`tests/r7-desktop/arrows-family-regression-release.spec.ts` готов14cases:
waterfalllevel85+totalunknown, waterfallDesclevel, compositeBarlevel+total,
compositeGroupedtotal, Butterflymainlevel+secondarytotal,100percentlevel+total,
mekkolevel,mekkoNonPercentlevel40,100percentArealevel,areatotal.
FixtureAPI только publiccounts/resolve/spreadsheetAdapter update/notify и
publiccontextService.setContext для dualaxis; native annotationhandlers не
вызываются. Независимые raw inputs/labels/соседи подтверждаются до действий,
потом сохраняются через native cancel/create и полную persistence.
Segmentlabels скрываются как fixture isolation для настоящего hit segment,
но selection/active не присваиваются. Pixel coordinates — actualBarElement
center(inRange) или actualPointElement + canvas hit; runtime raworigin lookup
не подменяет expectedpointindex0/2.

Compositefixtureline5/7/11 on primaryy, targetbar20/25/60 secondaryy2, actual
rendererdatasetaxis и видимостьy2 обязательны. Butterflyparts main20/25/60 и
secondary10/15/30, отдельно выбранная side по readonly owner-of-scale;
другая сторона invariant. Mekko varywidth denominator100/200/300 иvalues20/40/180;
100percent/percentArea explicit100%=100/120/200, partialseries20/25/60.
Formula percentages/captions здесь не вычисляются source algorithm oracle.

Source correction: BarController449 total берёт stack.sum, level — segment
верх/низ. Поэтому totalbar attachment проверяет только реальный columncenter
index-axis, не требуетselectedsegmenttop; line/area attachmentpointXY.
Level attachmentvaluePointXY. Rawannotations читаются readonly
getAnnotations().diffArrow: Butterfly stores childcontroller annotations,
rootserializeddiffArrows отсутствует. Никакойoutputfilter нет.
100percenttotal имеет явный CHARACTERIZATION gate: nativecompletedmenu→ровно1
rawarrow index0→2, unchangedinputs, finiteframe/существующиеpointcoords,
exactdisk/restart. Visibility иnumericcaption НЕassert из-за zero/normalization
неопределённости; successfultest не означаетnumericpercentPASS. Остальные
нечисловыеcases geometry/origin/cancel/data/persistence regression, caption
ORACLE_REQUIRED. Only independent85waterfalllevel и40mekkoNonPercentasserted.

Initialsave boundedmetadata1CF/Butterfly2CF, fullmtime/1OLE/model+restart before
fixture; finalfullmodel/mtime/1OLE+restart. Errorclassification явная:
TEST_PRECONDITION_FAILURE для unavailablevalidfixture/hit, остальные
UNCLASSIFIED_REQUIRES_INDEPENDENT_REVIEW, неautomaticproductFAIL.
Targettypecheck/lint PASS;5browserJStemplate syntaxcompilePASS. GUI NOT_RUN.
Dependencyimports: R7Application,SliderDiagramDriver,CdpClient,
createBlankPresentation,inspectSliderShapes; dynamiccodemapreleaseinventory
подхватитфайлчерезреальныйR7Applicationimport. Командаmainсвободнойlane:
`npx playwright test --project=r7-desktop tests/r7-desktop/arrows-family-regression-release.spec.ts --workers=1`.
# Дополнительные пять family branches: 14 → 19, GUI NOT_RUN

Добавлены MekkoNonPercent TOTAL, WaterfallDesc TOTAL, areaUnstacked LEVEL/TOTAL
и compositeGroupedBar LEVEL. Core eb5c5c51: health/status green3437chunks,
graph1143files4201edges; CreateDiffArrowOption graph9imports2consumers.
Exact source и независимый review подтверждают отдельные ветви:
HundredPercentBarBase NP TOTAL firstStack/secondStack; WaterfallDesc reversed
totalbarstart/indexoffset и nonvertical annotation filtering; registry AU
выбирает AreaController stacked=false/reverseDatasets, а area — StackedArea;
CompositeGrouped getDiffArrowValues имеет отдельную vertical scalar/array ветвь.
Существующий маршрут symbols/flow для защищённых методов имеет NO_SYMBOL;
точное чтение и review используются для проверки этих известных связей.

NP single-series fixture20/25/60 без100%= и CG целевой bar y2 20/25/60
дают независимую разность60−20=40; соседняя CG линия5/7/11 защищена.
Known General caption40/85 проверяется как единственное точное числовое
значение, а не совпадение подстроки:140/185/40.5 не удовлетворяют oracle.
Знаки и десятичный разделитель читаются как число; UNKNOWN caption ветви
не получают новых числовых ожиданий.
Desc TOTAL caption convention и AU arithmetic остаются ORACLE_REQUIRED:
проверяются native создание/отмена, raw endpoints0→2, сохранность данных,
rendered attachment, exact disk и restart, без копирования формулы продукта.
AU TOTAL attachment проверяется к настоящим PointElement XY; bar TOTAL —
к центрам выбранных колонок по index axis. Не заявляется числовой PASS для
ветвей без подтверждённого числового контракта.

Команда основного: `npx playwright test --project=r7-desktop tests/r7-desktop/arrows-family-regression-release.spec.ts --workers=1`.
