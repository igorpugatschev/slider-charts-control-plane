# 28180: копирование стиля — основание ретеста релиза

Точное название: «Диаграммы. Инструмент "Копировать стиль диаграммы"».
Независимый контракт:
карточка 28180 и Wiki «Копирование стиля», прочитанные 06.10.2026: оформление
переносится без изменения данных, структуры, типа и привязок получателя;
несовместимые настройки игнорируются. Чат 28554 требует не распространять
позицию крайней метки на следующие и переносить оформление итоговых меток.

## Исследование актуального источника

Core dcbd0ebb4d8089a4690acdc93b2fd6cf243c8189. SocratiCode health OK,
incremental complete, 3437 chunks, граф 1143/4201. Context требований найден
ранее; linked search `copy style recipient chart data source clipboard
applyCompatibleStyles` подтвердил clipboard и R7 plugin. Symbols найдены
в `src/copyStyle/chartStyle.ts`; symbol applyChartStyleSnapshot показал
вызовы из MS server и R7 plugin. Graph показал clipboard и публичный index.
Flow depth2: compatible guard -> beginChange -> theme/context/style ->
mapScalesByRole -> applyDatasetStyle -> endChange. Полиморфные begin/end
выводятся графом как ButterflyChartData: это кандидат AST, а не доказанный
runtime-тип любой диаграммы (DYNAMIC_RUNTIME). Impact depth2: два потребителя,
R7 plugin и MS server. Exact-content проверены chartStyle.ts и index.ts.

R7 путь: выбор диаграммы -> create snapshot -> clipboard window.parent ->
подтверждение применения -> apply snapshot -> обновление OLE. Публичные static
методы SliderChartEditor позволяют проверить преобразование на реально
загруженном payload; GUI кнопка, selection и диалоги требуют отдельного E2E.
Совпадение source commit с payload не доказано и не предполагается.

## Пять обязательных техник

| Техника | План и независимый expected |
| --- | --- |
| Эквивалентность | совместимые bar/line; другой тип; пустой/непустой clipboard; поддерживаемые/неподдерживаемые получатели; оформление меняется только там, где применимо |
| Домен | тип источника × тип получателя × 0/1/2/3 точки × 1/2 ряда × наличие итоговых меток/оси/привязки; данные, тип и структура получателя сохраняются |
| Границы | нет источника; один источник/несколько выделенных; меньше/равно/больше точек и рядов; первая/последняя метка; позиция последней не распространяется на новые метки |
| Позитивные | применить оформление, повторить, сохранить/restart; проверять фактическое оформление и сохранность данных, не только return true |
| Негативные | неподдерживаемые свойства/пустой clipboard/отмена диалога; прежнее состояние сохраняется, частичное применение не появляется |

Статус: В РАБОТЕ. 9/9 GUI-сценариев прошли через штатную панель и диалоги:
bar → bar/groupedBar/line с 1/2/3 категориями. Проверены отмена, отсутствие
выделения, повторная вставка, сохранение пользовательских данных и шрифт 18
после перезапуска. Подготовка модели через API не подменяет GUI clipboard.
Внешние привязки, несколько выбранных объектов, позиции меток и весь
перечень оформления Wiki ещё не закрыты. Общего PASS задаче нет.

## Расширение 07.10: Wiki и крайние метки

Актуальный core eb5c5c517bc8caa65647275c3a285a94d1a2ff02; MCP 3437 chunks,
incremental complete, graph1143/4201. Linked search подтвердил R7 plugin
copyStyleAndClose и clipboard. Symbols/flow chartStyle64/91/144/154:
compatibility → context/theme/scale roles → datasets → отдельный finalsDataset.
Dynamic begin/end AST Butterfly candidate не подтверждает тип всех диаграмм.
Exact-content: chartStyle, native toolbar/dialog predecessor, Wiki snapshot,
root1038550/1039330. LabelOptions содержит manualPosition; копирование
labelsOptions обрезает массив по длине, новые точки не наследуют последнюю
позицию (source evidence, независимая норма — root1038550).

Новый isolated full regression: источник2 категории → реальный XLSX получатель
3/4 категории, bar/groupedBar/line. Native host copy/paste buttons и диалоги;
API только fixture. Параметры expected заданы константами: legend bottom/font16,
grid color/width/dash, axis border/color/font, solid fill/alpha, segment border,
final font22, ручная позиция только второй исходной метки. Данные, тип, структура,
реальная привязка, XLSX SHA и исходный host OLE защищены отдельно. Restart
сравнивает оформление с состоянием после paste, не только два reopen.

Объём ещё ограничен одним получателем за действие. Multi selection,
неподдерживаемые получатели, все виды fill/axes, lineage остальных chart types
и полный визуальный oracle остаются NOT_RUN. Риск известного BUG-R7-OLE-001
в двух объектах отделять от дефекта clipboard: сохранять source/target
host fingerprints до/после paste и после записи на диск.

## Full style runtime 07.10

`release-28554-copy-style-full-seeded-20261007.json`: 3/3 PASS для bar2 →
bar3/groupedBar3/line3. Проверены перечисленные общие настройки, bar-only
заливка/обводка, ручная позиция и независимые данные/реальная привязка
получателя, неизменный источник OLE и XLSX SHA, точная запись двух моделей
с новым mtime и полный restart. Варианты четырёх категорий пока NOT_RUN;
multi-selection и прочие ограничения выше остаются открыты.

Два предыдущих full-style прогона остановились на fixture: raw solid fill
имел один slot вместо двух и alpha0.4 вместо40; затем default chart сохранял
непустые значения вне импортируемого диапазона. Исправлены канонические slots
и процентные единицы, получатель до импорта имеет точный размер. Новые guards
сверяют заголовки/числа с независимым XLSX oracle; строгие product assertions
не исключались. Эти прежние падения не являются дефектами clipboard.

## Остатки покрытия и native multi-selection

