# Ретест refresh, отмены выбора файла, цветов линий и вех — 14.10.2026

Основание: [ответы разработчиков и source delta](task-28554-update-2026-10-14.md),
[первичное исследование refresh](developer-refresh-runtime-research-2026-10-09.md).
Это research/design verdict, **не runtime verdict нового пакета**. GUI, установку
и последовательный запуск выполняет основной агент. В Bitrix ничего не отправляется.

## Версии и актуальность

Core `36c00b5c63e02a6f6a188bb069a2471e722a4423`, desktop
`2855c8374574c6d5cff44056a25d521ee457d851`. Связь установленного пакета с commit
остаётся `UNKNOWN` до независимой идентификации payload. MCP health: Docker,
Qdrant, external Ollama и embedding model OK. Свежие status: core green,
3703 chunks, graph 1184/4357; desktop green, 2434 chunks, graph 194/268.
Оба source watchers active. FW green, 2122 chunks, watcher active.

Выполнен обязательный маршрут SocratiCode: health/status → context search
`DEV-02 DEV-03 LINE-002 GANTT-001 cancel 1042044` → linked source search
`updateAllCharts updateR7Chart ensureLineSegmentStyleArrays cancel select file fifth line milestone properties`
→ symbols/symbol → flow → impact depth2 и graph query → exact git show/source.
Context вернул прежние контракты и receipts, свежие ответы сверены непосредственно
с документом 14.10. Linked поиск подтверждает update-all→updateR7Chart;
дополнительный поиск file cancel обнаружил ChartLinksManager/DataLinksManager и
desktop NativeFileService. Desktop результат не приравнивается к выполненному
R‑7 маршруту: выбор файла R‑7 идёт через зарегистрированный fs adapter.

## Узлы, рёбра и изменения

| Проверка | Input → transformation → state → output и delta | Независимый expected |
| --- | --- | --- |
| DEV‑02, 1041626 | Native ribbon/manager → `updateR7Chart` → external XLSX → data → preview → OLE serialization/replacement. `e91e424d`: `getSpreadsheetOleInfo` разворачивает Drawing/graphicObject, извлекает ID и frame mm; frame переводится в px только для preview. Проверяются положительные размеры, ID и непустой preview | Источник 10/20/30 меняется на 11/21/31; выбранная диаграмма обновляется до этих чисел, повтор без изменений идемпотентен, save/restart сохраняет результат; размер/число OLE не меняются |
| DEV‑03, 1041784/1042786 | Очистить встроенные A1:D2 → Save chart → ribbon читает неизменный источник → `LineChartDataService.getDatasetPoint` → Chart.js line output. `2bdbee9b`: отсутствующая segment width берётся из global/default посредством `?? getBaseLineWidth`, вместо undefined→0 | Восстановлены те же 10/20/30 и прежняя видимая толщина при том же chart bounds; последующий editor Save не должен лечить изображение. Default baseline и raster — oracle, segment array не обязана переживать полную очистку |
| Cancel, 1042044 | TopPanel externalLink → `ChartLinksManager.open` → file branch → `SpreadsheetLinkController.getNewLinkFilePath` → registry fs adapter `selectSheetFile`; cancel возвращает null/undefined. `eba7fefb`: до return добавлен `emit('closed')`. TopPanel closed→ignoreHotkeys=false→container.classList.remove('ignoreEvents') | Отмена не меняет данные/связи и не лишает диаграмму взаимодействия; можно выбрать легенду/открыть меню и повторить создание привязки без перезапуска |
| LINE‑002 / 28434 | Native legend selection→menu→LineChartControllerBase dataset option→point colors→update→canvas. `7ec7b618`: pointBackgroundColor/pointBorderColor обрабатываются как scalar или array; очистка без path присваивает undefined свойству, а не локальной переменной callback | Выбранный реальный цвет палитры появляется у нужного ряда, включая пятый; соседние ряды/числа/подписи не меняются; нет runtime exception, цвета сохраняются/restart |
| GANTT‑001 / 28304 | Native milestone menu→setDefaults→GanttService.createMilestoneModel→новая веха→renderer. `f42f560f`: сохраняются marker color/option, shadow type/color, fontColor; creation читает defaults после явно переданного model | По контракту 1013958 первая новая веха наследует настройки последней изменённой; native изменение цвета должно перейти в первую новую веху, с прежними соседями и корректной датой |

Exact source: `src/r7-specific/utils/chartUtils.ts:7`, `r7Utils.ts:44–61`,
`plugins/loader/plugin.ts:538`; `src/charts/chartjs/line/lineChartDataService.ts:241–280`;
`src/controllers/dataLinks/chartLinksManager.ts:24–79`,
`SpreadsheetLinkController.ts:101`; `src/views/svelte/buttonsPanel/TopPanel.svelte:29–37,66–75,139–146`;
`src/controllers/chart/base/lineChartControllerBase.ts:176`;
`src/menus/ganttChart/ganttMilestoneMenu.ts:124–177`, `src/services/ganttService.ts:106–132`.

