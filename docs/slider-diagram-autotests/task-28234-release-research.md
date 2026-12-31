# 28234: пипетка — research gate релиза Р‑7

Дата: 07.10.2026. Статус: **В РАБОТЕ**. Первый прогон: четыре PASS,
два результата требуют уточнения oracle/координат; итогового вердикта нет.
Готовность source инструмента не означает продуктовый PASS.

## Требования, версии и независимый oracle

Карточка `.reports/bitrix-context/28554/28234.json`:
«Диаграммы. Проблема с пипеткой». Пользователь описывает затемнение элемента
при наведении перекрестия и захват этого изменённого цвета вместо исходного.
Expected: берётся цвет, видимый до начала наведения пипетки. Видео media91560,
cached download URL нет. WEB tag не является основанием исключить Р‑7.
В1009696 исправление передано как slider.plugin; историческое «проверено»
не заменяет регресс установленного релиза.

Source core `eb5c5c51`, desktop `8a987e15` обновлены основным агентом; полные
commit и installed payload привязка фиксируются в общем release evidence.
Payload → source commit **UNKNOWN**. Р‑7 Desktop2025.4.1.1604.

RGB oracle для непрозрачных custom samples задан до теста: black#000000,
white#ffffff, dark#102030, light#efdfcf, near-edge#12abef. Подготовленная
модель сама по себе не oracle: baseline canvas pixel обязан совпасть с
заданным RGB. Для theme accent1 expected — видимый baseline pixel до выбора
пипетки. Смена raw theme id на эквивалентный RGB сама по себе не нарушает
подтверждённый original-color контракт; это representation characterization.

### Независимый review первого прогона 07.10

`release-28554-eyedropper-first-20261007.json`: четыре central custom PASS,
edge и theme FAIL не объявлены независимыми продуктовыми дефектами.
`eyedropper-12abef-1791353125957.json` использовал дробную native точку,
вычисленную до открытия палитры; preview3cbaf2 против12abef требует проверки
актуального layout и квантования координат. Theme
`eyedropper-ccent1-1791353155174.json` сохранил видимый91/155/213, но rawaccent1
стал5b9bd5. Требование сохранять именно binding в карточке не подтверждено.

Тест уточнён: после каждого openPicker заново измеряются canvas rect и actual
integer Input координаты. Независимый backing pixel из canvas rect фиксируется
до hover и после hover в той же native точке; строгий заданный fixtureRGB
сохраняется. Записываются actualmousemove clientX/Y, DPR, размеры canvas/chart,
ideal/actual backing pixel и source-mapped pixel. Последний является только
supporting диагностикой source eventToCanvasPosition, не новым expected result.
Ни alpha mixing, ни другой source pixel не принимаются вместо expectedRGB.

Для theme строгими остаются видимый RGB получателя/образца, числа, cancel и
restart; raw representation фиксируется как characterization. Custom source
цвет по-прежнему обязан сохраняться. Изменённый тест static lint/typecheck PASS;
новый GUI повтор NOT_RUN на момент этого review.

Пиксель образца во время hover и значение штатного preview сравниваются с
expected. После pick получатель имеет тот же RGB; после cancel модель не
меняется. Данные, соседний образец и OLE сохраняются после nativeCtrlS/restart.
Expected RGB не вычисляется алгоритмом пипетки или ее цветовым преобразователем.

## SocratiCode и source flow

Health PASS, core green3437chunks/1143files/4201edges, watcher активен;
context query и includeLinked source search выполнены. Symbols controller11,
graph1import/2consumers; impact DropdownColorSelect → FillColorSelect.
Flow `colorFromEvent → rgbToHex` найден; `open` неоднозначен внутри одного
файла, qualified EyedropperController.open возвращает NO_SYMBOL. Этот участок
подтверждён exact source, **AST_AMBIGUITY**, не отсутствующая реализация.

`src/views/svelte/menu/DropdownColorSelect.svelte` добавляет пункт при
eyedropperConfig && (!IS_EMBED || window.EyeDropper). В Р‑7 не требуется
браузерный window.EyeDropper: обычная ветка использует собственный canvas
EyeDropper. Source rsbuild.config.ts определяет IS_EMBED отдельно. Runtime
наличие пункта ещё проверить; absence объявлять TESTABILITY_GAP до разбора
контракта/сборки, не автоматически FAIL или N/A.

Путь: native select bar → fill palette → пункт Пипетка → controller.open
→ beginColorPicking → overlay/preview → native mousemove → live getImageData
→ lastPixel → click → callback changed → setColorFillProp → update/model
→ stopPicking → save/OLE/restart. Escape вызывает close/stopPicking.

