# TEXT-HEIGHT-001 — многострочная метка и высота редактора

Основная задача: 28554. Статус: **FAIL — отдельно воспроизведено вручную native GUI**.
[Баг-репорт с шагами и evidence](BUG-TEXT-HEIGHT-001-multiline-label-editor-height.md).
Исторические NOT_REPRODUCED/TESTABILITY_GAP ниже относятся к прежним попыткам
автоматизации и не отменяют последующий ручной результат.
Разработчик сообщил: вторая строка на 2 pt меньше первой, высота редактора
меньше текста диаграммы; после выравнивания размеров различие остаётся.
Контекст обновлён: сообщение1043494 Никиты Мартюшова, чат39184,
14.10.2026 16:02; скриншот fileId95610. Точный subtype диаграммы и абсолютные
размеры шрифта UNKNOWN; видна сегментная метка столбца с четырьмя строками.
Подготовлены пять TEXT сценариев; полная GUIqualification не пройдена.
Uniform достиг fresh20, но повторное открытие редактора нестабильно;
смешанные сценарии не дали полного результата проверки высоты. Пользователь разрешил продолжить после предупреждения
регистрации; оно не считается блокировкой либо причиной наблюдений (UNKNOWN).

## Версии и исследование

Core: `36c00b5c63e02a6f6a188bb069a2471e722a4423`; desktop:
`2855c8374574c6d5cff44056a25d521ee457d851`. Установлен Windows Р‑7 пакет
12.0.0-rc.1 из сообщения 1043444; соответствие payload→commit UNKNOWN.
Исследование выполнялось через skills codebase-exploration и qa-test-design.

SocratiCode health: Docker/Qdrant/native Ollama GREEN; core status GREEN,
3703 chunks, watcher активен, граф 1184 файла/4357 рёбер. Контекстный поиск
multiline/editor/font-size нашёл прошлые проверки 28536, но не постановку
нового замечания. Linked source search вывел richLabelTextUtils, затем
LabelTemplateInput. symbols(TextEditor) дал NO_SYMBOL; поиск конкретного
компонента уточнил настоящий маршрут. symbols/flow выполнены для makeEditable,
EditLabelTemplateOption.action и buildRichTextLines. graph_query редактора
подтвердил импорт из editLabelTemplateOption и зависимость от templatesUtils.
impact richLabelTextUtils, depth2: 73 потенциальных файла; impact Svelte-компонента
вернул 0 вопреки подтверждённому импорту: ограничение графа, не отсутствие связей.
Динамические Svelte events и context.labelTemplates — DYNAMIC_RUNTIME.
Точечное чтение после поиска подтвердило приведённые ниже пути и строки.

## Узлы, рёбра и алгоритм

1. `src/menus/options/label/editLabelTemplateOption.ts:38–113`: action получает
   valueParts/templates/baseFont, создаёт LabelTemplateInput; lineHeight по
   умолчанию 1.2. slider.fontStyleChange обновляет prop font. Close сохраняет
   getTemplates через context.labelTemplates, уничтожает редактор и подписку.
2. `src/views/svelte/menu/LabelTemplateInput.svelte:32–46,96–136` вызывает
   makeEditable. CSS font берётся из fontToStyle, height initial, padding 5 px,
   overflow hidden; adjustPosition использует текущий DOM bbox и clamp центра.
   Он меняет положение, не вычисляет высоту по canvas.
3. `src/utils/templatesUtils.ts:55–96,195–215,495–535`: templates→HTML spans,
   newline→br, native contenteditable. Enter разрешает перенос вне защищённого
   значения. Клик вне редактора/меню сохраняет. Escape также close(false),
   поэтому **не использовать Escape как oracle отмены**.
4. `templatesUtils.ts:639–683,963–1025`: выделение извлекается, старые override
   font-size удаляются, новый span получает px размер. getTemplates:130–192
   восстанавливает текст/parts и нормализует шаблон. Части LabelTemplatePart
   хранят family/size/weight/style, собственного lineHeight нет
   (`services/label/labelFormatService.ts:48–66`).
5. `src/utils/fontUtils.ts:62–81`: CSS shorthand переводит абсолютный lineHeight
   в относительный при height>=font.size. Inline span меняет size, наследует
   line-height. `SelectFontSize.svelte:8–43`: desktop меню показывает pt,
   затем ptToPx; **20 pt не равно 20 CSS px**.
6. Canvas: `src/utils/richLabelTextUtils.ts:195–235,431–490,539–549` разбивает
   строки/сегменты, использует собственный toFont для каждого размера;
   line.height=max(ascent+descent, max segment.lineHeight), метрики 0.8/0.2
   font.size плюс leading. DOM и canvas используют разные layout-механизмы.
   Точная причина сообщения разработчика пока не установлена.