| Атомарное требование | Подтверждено | Остаток |
| --- | --- | --- |
| Wiki1–4: single copy/paste, данные, тип, источник | 9 basic + 3 full PASS | Полный стиль при уменьшении2→1 и равенстве2→2 |
| Wiki5–8: legend/grid/axes/data style | Full выбранные параметры, получатель3 | Font family/display, скрытая сетка, оформление всех точек/серий и отрицательных итоговых меток |
| Wiki9–10: разные типы | bar→line общие параметры | Независимый oracle конкретного несовместимого свойства; native mixed multi group |
| 1026354: несколько выбранных | NOT_RUN | Два получателя: пустой clipboard, отмена, подтверждение; невыбранный контроль |
| 1026354: повторное Copy | NOT_RUN | Замена прежнего clipboard другим источником |
| 1038550: позиция крайней метки | 2→3 enabled, новые disabled | Exact координаты/оси/version, 2→1/2/4; 4 ещё NOT_RUN |
| 1039330: итоговые метки | Positive font22/postfix | Negative и отдельный finalsDataset при его наличии |
| Запись и восстановление | Full exact OLE models/mtime/restart | Все выбранные получатели и невыбранный контроль в multi run |

Новый isolated `copy-style-multiple-release.spec.ts` реализует один sequence:
четыре объекта (source bar, target bar+line, unselected bar), native Ctrl+click
двух target → пустой clipboard → warning; source native copy; target native
multi cancel → все четыре модели неизменны; повторное multi yes → выбранные
legend bottom/#663399/Arial16 у обоих target, данные/структура/тип/привязки
сохраняются, source/control модели неизменны. Ctrl+S требует новый mtime и
точные четыре disk models; restart требует точные сохранённые модели.

Research evidence для нового sequence: core `eb5c5c5`, desktop `8a987e1`;
payload source lineage UNKNOWN. SocratiCode graph_query `selection.ts`:
4 imports (index, chartsData, r7Utils, clipboard), consumer plugin.ts.
Exact `loader/plugin.ts:472–517`: native host selection читается из
`slide.graphicObjects.selectedObjects`, toolbar сохраняет его в clipboard;
`copy-style/plugin.ts:49–70,103–121`: multi guard/confirm/cancel;
`updateCharts.ts`: поочерёдный update каждого selected object и progress.
`YesNoDialog.svelte` использует настоящие yes/no actions. Исходный алгоритм
не служит oracle выбранных цветов или сохранности данных: они заданы
постановкой и фиксированными fixture constants.

Геометрия только fixture API: installed SDK
`C:/Program Files/R7-Office/Editors-2025.4.1/editors/sdkjs/slide/sdk-all.js`
содержит Xfrm.setOffX/Y/setExtX/Y и readonly
DrawingDocument.ConvertCoordsToCursorWR. `fallback_reason`: SDK не является
каноническим SocratiCode проектом; exact read применяется только к seam
координат, не к продуктовому expected. Никакого API выделения, записей
selectedObjects/clipboard или вызова handlers в тесте нет. После каждого
trusted click проверяется настоящее selectedObjects; если seam недоступен
или координаты неверны — TESTABILITY_GAP/precondition, не product FAIL.

Пять техник нового sequence: классы empty/populated clipboard и single/multi;
домен type bar/line × selected/unselected; граница 1→2 selected;
позитивное multi yes/save/restart; негативные empty/cancel. Runtime NOT_RUN,
общего PASS28180 из наличия теста не следует.

Первый multi GUI run `copy-style-multiple-1791359907191` остановился до
clipboard: после click ожидаемый selected ID отсутствовал. PNG подтверждает
все четыре разнесённые диаграммы, но не доставку click в нужный объект.
Это PRECONDITION/TESTABILITY_GAP, не дефект copy style. Exact SDK показал:
`ConvertCoordsToCursorWR` возвращает координаты без WordControl.X/Y,
`ConvertCoordsFromCursor2` вычитает эти offsets. Native helper теперь
добавляет X/Y, проверяет обратное преобразование к тому же mm center
(допуск1mm только для округления координат), page и DOM hit canvas.
Нельзя исправлять отсутствие выделения записью selectedObjects или select API.
Selected reader оставлен тем же, что использует продуктовый loader;
SDK `GetCurrentController` возвращает slide.graphicObjects, либо notes при
FocusOnNotes. Диагностика сохраняет offsets, inverse, page, DPR, hit target и
совпадение контроллеров. Это изменение только предпосылки; ожидаемые IDs,
атомарная отмена, точное оформление и disk/restart oracle сохранены.

Вторая диагностика native multiple offsets (`copy-style-multiple-1791362606463.json`)
подтвердила успешные canvas hits обоих получателей. При последующем выборе
источника SDK forward/inverse остались корректными, но центр объекта попал
в DIV вместо canvas. Это локальное перекрытие target, а не доказательство
неверных геометрии/zoom: source point489/247, inverse64.19/39.14мм;
получатели848/247 и489/454 попадали в id_viewer_overlay.

Helper теперь ограниченно ожидает видимый canvas hit и измеряет девять
внутренних точек того же OLE через readonly SDK transform. Для каждой сохраняет
inverse/page/viewport/hit id/class/rect; выбирает только id_viewer_overlay или
id_viewer с обратимыми координатами и настоящим Ctrl+click. Источник/получатели
не выбираются API, DOM или записью selectedObjects. Если весь OLE перекрыт,
остаётся TESTABILITY_GAP с bounded diagnostics; ожидаемые IDs и product
assertions не ослаблены. Runtime нового target search ещё NOT_RUN.

Следующий interior прогон прошёл предыдущую target предпосылку, но после
clipboard confirmation оставил прежние два selected IDs вместо одного.
Перед каждым новым набором получателей/источника добавлен реальный click
в пустую область host canvas: её readonly inverse координаты подтверждены,
точка находится вне bounds всех объектов слайда, modifiers0. После него
обязательно selectedIds=[]; затем исходный exact IDs guard проверяет каждый
обычный/Ctrl click. Внутренние selection API не вызываются. Прежнее выделение
не нормализуется фильтрацией и не принимается как корректное.

