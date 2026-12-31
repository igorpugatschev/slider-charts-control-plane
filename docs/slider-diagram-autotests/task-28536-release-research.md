# 28536 — частичное оформление текста метки

Р‑7; контракт карточки 28536 и сообщения 1030114/1031406: двойной клик,
выделение одного/нескольких символов, немедленное изменение шрифта/цвета
только выделения, скрытие меню при снятии выделения, текущие параметры при
повторном выделении, смешанные параметры при выделении всей метки. Объём:
segment labels столбчатых/line/composite/area/bubble/doughnut/radar и таблица.

## Evidence и границы

Core eb5c5c517bc8caa65647275c3a285a94d1a2ff02, desktop 8a987e158eb777218bfce7378eb870ccef9abe88;
payload → source commit UNKNOWN. MCP core green 3437 chunks, incremental
complete, graph 1143/4201, watcher active (07.10). Исследование основного агента:
applyStyleToSelection/templatesUtils639 → protected range → extract/wrap/inline
→ notify; impact 46 файлов. LabelTextSelectionContextMenu 15 imports;
consumers EditLabelTemplateOption и TableChart.svelte. Полиморфные adapter
callbacks DYNAMIC_RUNTIME. Exact verification: EditLabelTemplateOption,
LabelTemplateInput, TableChart editCell, SelectionFontBoldnessOption,
ToggleFontBoldnessHotkeyOption, templates/parts типы.

Input: native двойной клик → contenteditable → native Home/Shift+Arrow
→ selectionchange → LabelTextSelectionContextMenu → native font/color action
→ inline span/templates.parts → завершение редактирования → label/cell model
→ OLE → native Ctrl+S → restart. Меню маркируется
`.label_text_selection_menu`; bar input `.label_input`, table `.cell-text`.
DOM Range допускается только для чтения geometry, не создания выделения.
Штатное завершение в тесте — native Escape: templatesUtils.onGlobalKeyUp529
вызывает close() с default cancelled=false, то есть commit, не отмену.
Нельзя приписывать этому жесту Cancel без проверки обработчика. Для таблицы
защищается raw value.v и полный сосед; форматирование редактируемой ячейки
может законно изменить её ct/metadata.

## Модель и независимый oracle

Текст fixture АБВГ; выбранный префикс А либо АБ. Font weight/color выбранного
префикса меняется, остальные символы и соседняя метка/ячейка сохраняют стиль,
данные 13/27 или текстовое значение остаются прежними. Expected определяется
явными символами, реальным выбранным цветом палитры и семантикой font weight,
а не копией applyStyleToSelection. Сохранение проверяется после restart.

| Техника | Случаи |
| --- | --- |
| Классы | bar label / table cell; пустое / частичное / полное выделение |
| Домен | тип × 1/2 символа × font/color × edit/commit/restart |
| Границы | 0/1/2/4 символа; начало и остаток текста; последний символ остаётся прежним |
| Позитивные | изменение выбранного текста; текущий стиль при повторном выборе; persistence |
| Негативные | снятие выделения скрывает меню; сосед/данные не меняются |

Первый isolated тест охватывает только bar/table и префиксы1/2. Family/size,
выделение середины/конца, защищённое числовое значение, многострочный текст,
все заявленные chart types и undo остаются NOT_RUN. Partial PASS не закрывает
всю задачу. Доступность GUI seam ещё должна быть проверена реальным прогоном.

## Первые наблюдения и следующий seam

Реальный первый прогон: bar1/2 не открыл label input; table1/2 input открыт,
но keyboard выделение А/АБ получило всю строку АБВГ. Это ещё не общий FAIL.
Bar native seam исправлен: закрыть data editor, отправить реальный mousemove
перед click1/click2. Datalabel plugin хранит _hovered по mousemove; click его
не вычисляет заново. Для таблицы добавлен независимый native drag по glyph
bounds (DOM Range используется только для измерения). Expected А/АБ сохранён.
Source TableChart передаёт строковый cellData.value как valueParts;
templatesUtils195/203 строит protected data-range-id для value, а adjustSelection
расширяет выбор до protected range. Если native mouse повторяет весь строковый
value, это кандидат нарушения контракта произвольного фрагмента таблицы;
нужны runtime outerHTML, native selection и повтор, а не source-only FAIL.