Общие потребители rich layout: datalabels/label.ts, customannotations/helpers.canvas.js,
richScaleLabelUtils, TableCell/tableChartLayout. Это область регрессии,
не доказательство одинакового дефекта всех типов. Существующие product unit:
richLabelTextUtils.test.ts (смешанные размеры, пустые строки, wrap),
richScaleLabelUtils.test.ts. Они здесь не запускались. FW основа native действий:
tests/r7-desktop/partial-label-text-release.spec.ts, сценарии bar/table 28536.

## Независимые oracles и тест-дизайн

Внешние bbox редактора и диаграммы **не обязаны быть равны**: padding, ведущие
интервалы, DPR и масштаб различаются. FAIL допустим при обрезании текста,
потере строки/стиля или зависимости конечной uniform-разметки от истории.
Измерять видимость каждой непустой строки DOM Range внутри client box с учётом
padding/scroll; scrollHeight<=clientHeight с бюджетом округления 1 CSS px.
Записывать computed fonts, DPR, canvas/CSS scale и bitmap, focus, текст,
templates до/после, screenshot. Canvas bbox — supporting diagnostic.
Метаморфный oracle: 20/18→20/20 должен давать то же содержимое, computed sizes
и высоту редактора, что свежий 20/20 при одинаковых семье/масштабе/числе строк.
Допуск высоты 1 CSS px только на округление; не менять его по actual.

| Строка | Данные и переход | Ожидается | Техника / слой |
|---|---|---|---|
| H01 | 2 строки, обе 20 pt | обе полностью видимы; fresh control | позитивная, эквивалентность / E2E |
| H02 | 2 строки 20/18 pt | весь текст видим, реальные размеры различаются на 2 pt | доменная, позитивная / E2E |
| H03 | H02 → обе 20 pt | эквивалент H01; повторное открытие сохраняет | переходы, метаморфная / E2E |
| H04 | 2 строки 18/20 pt | отсутствие зависимости от порядка большой строки | эквивалентность, доменная / E2E |
| H05 | 3 строки 20/18/20 pt | третья строка не обрезана; унификация стабильна | граница 2→3 / E2E |
| H06 | пустое выделение → попытка оформления | соседний текст не изменился | негативная / E2E |
| H07 | save/reopen H03 | текст, размеры и переносы сохранены | durability / E2E |

Границы дополнительно: 1/2/3 строки, разница размера 0/1/2 pt, последняя пустая
строка как отдельный диагностический вариант (trimEnd может нормализовать её;
без принятого контракта это ORACLE_REQUIRED, не обязательный FAIL).
Негативная проверка не вводит недопустимые размеры, поскольку тестируем layout,
а валидация размера — отдельная функция. Перечисленные сценарии не доказывают
все шрифты, table/axis/annotation, zoom и embed. Приоритет P1: потеря видимого
текста; P2: история влияет на одинаковое конечное состояние.

## Ручной сценарий без файлов

1. В Р‑7 создать пустую презентацию и столбчатую диаграмму. Таблица:
   заголовки К1/К2, один ряд «Ряд», значения 13/27. Включить метки значений.
2. Двойным кликом открыть первую метку. Не менять защищённое числовое значение:
   добавить перед ним текст «Первая строка 123», Enter вне защищённого значения,
   затем «Вторая строка 456». Для чистого сравнения сохранить одинаковую
   структуру текста и положение числового значения во всех вариантах.
3. Выделить весь текст, выбрать Arial и 20 в меню размера (это pt). Кликнуть
   вне редактора, снова открыть. Зафиксировать обе строки и края редактора.
4. Выделить только вторую строку, выбрать 18. Убедиться, что меню применило
   размер только к выделению; кликнуть вне, снова открыть и проверить весь текст.
5. Выделить обе строки и выбрать 20. Повторить закрытие/открытие. Сравнить
   видимость и конечную геометрию со свежей меткой с тем же текстом/Arial20.
6. Повторить порядок 18/20, затем вариант с третьей строкой «Третья строка 789».
7. Сохранить диаграмму и презентацию, закрыть и открыть файл, проверить текст
   и оформление. Ошибку открытия редактора/выделения отличать от clipping.

## Реализация и дальнейшие шаги

Root согласовал новый native FW spec с fixture только до baseline; текст,
выделение и размеры меняются trusted UI. DOM Range только измеряет, не задаёт
selection. Нельзя инъецировать ожидаемый результат в model и считать это E2E.
Сначала uniform/mixed/unify/reverse, затем 3 строки и persistence. Root выполнит последовательно в единственной GUI lane. До этого runtime NOT_RUN, вердикт
продукта отсутствует. Уточнить тип исходной метки при получении runtime evidence.


