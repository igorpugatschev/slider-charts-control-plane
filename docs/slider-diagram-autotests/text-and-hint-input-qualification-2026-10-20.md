# Квалификация ввода TEXT и подсказок формул — 20.10.2026

## Границы результата

### TEXT-NEWLINE-001 /28554 — подтверждённый отдельный FAIL Р-7 rc.3

Контроль artifacts/retest-r7-text-enter-20261020-v3/
multiline-label-uniform20-1792481306343.json воспроизвёл расхождение при вводе
строк по отдельности и настоящем Enter keyDown с CR/unmodifiedText, затем keyUp.
Source onKeyDown не требует Shift и оставляет default Enter вне protected range;
локальный Chromium adapter Playwright использует тот же CR. KeyUp в finally.
Первый контроль без CR был ошибкой тестового ввода; v2 остановлен hold940ms.
В v3 собственное окно активировано, предупреждение закрыто по разрешению
пользователя, DOM/native input guards прошли. Retry/dblclick/setter после baseline нет.

Повторяемый TS сценарий: fresh bar, данные13/27; до baseline первая метка
настроена как custom text с hideValue=true. В редакторе заменить её на
`Первая строка 123`, Enter, `Вторая строка 456`; выделить всё и задать20pt;
закрыть Escape и открыть снова, применить20pt к обеим строкам. Expected:
текст и число строк сохраняются. Actual: rich parts заканчиваются `\n\n`,
plain after не содержит этих переносов; canvas richTextLines4 против plain2,
editor восстанавливает br/br. Fresh height63.34375px→76.671875px, clipped[].
Это не clipping и не измерительный trim; durability Save/restart NOT_RUN.
PowerPoint/Excel и protected numeric-value variant этим FAIL не охвачены.

Source exact: templatesUtils.getTemplates131 собирает normalized text/segments,
175 строит getStyledTemplates,178–179 обрезает только plain before/after.
normalizeCollectedText1038–1054 удаляет trailing line лишь при пустом массиве
частей; getInnerText550–562 добавляет также пустые text parts. Причина появления
конкретных DOM пустых узлов остаётся UNKNOWN; несогласованный результат plain/
rich и восстановление лишних строк подтверждены runtime. Product source readonly.

Команда FW: SLIDER_R7_RUNNER_ENABLED=true, SLIDER_TEXT_NATIVE_ENTER=1,
SLIDER_R7_ARTIFACT_ROOT=artifacts/<unique-run>; `npx playwright test
tests/r7-desktop/multiline-label-editor-height-release.spec.ts --project=r7-desktop
--grep uniform20 --workers=1 --retries=0`. Окно должно быть foreground;
проверка ждёт document.hasFocus/visible, затем сохраняет строгий hold<200ms.
Полный848unit PASS1min до добавления Enter helper; его отдельные10unit PASS.

Актуальный TEXT v10: Р-7 rc.3 report-proxy PASS1.2min. Строки
`296\neg\nwegi\ngi`, Arial20/18/20/20→все20, editor reopen, Save/fullrestart:
height116.6875px, clipped[], полная модель и шрифты после restart совпадают.
Оригинальные размеры разработчика UNKNOWN; это проверка proxy. PP/Excel NOT_RUN.
Receipt FW artifacts/retest-r7-text-20261020-v10/
multiline-label-report-four-lines20-18-20-20-1792480582775.json.

Матрица artifacts/retest-r7-text-20261020-matrix не закрыта: uniform20,
mixed18-20 и three сохраняют rich parts с двумя завершающими переносами,
при этом plain after их не содержит. Reopen восстанавливает реальные br/br.
Clipping не обнаружен, но invariant текста не прошёл; это отдельный кандидат,
требующий сравнения multiline insertText с пользовательским Enter. Trim oracle
скрыл бы расхождение и запрещён. mixed20-18 остановлен на input precondition:
фактический hold1046ms вместо <200ms. Первый Enter-контроль без char склеил
строки и не является продуктовым FAIL. Evidence artifacts/retest-r7-text-enter-20261020.