Диагностика двух повторных timeout 07.10: перед native edit/selection тест
включает CDP Debugger и ограниченные event captures scriptParsed/paused.
При timeout Input/Runtime отправляет Debugger.pause, сохраняет только причину
и function/url/line/column до 20 кадров; locals, scopeChain, remote objects
не сохраняются. URL очищается от query/hash. Затем resume и независимый
Runtime `1===1` отличают восстановившуюся page от недоступного CDP; результат
сам по себе не доказывает product defect. Для bar записываются native target,
canvas bounds, presence/index hover и количество label_input после реального
mousemove. Выделение DOM и вызовы внутренних handlers не добавлены.
Debugger resume/disable и остановка captures выполняются при cleanup;
диагностические команды ограничены 5 секундами ожидания. Новый GUI прогон
нужен для stack evidence; повтор прежних timeout ещё не является вердиктом.

## Native меню и отдельный Ctrl+B 07.10

Карточка требует изменения **в контекстном меню**; Ctrl+B отдельно не указан.
Последний bar artifact `partial-label-bar-1-1791363280123.json`: native selectionА
подтверждена, inline spanА получил bold, но весь input.basefont также стал bold,
поэтому остальные БВГ изменили weight400→700. Это нарушение инварианта остатка
в hotkey опыте, но обязательный menu flow пока не проверен этим опытом.

SocratiCode symbols подтвердил ToggleFontBoldnessHotkeyOption4symbols;
flow SelectionFontBoldnessOption найден, без outgoing edges — динамическая
Svelte/global-event связь DYNAMIC_RUNTIME. Exact source:
HotKeyOptionBase.document keydown не останавливает распространение;
ToggleFontBoldnessHotkeyOption ловит Ctrl+B; templatesUtils.onKeyDown223
preventDefault предотвращает browser default, но не других document handlers.
SelectionFontBoldnessOption использует partial setFont; SelectFontPropOptionBase
вызывает slider.fontStyleChange, а EditLabelTemplateOption73 перечитывает base
font. Возможное сочетание generic/selection listeners — source hypothesis,
не доказанная причина installed payload.

Spec теперь по умолчанию выполняет trusted native dropdown начертания внутри
label_text_selection_menu → видимый точный пункт «Полужирный». Выбранный префикс,
остаток, сосед и persistence oracle не изменены. Предыдущий путь сохранён только
как явный `SLIDER_PARTIAL_BOLD_ACTION=hotkey`; default=menu. Никакой DOM click,
Selection write или applyStyleToSelection из теста не добавлены.

Последний table artifact `partial-label-table-1-1791363305175.json`: Input timeout30s,
Runtime timeout30s, Debugger enabled, но paused frames пусты; pause/resume/probe
дали deadline. Стек и CPU loop не подтверждены. Это page/CDP responsiveness gap,
который требует отдельного runtime расследования; недоступный screenshot не
выдаётся за доказательство rendered table defect.

## Table literal и raw value — разные test domains

Точная карточка говорит о «произвольном фрагменте текста», message1030114 —
«для текста в ячейках таблицы», но не определяет работу с атомарным protected
value части template. Старый raw value.v='АБВГ' попадал в valueParts и
protected anchor; допустимость частичного оформления именно этого anchor
остаётся ORACLE_REQUIRED. Повторный freeze сам по себе не меняет этот oracle.

Default table fixture теперь использует raw числа11/22 и public
customFormat.label.templates=[{before:'АБВГ'/'СОСЕД',after:'',hideValue:true}].
Schema LabelFormatService72/TableChartCellFormat.label допускает templates;
TableChartService413 читает их, а richLabelTextUtils.getTemplateParts66
возвращает literal before и не создаёт value part при hideValue=true.
SocratiCode symbol/flow getTemplateParts подтверждён; outgoing edges не
обнаружены, Svelte/adapter consumers DYNAMIC_RUNTIME/exact verified.
Это самостоятельный editable literal text domain обязательного меню, с
независимыми expected А/АБ и неизменными raw числами11/22/соседом.

Старый raw-value путь сохранён явным SLIDER_PARTIAL_TABLE_TEXT=raw;
default=literal. Его новые failures маркируются RAW_VALUE_PARTIAL_ORACLE_REQUIRED,
без подавления assertions или объявления product bug. Ранее сохранённые
raw freeze artifacts не удалены. Полное покрытие всех типов меток и отдельный
oracle protected raw value остаются открытыми; literal PASS не заменяет их.
## Native палитра после частичного начертания, 07.10