Реализован `tests/r7-desktop/multiline-label-editor-height-release.spec.ts`:
4 независимых варианта H01–H05, общие reopen/save/reopen H07. Стартовый plain
template — fixture; многострочный текст вводится native Input.insertText,
выделение keyboard, размеры через штатное меню. Семья шрифта остаётся исходной,
общей для fresh/target, её computed значение доступно в HTML evidence.
H06 пока только дизайн. Source-layout и native seam не заменяют runtime gate.
Карточки: K-COPELAND-BOUNDARY-TRIPLE, K-COPELAND-EQUIVALENCE-VALID-INVALID,
K-COPELAND-STATE-INVALID, K-KANER-METAMORPHIC-RELATION,
K-KANER-ORACLE-INDEPENDENT, K-KANER-REPRODUCIBLE-DEFECT.
Unit `tests/unit/multiline-label-evaluate-syntax.spec.ts` компилирует фактические
evaluate templates без DOM/продукта: 1 PASS после окончательного уточнения guards и getContext.
`npx tsc --noEmit`, точечный ESLint и `git diff --check` — PASS.
Runtime NOT_RUN. Команды:
`npx playwright test tests/unit/multiline-label-evaluate-syntax.spec.ts --reporter=line`;
последовательный runtime:
`npx playwright test tests/r7-desktop/multiline-label-editor-height-release.spec.ts --workers=1 --reporter=line`.

Координаты fail-closed: допускаются только iframe без CSS transforms/границ и
масштаба, отличного от 1. DOM geometry измеряется в CSS px; DPR записывается,
canvas raw pixels не смешиваются с DOM. Семантическая размерность строк
проверяется для каждой буквы по группам центров read-only glyph rects.
Если группировка не соответствует числу строк — проверить evidence перед
product verdict (layout measurement не заменяет ручную оценку текста).
После меню фокус возвращается trusted click, без DOM focus/selection writes.
Menu SelectionFontSizeOption→setFontProp dispatch slider.fontStyleChange,
а templatesUtils.applyStyleToSelection восстанавливает Range, но явного
input.focus не делает. Поэтому сохранение focus меню не является oracle.
Сегмент выбирается по Label.getContext().dataIndex/datasetIndex
(`chartjs-plugin-datalabels/src/label.ts:162`), а не отсутствующему $context.


Дополнительный guard документа: до создания диаграммы native
AscDesktopEditor.LocalFileGetSourcePath (top/host) обязан указывать на fixture
после canonical Windows/file URI normalization; SDK обязан иметь 1 слайд и 0 OLE.
После create, до настройки меток: тот же путь, 1 слайд и **0 OLE**;
новая диаграмма существует в editor, но ещё не committed. Проверяются editor
model.id, chartType=bar и непустые datasets. Ровно 1 OLE ожидается после SaveChart.
Title отдельно не считается доказательством привязки. Нарушение —
TEST_PRECONDITION; чужие/recovered объекты не удаляются. Blank factory не менялась.


## Пробел покрытия исходного замечания — обязательный к сохранению

Разработчик сообщил о меньшей высоте многострочного **содержимого редактора
относительно текста диаграммы**, а не обязательно об обрезании glyphs внутри
редактора. Это принятое WYSIWYG-намерение; точный допустимый разброс геометрии
между двумя layout engine пока **ORACLE_REQUIRED**. Четыре подготовленных
сценария могут пройти при полностью видимом DOM-тексте, но более плотном
межстрочном интервале относительно canvas. Поэтому их PASS **не закрывает
TEXT-HEIGHT-001** и не опровергает сообщение разработчика.

План следующего read-only evidence после освобождения исполняемого spec:

- До native открытия и после commit получить actual segment Label.getModel()
  (не заново вычислять алгоритм), его lines, richTextLines[{width,height,
  ascent,descent,segments.font}], size, font.lineHeight, rotation, getHitbox.
  Exact source: datalabels/src/label.ts:113,121,336,363–369 хранит модель и
  суммирует richTextLines.height. Это supporting evidence, не ожидаемый результат.
- Записать canvas bitmap width/height, chart.width/height, DOM canvas rect,
  DPR и CSS scale. Перевод chart coordinates→CSS: scaleX=rect.width/chart.width,
  scaleY=rect.height/chart.height. Не делить повторно на DPR, если Chart.js
  координаты уже логические; bitmap/chart ratio записать отдельно.
- Для DOM получить Range rect каждой строки без изменения selection, computed
  font-size/line-height, baseline surrogate, содержимое и внутренние границы.
  Сравнить нормализованные **text block heights/line spacing**, исключив
  padding/editor outline и label background/padding/hitbox. Базовый height
  модели, canvas ink и DOM Range различаются семантически; сохранять все три,
  не подменять один другим и не применять равенство внешних коробок.