Exact source:
- `src/controllers/eyedropperController.ts:180`: координаты → samplepixel,
  alpha blending или прямой RGBhex. Sample берётся с live canvas, не snapshot.
- `src/utils/chartjs/menuUtils.ts:24`: отключает interactive/events/hover,
  прячет меню, pauseEventsHandling; stop восстанавливает всё и chart.update.
- `src/menus/options/color/changeFillStyleOptionContextResolver.ts`: ChartJS
  context и DOM-canvas fallback для иных графиков; масштабы координат разные.
- `DropdownColorSelect.svelte`: palette changed → customPalette/selectedColor;
  `FillColorSelect.svelte`: value → fromTablefalse → setColorFillProp.
- `barContextMenu.ts:383`: useEyedroppertrue для сегментов.

Риски: существующий active hover до freeze; координаты canvas/frame/DPR;
lastPixel сохраняется после выхода за canvas; sample на точной границе;
полупрозрачное смешивание и background; восстановление interactive/menu;
неодинаковый renderer ChartJS/DOM. Это гипотезы, не подтверждённые дефекты.

## Пять техник и границы

| Техника | Подготовленные проверки |
| --- | --- |
| Классы эквивалентности | Dark/light custom, black/white, theme accent1; отдельные получатель/образец |
| Доменное | Native selection/palette × sample center/edge × preview/cancel/pick × save/restart |
| Граничные | RGB0/255; координата внутри заливки в2px от края; 0 изменений при отмене, один выбранный получатель |
| Позитивное | Visible baseline RGB, preview, applied raw RGB, OLE persistence/editor restart |
| Негативное | Hover не затемняет образец; Escape не меняет заливки/числа; соседняя заливка сохраняется |

Полупрозрачные/gradient/pattern, background sampling, outside canvas и точная
граница width/height, оси/легенда/таблица/Gantt — **NOT_IMPLEMENTED** в новом
первом regression. Они требуют собственных независимых composite pixel
oracles и не объявляются PASS этим набором. Если найдено подтверждённое
нарушение обязательного original-color правила, отдельный FAIL возможен
до исчерпания всех типов; для полного PASS расширить рисковую матрицу.

## Тест и запуск

Framework `tests/r7-desktop/eyedropper-release.spec.ts`: шесть isolated cases;
fixture только synthetic data, colors через API; реальная палитра/пункт и
sampling/cancel через native pointer/keyboard. Existing openBarStyleMenu
использует framework selection helper, его fallback следует обозначить в
runtime evidence; сам EyedropperController.open из теста не вызывается.

```powershell
$env:SLIDER_R7_RUNNER_ENABLED='true'
npx playwright test --project=r7-desktop tests/r7-desktop/eyedropper-release.spec.ts --workers=1
```

Запуск из charts-autotests, только когда основной агент освобождает общую
GUI lane. Все рабочие PPTX/JSON/screenshot идут в artifacts; global settings,
security и source не меняются. При падении сохраняются status/error/preview
и вспомогательный screenshot. Нет false PASS по одному наличию overlay.

## Коррекция edge oracle после второго прогона 07.10

`release-28554-eyedropper-coordinates-20261007.json`: пять full сценариев PASS,
один edge остановился **до hover** на fixture paint assertion. В actual integer
backing point виден3cbaf2, а model fill12abef. Antialias/выделение/layout на
краю делает их различными observables; это не доказательство изменения цвета
самой пипеткой. Первый preview уже показывал тот же3cbaf2.

Только edge изменён: independent expected берётся из actual visible pixel
после открытия picker, **до native hover** в зафиксированной точке. Проверяются
preview==expected и тот же pixel во время hover (без затемнения), Escape,
исходные model colours и значения. Test title/evidence явно сообщают:
**edge — sampling/ESC only, apply/persistence NOT_RUN**. Не вычислять expected
из preview или source colorFromEvent. Остальные пять cases сохраняют строгие
проверки выбора, исходного RGB, сохранения и полного restart.

Candidate verdict: пять полных positive/cancel/persistence классов подтверждены,
edge предыдущий FAIL переклассифицирован как неправильная предпосылка paint
oracle; **новый edge runtime ещё pending, итоговый PASS28234 не назначен**.
Gradient/alpha/pattern и остальные места пипетки остаются указанным выше
residual coverage; нового продуктового FAIL по двум прежним assertions нет.

## Дополнительные домены пипетки, 07.10