`release-28554-partial-literal-menu-20261007.json`: оба bar/table literal
count=1 дошли до изменения цвета; selected bold и remainder invariants PASS.
`partial-label-bar-1-1791364148073.json` подтверждает selection=А и отдельный
bold span; table `partial-label-table-1-1791364173804.json` — тот же этап.
Остановка «Пункт Цвет отсутствует» — неверный locator теста, не product verdict.

Core eb5c5c51, health OK и current complete index; SocratiCode symbols
LabelTextSelectionContextMenu/options подтверждены. Exact source:
labelTextSelectionContextMenu.ts75 создаёт ChangeFillStyleOptionSvelte;
SelectFillOption.svelte открывает FillColorSelect посредством DropdownButton,
который рисует select_readonly_input, без menu-option_name. Далее
DropdownColorSelect/DropdownSelect открывают список цветовых вариантов.
Semantic retrieval предыдущего research недоступен по timeout; здесь exact
verification найденных компонентов, Svelte consumers DYNAMIC_RUNTIME.

Тест теперь native кликами открывает Цвет → swatch dropdown → цветовой вариант.
Каждый этап ждёт viewport/hit-test и стабильного layout; expected RGB получен
из выбранного видимого swatch независимо от applyStyleToSelection. Перед
палитрой подтверждается тот же А/АБ; при потере выделения используются только
нативные клавиши/drag существующего selectPrefix. Финальные проверки prefix,
remainder, neighbor и persistence сохранены. Table literal защищает raw11/22;
raw protected value и Ctrl+B остаются отдельными oracle domains.

Подготовлены bar/table × count1/2. GUI после правки NOT_RUN; прежние два
locator failure не подтверждают баг изменения цвета и не закрывают 28536.

## Выход из палитры и снятие выделения, 07.10

Прогон11418: четыре bar/table ×1/2 прошли bold/color prefix и remainder,
затем остановились на waitMenu(false). Bar2 artifact1791364652101 содержит
selection='', но screenshot действительно показывает частичное меню и палитру
(не только сохранённый hidden DOM). Поэтому ошибка не классифицирована как
width-only false positive и не объявлена product defect: ArrowRight после
native palette action не доказал возвращение фокуса прежнему input.

Теперь выполняется настоящий одиночный click по видимому glyph прежнего
input: Range используется только для чтения геометрии, hit обязан принадлежать
input; focus/Selection write отсутствуют. Затем selection='' строго проверяется,
и только после этого ожидается исчезновение effective visible partial menu.
waitMenu учитывает hidden/display/visibility/zero opacity всех ancestors и
viewport; реально видимое полупрозрачное меню продолжает считаться открытым.
Новые failure diagnostics включают activeElement и actual partial menu styles.
Dropdown.svelte49/61/67 подтверждает native pointerdown outer-close и retained
DOM hidden={!expanded}; исчезновение partial menu остаётся runtime oracle.
Повторное выделение А/АБ, mixed whole-text menu, protected values и restart
сохранены. Новый GUI NOT_RUN; итоговый verdict28536 остаётся открытым.

## Native whole selection и Table menu candidate

`release-28554-partial-native-caret-20261007.json`: bar1/2 иTable2 прошли
native collapse/menuhide/reselectbold, но Ctrl+A оставил прежний А/АБ.
Whole selection теперь выполняется native mousePrefix4; весь АБВГ и mixed
начертание проверяются строго. DOM Selection write отсутствует; activeElement
до выделения и actual полный текст сохраняются.
Table1 artifact1791365581311: selection пустое, partial menu осталось visible;
это отдельный candidate, не width-only false positive. Native caret click
теперь обязан вернуть focus исходному input; после source isInteracting250ms
выполняется ArrowRight, затем строгие empty selection и visible-menuhide.
Если visible menu останется, assertion продолжает падать. Новая версия NOT_RUN.

## Source research responsiveness candidate при whole native drag

bar1 artifact1791368357136: native focus прежнего editable input подтверждён,
wholeSelectionBefore=А; Input.dispatchMouseEvent timeout30s, последующие Runtime/
screenshot/probe недоступны, debugger frames пусты. Exact event phase UNKNOWN.
Независимый basis карточки — оформление произвольного фрагмента и mixed-state
при полном выделении; зависание при штатном выделении недопустимо независимо
от устройства внутреннего алгоритма. Пока root и endpoint hit не установлены.