- Снимки before-open/chart и editor для одинакового текста/семьи/стиля/масштаба,
  mixed20/18 и uniform после истории. Если расхождение визуально есть при
  соблюдении visibility, классифицировать WYSIWYG_OBSERVATION_ORACLE_REQUIRED
  до независимой проверки raster и принятия допуска, не автоматический PASS.

Независимый raster-план: на снимках native GUI выделить одинаковые строки,
исключить рамки/фон/selection/курсор и значение соседней метки; по контрасту
текста и фона выделить компоненты ink, сопоставить строки по тексту и замерить
верх/низ ink и расстояния между строками. Сначала контроль одного размера и
одинакового DPR/zoom, затем mixed и unify. Измерение не вызывает renderer или
text metrics продукта. Для несхожих antialiasing субпикселей не требовать
попиксельного равенства; заранее определить после контрольной калибровки
бюджет ошибки сегментации (сейчас UNKNOWN), проверить его повтором и показать
оверлей/кропы человеку. Без валидированной сегментации — TESTABILITY_GAP.
Этот raster-план ещё не реализован и не выполнен.


Исправление precondition после первого запуска root: uniform остановился до
бизнес-проверки, поскольку afterCreate ожидал host OLE1. Реальное создание
редактора не commit, до SaveChart host OLE0 штатно. Это ошибка ожидания теста,
не дефект продукта. До исходного guard blank прошёл. Добавлены диагностики
actual label canvas после fresh/mixed/unified commit, нормализация model.size
к CSS через rect/chart ratio, richTextLines/font metrics и отдельные screenshot
диаграммы. Это supporting evidence; новое равенство DOM/canvas не утверждается.


## Обновлённый первичный контекст 1043494

QA, 14.10.2026 16:02, чат39184, сообщение1043494 основной28554.
Вложение image(8).png, fileId95610, локальный readonly snapshot:
`C:/home/qa/Downloads/image (8).png`, 314×261,
SHA256 `964FD33DC70395BD693B072BEEB70E59ECC5E1F9C1626E2530B4391A1644FF9B`.
Signed URL и учетные данные не сохранялись. Скриншот просмотрен лично агентом.

Наблюдения: оранжевый столбец/участок; в редакторе строки `296`, `eg`, `wegi`,
`gi`; checkbox «Показывать подложку метки» отмечен. Размеры и семья шрифта
не читаются. Предположение: 296 — защищённое числовое значение, а соседний
серый/оранжевый/голубой столбец похож на stacked bar. Это inference, не точное
подтверждение типа/модели исходной диаграммы.

Добавлен пятый targeted proxy `report-four-lines20-18-20-20`: bar segment296,
защищённый numeric value, template.after=`\neg\nwegi\ngi`, подложка включена.
Шрифты 20/18/20/20 — **явные тестовые proxy**, actual размеры UNKNOWN.
Fixture текста/свойства только до baseline; оформление native, защищённый
числовой участок выделяется штатно. Это E2E изменения оформления с integration
fixture текста, а не pure native создание исходного developer текста.
Другие 4 controls сохранены, пятый runtime NOT_RUN.

Точное source property: `hideBackground=false`, не выдуманный showBackground.
Socrati linked search datalabel background дал datalabelsContextMenu.ts142–241;
точечное чтение toggleBackgroundLabelOption.ts16–20: checked→setHideBackground(!checked).
Контекст меню224 передаёт значение set('hideBackground',value,true). Публичный
fixture seam controller.setDataLabelProperty(origin,'hideBackground',false)
использует тот же model property. Поддерживающая видимость и actual model
должны быть сохранены в runtime evidence. Подложка не становится text bbox oracle.


## Native hover precondition — анализ неуспешного открытия

Первый corrected uniform запуск root остановился до открытия редактора:
TESTABILITY_GAP, не наблюдение WYSIWYG. Существующий partial-label spec делает
два native mouseMoved перед doubleclick; новый helper первоначально пропустил.
SocratiCode flow handleEvent подтверждает handleMoveEvents/handleClickEvents;
graph labelsSelectionController→events.ts подтверждает зависимость. Exact:
events.ts6–24 возвращает cached context._hovered; mousemove94–109 меняет этот
cache. click114–117 отдельно lookup-ит listener target, но hover не обновляет.
labelsSelectionController.ts14 использует возвращённый handleEvent label.
Следовательно native click без предварительного mousemove не подтверждает
предусловие выбора метки. Исправление теста должно квалифицировать hover
readonly, а не вызвать внутренний business handler. На время исполнения серии
код не меняется. Screenshot failure должен сниматься независимо от наличия
редактора; ошибка geometry не должна препятствовать сохранению картинки.