Основной агент подтвердил edge manifest 07.10: sampling/ESC PASS; ранее пять
центральных custom/theme сценариев прошли apply/native save/restart. Для residual
создан `tests/r7-desktop/eyedropper-domains-release.spec.ts` (GUI NOT_RUN):

| Домен | Независимый oracle и достаточность |
| --- | --- |
| gradient | До hover actual backing pixel; fixture имеет >1 RGB в окрестности; preview равен исходному RGB/composite |
| alpha50 | 0 < alpha < 255; compositing `round(channel*alpha + 255*(1-alpha))` на доказанном белом CSS фоне; source Color.mix не используется как expected |
| diagonallyUp pattern | >1 RGBA в окрестности подтверждает реальный рисунок; preview конкретной native точки равен её исходному RGB |
| background | Контрольная точка у края canvas показывает белый composite; preview белый |
| alpha0 | Только characterization preview и штатный выход ESC, без утверждения контракта цвета |
| outside +2 CSS px | Только characterization, ESC и отсутствие изменений; lastPixel/цвет вне canvas не считаются oracle |

Во всех случаях model serialize и контрольный backing pixel не меняются при
hover/ESC. Все координаты целочисленные, измеряются после открытия picker;
нет вызова product colorFromEvent или прямого EyedropperController.open.
API используется для синтетической fixture; sampling и cancel — native.
Это sampling/ESC extension, persistence уже покрывается основными пятью cases;
новый файл не заявляет apply для gradient/alpha/pattern.

Пять техник: equivalence — solid/theme/gradient/pattern/alpha/background;
domain — renderer × fill × native point × picker state; boundary — alpha0/50/100,
RGB0/255, внутри у края и снаружи +2px; positive — preview исходного visible RGB;
negative — hover/ESC не меняют модель/данные/пиксель, outside не блокирует выход.
Комбинации выбраны по отдельным преобразованиям raster/alpha и state transitions;
полный cross-product не требуется для одной общей sampling ветви, но DOM renderer
имеет отдельное преобразование и пока не закрыт.

Fresh SocratiCode health PASS, core green3437/1143files/4201edges, watcher active.
Exact verification core eb5c5c51: `changeFillStyleOptionContextResolver.ts:30-55`
выбирает ChartJS canvas либо non-ChartJS `domToCanvas(controller.container)`.
`tableChart/cellContextMenu.ts:125`, `ganttChart/ganttTaskMenu.ts:137` и
`ganttMilestoneMenu.ts:120` включают useEyedropper:true. Поэтому Table/Gantt
**SUPPORTED_BY_SOURCE / GUI NOT_RUN**, а не NOT_APPLICABLE. На installed payload
наличие меню и исходный DOM screenshot RGB ещё требуется доказать. ChartJS axes,
legend и прочие receiver menu варианты также не подтверждаются bar-only PASS.
Source DOM menu support не заменяет независимые требования и runtime test.

Следующие шаги: выполнить новый spec в общей GUI lane; отдельно проверить native
Table/Gantt меню и их DOM raster oracle, затем определить достаточность 28234.
Не назначать полный PASS только по ChartJS bar; новых продуктовых FAIL заранее нет.
Запуск из charts-autotests при свободной GUI lane:
`npx playwright test --project=r7-desktop tests/r7-desktop/eyedropper-domains-release.spec.ts --workers=1`.

## DOM renderer extension (Table/Gantt), 07.10

Создан отдельный `tests/r7-desktop/eyedropper-dom-release.spec.ts`, два isolated
сценария, GUI NOT_RUN. Exact source: CellContextMenu.click включает «Цвет фона»,
GanttTaskMenu.click — task fill первым пунктом; useEyedropper:true в обоих.
Table fixture использует customFormat.background Fill и таблицу 41/42/43;
Gantt fixture сохраняет даты/id/row существующих задач, задаёт непрозрачные
различные receiver/sample fills, amountDone=0 и убирает текст/границу для flat
пикселя. Это подготовка synthetic fixture, не замена пользовательской операции.

Independent expected sample #1255aa задан заранее. Перед открытием и после
открытия picker computed CSS + настоящий Page.captureScreenshot 1×1 native
пиксель обязаны показывать RGB18/85/170. PNG декодируется отдельным canvas
из CDP screenshot; product domToCanvas не используется как oracle. Source меню
пипетки открывается native click receiver → fill → palette → Пипетка.
Hover preview и видимый sample pixel сверяются с исходным RGB; ESC сохраняет
полную serialize-модель. Затем native pick меняет только получатель; числа/даты,
source RGB и соседние DOM fills защищены. Native Ctrl+S ждёт одну OLE с точной
serialize-моделью; restart проверяет receiver RGB/screenshot, source, соседей
и числовые/временные значения. Возможное перекрытие меню/не-flat pixel должно
останавливать fixture guard, без автоматического объявления продуктового бага.