### Подтверждённый blast radius и ограничения графа

- `updateR7Chart`: 16 callers; flow updateDataFromLink→batchProcessLinks→resolve,
  justGetImage→SaveOnlyChartEditor→registry/render, serialize. File graph: четыре
  imports и четыре consumers (copy-style, data-links-manager, update-all, unit).
  Impact depth2: пять файлов, включая copy-style plugin. Native SDK createOleObject
  в symbol flow unresolved: `DYNAMIC_RUNTIME`, exact source дополняет граф.
- LineChartDataService graph: 11 imports, семь consumers; impact класса depth2
  пять файлов: area, line unit, base line, composite и compositeGrouped.
  getDatasetPoint flow включает segment/base width, hide indices, formats/themes.
  Поэтому adjacent regression — area/composite styles, скрытые точки и explicit0.
- ChartLinksManager graph: 10 imports, три consumers (unit, TopPanel, web entry);
  impact depth2 три файла. Open flow содержит events, preview scheduling, update,
  history undo; асинхронное замыкание add/file подтверждено exact source.
- GanttMilestoneMenu graph: 18 imports, два consumers; class symbol impact0 не
  означает отсутствия влияния. Flow подтверждает setDefaults→updateMilestone.
  GanttService graph: 13 imports, шесть import occurrences, включая adapter,
  controller и tests. createMilestoneModel flow содержит date magnet rounding.
- `setDatasetOption` symbol в base line не найден (`NO_SYMBOL`), exact diff
  подтверждает метод; class impact0 дополнен import graph. Не приписывать графу
  недоказанные dynamic связи. Markdown AST graph здесь `NOT_APPLICABLE`.

Продуктовые tests добавлены в chartUtils.test.ts, lineChartDataService.test.ts,
chartLinksManager.test.ts, legendItemMenu.test.ts и ganttMilestoneMenu.test.ts.
Они прочитаны как supporting evidence и **не запускались этим агентом**.
Cancel unit покрывает null/undefined, два повтора и успешный выбор с блокировкой
до закрытия preview; это не замена native системного диалога.

## Ретест и пять техник

Методология: K-TANG-VISUAL-STABLE-PROPERTIES, TEST-DATA-ISOLATION,
STATE-INTEGRATION, KEYBOARD-FOCUS-PATH, E2E-USER-RESULT, K-SAVIN-REPRO-STEPS.
Основной слой — E2E, API разрешён только для fixture до baseline. GUI observation,
state/model и сохранение дают разные evidence; ошибка precondition не product FAIL.

| Техника | Минимальный домен и контроль |
| --- | --- |
| Эквивалентность | Таблицы/Презентации; ribbon/manager/editor; отсутствующая/явная segment width; scalar/array point colors; первая/последующая веха; cancel/выбранный файл |
| Доменное | Источник A1:D2 с заголовками и тремя числами; полная очистка встроенных A1:D2 отдельно от очистки внешнего source; line4/5/6 рядов ×4 категории; две строки и две reference-даты Ганта |
| Граничное | 4→5→6 рядов; пустая→непустая линия; первая веха после изменения; ноль как явно заданная допустимая width; cancel первый/повторный. Width0 — соседний unit/source риск, не новый runtime coverage без запуска |
| Позитивное | Обновление 11/21/31, editor control, фактические pixels линии и маркера, native создание вехи, сохранение/повторное открытие |
| Негативное | No-change refresh, Escape меню без мутаций, cancel picker без добавленной связи, неизменные соседи и source SHA; неверный ID/frame/preview должен отказать без повреждения OLE (source/unit supporting, runtime не заявлен) |

Достаточность: старые минимальные воспроизведения и соседние 4/6 ряда закрывают
заявленные исправления при успешном runtime. Все marker/shadow/font варианты,
area/composite, invalid frame/preview и file-provider exception остаются residual
regression scope; не объявлять их проверенными только по source/unit наличию.

## Готовые команды для основной последовательной GUI lane

Из `C:/home/qa/slider/charts-autotests`, с уже настроенным R‑7 runner:

```powershell
npx playwright test --project=r7-desktop tests/r7-desktop/developer-refresh-comments-release.spec.ts --workers=1 --retries=0 --reporter=list,json
npx playwright test --project=r7-desktop tests/r7-desktop/line-legend-color-release.spec.ts --workers=1 --retries=0 --reporter=list,json
npx playwright test --project=r7-desktop tests/r7-desktop/milestone-creation-release.spec.ts --workers=1 --retries=0 --reporter=list,json
```