Root серия24332: 3CF PASS, все5TEXT не достигли открытия редактора; результаты
TEXT — TEST_PRECONDITION, не FAIL функциональности высоты. После завершения
серии openLabel исправлен двумя trusted mouseMoved, строгим readonly poll
hover===target и dataIndex/datasetIndex0 перед doubleclick. Открытие input имеет
явное сообщение TEST_PRECONDITION. Catch независимо снимает screenshot,
затем geometry и общие native/menu/selection/hover diagnostics отдельными try.
Никакие business handlers или hover state через API не устанавливаются.
Пять cases и actual canvas diagnostics сохранены. Следующий runtime root:
uniform20 отдельно; до его результата новое покрытие не заявляется.


Root uniform receipt1791972901377: исходное открытие прошло, fresh20 текст,
видимость и размеры прошли; второе открытие после commit остановилось как
TEST_PRECONDITION. В failure hover context0/0, но same=false: cached label
экземпляр устарел. Current hitbox центр сдвинут относительно freshCanvas.
plugin.ts164–182 сбрасывает _labels/beforeUpdate и создаёт новые после update;
поэтому перед вторым click теперь заново read-only определяется actual target,
его актуальный центр, trusted mouseMoved и strict hover identity. clickCount1/2
сохранён; время ожидания не увеличено, business API не вызывается.

В том же receipt DOM height63.34375, clipping нет; canvas lines2, richTextLines4
(две непустые ~32px и две пустые16px), size96px. Это диагностическое различие
не доказывает высоту видимого ink либо дефект: шаблон в fresh.model взят до
commit и ещё АБВГ, committed sourceTemplates в старом evidence отсутствует.
Не выводить trailing-empty bug по этим данным. Новый canvasDiagnostic сохраняет
committed sourceTemplates и rawLabel для разграничения подготовки/нормализации
и renderer, без нового expected assertion.


Повтор18886 initial open также TEST_PRECONDITION; perclick move изменял
workflow, но не обеспечил edit. Вместо этого один source-grounded маршрут:
пустой canvas вне chartArea/labelhitboxes → native move/click → readonly
no-label selection/no-hover → актуальный target → один hover pair/poll →
непрерывные clickCount1/2. updateSelection:232–235 очищает selection при
!hovered, ChartSelectionController13–17 не выбирает chart вне chartArea;
Escape в selection является TODO, поэтому не используется как reset.
Каждая точка проверяет фактическую цепь elementFromPoint canvas→plugin iframe→
host iframe, с ранее установленными scale guards. Ни retry, ни ожидания
не расширены. Native stages/reset/target записываются в failure diagnostic.
Этот testability маршрут требует отдельного uniform runtime, не считается
доказанным до него.


## Control61527 и текущее ограничение testability

Существующий partial-label bar1 control61527 тоже не дал PASS: receipt
`partial-label-bar-1-1791973563360.json`, Input.dispatchMouseEvent CDP timeout
60000ms, debugger pause stacks пусты. Target438.120/411.105 совпал с TEXT,
barHover до открытия: canvas rect111/120/978/489.297, hover=true, input0.
**Затем редактор успешно открылся**: baseline4glyphs АБВГ Arial13.3333px,
первая А стала bold700 и blue91/155/213, остальные3 сохранились. Timeout
произошёл позднее, на native whole selection. Это supporting evidence
работающего первого open по тем же координатам, но не полный PASS control
и не результат height проверки. NewTEXT повтор44496
имеет тот же target y411.105; screenshot визуально показывает метку выше, но
frame geometry в старом receipt отсутствует. Geometry drift — гипотеза testability; совпадающие координаты успешного
control first open не позволяют считать геометрию ошибочной по старому
screenshot. Точная причинность UNKNOWN. Подготовлены5tests, но полный GUIqualification не пройден: standalone
uniform дошёл до fresh20, последующие повторные open нестабильны;
контроль подтвердил nativeopen/style1glyph, завис на wholeDragmove1. TEXT-HEIGHT-001 остаётся DEVELOPER_REPORTED.

Минимальная qualification теперь следует существующему CF native pattern
conditional-rule-transitions-release.spec.ts126–147 (stable actual hit),
и driver3713–3745 (RAF перед label geometry): 3 consecutive RAF snapshots
outer/frame/canvas rects, chart dimensions, current/final hitbox и top point.
Требуется <=0.5CSSpx drift всех координат/размеров и exact canvas/frame hit.
После trusted hover ещё3RAF и повторное сравнение; при drift только reacquire
**до первого click**, ни один business click не повторяется. Таймаут не увеличен.
Readonly capture trusted mousemove/down/up/click/dblclick пишет actual targets,
coords/detail и текущую geometry/hover/selection, ограничение60events. Это
наблюдение событий, без preventDefault/handlercalls/stateподмены. Следующий
uniform runtime должен доказать либо локализовать testability; дешёвые gates
не являются результатом GUI или доказательством дефекта высоты.