## Минимальное full-style расширение 28180, 07.10

Test basis заново проверен по `.reports/bitrix-context/28554/wiki-copy-style.txt`
(обновлён10.08.2026): Wiki5 положение/font/color легенды, Wiki6 visibility/color/
lineWidth/dash сетки, Wiki8 data styling, Wiki3/4 immutable data/type/source.
Root1038550 — крайняя manual position не распространяется дальше;1039330 —
итоговое оформление переносится. Это independent contract; source snapshot
не используется для получения expected. Coreeb5c5c51/desktop8a987e15,
installed payload lineage UNKNOWN; healthPASS, coregreen3437/1143/4201, watcheractive.

SocratiCode symbols chartStyle9; flow apply→compatibility→mapScalesByRole/
applyDatasetStyle/resizeDatasetOptionArrays→endChange. Butterfly begin/end —
полиморфный AST candidate, DYNAMIC_RUNTIME. Graph3imports/4consumers(index,
MS server,R7 clipboard/plugin); symbolimpact depth2=35files включает R7update/
selection и chart type controllers. Exact chartStyle: labelsOptions.slice
доtargetpointscount; options исключают data/type/order/stack/indexAxis; styles
finalsDataset копируются отдельно при наличии. Runtime mixed compatibility
нельзя выводить только из этого source.

Existing `copy-style-full-release.spec.ts` расширен без другого multi spec:

- Source2 → target1/2/3/4; XLSX диапазон A1:B4/C4/D4/E4 и independent known
  numeric rows обрезаются поcount, SHA и реальная ссылка защищены.
- Exact manual fields второй исходной метки: version1/enabled/xAxisx/yAxisy/
  xOffset0.15/yOffset0.2; shrink1 не имеет второй метки; позиции прочих disabled.
  Это raw saved coordinate transfer, не универсальный pixel position oracle.
- Positive finalfont22/postfix TOTAL и segmentfont18; negative style-model
  finalfont24/postfix NEG и segmentfont20/prefix NEG заданы заранее. Сравниваются
  в source/recipient/restart; **отрисовка glyph для отрицательного значения
  NOT_RUN**, текущий linked numeric fixture имеет положительные значения.
- LegendfontArial16 и visibility; gridvisibility/цвет/width/dash; `hidden`
  mode проверяет отключение легенды/обеихсеток также через actual ChartJSoptions.
- Native повторное Copy populated clipboard того же source до target creation;
  sourceOLE unchanged. Replacement другим source остаётся отдельным multi scope,
  не объявляется проверенным этим sequence.

Техники: EP shrink/equal/expand и visible/hidden; domain3типах ×count1..4×
visibility×native copy/paste/save/restart; boundarycount1/2/3/4 и крайняя manual;
positive выбранныеliteralstyle values; negative скрытая legend/grid — состояния
оформления, **не ошибочные входы**. Negative cancel/empty clipboard покрываются
соседними existing basic/multi tests и не заменяются invariants. Для новых
неподдерживаемых параметров concrete compatible/ignore oracle ORACLE_REQUIRED.
Другие ORACLE_REQUIRED: negative glyph/percent-label semantic, прочие axis role
orientation (horizontal/butterfly/composite), координатыpixels/DPR/zoom и все
остальные типы/полный список стилевых параметров Wiki. GUI расширения NOT_RUN.

Запуск из charts-autotests только в свободной общей GUI lane: для минимального
shrink/equal `$env:SLIDER_COPY_FULL_COUNTS='1,2'`; для скрытия
`$env:SLIDER_COPY_FULL_VISIBILITY='hidden'` (defaultvisible), затем
`npx playwright test --project=r7-desktop tests/r7-desktop/copy-style-full-release.spec.ts --workers=1`.
Удалить test-selection переменные после прогона. Defaultcount теперь1,2,3,4;
полный cross-product24cases получается только при visibility='visible,hidden'.

Retrieval freshness для расширения: текущие codebase_context_search и linked
codebase_search фактически вызваны, но оба завершились tool timeout300s.
`fallback_reason=semantic retrieval timeout при healthy green index`:
требования подтверждены exact сохранённым Wiki/Bitrix, source — найденным
ранее chartStyle и новым точным чтением; symbols/flow/impact/import graph
успешны. Таймаут не выдаётся за отсутствие требований/символов или отсутствие
SocratiCode. Index watchers сохраняются.

## Multiple native deselect readiness, 07.10

`release-28554-copy-style-multiple-clear-selection-20261007.json` и
`copy-style-multiple-1791364493503.json`: остановка перед следующим native
выделением, «пустая область ... отсутствует». Старый helper проверял пять точек
однократно, без diagnostic записи неуспешного поиска. Более ранний interior
artifact1791362877622 показывает canvas interior, временно закрытый modals-mask;
наличие того же overlay в новом неуспешном поиске не доказано.

Узкая правка clearNativeSelection: ограниченный15s poll завершения layout/modal
перехода и более плотный поиск blank coordinates. Каждая точка проверяется вне
ВСЕХ shapes, в viewport, с hit именно viewer canvas и независимой обратной SDK
трансформацией; обратная точка также вне shapes. Настоящий mouse click без
модификаторов завершается строгим selectedIds=[]; SDK selection не вызывается.
Неуспешные попытки теперь сохраняют scalar hit/class/back/focus/notes в bounded
nativePoints. Это testability/readiness correction, product verdict отсутствует.
Empty clipboard, cancel, mixed receiver scope, protected fourth object и точное
сохранение четырёх моделей на диск/restart остаются неизменными. GUI NOT_RUN.

## Shrink/equal source preconditions и dialog readiness