Этот набор закрывает отдельную DOM-to-raster ветвь при успешном GUI прогоне,
но пока нет runtime evidence. Минимальная risk sufficiency для исходного бага:
ChartJS opaque/theme center+edge, raster gradient/pattern/alpha/background,
DOM table+Gantt opaque, preview/no-darkening/cancel и positive apply/restart.
Outside/alpha0 остаются characterization; все receiver menu варианты, оси/legend,
DOM patterns/gradients и embedded branch не объявлены проверенными. Возможность
закрыть исходную задачу зависит от прохождения этой матрицы и оценки residual
risk, а не от совпадения source implementation с expected.

Команда из charts-autotests при свободной GUI lane:
`npx playwright test --project=r7-desktop tests/r7-desktop/eyedropper-dom-release.spec.ts --workers=1`.

Дополнительный SocratiCode route: resolver symbols class/getContext найдены;
flow getContext → getColors/getColorNameById/EditorBackgroundController.getColor/
buildChartJSEyedropperMenuContext. External domToCanvas capture — DYNAMIC_RUNTIME,
подтверждён exact import/веткой. Graph query даёт 8 imports/35 consumers, включая
Table/Gantt/axes/legend; impact на file target вернул 0 callers и не используется
как доказательство отсутствия зависимостей (противоречит import graph).
Оба новых spec: ESLint и npm run typecheck PASS; control research diff-check PASS.

## Runtime дополнительных доменов 07.10

Первый `release-28554-eyedropper-domains-20261007.json`: gradient и alpha50
sampling/ESC PASS; alpha0/outside записаны как characterization. Table остановился
до действия на отсутствии contexts.style, Gantt full-model сравнение захватило
нормализацию tasks.order первым выделением; это исправленные предпосылки.
Pattern/background показали эквивалентный цвет `#fff` вместо `#ffffff` — сравнение
нормализовано по RGB, ожидаемый цвет не изменён.

`release-28554-eyedropper-domains-corrected-20261007.json`: alpha50, pattern,
background sampling/no-darkening/ESC PASS; alpha0/outside characterization PASS
по инвариантам без утверждения контрактного цвета. Gradient/Gantt не запускались
из-за временного R7_PROCESS_CONFLICT и не получают продуктовый FAIL.
Table прошёл known source pixel, preview, отмену с полной моделью, применение
цвета получателя и protected values/neighbors. Последняя проверка screenshot
исходника попала в открытое меню (RGB233/236/239): failure PNG подтверждает
перекрытие. Следующий повтор должен штатно закрыть меню и проверить hit-test
до чтения исходного пикселя; затем пройти save/restart. Задача остаётся открытой.

## DOM screenshot readiness после apply, 07.10

`eyedropper-dom-table-1791356955045.json`: receiver CSS после native pick уже
RGB18/85/170; source CSS и данные также корректны. Screenshot source получил
233/236/239 из перекрывающего floating меню (failure PNG проверен основным
агентом), а не цвет исходной ячейки. Это ошибка screenshot предусловия;
не основание продуктового FAIL цвета. Gantt/gradient в этом прогоне прерваны
process conflict; никаких force kill неизвестных процессов не выполнялось.

DOM spec после apply и после reopen выполняет native click/mousemove в пустую
точку редактора и ESC, не скрывает DOM программно. Перед каждым pixel read
проверяется elementFromPoint: исходный cell/task либо прозрачный picker overlay;
floating menu не разрешён. Координаты привязаны к конкретному data-cell/task-id.
Expected CSS/RGB, model, source/neighbor и числовые значения не ослаблены;
cleanup не подменяет apply и не меняет модель через API. Полный повтор NOT_RUN.

### Hit-test режима DOM picking

Повтор DOM uncovered остановился до hover в обоих renderer: простой hit-test
не учитывал штатный beginColorPicking. Exact resolver:65 добавляет container
`no-events`, прячет active menu и pauseEventsHandling; stop удаляет no-events.
Сам eyedropper-overlay имеет pointerEvents:none, поэтому он не обязан быть
верхним элементом elementFromPoint. Это source supporting evidence, не RGB oracle.