## Последний bounded review — uniform55345

Receipt `multiline-label-uniform20-1791974152649.json`: fresh20 PASS для
текста/видимости/размера, editor height63.34375 CSSpx, clipped[], focustrue.
Новый geometry gate прошёл до ввода; отказ — **второе открытие**, не height
assertion. Последние trusted events при тех же coords380/329: первый click
имеет hovertrue/selectionnone; второй mousedown selectionlabel/hovertrue;
второй mouseup selectionnone/hoverfalse, центр target209.773→196.032;
click/dblclick затем selectionnone/hoverfalse, центр снова209.773. Это
доказывает изменение selection/label layout **внутри native ввода**, а не
ошибку исходной targetpoint либо гарантированный drag. Pointermove с нажатой
кнопкой не наблюдался, поэтому drag-причина не подтверждена.

Exact source известных узлов (fallback_reason: root сообщил, что MCP search
не отвечает120s при GREEN health/status; новых MCP поисков не запускалось):
selection/chartJSSelectionController.ts125–177 обрабатывает down как
updateSelection(pre=true), up как updateSelection;232–235 при !hovered clear;
334–360 формирует selection и changed. datalabelsContextMenu.ts108–117
снимает selection после ряда изменений label props и обновляет chart;
plugin.beforeUpdate164–168 очищает labels, afterUpdate182 создаёт новые.
Это объясняет возможность новых экземпляров и перерасчёта layout, но exact
причина смены геометрии на втором mouseup остаётся UNKNOWN. Не объявлять
product FAIL повторного открытия либо высоты без воспроизводимого ручного
oracle и локализации события/состояния.

`hover===currentLabel` — более строгая диагностическая проверка, чем внешний
контракт: events.handleEvent возвращает cachedhover, LabelsSelectionController
использует getContext и оборачивает label; identity также участвует в
selection matching, но не гарантируется устойчивой после chart.update.
Для будущей qualification возможен semantic hovercontext0/0 + visible matching
lines/bbox с identity только diagnostic. **В55345 strict identity до click
уже прошла**, поэтому её ослабление не исправляет наблюдаемый отказ и сейчас
не выполняется. Spec после результата не изменялся.

Bounded recommendation: прекратить неподтверждённые workflow изменения;
сохранить5подготовленныхсценариев/ручные шаги, квалифицировать текущий остаток
как TESTABILITY_GAP. После стабилизации инструментального/GUI тракта сначала
ручной reopen исходного developer файла/сценария, затем один focused uniform
с trusted trace; mixed и WYSIWYG raster только после надёжного открытия.
Автотестовый результат не закрывает developer замечание. Новых GUI прогонов,
source правок, commit и длинных MCP запросов в этой подзадаче нет.


## Новый анализ действительных метрик — два конкретных кандидата

Повторный research gate после восстановления поиска: health Docker/Qdrant/
external Ollama GREEN; core status GREEN3703chunks, watcheractive,
graph1184files/4357edges; FW GREEN2131chunks, graph354files/913edges.
Source commit неизменен36c00b5c63e02a6f6a188bb069a2471e722a4423. Contextsearch
нашёл1043494 и актуальный TEXTresearch; linked source search вывел
richLabelTextUtils/tests и richScaleLabelUtils. Symbol splitRawSegmentsByDisplayLines
найден286–314 (обратные callers0 в symbol ответе, но flowbuildRichTextLines
подтверждает вызов). Symbols templatesUtils, flowbuildRichTextLines depth3,
impact richLabelTextUtils depth1=7consumers, graph templatesUtils→rich utils
и5importers получены. Никаких длинных незавершённых MCP запросов нет.

### C1: разные межстрочные интервалы HTML и rich canvas

Exact path: datalabelsContextMenu.ts202–207 getFont явно задаёт
`font.lineHeight ??= 1`; EditLabelTemplateOption.ts44–47 fallback1.2 уже
не срабатывает. LabelTemplateInput.svelte110 fontToStyle→fontUtils.ts62–81
сохраняет CSS относительный интервал1. Span font-size меняет размер,
сохраняя наследованный относительный интервал. Напротив,
richLabelTextUtils.ts463–469 toRichFont передаёт в Chart.js только
family/size/weight/style, **не передаёт lineHeight**, и получает default1.2.
getFontLineMetrics539–548 добавляет leading, toRichLine472–489 учитывает его;
canvasUtils.ts179–213 baseline=y+ascent, затем y+=line.height.