DEV03 exact можно выделить `--grep 'DEV03 exact1041784'`; DEV02 editor —
`--grep 'DEV02: cell.*native editor'`. LINE spec уже параметризован 4/5/6 рядами;
`SLIDER_LINE_CATEGORY_COUNT` допускает 3..8, default4. Не использовать1точку:
это принятая пользователем особенность, не LINE‑002. Gantt spec проверяет именно
первую новую веху после native смены цвета, затем вторую, Escape, соседей/restart.

### Ручная native проверка cancel для основного агента

1. В редакторе обычной bar/line с несколькими точками зафиксировать значения и
   состояние связей. Нажать верхнюю кнопку с tooltip **«Привязки к данным»**
   (`TopPanel externalLink`, иконка цепочки). Откроется модалка **«Привязки»**.
2. Выбрать **«Из другого файла»**: это `links.add {type:'file'}`, а не «сменить
   файл» существующей связи. Дождаться настоящего системного выбора файла.
3. Нажать системную **«Отмена»** (отдельно повторить Escape при наличии native
   фокуса). Без restart нажать сегмент/легенду и открыть штатное меню.
4. Повторить шаги1–3. Данные и число связей должны совпасть с baseline;
   `ignoreEvents` отсутствует как supporting read, но одного класса недостаточно:
   обязательна фактическая native реакция диаграммы. Сделать screenshot.
5. Позитивный контроль: снова «Из другого файла», выбрать валидный XLSX,
   закрыть preview без применения; проверить восстановление взаимодействия.
   Затем Save chart/host и restart: отмена не создала связь и не изменила данные.

`XlsxPreviewDriver.importFile` напрямую вызывает openXLSXSpreadsheetPreview и
явно не автоматизирует picker. Его использование для cancel было бы неверным
сценарием. Отдельный автоматический cancel spec не добавлен: публичного native
OS picker seam в найденных FW drivers нет (`TESTABILITY_GAP`); основной агент
выполняет именно native GUI, без подмены resolver/mock/API.

## Изменения тестов и дальнейшие шаги

Assertions действующих specs менять не требуется. Разрешённая минимальная правка
developer-refresh-comments-release.spec.ts обновляет только sourceBasis до полного
commit36c00b5c и описание ограничений raster; бизнес-действия и expected сохранены.
Новые модули/рёбра исполнения не добавлялись. Курируемые карты обновляет основной
агент штатными генераторами обоих проектов; данный документ надо связать с
навигатором/retest report в его итоговом документальном commit.

Далее: идентифицировать установленный payload → выполнить команды последовательно
→ native cancel → сопоставить receipts/screenshots/disk/readback с прежним FAIL.
До этого все пять направлений нового пакета `NOT_RETESTED`; source fix не PASS.

## Addendum: readiness native CF edit, 14.10

В разрешённом новом payload initial imports negative CF проходят: receipts
`conditional-rule-transitions-notEqual-1791967040954.json` и
`conditional-rule-transitions-notBetween-1791967058300.json` содержат
соответственно4.999/3.999, ожидаемые
negative rules и красный table/chart. Отказ первого последующего ввода5/4
происходит до native click: `cell target вне native viewport`. Это testability
failure, не подтверждение прежнего дефекта negative CF и не PASS всего сценария.

Точечное чтение `conditional-rule-transitions-release.spec.ts` показывает:
каждая итерация закрывает панель кликом chart и снова открывает native кнопкой;
`waitSpreadsheetReady` ждёт ненулевые main/canvas bounds и cumulative cell sizes,
но не фактическую доступность B2 после открытия. `editNative` до исправления
единожды вычислял центр B2 и немедленно бросал исключение при неверном hit.
Receipts не содержат геометрию, PNG/trace в test-results отсутствуют; конкретный
перекрывающий элемент в прошлых запусках `UNKNOWN`. Анимация/clipping — гипотеза,
а отсутствие retry actual hit — непосредственно подтверждённый пробел helper.

SocratiCode: FW green2123 chunks, active watcher; graph query spec — пять imports
(config/CDP/fixture/slider driver/R7Application), impact depth2 —0 consumers.
Linked поиск Luckysheet cell geometry подтверждает cumulative row/column basis
и screenshot fingerprint observer. Карта FW содержит spec, новый модуль не создан.

Разрешённый минимальный fix только в этом spec: poll настоящего B2 center/hit,
clipping к local viewport и frame-chain hit; два последовательных native targets
должны отличаться менее0.5px. Только затем выполняется прежний native click,
exact getRange, native doubleclick/contenteditable/keyboard. На успехе и ошибке
прикладывается `CF-native-cell-geometry` (bounds/scroll/viewport/hit/reason).
Проверки чисел, формул, RGB±3, CF rules, соседей и source SHA не изменены.
Ни API scroll/select/value, ни DOM click не добавлены. Неразрешённая неоднозначность
frame/grid и неверные cumulative sizes по-прежнему fail-closed. Runtime ретест
выполняет основной агент отдельно; сам helper fix не доказывает исправление GUI.