Guard теперь сохраняет hit ancestry tag/class/background/opacity/pointerEvents,
целевой selector/computedCSS и признаки picker/no-events; при timeout диагностика
включается в error. Допуск непрямого hit требует active picker, no-events на
controller container, target внутри него и computed pointerEvents:none, плюс
**независимый настоящий CDP screenshot RGB18/85/170/255** в этой точке.
После picker прямой hit остаётся обязательным; floating-menu пиксели не принимаются.
Native cleanup и исходные строгие expected сохранены. GUI нового guard NOT_RUN.

### Уточнение classification прогона 62566

`eyedropper-dom-table-1791359778621.json` остановился в rawBefore baseline
**до** domPicker: line39, следующий вызов domPicker только line40. В JSON нет
originalPixel, before-picker-escape, palette/native trace или picker-overlay-true.
Поэтому picker=false/no-events=false в последней диагностике не доказывают
закрытие/ошибку lifecycle. Initial receiver click открыл opacity0.5 contextMenu
поверх sourcequarter; CDP pixel137/170/213 соответствует белой подложке меню
над исходным RGB18/85/170. Это fixture visibility precondition, не product bug.

После initial selection и Gantt order normalization добавлен существующий
native clearFloatingMenus перед baseline DOM/pixel. Строгие RGB/hit/picker
lifecycle guards сохранены. Новая версия GUI NOT_RUN; lifecycle гипотеза может
оцениваться только после реального достижения открытия picker.

## DOM завершение после apply: 38051

Gantt `eyedropper-dom-gantt-1791360624501`: preview/no-darkening/cancel/pick,
source/receiver CDP RGB и protected values прошли; остановка disk exact guard.
Независимый inspector сохранённого PPTX: одна OLE; recursive diff против
`after.model` содержит **только** `.contexts.spreadsheet` added
`{sizes:[],conditionFormats:[[]]}`. Все остальные пути совпадают.
Save закрывает plugin editor, поэтому postSave editor serialize недоступен.
Guard разрешает только этот доказанный empty initialization, когда до save
поле отсутствовало; nonempty metadata и любые другие изменения не принимаются.
Одна OLE и mtimeadvance обязательны; diskLast записывает actual model/match.
Actual saved fixture проходит узкий guard; мутации цвета task/nonempty metadata
в памяти отклоняются. Restart ещё NOT_RUN — preSave checks не закрывают вердикт.

Table `eyedropper-dom-table-1791360602933-failure.png` показывает меню
«Без штриховки / По диагонали», то есть generic selector с `.color` выбрал
pattern dropdown вместо color. Exact FillColorSelect: colorDropdown первый,
patternDropdown следующий; dotcolor есть также в pattern, а cellFill color
может иметь другой icon. Теперь выбирается первый видимый color selector,
pattern labels явно исключаются. Native target ждёт viewport/hit/stable rect
после RAF, вместо немедленного throw на асинхронном построении submenu.
RGB/original source/protected values не изменены. GUI новой версии NOT_RUN.

## Canonical Table binding и diagnostic lifecycle: 45916

Table `eyedropper-dom-table-1791361232522`: preview/no-hover RGB прошли;
cancel model diff только receiver customFormat.background.colors[0].fromTable
absent→true, protected values совпали. Source colorSchemeUtils.toResolvedExtendedColor
использует `color.fromTable ?? defaults.fromTable`; UI до picker показывал
«Использовать из таблицы». DropdownColorSelect cancel re-selects selectedIndex
с событием; FillColorSelect для cellFill записывает explicit fromTable:true.
Это canonical representation уже активного inherited режима. Чтобы проверять
cancel без неполной API fixture, только Table fills задают explicitfromTable:true.
Ни flag, ни остальные пути из exact cancel сравнения не исключаются. При pick
конкретного RGB fromTable:false — штатный переход выбранного receiver. Source
и соседи сохраняют свои поля/видимый RGB, protected numeric values неизменны.

Gantt в этом прогоне прошёл disk barrier, затем diagnostic trace читал уже
закрытый plugin iframe. Trace capture перенесён **до** saveChart и обёрнут в
отдельный catch: diagnostic error не заменяет product/user checks. Save guard,
restart и все RGB/values oracles сохранены. Новая GUI версия NOT_RUN.

## Итог DOM 07.10

release-28554-eyedropper-dom-canonical-20261007.json: Table/Gantt 2/2 PASS, включая отмену, применение, source/neighbors/data, actual disk и полный restart. Предыдущие fixture/diagnostic падения исключены. Вердикт: task-28234-r7-verdict.md.