Actual receipt1791974152649: DOM shorthand `13.3333px / 1 Arial`, spans26.6667px;
DOMeditor63.34375 минусpadding10≈53.34375 для2строк. Canvas каждую такую
непустую строку хранит с font26.6667/lineHeight32.00004: суммарно64.00008 без
пустых строк. Это supporting actual evidence **1 против1.2**, а не только
различие внешних рамок. Для proxy20/18/20/20 canvas nominal line boxes
32/28.8/32/32, HTML unit1 nominal26.667/24/26.667/26.667; фактические ink/
baseline rects проверяются отдельно. При унификации оба пути остаются
разными, что согласуется с сообщением о сохранении различия. Это сильный
кандидат причины, но назначение разногоleading как отдельный контракт не
документировано. Product unittemplatesUtils.test.ts используетbaseFont1.2,
поэтому не моделирует реальный datalabelgetFont1.

Попытка offlineimport chart.js/helpers из source checkout дала MODULE_NOT_FOUND;
ничего не устанавливалось. Числаdefault1.2 подтверждены actualreceipt, а не
выданы за результат не выполненного packageexperiment.

Независимый observable oracle C1: при неизменных тексте, эффективных размерах,
семье, начертании, zoom/DPR и отсутствии команды изменения межстрочного
интервала применение **того же размера** не должно менять пользовательское
межстрочное расстояние. Нативный control: две строки одинакового размера,
снимок canvas/DOM; выбрать строку и применить тот же размер, затем повторить
снимки. Это metamorphic semantic-noop oracle, не копия расчёта1.2 из source.
Разницу измерять между baseline/ink строк одного renderer до/после; отдельно
сопоставить editor/canvas по WYSIWYG intent1043494. Изменение только внешнего
padding/bbox не FAIL. Точность следует предварительно проверить повтором
неизменённого состояния; бюджет не подбирать по разнице20%.
Если стабильный semantic-noop меняет реальное ink spacing, это нелогичная
пользовательская перемена независимо от intentionalinternalleading.

### C2: plain текст и rich parts расходятся по trailing строкам

Actual committed sourceTemplates в том же receipt: after содержит ровно
`Первая строка 123\nВторая строка 456`, hideValuetrue. Parts содержат
first(font26.6667), `\n`, second(font26.6667), **`\n\n`**. RawLabel имеет2строки,
richTextLines4:2непустых32.00004 и2пустых16, sizeheight96.00008.
Это подтверждённая несогласованность двух сохранённых представлений текста,
а не догадка по незаполненному evidence прошлой версии.

Source path: templatesUtils.getInnerText539–601 кодирует DIV boundary/конец
DIV вnewline; getTemplates174 формирует styledTemplates **до**
trimStart/trimEnd177–178. getStyledTemplates795–826 использует интервалы до
trim, normalizeTemplate richutils167–192 объединяет части, но не обрезает
пробелы/переносы синхронноplainafter. getTemplateParts66–69 предпочитаетparts;
buildRichTextLines195–235 разбивает каждый newline, toRichLine475 считает
даже пустую строку. Таким образом чистыйafter и richparts могут расходиться.

HTMLfreshactual: span(first + nestedDIVsecond) + emptyDIV. Браузерная семантика
empty/nestedblocks может отличаться от явныхnewlinecanvas. Однако HTML получен
через **один Input.insertText(multiline)**; нельзя автоматически считать его
эквивалентным ручным Enter или объявлять весь developerдефект доказанным по
этому пути. Излишние переносы вmodel уже наблюдались, но причина может быть
в сочетании native insertion/оформления и нормализации.

Независимый observable oracle C2: пользователь вводит ровно2 непустые строки
**одним Enter**, без trailingEnter. Literal golden text задаётся сценарием,
не строится по productgetTemplates. После оформления/commit/reopen количество
переносов и видимых строк остаётся тем же; при поддерживающем white-box чтении
plainafter и разрешённыеparts должны представлять тот же golden text.
Пустыеparts не объявлять heightFAIL без visibleink/background/layout evidence.
Отдельный positivecontrol с намеренной пустой строкой сохраняет её: нельзя
исправлять тест trimEnd всегоactual и тем самым маскировать потерю введённых
пустых строк. Дляprotected296 golden=`296\neg\nwegi\ngi`; ожидаются3Enter.

### Как исключить ошибку данных и отделить кандидаты

1. **NATIVE_ENTER**: singlelineInput.insertText либо посимвольный trusted ввод
   первой строки, native keyDown/upEnter, следующая singleline; никакого
   multilinepayload. Перед каждым Enter проверить readonly caret вне защищённой
   внутренней области, т.к. templatesUtils245–249 запрещает такой Enter.
   Если nativecaret не достигнут — TEST_PRECONDITION, не обход черезDOMRange.