`release-28554-copy-style-shrink-equal-20261007.json`:4FAIL, до проверяемого
paste source runtime grid.display undefined, hidden legend true. Source fixture
не валиден, продуктовый copy verdict отсутствует. Exact currentcore eb5c5c51:
ChartJSChartControllerBase.setOptionsProperty763 пишет одновременно runtime
options и model, setPluginProperty556 делегирует ему. Fixture теперь применяет
эти public setters для legend.display и grid.display/drawOnChartArea, затем
update; source soft ошибок не допускается до copy (strict barrier).

Dialog helper теперь принимает только dialog[open], native hit/animation ready
и ожидает закрытие после action до следующего toolbar. Прежде retained frame
кнопки/незавершённый первый dialog могли принять следующий action. Ожидаемая
ветка populated clipboard «Копировать» сохранена; actual dialog text/buttons
добавлены в failure evidence. Если runtime ветка иная, дальнейшая поправка
требует именно её actual evidence, а не fallback случайной кнопки. Все style,
manual offsets, protected data/source, disk/restart assertions сохранены.
GUI после правки NOT_RUN; source/runtime precondition не считать product FAIL.
SocratiCode query setOptionsProperty вернул NO_SYMBOL; приведённая сигнатура подтверждена exact source, отсутствие symbol не означает отсутствие метода.

## Независимый coverage review перед следующим native прогоном

Exact Wiki1–10 из wiki-copy-style.txt: copy/paste; данные/структура/тип и source
не меняются; legend position/font/size/color; grid visibility/color/width/dash;
axes border иlabels; data color/fill/border/alpha; incompatible visual properties
ignore, cross-type безerror. Root1038550 — manual позиция крайней не наследуется
новыми метками;1039330 — итоговые настройки должны переноситься.

Минимальный bar2→bar1/2 ×visible/hidden четыре случая достаточен именно для
shrink/equal manualarray/точныхoffsets, legend/grid visibility, выбранных common
styles, repeatCopy и data/link/source protection с exactdisk/restart. Он не
подменяет growing/cross-type/multiple/final glyph/incompatible domains.

Перед полноценным PASS обязательные оставшиеся доказательства:

1. Growing2→3/4 хотя бы актуальным сильным oracle: новая точка disabledmanual,
   втораяexact. Старые6PASS поддерживают рост, но не все новые flags/assertions.
2. Итоговая метка: Фактически выбранный font/postfix должен отражаться в glyph, не
   только rule/model. Negative final/segment branch сейчас rule-modelonly;
   импортированный fixture positive, negative glyph NOT_RUN. Sign states должны
   быть явно разделены; отсутствие негативных значений не доказывает branch.
3. Multiple: emptyclipboard предупреждает и меняет0объектов; cancel0из2;
   confirm обаbar/line выбранных получают compatiblelegend, данные/тип/link
   каждого прежние; source и четвёртый unselected полностью прежние; disk4exact
   и restart. Это независимые expected из Wiki/карточки, не map source logic.
4. Incompatible: отдельный визуальный параметр без смыслового аналога у receiver
   не изменяет его geometry/content; crossbar→line безerror недостаточен для
   ignore доказательства. Например doughnut cutout не может создать hole в line;
   fixture/points independentgeometry нужно подтвердить до нового теста.
   Table полное ignore нельзя вывести только из source compatible guard.
5. Data style assertions сейчас читают первый цвет/обводку первого ряда;
   uniform fixture даёт oracle для остальных applicablepoints/series, но их
   фактический результат ещё не проверен. Current firstslot PASS не полная Wiki8.

Другие allcharttypes/gradient/pattern/axis orientation/сотни неименованных
«других параметров» — residual risk с явно указанным sampledscope, а не новые
требования безcontract. Role-specific horizontal axes не проверены этими четырьмя
случаями; источник mappings поддерживает анализ, не является independentoracle.
Сохранять five-tech границы0/1/2получателей, shrink/equal/grow иcancel/emptyclipboard;
render/sign иincompatible uncertainty не заменять raw JSON PASS.
Fail конкретного независимого oracle достаточен для FAIL28180, даже если весь
перечень не закончен; для PASS нужно закрыть перечисленные реальные пробелы.

## Sign glyph и все applicable points: подготовленное расширение

Тестовый XLSX теперь создаётся в artifacts по независимым числам:
первая категория[-8,-10,-7] (итог−25), вторая[15,5,8] (итог28), третья/четвёртая
known positive; source bar[-100,200]. Это controlled fixture, не customer original;
реальный preview/import/link, sourceSHA и protected values сохраняются.
Новые source guards требуют actual painted NEG/font24 и TOTAL/font22 ДОcopy.
Public label visibility setter включает оба вида labels; ожидаемые подписи/font
выбраны независимо из source user settings и root1039330.

Passive wrapper canvas fillText/strokeText пишет bounded500text/font calls и
делегирует исходному методу, восстанавливает их finally; chart.draw только
перерисовывает текущий chart. Это actual rendering evidence, не label-modelfont.
Получательcount1 проверяет отрицательныйfinal, count2+ обаsign; послеrestartто же.
Bar/groupedBar actual elements всех3рядов×countточек должны иметь выбранную
заливкуRGB34/119/204 alpha0.4 и borderRGB204/68/34 width2 dash3,2.
ChartJS elementoptions — supportingrenderstate; это не попиксельная аттестация.
Line-only неприменимые barborder проверки не добавлены; incompatibleignore
остаётся отдельным незакрытым oracle, не объявлен PASS.

Source symbols Label в chartjs-plugin-datalabels/label.ts подтверждены;
exact canvasUtils114/124 strokeText/fillText,154/200 runtimefont. Runtime API
wrappers DYNAMIC_RUNTIME; source renderer не определяет ожидаемыеNEG/TOTALfont.
GUI расширения NOT_RUN, initial source guard failure означает fixture gap,
а не productcopyFAIL. Minimalbar1/2visible/hidden4 готовится этим обновлённым
spec; growth/cross-type требуют нового stronger run, старые6не заменяют его.