Квалифицированный v10 ввод: первый click выбирает две метки; source
EditLabelTemplateOption.action38–42 не запускает editor при selection>1.
Отдельный второй click сужает selection до одной own метки. Это state transition,
не retry/dblclick. MoveLabelPositionOption запускает hold timer200ms.
Press отправляется асинхронно; read-only DOM mousedown+два rAF barrier;
release выполняется в finally до ожидания ACK press; оба Promise drain через
allSettled. Фактический DOM hold обязан быть <200ms, иначе precondition.
Background throttling может нарушить границу — тест её не ослабляет.
SocratiCode symbol/flow EditLabelTemplateOption найден; graph file9imports/
4consumers. Callback callers0/impact0 не доказывают отсутствие runtime связей:
DYNAMIC_RUNTIME; guard дополнительно проверен exact source.
9focused unit PASS2.2s, typecheck/scoped lint PASS. Framework842unit относится
к предыдущему блоку. Post-hook теперь PASS с5индексами/watchers и поиском270ms.

Итог нового hint v7: Windows Р-7rc.3 PASS1.3min. Trusted =SUM→10suggestions,
включаяСУММ; Escape, unchanged cell, затем fresh arithmetic/RU formula/unknown,
raster, Save/reopen/fullrestart PASS. Evidence FW
artifacts/retest-r7-hint-keyboard-20261020-v7. RU hint/argumentHelp NOT_RUN.
Ниже сохранена история квалификации, а не актуальный hint FAIL.

Windows, Р-7 plugin12.0.0-rc.3. Проверяется тестовый тракт перед повторным
вердиктом продукта. TEXT single-click v3 завершился opening TESTABILITY_GAP;
v4 добавил только runtime диагностику, но остановился раньше: blankBaseline
получил2slides/2OLE вместо1slide/0OLE при правильном source path. Тест
отказал fail-closed; документ/SDK не очищался для обхода guard. Причина
восстановленного содержимого пока UNKNOWN, height этап не достигнут. Keyboard hint
первый запуск также остановился на ошибке oracle: ожидается token S,
actual token =S при правильных trusted events/text/caret. Продуктовый FAIL
этим не подтверждён. Evidence FW artifacts/retest-r7-hint-keyboard-20261020.
Ни один unit PASS ниже не означает GUI PASS. В Bitrix ничего не отправлено.

## Версии и исследование

- core:c9cee5975da2fa79e02af9bca4c6908cc7495bd4, source feed readonly;
- framework:6a95bcd42f5107f3a4cace1fbb73d6fd8e0739ea + локальные правки ниже;
- control-plane:40476ffe5d4b51eebdd8780c0e87f468d616987d + текущий общий diff;
- соответствие source commit установленному payload: UNKNOWN.

SocratiCode health: Docker/Qdrant/local Ollama/embedding доступны. Core status
GREEN,3725chunks, watcher active, graph1190files/4382edges; последний
incremental0files/0chunks,1129s до контрольного status. Framework status GREEN,
2289chunks, watcher active, graph462files/1082edges,565s до status. Свежесть
локальных правок helper подтверждена exact чтением, поскольку indexing lag
не доказывает наличие нового helper в поиске. Полный reindex не выполнялся.

Исследование через codebase_context_search по TEXT-HEIGHT-001/native doubleclick
нашло предыдущие отчёты о runtime selection и ошибках сценария;
codebase_search(includeLinked:true) нашёл datalabels events/menu и старый hint
bug report. Старые FAIL не использованы как независимый ожидаемый результат.
codebase_symbols нашёл ChartJSContextMenuController в18строке.
codebase_flow(entrypoint:ChartJSContextMenuController,depth2) подтвердил
updateSelection/getHoveredItem/LabelsSelectionController.getSelection,
menu context и close/update. Граф содержит полиморфные связи; каждая важная
ветвь ниже дополнительно проверена exact source. Неверные попытки параметров
entryPoint/symbol вернули список entrypoints; их не считать трассировкой.