2. **MULTILINE_INSERT**: прежний один Input.insertText с тем же golden текстом.
   Сравнить actual DOM/innerText/parts **до оформления**, послеsamefontsize,
   послеmixed/unify. СовпадениеinnerText недостаточно дляравенстваDOMblocks.
3. **TEMPLATE_NEWLINE fixture**: protected296 + after с3literalnewline доbaseline
   — независимый producercontrol против обоих nativeпутей, не pureE2Etextcreation.
4. Для C1 сначала отсутствиелишнихpartsnewline; для C2 держать один размер и
   один lineheightконтроль. Тогда trailingempty и leading не смешиваются в
   едином объяснении. Реальные font sizes исходногоскриншота остаютсяUNKNOWN.
5. Снимать committedactualparts/plain/rendererlines и nativebefore/afterraster,
   **не переписывать** actualmodel. Ни один из вариантов не выполнен этой
   подзадачей; singleclickruntime выполняет основнойагент отдельно.

Подзадача не правит specs/product/source, не запускаетGUI и не делаетcommit.
До независимого nativeEnter/raster подтверждения это два локализованных
кандидата, с конкретными observable oracles, не окончательный новыйheightFAIL.


## Итог независимого QA review ручного воспроизведения

Root выполнил native ввод четырёх строк через три Enter, без последнего Enter,
затем mixed20/18 и унификацию через штатное GUI. Evidence1791977605286 прочитан
независимо; PNG1791977799076 показывает4видимые строки, последующий
snapshot1791978027096 имеет editor143.34375/all26.6667px, сохраняет лишние
внутренние BR. Native сохранение: одна SDK-модель полностью равна diskOLE.
Модель literal296 сhideValuetrue, protectednumericветвь не заявляется.

Достаточность FAIL: независимый literal golden296/eg/wegi/gi, три Enter без
последнего, четыре видимые исходные строки; actualcommit вводит внутренние
пустые строки и mismatchplain6/rich8. Это воспроизведено без multiline
Input.insertTextpayload, поэтому прежняя гипотеза ошибки такого payload не
объясняет ручной результат. Разныйleading1/1.2 source+actual подтверждён,
но прямое вычитание editorbbox/canvaslayout не измеряетink. Точный raster
допуск не заявляется, полная квалификация5автотестов остаётся отдельной работой.
Багрепорт подготовлен вCP, вBitrix ничего не записывалось.

## Финальный изолированный raster-контроль

Серия `text-height-layout-integration-qualified.json` завершена: plain4 PASS,
richuniform4 и richmixed4 FAIL. Вход — чистые4literal строки HHHH с3newline;
20/18pt преобразованы в CSSpx, magenta alpha100%. Открытие — actual
DatalabelsContextMenu.getContext → EditLabelTemplateOption.action с fixture
selection одной реальной Label, то есть primary layer INTEGRATION, не E2E.
Никакой renderer или font layout не подменяется.

Independent oracle: одинаковые glyphs и размеры должны иметь согласованные
межстрочные расстояния в WYSIWYG. Actual canvas raster bands vs DOM Range
centers; scale/DPR фиксируются;4полосы/no-wrap — строгие preconditions.
Различающиеся размеры сравниваются только диагностически; в mixed assertion
на равных20pt строках3/4, чтобы не спутать разные ink offsets.
Plain error≤0.657CSSpx PASS; rich uniform/mixed error5.347552CSSpx FAIL при
предварительном допуске1px. DOMgap26.671875, rich rastergap32.019427.
Это устраняет прежний ORACLE_REQUIRED для данного interval-control; произвольные
шрифты/zoom/типы и абсолютное ink/bbox равенство этим не аттестованы.

Классы: plain/rich, uniform/mixed; домен: pt→px,4rows, equal glyphs, fixedscale;
граница: одинаковые размеры (difference0) против2pt и интервалы начала/середины/
конца блока. Позитивный контроль plain и отрицательный причинный контроль
«без rich formatting» PASS, rich нормативные ожидания FAIL. Соседние данные296/427
не изменились при manual styling/save. Invalid fontsize и намеренные пустые
строки не объявляются выполненными; они остаются отдельной регрессией.

Тестовая ошибка первой integration-серии — ранний SDK read до loadComplete;
исправлена nullable polling30s с точным native source path и1slide/0OLE, без
ослабления ожидаемого baseline. Native opening гипотезы откатили; в старом
спеке оставлена только проверенная поддержка mixed-size меню. Generated JS
обоих spec покрывается syntax gate; реальный product verdict опирается также
на независимый ручной ввод, сохранение и отдельные измерения.