## Canonical grid и несовместимый cutout: подготовка

Последний full glyph4run остановился на source precondition: runtime grid/border/
ticks сериализовались как{}, resolved Proxy properties не перечисляются приJSON.
Теперь читаются explicit primitive display/drawOnChartArea; scaleMenu218 задаёт
видимостьCartesiangrid именно drawOnChartArea, display остаётсяtrue дляоси.
Fixture использует public editScale; legendMenu67 — setPluginProperty сupdate.
Это чтение актуального значения, не замена undefined наtrue. Source glyph guards
сохраняются. Source теперь3ряда→target3ряда, с uniform выбранными settings;
распределение source1→target3 не выводится из source implementation. Missing-row
palette behavior отдельно ORACLE_REQUIRED, oldruns не исчезают.

Standalone copy-style-incompatible-release.spec.ts: два doughnut одинакового
содержимого/commonstyle отличаются только cutout20/80; source actual arc ratio
inner/outer обязан≈.2/.8. Public setter из ChangeDoughnutInnerRadiusResolver
переводит UI проценты в cutout%, supporting source. Wiki9 independentexpected:
у line нет donut hole; после native Copy/Paste обоихисточников line остаётся
line с2finitepoints, noarcs, identical point/chartarea geometry20vs80.
Ни отсутствиеcutoutJSON, ни source skiplist не становятся oracle.
Commonlegendfont16 подтверждается отдельно, поэтому ignoredspecialproperty
не маскируется totalno-op. Cancel0objects, source/neighbor/protecteddata, exact
4modeldisk/mtime/restart защищены. API только fixture; selection/clipboard/save
native. Final Copy action waits disappearance OLD dialog action, позволяет
следующий copied/OK dialog (core copy-style/plugin94/124).

Новые specs GUI NOT_RUN. Minimal incompatible команда в свободной общейlane:
`npx playwright test --project=r7-desktop tests/r7-desktop/copy-style-incompatible-release.spec.ts --workers=1`.
Cutout20/80 — representative incompatible input classes, не min/max границы;
0/1source иcancel — negative transitions. Same two-category line избегает
известного single-categoryNaN, не скрывая несовместимости.

## Repeat Copy: native source reselection и host readiness

`release-28554-copy-style-resolved-grid-three-source-20261007.json`:4FAIL на
повторном Copy после первого Copy/OK; source glyph/grid/3rows preconditions PASS.
Bounded per-case nativeDialogs=[], screenshot показывает выделенный source OLE,
не альтернативную подпись кнопки. Live selection loss не доказан.
Exact R7copy-style/selection использует getStoredSelection, clipboard key из
clipboard.ts хранится на window.parent; plugin first action closes currentframe.
Возможны stale stored selection/closing-frame readiness; root UNKNOWN.

Перед Repeat добавлен настоящий click в точный sourceHostId с обратимой SDK
геометрией/visible viewer canvas hit и strict liveIds=[sourceId]. Никакого
setStoredSelection или SDKselect API. Toolbar ждёт viewport/hit, отсутствие
visible modals-mask и открытогоdialog; before/after записывает bounded live IDs,
clipboard sourceChartType/storedselection IDs+chartType и frame scalar state.
Никаких payload/raw/base64 значений clipboard в evidence нет. Exact кнопка
Копировать сохраняется; если диалог не появился, новая диагностика объясняет
следующий шаг без broadregexguess. Incompatible spec уже native selects каждый
источник; получил ту же toolbar readiness защиту. Новые версии GUI NOT_RUN.

Сначала isolated smoke в свободнойlane (не четыре одинаковых readinessfailure):
`$env:SLIDER_COPY_FULL_TYPES='bar'; $env:SLIDER_COPY_FULL_COUNTS='1'; $env:SLIDER_COPY_FULL_VISIBILITY='visible'`
затем `npx playwright test --project=r7-desktop tests/r7-desktop/copy-style-full-release.spec.ts --workers=1`.
Удалить три env переменные после запуска. После валидного Repeat/Paste — minimal4,
рост/cross-type и отдельный incompatible. До targetPaste product verdict отсутствует.

## Actual glyph после Paste: единицы и render scale

Smoke `release-28554-copy-style-source-reselect-smoke-20261007.json`,
`copy-style-full-bar-1-1791376588249.json` дошёл до настоящего Paste.
Source NEG font24px, target '-25 NEG' font28.6638px; targetlegend19.1092px
соответствует выбранному16, ticks15.9243px соответствует13.3333.
Одинаковый множитель1.194325 у всехfonts; model negativeFinal24/NEG сохранён.
Это ошибочный absolutecanvasfont observer, не подтверждённый finals copy defect.
Source controller font×scaleFactor356/859 иsetScaleFactor1333 — supportingevidence.

Oracle теперь actual painted final/legend font ratio24/16 и22/16, независимо
заданные userfont settings. Для hiddenlegend reference — actual negative segment
с известным текстом первогоnegativevalue и font20, ratios24/20,22/20.
ProductscaleFactor записывается толькокакdiagnostic, неexpected. СтрокиNEG/TOTAL
и actualpaintfont сохранилисьстрого; numericratio tolerance0.0001 покрывает
canvasfont rounding. Actual Source/Target uniform zoom не выдаётся заfontbug.

Также обнаружен неверный observerслой рамки: source actualbaseElement border
rgba0.1/width0, хотяcustomsegment border модельCC4422/width2 и PNGredoutline.
BaseElement options нельзяassertкакcustomsegmentborder. Этотassert снят с
явным SUPPORTING_ONLY/pending actualsegmentpaintoracle; modelbarborderchecks
сохранены. Поэтому PASS этогоsmoke неаттестует полныйvisibleborder/dash.
Wholepositive sourcebaseelement background transparent приknownfill — тоже
customrenderer distinction: firstnegativefillstrict, growingpositive checks
потребуют именноactualcustomfill observer, неblindfixedbaseoptionsassert.
Businesscopyпока не объявлен FAIL; refined smokeGUI NOT_RUN.