SocratiCode core eb5c5c51 statusgreen3437chunks/watcheractive/graph1143files4201edges;
symbols templatesUtils74, flows adjustSelection/applyStyleToSelection,
impact46files2hops. Exact: document.selectionchange→adjustSelection411;
при changed normalization вызов setBaseAndExtent может породить новый event;
notifySelectionChange706 планирует callback setTimeout0. applyStyle639 ранее
заменяет fragment на styled span и восстанавливает Range, что также порождает
selection events. Эти связи дают hypothesis reentrancy, не доказанный root.
DOM collectInnerNodes915 имеет finite stack обход; явный бесконечный цикл не найден.

Literal hideValue fixture и прошлые diagnostics protectedRanges=[] не позволяют
приписать freeze protected raw anchor. Menu consumer TableChart365 пропускает
callback во время isInteracting250ms, без собственной повторной постановки;
в emptySelection callback также проверяет activeElement. Это отдельная
hypothesis lingering menu; native focus+keyup послеgrace сохраняет strict oracle.
Для следующего isolated replay нужны pre-drag endpoint hit/inputHTML и запись
phase before/after каждого native mouse event вне Runtime, чтобы failure не
уничтожил свидетельство. Native keyboard Home→ShiftEnd допустим как явный
control, не замена hanging drag и не основание объявить его PASS.

## Whole drag повтор4/4 и диагностическая версия

Прогон91613 завершён: bar/table×prefix1/2 все четыре перестали отвечать на
Input.dispatchMouseEvent при последующем whole4 drag; prefix bold/color ранее
прошли. Это воспроизводимый responsiveness candidate, root и exacteventphase
UNKNOWN. Отсутствующий debugger stack не опровергает наблюдаемое зависание.
Trace bar1 *94395*/trace.zip: screencast frames0, собственные CDPmouse действия
не записаны; NO_SCREENSHOT до зависания в том старом trace.

Новая версия перед whole сохраняет ограниченный screenshot собственных fixtures;
first/last glyph endpoints обязаны попадать в прежний visible input.
Node evidence сохраняет coordinates, bounded inputHTML и before/after phases
press/move1..5/release до await CDP, поэтому timeout не стирает точный этап.
Default SLIDER_PARTIAL_WHOLE_SELECTION=drag не изменён. Explicit keyboard control:
`$env:SLIDER_PARTIAL_WHOLE_SELECTION='keyboard'` выполняет native CtrlHome→CtrlShiftEnd;
strict whole АБВГ/mixed menu остаётся. Control не объявляет hanging drag PASS.
Запуск только основной последовательной GUI lane тем же partial spec; удалить
переменную после isolated control. Ни Selection write, ни internalhandler нет.

Final save усилен: ровно1OLE, mtimeadvance и exact host models на диске;
после restart exact model load barrier, затем прежние glyph/protected checks.
Новые drag/control/durable guards GUI NOT_RUN. Причинный product verdict требует
pre-drag endpoint evidence; source reentrancy остаётся hypothesis, не expected.

## Явный keyboard control, 07.10

`release-28554-partial-whole-keyboard-control-20261007.json`, per-case
`partial-label-bar-1-1791369629699.json`: keyboard whole АБВГ/mixed menu,
empty/reselect, exact1OLE/model/mtime и protected restart прошли substantive
checks. Итоговый test FAIL только exact computedCSS font-size string:
13.3333px перед save против13.3329px после restart (0.0004px). Это не
самостоятельный font-size defect; source выбранный10pt invariant сохранён.
Новая проверка сравнивает численно с допуском0.001CSSpx; все остальные
glyph fields exact. Corrected GUI NOT_RUN, control не объявлен полностью PASS.
Drag move2 responsiveness FAIL сохраняется независимо от keyboard control.

## Проверенный corrected keyboard control

`release-28554-partial-keyboard-precision-corrected-20261007.json`:
1PASS,0unexpected,0skipped,57.393s (66845). Явный keyboard mode подтвердил
whole/mixed menu, prefix/remainder/protected values, exact model/1OLE/mtime
и restart с computedCSS precision0.001px. Это отдельная characterization
клавиатурного пути; whole mouse drag FAIL/BUG-R7-TEXT-001 сохраняется.
Диск/restart теперь подтверждены для этого bar1 keyboard control, а не
недостигнутого hanging mouse пути/всех renderer domains.