codebase_graph_query(datalabelsContextMenu.ts) подтвердил23imports, включая
EditLabelTemplateOption, menuBase, templatesUtils и selection;3dependents:
bubbleDatalabelsMenu, doughnutDatalabelsContextMenu, menus/index.js.
codebase_impact(target:datalabelsContextMenu.ts,depth1) вернул11affectedfiles,
включая chartJSContextMenuController, base controller и composite/waterfall/
bubble/radar/gantt controllers. Product code не менялся: этот blast radius
не является заявлением, что перечисленные типы GUI проверены.

Vendor Luckysheet sourcemap — DYNAMIC_RUNTIME/NO_SYMBOL: exact sourcesContent
plugin/vendor/luckysheet/luckysheet.umd.js.map используется после поиска;
обычный AST не даёт полного графа внутренних функций bundle. Соответствие
source-vendor установленному runtime bundle отдельно не доказано.

## TEXT: single click вместо непроверенного doubleclick

Путь вход → преобразование → состояние → выход:

1. Native canvas mousemove → chartJSSelectionController.beforeEvent125–177
   и labelsSelectionController.getHovered13/getSelection20 выбирают label.
2. chartJSContextMenuController.onClick124–160 передаёт selection в menu.
3. datalabelsContextMenu.ts59–60 объявляет EditLabelTemplateOption именно для
   click; canHandleEvent282–288 требует label selection/preSelection.
4. menuBase.ts61–62 вызывает action без требования dblclick;
   editLabelTemplateOption.ts38/56 создаёт LabelTemplateInput.
5. LabelTemplateInput.svelte34–45 вызывает makeEditable; templatesUtils.ts94
   наблюдает document mousedown,522–526 закрывает редактор при внешнем target.

Таким образом, подтверждён contract одного click. Сценарий раньше отправлял
clickCount1 и2 подряд, не проверяя mount между ними. Это лишний непроверенный
вход, а не требование алгоритма. Нет доказательства, что именно второй click
вызвал отказ v2: такая причинность остаётся UNKNOWN.

Evidence v2:
../charts-autotests/artifacts/retest-r7-text-20261020-v2/multiline-label-report-four-lines20-18-20-20-1792472567166.json.
Все9trusted событий mousemove/down/up/click/dblclick попали canvas;
frame/canvas hit checks и стабильная геометрия до клика прошли. Позднее
selection none, cached hover имеет тот же origin0/0, но иной object identity.
plugin.ts163–168 очищает labels перед update,181–182 создаёт список заново.
Это объясняет допустимость новых экземпляров, но не устанавливает причину
конкретного отказа. Ослабление strict hover identity не исправляет v2:
проверка до клика уже прошла.

Изменения только тестового кода:

- tests/r7-desktop/multiline-label-editor-height-release.spec.ts61–62:
  один native press/release clickCount1; прежние reset/geometry/hover guards и
  ожидание contenteditable сохранены, нет retry/facade setter.
- tests/unit/multiline-label-evaluate-syntax.spec.ts: unit исполняет настоящий
  AST-extracted openLabel с recording CDP; проверяет порядок reset → geometry
  до/после hover → mounted и ровно2moves+press/release. Остальные3guards
  проверяют generated JavaScript и SDK pending без TypeError.

4/4 unit PASS4.8s; scoped ESLint/typecheck/diff-check PASS. Это квалификация
структуры ввода, не доказательство runtime надёжности. Первый rc3 прогон
прошёл mixed/fresh/unified/reopen без clipping и остановился на SDK restart
readiness; второй остановился до layout. TEXT v3 RUNNING, продукт не закрыт.

## Hint: char-only не запускает keyboard pipeline

Старый receipt:
../charts-autotests/artifacts/retest-r7-hint-20261020/bar-formulas-1792474153199.json.
Арифметика, RU СУММ, invalid function, raster/save/restart прошли; список
после =СУ пуст. Это не подтверждённый product FAIL.

Exact source:

- framework src/r7/cdp/cdp-client.ts205–212 typeText отправляет только
  Input.dispatchKeyEvent(type:char), без keydown/keyup.
- Vendor controllers/keyboard.js1928–2044: keydown для букв и отдельных
  editing keys вызывает formula.functionInputHanddler.
- Vendor global/formula.js3773–3842: handler через setTimeout3794 строит
  functionHTMLGenerate3799 → functionRange3829 → rangeHightlightselected3842.
- formula.js1514 вызывает searchFunction,1157–1172 получает caret token и
  требует имя по regexRU/EN, начиная с формулы '='. Plain text в редакторе
  без этого pipeline не эквивалентен пользовательской клавиатуре.
- formula.js145–146 учитывает aliases/k/n,1182–1194 ищет совпадения.
- Selector #luckysheet-formula-search-c .luckysheet-formula-search-item
  соответствует vendor1232–1248. Ошибка selector не найдена.

Input.insertText также не является доказательством keydown. Прямой вызов
searchFunction либо подстановка токенов не подходит для проверки UI contract.

Узкое исправление:

- src/r7/slider/hint-keyboard-probe.ts: отдельный structural contract call+
  evaluate, общий SliderCdp не расширяется. Без native call —
  TESTABILITY_GAP, без char-only fallback. Поддерживается только ASCII =NAME.
- Каждый символ =SUM: rawKeyDown → char → keyUp с key/code/VK. После символа
  bounded read-only poll проверяет active editor, exact text, collapsed caret
  в конце и созданный token. Неожиданное состояние не исправляется setterом;
  ввод не повторяется. Наблюдатели trusted events удаляются в finally.
  steps/events входят в результат или текст ошибки при отказе.
- Optional hintPrefix ветка editFormulaCellThroughUi использует helper;
  обычный ввод полной формулы и общий typeText не менялись. Результат имеет
  optional hintInputEvidence.
- tests/r7-desktop/bar-formulas-regression.spec.ts: prefix =SUM;
  полная формула =СУММ(10,5; 9,5) сохранена. RU autocomplete NOT_RUN;
  argument-help NOT_RUN; empty list остаётся REVIEW_REQUIRED.

122/122 focused unit(helper3 + driver119) PASS6.5s. После добавления trace в
ошибку helper3/3 PASS2.0s. Unit проверяют реальную helper function,12events,
readback каждого символа, capability guard и cleanup на ошибке без повторного
ввода. Driver fake получил call только в конкретном optional-branch тесте;
общий RecordingCdp не изменён. Scoped ESLint/typecheck/diff-check PASS.
Unit не имитируют реальную токенизацию vendor: это ограничение намеренно,
нативное подтверждение source/payload/keyboard нужно отдельным запуском.

## Следующий шаг

1. TEXT v3 завершился TESTABILITY_GAP: single trusted click с корректной
   геометрией не открыл .label_input. Layout/save/restart не достигнуты.
   Receipt FW artifacts/retest-r7-text-20261020-v3/*1792476415880.json.
   Source подтверждает canvas click callback, но mousedown запускает также
   MoveLabelPositionOption с timer200ms. Его фактическое влияние UNKNOWN.
   Следующий probe должен читать activeMenu/isActionInProcess,
   disableFirstSelection, options.events/handleEvents и .label-sample.
   Dataset0 обычно пользовательский; размещение над столбцом при одном ряде
   законно и само по себе не доказывает ошибочный target. Height FAIL не установлен.
2. Запустить новый hint probe на собственной диаграмме при свободном GUI.
   v7 завершён: input/caret/token/event trace и suggestions подтверждены;
   cleanup oracle исправлен на computedCSS top=-10000px (inlineTop пуст).
3. При ошибке readback сохранить TESTABILITY_GAP, не менять DOM и oracle.
   Отдельно квалифицировать RU autocomplete и argument-help при необходимости.
4. Основной агент проверяет общий diff, обновляет карты собственными
   генераторами и публикует проверенный блок. В этой подзадаче GUI, product
   source, карты и Git commits не менялись.