## Custom segment observer: scoped draw/pixel protocol

Exact BorderDashDrawer298/330/368 рисует customstroke послеосновныхdatasets,
используя rawsegment border, scaledwidth/dash, roundedRect иctx.stroke.
Base ChartJSelement.options border0 не этот слой. Symbols18 confirmed;
flow qualified BorderDashDrawer.drawBarDatasetBorder вернулNO_SYMBOL,
call edges точно подтверждены чтением before/afterDatasetsDraw→drawBarBorder.

Новый bounded observer passively делегируетcanvas beginPath/move/line/curve/
rect/stroke иtext methods, восстанавливаетfinally. Для stroke записываются
actualcolorRGB/width/dash/pathbounds (лимит500), не productformat snapshot.
Проверяются strokes выбранногоredRGB204/68/34 на bounds каждого реального
несистемного bar/groupedBar сегмента; width/dash сравниваются сuser2/[3,2],
нормализованными независимым actualfontreference16/20 (zoomdiag неoracle).
System final datasets исключаются supportingorigin.isSystem; ожидается3×count
изсамостоятельногоfixture, data/shape invariants не изменены.

Fill oracle независимый: blue34/119/204 alpha40% на white даёт RGB167/201/235.
16 внутренних backingpixel samples каждого сегмента проверяют этот результат
послеwhite alpha compositing с tolerance2channels; допускаетсяtext/gridoverlay
в отдельных точках, но каждыйсегмент должениметь ожидаемый interior pixel.
Actualcustomfill observerне используетbasebackgroundColorкакexpected.
Source проходитровнотакойжеguard ДОCopy: invalidsource paint не productFAIL.

Fixture теперь explicit userColor черезpublic setDatasetOptioncolorvalue,
как sourceUI setter отмечает выбранныйцвет, иborderfromTable=false.
Это предотвращает signformat/defaultcell mode замещениепользовательскогоцвета;
knownexpected по-прежнему задан константами. Новыеobserver/sourceguards GUI
NOT_RUN; mapping/overlays/точностьbounds требуют первого isolatedsmoke.
Они не добавляютPASS копированиюдофактическогоnativePaste/save/restart.

## Custom paint smoke подтверждён — bar1 visible

`release-28554-copy-style-custom-paint-smoke-20261007.json`:1PASS,0unexpected,
0skipped,65.174s; per-case `copy-style-full-bar-1-1791378065311.json` statuspassed.
Sourceactual6сегментов (3ряда×2категории) прошли knownfill/borderstroke/glyph guards.
После native Copy/RepeatCopy/Paste получатель3реальныхсегмента сохранил выбранные
NEG/font ratios и paint; exact2OLE/model/mtime/disk иrestart/3segments PASS.
Data/тип/link/sourceSHA и sourceOLE защищены. Scope толькоbar1visible,
не полныйPASS28180. Title уточнён: sourcebar(3ряда×2категории), без двусмысленногобар2.

Следующий minimalremaining: bar1hidden,bar2visible,bar2hidden (3сценария);
потом3/4категорииbar/groupedBar/linevisible6, incompatible1 иmultiple1.
Hiddenbar source reference actualnegative segment20 присутствует: source3negative
сегмента−100, receiver3negative values−8/−10/−7; expectedfont20 иfinal24 независимы.
При missingglyphreference assertion не превращать в productfontFAIL без
source/renderer applicability проверки. HiddengroupedBar/line этими planned
visible6не аттестуются и остаются отдельным oracle domain.

## Возобновление08.10: hidden anchor и SDK fixture load

Предыдущий minimal3 `release-28554-copy-style-minimal-three-20261007.json`
(83308) остановилсяbeforeCopy: hidden font observer
и foreign SDKhost. Per-case bar2hidden1791379131622 source actual'-300 NEG'24px,
negative'-100'20px присутствуют; category'Источник1'13.3333px ошибочно принималась
за hiddenlegend'Источник1'16px. Source font не дефектен. Observer теперь выбирает
legend referenceтолькоеслиactuallegend.display=true; hidden используетnegative
segment20. No fallbackвымышленноголегендарногозначения.

Bar2visible1791379103553 послеsourceguard имел2hostOLE вместоодногосource.
Доcreate добавленstrict actual SDKisDocumentLoadComplete=true + filename +slide1
+OLE0/canonicalemptySHA guard; послеSave-sourcebeforeCopy ровноегоmodel;
передfinalSave ипослеrestart точныеfullmodels/SHA; reopenededitor exacttargetJSON.
Ни данные, ни поля моделей не исключаются: canonicalization только key order.
ЧтениеSDK не создаёт/удаляет/выбираетобъекты; GUI толькоосновнойагент.

Core/desktop unchangedeb5c5c51/8a987e15; MCPhealthPASS, frameworkindexcatchup
проверен. Existing categoryhostDocumentReady exact helper переиспользован
локально в owned spec, source callbacksSDKDYNAMIC_RUNTIME. Sourcefeedнеправился.
Первая следующаяпроверка — isolatedbar1hidden, затемbar2v/h. НоваяGUI NOT_RUN.

SocratiCode frameworkgreen2066,graph337/836,watcheractive; hostDocumentReady flow→read/canonicalModelIdentity подтверждён; SDK evaluate edges DYNAMIC_RUNTIME.

## 08.10: strict SDK guards всехcopy lanes

Multiple иincompatible получили тотжеvalidatedcategory hostguard, чтоfull:
initialSDKload=true/filename/slide1/OLE0/canonicalemptySHA; послеfixtureexact4
fullmodels; передfinalSave ипослеrestartexact4models+SHA. Incompatible повторное
открытиеeditor также exacttarget serializedJSON. Ничего измодели неигнорируется,
canonical sortingтолькопорядокключей; clipboard/negative/geometry oracles прежние.
Новые guards GUI NOT_RUN, fullbar1hidden версии не менялись. StartupstatusUI
блокируется отдельно; hostloadfail не продуктовый copyвердикт.

## 08.10 hiddenbar1 сSDKguards — подтверждённый PASS

`release-28554-copy-style-hidden-sdk-font-smoke-20261008.json`:1PASS,
0unexpected/0skipped/0flaky,82.195s; per-case
`copy-style-full-bar-1-1791426190935.json` statuspassed/errors0.
Sourceactual6сегментов, receiver/restored3, persisted2OLE; legendDisplayed=false
вsource/after/restartpaint. NativeCopy/RepeatCopy/Paste, actualglyphratio,
customfill/border, protecteddata/link/SHA/source, exactdisk/mtime иrestartPASS.
Scopebar1hidden. Bar2visible/hidden, growth6, multiple/incompatible ещёнеPASS.

StrictSDKload/file/slide/fullmodel guards исполнялись (подтверждены актуальным
кодом и завершённым нескippedtest). HelpercopyHostReady возвращаетvoid, поэтому
назначенные evidence.*HostReady отсутствуютвJSON, анеравныfalse. Это emissiongap:
при последующем разрешённомредактировании вернутьbounded scalar receipt
load/title/count/type/SHA безmodeldump. Guard assertions не ослаблять;
этотдиагностическийgap не меняет фактический PASS. Specпередbar2заморожен.

## 08.10: равное число категорий и applicability Line

`release-28554-copy-style-equal-two-20261008.json`: 2 PASS, 0 skipped,
0 unexpected, 0 flaky; 117.422 s. Per-case
`copy-style-full-bar-2-1791426669873.json` (visible) и
`copy-style-full-bar-2-1791426727217.json` (hidden): source 6 сегментов,
receiver/restored 6, persisted 2 OLE. Проверены native Copy/RepeatCopy/Paste,
actual glyph/font ratios и custom fill/border, защищённые данные/привязка/source,
exact disk model/mtime/restart. Это PASS только bar(2), visible/hidden;
growth bar/groupedBar/line(3/4), multiple и incompatible ещё NOT_RUN.

Line applicability проверена read-only на core eb5c5c51, desktop 8a987e15;
payload commit UNKNOWN. SocratiCode health PASS, core index complete (3437 chunks),
flow getDatasetPoint → LabelFormatService.getFormatted/getSignConstraint;
impact: areaChartDataService, lineChartControllerBase, compositeChartController,
compositeGroupedChartController. Graph подтверждает импорты форматирования,
легенды, hide-service и масштаба. Exact verification:
`LineChartDataService.getDatasetPoint` передаёт отдельное value и false;
`LabelFormatService.getFormatted(value, isSegment, ...)` выбирает false → final;
`LineChartControllerBase` явно задаёт final positive/negative align.
FALSE нельзя интерпретировать как «final отключён»: это второй параметр isSegment.

Следовательно source evidence поддерживает current final-negative 24 и
final-positive 22 для отдельных Line point labels. Ожидание агрегатной суммы
категории для Line не установлено. NEG/TOTAL — выбранные fixture postfix, а не
имена особых Line объектов. Независимый Wiki contract переносит применимое
оформление и сохраняет данные; конкретное соответствие UI-роли Line этим
настройкам требует native characterization. До неё точные raw point values и
actual paint являются supporting evidence, UI role — ORACLE_REQUIRED.
Исходный алгоритм не является единственным пользовательским oracle.

Source Bar guard выбранных 22/24 уже прошёл native прогоны. Line smoke следует
запустить с текущими assertions; при раннем FAIL сначала классифицировать
fixture/applicability/observer gap, не объявлять продуктовый дефект. Ошибочная
трактовка false → segment 18/20 отозвана до правки теста; spec не изменён.

## 08.10: native Line(3) applicability — PASS

`release-28554-copy-line-three-native-20261008.json`: 1 PASS, 0 skipped/
unexpected/flaky, 58.547 s; per-case
`copy-style-full-line-3-1791429676400.json` status passed, persisted 2 OLE.
Actual Line paint содержит отдельные `-8 NEG`, `-10 NEG`, `-7 NEG` с font
28.6638px Arial, положительные `15 TOTAL`, `8 TOTAL`, `5 TOTAL`, `2 TOTAL`,
`4 TOTAL` с font 26.2751px Arial. Actual legend `Ряд1` — 19.1092px Arial:
отношения соответствуют выбранным 24/16 и 22/16 (допуск текущего теста),
не абсолютному CSS размеру и не агрегатной сумме категории. Restored paint
сохраняет роли/отношения при небольшом изменении host масштаба.

Native Copy/RepeatCopy/Paste, данные/привязка/source, manual coordinates/new
point protection, custom fill/border, exact disk/mtime/restart прошли текущие
assertions. Наблюдение снимает неизвестность практической применимости final
22/24 к Line point labels на установленном payload; source boolean трактовка
подтверждена независимым native paint. Это PASS только Line(3) visible;
не доказательство всех числовых форматов или каждого postfix/UI режима.
Остальные growth пять cases, multiple и incompatible ещё не подтверждены.

## 08.10: growth6 подтверждён

Standalone Line3 PASS58.547s и
`release-28554-copy-growth-five-safe-restart-20261008.json`: 5 PASS,
0 skipped/unexpected/flaky,265.188s. Per-case suffixes:
bar3 `1791430295724`, bar4 `1791430350213`, groupedBar3 `1791430402934`,
groupedBar4 `1791430453891`, line4 `1791430504886`; все statuspassed/errors0,
persisted2. Bar/grouped actual/restored points9/12. Line не имеет bar rectangles:
points0 не отсутствие point labels; font/text и applicable common assertions
проверяются отдельно. Exact disk/restart пройден текущей версией.
Первый bar3 с PORT_OWNER_UNKNOWN не продуктовый FAIL; приведённые receipts —
последующий завершённый безопасный restart run. Multiple/incompatible пока OPEN.

## 08.10: incompatible initial document — предпосылка не выполнена

`copy-style-incompatible-1791430614336.pptx` независимо прочитан как ZIP:
1 slide XML, 0 oleObj tags, 0 embeddings. Factory создаёт новый PptxGenJS и
один addSlide. Initial SDK guard получил правильный filename, но 3 slides/
3 bar models вместо пустого слайда. Copy business ещё не выполнялся;
multiple NOT_RUN. Строгий guard сохранён, timeout не расширен.

ROOT UNKNOWN: различие диска и SDK само по себе не доказывает recovery,
старый hidden iframe либо ошибочную активную SDK ссылку. Manifest указывает
trace/error-context в test-results/r7-desktop-copy-style-inco-77078--native-cancel-save-restart-r7-desktop,
но на момент readonly review эти файлы уже отсутствуют (Test-Path false),
per-case failure screenshot не создан. Независимые UI thumbnails count,
visible frameEditor count и active document/RPC identity из saved DOM поэтому
NO_EVIDENCE. Нужна последующая диагностика launch/active frame до business
действий; никаких продуктовых FAIL по этому запуску не заявляется.

## 08.10: incompatible Doughnut hole observer исправлен

Host diagnostic initial blank guard прошёл. Первое source-hole наблюдение .6
вместо .2 было outer ring inner/outer, а не общей дыркой многокольцевого
Doughnut. До native Copy сценарий не дошёл; продуктовый FAIL не установлен.
SocratiCode health PASS/coregreen3462 graph1146/4215; symbols Doughnut option/
context/interactive point, flow option (динамический context edge). Exact UI
ChangeDoughnutInnerRadiusContextResolver вызывает именно текущий public setter
setOptionsProperty('cutout',value+'%',true,true). Interactive geometry берёт
outer first visible meta и inner last meta, подтверждая многокольцевую область.
sourceHole теперь независимо измеряет min finite arc inner/max finite arc outer
всех visible metas. Выбранные .2/.8 остаются строгими; default .6 не принят.
Это correction observer domain, API подготовки не изменён. Native ретест pending.

## 08.10: native multiple — PASS

`release-28554-copy-multiple-host-diagnostic-20261008.json`:1PASS55.965s,
0 skipped/unexpected/flaky; `copy-style-multiple-1791432744060.json` statuspassed.
Initial/after/restored4models. Initial/after IDs1_221/1_236/1_251/1_271;
restart IDs113/121/129/137 закономерно новые: oracle exactallfourmodels,
а не сохранение SDK ephemeral IDs. Код native select проверяет exactselectedIDs,
emptyclipboard/cancel сравнивает все четыре objects, источник/невыбранный
контроль послеpaste exactinitial; два получателя selectedlegendstyle и
protectedModel unchanged. Mtimeadvance, disk иrestart fullfourmodelsexactPASS.
Отдельные empty/cancel flags вJSON не записаны; подтверждение — завершённый
нескippedcase и текущие assertions, никаких вымышленных metadata flags.
Incompatible остаётся OPEN до завершённого ретеста.

## 08.10: incompatible post-Paste observer открыл контрольный BAR

Overall-hole .2/.8 guards прошли; initial/after protected Line type также прошёл.
Ошибка «Тип line изменился» возникла после openExistingChart: generic driver
reverse(spTree).find(nonlegendOLE) сбрасывает selection и открывает последний
BAR контроль, игнорируя выбранный targetID. Host failure содержит правильные
четыре types doughnut/doughnut/line/bar. Продуктовый type-change не доказан.
Own spec теперь после Paste/restart открывает конкретный Line native doubleclick
по ранее проверенным native hit/SDKinverse coords; poll exactLine fullmodel.
Restart сохраняет exact4models, но использует новые текущиеSDK IDs для выбора;
ephemeral IDs не считаются пользовательскими данными. Ретест native pending.

## 08.10: incompatible geometry observer — нормализация plot

Оба native Paste и source-hole .2/.8 прошли; target type/data/noarcs сохранены.
Raw Line plot20: left58.2623/right898.0718/top61.9818/bottom371.9192;
plot80: left58.2496/right897.0793/top61.9743/bottom371.9291.
При отличии responsive layout raw endpoints изменяются вместе с plot bounds,
но normalized coordinates обоих exact(0,.5),(1,0). Pixel equality across editor
opens не пользовательский контракт. Oracle теперь позиции относительно plot:
(x-left)/(right-left),(y-top)/(bottom-top), floating precision6decimaldigits;
положительные bounds/radius, noarc topology и exactprotectedoptions/data
сохранены. Radius абсолютные CSSpixels не сравниваются между масштабами:
выбранные rawradius options защищены model oracle. Raw geometry/canvas dimensions
и restored geometry остаются evidence. Retest pending; cutout20/80 не ослаблен.

## 08.10: incompatible final PASS и вердикт28180

`release-28554-copy-incompatible-normalized-line-20261008.json`:1PASS58.440s,
0 skipped/unexpected/flaky; `copy-style-incompatible-1791434106225.json` passed,
restored4models. Sourcehole .2/.8 strict; canvas934→933 при одинаковойвысоте,
relativepoints(0,.5),(1,0), noarcs. Native Copy/Paste/cancel/clipboardreplacement,
source/control/protectedLine, exactdisk/mtime/restartPASS. Все12 currentcases
(4shrink/equal+6growth+2multiple/incompatible) подтверждены; task28180 verdict
PASS в representative Wiki/R7 scope. Общиеledger/status обновляетосновнойагент.
