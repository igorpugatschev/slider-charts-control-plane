# DEV02/03: native обновление и восстановление линии — 09.10.2026

Статус: PRIMARY_RUNTIME_COMPLETE. DEV02 — FAIL для cell ribbon/manager,
editor-контроль PASS; DEV03 — FAIL по canonical raster invariant.
Файл тестов: `charts-autotests/tests/r7-desktop/developer-refresh-comments-release.spec.ts`.
Существующие файлы драйверов и product source не изменены. В Bitrix ничего не писать.

## Basis и research gate

Нормативное основание — ответы разработчика 1041626 (Р‑7 Таблицы: лента и менеджер
не обновляют, редактор обновляет) и 1041784 (после empty/recovery линия тонкая,
открытие/сохранение редактора восстанавливает толщину). Независимые входы:
Data!A1:D2, заголовки Январь/Февраль/Март, серия 1, числа 10/20/30 → 11/21/31.
Три точки вместо нерабочего домена одной точки. Canonical line использует
default глобальную толщину; custom per-segment widths не задаются.
Первый fixture с segmentBorderWidth 4 не пригоден для нормативного вывода о
сохранении массива: удаление всей строки может удалить per-row style.
Потеря этого массива сама по себе не доказывает замечание 1041784.

Core 9d4c1204016dbae3cdc1c1fbd6e2cf1ee772d017; desktop
b3ad513d45a6eca8676d56affa06e5a3b46ea56a. Payload commit UNKNOWN:
свежий source не доказывает версию установленного кода. Host/plugin версии
базового этапа 2025.4.1.1604 /11.0.1.

Реальные SocratiCode вызовы этого исследования:

- codebase_health: Docker/Qdrant/native Ollama/nomic GREEN.
- codebase_status: core 3554 chunks/1162 files/4254 edges; FW 2103 chunks/343 files/872 edges;
 desktop 2434 chunks/194 files/267 edges; watchers active.
- codebase_context_search FW: NO_CONTEXT_ARTIFACTS. Проверены канонический
 PROJECT_STATUS и сценарии exact-content; это не отсутствие MCP.
- includeLinked search: `R7 refresh external data links ribbon spreadsheet driver`,
 `categories-data-links-release nativeRefresh links manager startR7Desktop`;
 core search `update charts links ribbon R7 spreadsheet updateAll line segmentBorderWidth`.
- symbols update-all/plugin.ts: startDialog/startUpdate/updateAllCharts;
 main/plugin.ts: updateChartDependencies. Первый неоднозначный flow уточнён
 file hint, без предположений о связи двух одноимённых функций.
- flow updateAllCharts: updateR7Chart → updateDataFromLink → updateChartDataFromLink;
 justGetImage → getSaveOnlyEditor → SaveOnlyChartEditor → image/serialize.
- graph chartUtils.ts: imports index/chartsData/r7Utils/controllers; consumers
 copyStyle/updateCharts, data-links-manager/plugin, update-all/plugin.
- impact chartUtils depth 2 подтверждает соседние consumers; main/plugin impact
 0 — entrypoint, не доказательство отсутствия dynamic callers.
- graph r7-application.ts: 6 imports,122 consumers, включая spreadsheet-local-probe.

Точное чтение подтверждённых файлов: loader/plugin.ts 93–145, update-all/plugin.ts,
chartUtils.ts 7+, data-links-manager/plugin.ts 62–115/202–214,
GlobalLinksManager.svelte getGrouped, r7Utils.ts 424+/658+,
r7-spreadsheet-local-probe.spec.ts, categories-data-links-release.spec.ts,
r7-application.ts и SliderDiagramDriver.saveChart.

## Узлы, связи, вход и выход

Лента `#btn-update-chart button` → startModal(update-all) → YesNoDialog →
native «Да» → updateAllCharts → getAllCharts → фильтр linked, кроме legend →
updateR7Chart. Для cell getAllCharts перебирает GetSheets/GetAllOleObjects;
для slide GetPresentation/GetSlides/GetAllOleObjects. Это две ветви одного
продуктового workflow, не допустимость подмены spreadsheet презентацией.

updateR7Chart: внешний XLSX + link metadata → updateDataFromLink → числовое
состояние → justGetImage с сохранённым targetSize/scale 2 → serialize →
createOleObject по исходному objectId. Recovery риск: изменение массива стилей
при пустых данных или растеризация SaveOnly пути. UI и serialized styles
проверяются раздельно.

Менеджер `#btn-links button` → startModal(data-links-manager) → GlobalLinksManager
в grouping charts → кнопка строки «Обновить» → updateChart → updateR7Chart.
Общая updateAll только для slide; для cell доступна **строчная** update.
Отсутствие общей кнопки в cell не считается багом.

Редактор: публичная кнопка с tooltip «Обновить данные из привязок», затем
штатное подтверждение `.bt_update` при появлении менеджера. Save — реальная
native кнопка дискеты; бизнес refresh никогда не вызывается через API.
Native geometry и hover — DYNAMIC_RUNTIME; отсутствие/перекрытие public target
даёт TESTABILITY_GAP, а не продуктовый дефект.

## Реализация и покрытие

Шесть E2E cases: cell ribbon/manager/editor; slide ribbon как positive host
control; slide external populated → empty → restored → editor-save для толщины;
**отдельный exact1041784**: native selectA 1/Shift-selectD2/Delete во встроенной
таблице, включая заголовки, native editorSave, ribbonRefresh из неизменённого
источника 10/20/30, screenshot до редактора, restart, editorSave-control.
В exact варианте повторный ribbon no-change пропущен: он мог бы замаскировать
самовосстановление первого изображения перед editor-control. Сам внешний
XLSX защищён SHA256 проверкой неизменности. Native cell coordinates получены
read-only из Luckysheet visibledatarow/column, подтверждены hit-test двух frames;
успешный Delete подтверждён чтением всех восьми ячеек. Это другая ветвь, чем
external-empty control, и она не подменяется им.

Дополнительный linked search: native embedded spreadsheet selection/Delete;
точное чтение formula-entry-native-revalidation.spec.ts point/selectCell/key,
Luckysheet readonly layout. Actual keyboard → vendor handler — DYNAMIC_RUNTIME.
Spreadsheet
target discovery адаптирован из существующего local-probe: URLdoctype spreadsheet,
точное имя файла, единственный target, прежний application/process lock.

Подготовка — отдельные synthetic XLSX/PPTX и fixture API установки внешнего
link. Она явно отделена от tested phase; диаграмма сначала сохранена и
переоткрыта. Чтение состояния — host SDK OLE модели до редактора: для slide
Slides.spTree, для cell текущий worksheet.objectRender.getDrawingObjects.
Одинарный файл/одна диаграмма/активный лист исключают неоднозначность.

Техники:

| Техника | Покрытие |
| --- | --- |
| Эквивалентности | cell/slide; ribbon/manager/editor; changed/unchanged; nonempty/empty/restored |
| Домен | host×route; разные файлы; link A1:D2, один ряд и три категории |
| Границы | первый refresh, повтор без изменений, переход 0 → 3 точки;2 точки остаются residual |
| Позитив |10 → 11/20 → 21/30 → 31; editor-control; restart readback |
| Негатив |empty/recovery без потери толщины; отсутствие изменения при no-change |

Карточки qa-test-design: K-TANG-VISUAL-STABLE-PROPERTIES,
K-TANG-TEST-DATA-ISOLATION, K-TANG-STATE-INTEGRATION,
K-TANG-E2E-USER-RESULT, K-SAVIN-REPRO-STEPS; conflicts пустые.

Runtime receipts содержат phase, исходный model, afterRefresh/noChange/restart,
empty/editorControl и package embeddings/media SHA256. Screenshot baseline,
empty, afterRefresh, restart, editor-control/failure приложены к тесту.
Serialized width equality — автоматический supporting check; **визуальная
толщина DEV03 требует просмотра screenshot основным агентом**. PASS модели
не закрывает чисто raster неисправность. Не использовать одинаковый image hash
как единственный expected: текст/антиалиас могут менять PNG без изменения стиля.

Тест не проверяет local source, 2 диаграммы,2 точки, unavailable source;
это residual coverage, не новые подтверждённые FAIL.
Широкий regression не запускается до первичного runtime и разбора seams.
Ни GUI, ни установщик этим субагентом не запускались.

## Проверка и запуск

TypeScript `npx tsc --noEmit` и targeted ESLint нового файла PASS.
Нужны runtime, результаты и собственная карта FW от основного агента.
Первый runtime выявил ошибки подготовки, которые не являются дефектами продукта:
cell cases остановились на host-focus до сохранения; slide-ribbon показал новые
значения в SDK, но старые после restart при недостаточном diskgate (лишь count 1).
Exact DEV03 не открывал data editor перед native cell coordinates.

Исправлены три узла: unique visible host/plugin frames; native публичная Save
кнопка с actual hit-test из проверенного migration-size-release helper вместо
неподтверждённого cell #id_main focus; после Save проверяются новая mtime и
**полное совпадение SDK model с JSON внутри единственной OLE** обоих форматов.
XLSX JSON читается balanced scanner из прежнего проверенного migration helper;
это test evidence parser, не копия продуктовой логики refresh.
EditorSave ждёт не только iframe removal, но и SDK commit.datasets equality.
Exact clear открывает XlsxPreviewDriver.openDataEditor, ждёт видимую таблицу,
проверяет строго selection A1:D2 после native Shift-click, затем все 8 пустых cells.
Первый запуск не даёт надёжного вердикта по сохранению/refresh; нужен новый запуск.
TypeScript и targeted ESLint после трёх исправлений PASS; GUI исправлений
этим субагентом не запускался.

Вторая серия подтвердила исправленную baseline/disk/restart подготовку cell,
но native confirm начался до создания plugin document. Screenshot содержит
loader, ошибка `doc undefined/querySelectorAll` относится к тестовому wait.
Исправлено: проверка `d/body/readyState` до selector; временное отсутствие host
явно маркируется TEST_TRANSIENT_FRAME, polling повторяется только для этой
метки и известных уничтоженных execution contexts. Неоднозначный frame,
посторонние TypeError и другие исключения не скрываются. Второй transient
отказ не считается результатом работы продукта; нужен новый runtime.

## Последняя адаптация public seams

Менеджер закрывается native plugin кнопкой `.window_header .control_close`:
подтверждено `plugin/dialog.html144–160` и screenshot текущего окна. Старый
host `.modal .close` не соответствовал фактическому native окну плагина.

После no-change Save может быть disabled: если полный OLE JSON на диске уже
равен полной SDK-модели, разрешён доказанный no-op. Иначе при недоступной Save
кнопке выполняется native viewport click + CtrlS; всё ещё требуются новаяmtime
и полное совпадение модели. Runtime diagnostics содержат выбранный action и
asc_isDocumentModified либо UNKNOWN. Не подменять это простым count1.

Существующий SliderDiagramDriver.openExistingChart использует presentation
Slides/controller и не пригоден для cell. Новая локальная native adaptation
читает soleworksheet OLE/transform и actual drawingcanvas, вызывает **readonly**
render.convertCoordsToCursorWR и wb.ConvertXYToLogic для обратной проверки,
проверяет actualCANVAShit и visibleouter scaled mapping. Native singleclick
должен выбрать исходный OLEid в controller.selectedObjects; затем native
doubleclick2 открывает редактор. asc_startEditCurrentOleObject не вызывается.
SDK методы/rendercanvas — DYNAMIC_RUNTIME, при недоступности TESTABILITY_GAP.

SocratiCode search подтвердил прежнюю API-only beginSpreadsheetEdit в migration
контуре; она не перенесена как tested business action. Exact fallback_reason:
**SDK_NOT_INDEXED** — installed host SDK не входит в пять канонических индексов.
Точное readonly чтение установленного
`C:/Program Files/R7-Office/Editors-2025.4.1/editors/sdkjs/cell/sdk-all.js`:
SHA256 `8C1B9172EE82971E5A02BF4FC9362A91BCE2F551FC7FD6F91FBE51E252BF088A`.
Подтверждены objectRender.convertCoordsToCursorWR→drawingArea,
wb.ConvertXYToLogic/ConvertLogicToXY и SDK retinaPixelRatio. Это navigation
evidence, не oracle чисел или толщины диаграммы. Никаких установленного SDK
изменений или дополнительных индексов не создавалось.

Exact1041784 теперь сохраняет только диаграмму после native очистки, затем
сразу ribbon refresh, как в сообщении разработчика. Промежуточный host Save
до ribbon исключён как лишняя предпосылка; empty SDK assertion сохранён.
Host full disk gate после проверяемого refresh и перед restart сохранён.
Typecheck/lint последней версии PASS, первичная optional-probe ошибка исправлена.

## Canonical default-width oracle и порядок 1041784

Serialized spPr.xfrm cell OLE имеет extX/extY 0, хотя cell anchors задают
картинку. Нулевая geometry давала click в top-left resize handle: selection
проходил, двойной клик не открывал редактор. Используется readonly
drawingBase.getGraphicObjectMetrics() с положительными anchor extents,
fallback actual graphic.x/y/extX/extY. Native interior и inverse SDK roundtrip
сохранены. SDK definition подтверждает absolute/one-cell/two-cell anchors;
запись Drawing сама использует metrics. Diagnostics содержат applicationId,
storedXfrm и actual metrics.

Toolbar «Слайдер Диаграммы» не заменяет edit: loader.startEditor вызывает
asc_pluginRun(main.guid,0) без исходного data; SDK OLE double-click передаёт
m_sData/applicationId/actual dimensions.

Canonical сценарий убирает custom segment 4. Comparison segmentBorderWidth
baseline→empty не является oracle. Global borderWidth сравнивается с исходным
effective renderer width, если числовое представление доступно; иначе UNKNOWN.

Primary invariant: при тех же данных, default style, геометрии и zoom
отображаемая толщина не меняется только от открытия/сохранения редактора.
PNG baseline/afterRefresh/afterEditor измеряются одинаково: detached Canvas
декодирует screenshot; blue RGB 91/155/213 mask с channel-fit tolerance 12
учитывает anti-alias coverage. Strip в x=.30/.38/.70 OLE width лежат между
маркерами; top 15% исключает легенду. Измеряются blue coverage и max vertical
run, усредняются три соседних pixel columns. Bounds берутся readonly SDK
corners и отличаются не более 2px. Baseline должен показывать blue line
(coverage>.35); after width≥70% baseline допускает субпиксельный raster.
Это metamorphic oracle, а не копия source алгоритма.

После restored screenshot/model/raster сразу выполняется exact native
editorOpen/Save и второй PNG до host Save/restart. Затем сохраняется
контрольная model и проверяются durable disk/restart. Render-only замечание
оценивается независимо от последующей проблемы сохранения.
Недоступный blue baseline или несовпавшие bounds — precondition/testability,
а не product defect. Review трёх PNG остаётся обязательным.

Дополнительное source подтверждение oracle-аудита: SocratiCode symbols нашёл
ensureLineSegmentStyleArrays в `src/utils/chartjs/lineSegmentStyleUtils.ts:157`;
flow ведёт к getBaseLineWidth/ptToPx/toResizedArray. Graph — 10 consumers,
включая lineChartDataService, lineChartData/composite/radar, selection/menu и
собственный unit test; impact depth 2 — 24 files, включая editor/index и
data-links-manager. Exact source157+ задаёт длину segment arrays равной
dataset.values.length; unit test явно обнуляет все три массива при values=[].
SpreadsheetAdapter.onBeforeUpdateFromSheet98+ меняет pointsCount и datasetsCount.
Это поддерживает отказ от необоснованного сохранения per-segment массива при
полном удалении строки; пользовательский raster invariant остаётся отдельным.

## Native refreshLink locator и результаты primary проверки

Последний editor-control успешно открывает cell OLE через native interior,
но старый helper имел два дефекта: hover coordinates были не scaled; фильтр
`.tippy-box[data-state="visible"]` не соответствовал controller. Exact source
`tooltip.ts` использует hidden=true/false без data-state и без `_tippy`.
`TopPanel.svelte:143` связывает refreshLink с ChartLinksManager.refreshDataLinks;
icons.ts задаёт уникальный SVG path prefix `M1.64816 1.64816`.

Новый helper использует shared nativePoint для hover и click (scale/borders/
plugin/host/top hits), сначала подтверждает единственный visible refreshLink
icon, затем actual visible tooltip с точным текстом. Никакого DOM click,
вызова tooltip show или бизнес API refresh нет. Source graph TopPanel импортирует
8 модулей, включая ChartLinksManager; tooltip имеет 5 consumers. Symbols/flow
refreshDataLinks→updateChartDataFromLink→batchProcessLinks/batchGetData/resolve/
endChange подтверждены; impact ChartLinksManager depth 2 затрагивает TopPanel
и web-specific/index. Qualified flow имя сначала не нашлось, повтор с
entrypoint `refreshDataLinks` и file hint успешен. Typecheck/lint/diff-check PASS.

Primary результаты, переданные основным агентом:

- DEV02 cell ribbon и manager — FAIL: baseline/save/restart preparation
  подтверждены, внешний источник 11/21/31, целевой model/UI остаётся 10/20/30.
  Manager receipt `developer-refresh-cell-manager-change-1791537748117.json`
  достиг complete и restart. Positive editor-control выполняется отдельно.
- DEV03 canonical exact — FAIL с независимым pixel oracle:
  `developer-refresh-slide-ribbon-embedded-empty-1791539241353.json`.
  Три blue coverage baseline 3.30/2.20/3.38 → после ribbon .27/.21/.26 →
  после editor Save 3.32/2.36/3.35. Данные восстановлены, bounds отличаются
  не более 1px. Primary четыре шага завершены до вторичного host Save.

Вторичный disk gate отказ после primary UI проверки не является отдельным
подтверждённым багом: serialization/dirtiness/save prerequisites требуют
отдельной оценки. Нельзя смешивать primary FAIL с этой INCONCLUSIVE проверкой.
Slide control с неверной fixture chartType также не даёт product verdict.

Focused editor retry остановился на первоначальном restart count 0 в стандартном
5s poll, до refresh поведения. Введён общий SDK open gate: до запуска читаются
полные disk OLE models; после открытия подтверждаются exact URL title, реальный
isDocumentLoadComplete, нужный SDK document (slide/worksheet), OLE count и полный
SHA canonical disk models. Timeout 30s относится к этим конкретным readiness
условиям, а не к product result. В attachments сохранены expected и последний
фактический state (load-probe kind, worksheet, slide count, Format, models).
Неизвестный load API не подменяется предположением о готовности. Временные frame
ошибки повторяются выборочно; ошибочная новая session закрывается при отказе.

Последний editor-control достиг реального refresh: SDK после native Save
содержал 11/21/31, но snapshot до завершения async refresh ещё был 10/20/30.
Отказ строгого сравнения со старым snapshot — ошибка тестового ожидания,
не дефект продукта (`developer-refresh-cell-editor-change-1791540560550.json`).
Теперь editor refresh передаёт независимый target из synthetic XLSX и ждёт его
применения в current model перед Save/snapshot. Save после refresh сравнивает
полные datasets с этим завершённым состоянием; обычный Save по-прежнему строго
сохраняет текущие datasets. Поля rows/options/styles не исключаются из oracle.
Новый focused runtime завершён основным агентом; test basis не изменён.

## Окончательный editor-контроль

`developer-refresh-cell-editor-change-1791540858324.json`: status **passed**,
phase **complete**. Последний focused report final3 — **1 PASS**.
Receipt точечно прочитан: afterRefresh, noChange и restart содержат
одинаковые независимые значения **11/21/31**. Это positive контроль маршрута
редактора для DEV02: native OLE open, source-confirmed refresh button,
завершение async обновления, native Save, durable disk и повторное открытие.

Таким образом, отказ ribbon/manager не объясняется неверным XLSX, недоступным
внешним файлом или ошибочными ожидаемыми числами: тот же подготовленный формат
и диапазон обновляются через редактор. Первоначальные неудачи control runner
описаны выше как исправленные preparation/oracle ошибки, без продуктовых багов.

Основной агент сообщил итоговые gates: typecheck, scoped lint и **461 unit PASS**.
Raw lint по ignored generated artifacts не является продуктовым отказом;
скорректированный scoped запуск PASS. Новых изменений spec после этого receipt
нет; карты, commit и push выполняет основной агент.

```powershell
$env:SLIDER_R7_RUNNER_ENABLED='true'
npx playwright test --project=r7-desktop tests/r7-desktop/developer-refresh-comments-release.spec.ts --workers=1 --retries=0 --reporter=list,json
```

Запуск из `charts-autotests` только в свободной общей GUI lane. Locator timeout
перед tested-refresh классифицировать как precondition/testability, не FAIL
продукта. Ошибка после real refresh требует сверки входа, модели и screenshot.

## Независимый аудит DEV03: oracle толщины после all-empty

Core `9d4c1204016dbae3cdc1c1fbd6e2cf1ee772d017`; desktop
`b3ad513d45a6eca8676d56affa06e5a3b46ea56a`. Последний проверенный
SocratiCode status core GREEN3554chunks,1162files/4254edges, watcheractive;
FW GREEN2103chunks,343files/872edges. Эти значения относятся к проверенному
research basis, а не новой проверке статуса непосредственно во время GUI.
Установленный payload→source commit **UNKNOWN**. Совпадение имён алгоритмов
не доказывает, что установленный пакет содержит именно этот commit.

Выполненные инструменты независимого аудита:
`codebase_search(includeLinked:true)` с запросом
`lineChartDataService line borderWidth default segment contexts segment style empty data`;
он нашёл `lineSegmentStyleUtils.ts`, `lineChartDataService.ts` и отдельные
annotation defaults (последние не использованы как oracle линии диаграммы).
`codebase_graph_query(src/utils/chartjs/lineSegmentStyleUtils.ts)` подтвердил
1import в utils/index и10consumers: lineChartDataService, compositeBarChartData,
lineChartData, radarChartData, radarChartController, lineSegmentSelectionController,
lineSelectionController, lineContextMenu, lineSegmentContextMenu и собственный
lineSegmentStyleUtils.test.ts. Точные найденные участки прочитаны для
exact-content verification. Дополнительные symbol/flow/impact для этого
узкого переаудита не выполнялись: подтверждены прямые вызовы и importedges,
не заявлен полный runtime-граф или весь blast radius.

Алгоритмический путь source:

1. `src/chartsData/lineChartData.ts:93` — getNewDataset;
   строка95 задаёт `dataset.options.borderWidth=[ptToPx(2.25)]`, то есть3px,
   затем ensureLineSegmentStyleArrays заполняет настройки сегментов.
2. `src/utils/chartjs/lineSegmentStyleUtils.ts:93` — getSegmentBorderWidth:
   если вход не array либо элемент по индексу не number, возвращаетundefined.
   Для пустого массива `[]` и восстановленного point0 результатundefined.
3. `src/charts/chartjs/line/lineChartDataService.ts:266` получает width через
   getSegmentBorderWidth(segmentBorderWidth,pointIndex).
   В point options на строках270–275 `segment.border.width=segmentBorderWidth||0`.
   Так `[] → undefined → 0`; это уже конкретная ширина, а не отсутствиеoverride.
4. В dataset options строки370–373 задают глобальную толщину из
   dataset.options.borderWidth[0]*scaleFactor, иначе chartdefault*scaleFactor.
5. В callback segment.borderWidth строки387–390 используется
   `width!=null ? width*scaleFactor : undefined`. Вход0 не null, поэтому
   возвращается0 и перекрывает глобальную толщину3 вместо её fallback.

Это source hypothesis возможного рассогласования общего и посегментного
алгоритмов при восстановлении данных. Нельзя объявлять потерю custom4
самостоятельным дефектом: после all-empty старые сегменты могут быть удалены.
**Oracle custom4 исключён**. Независимый пользовательский invariant — обычная
линия с канонической общей толщиной3 до очистки должна вновь отображаться
обычной линией после возврата тех же непустых значений, без открытия editor
ради восстановления внешнего вида. Подтверждение требует actual GUI/raster
и состояния до/после real refresh плюс editor healing control. Одно только
`segmentBorderWidth=[]` не является FAIL. Сравнивать нужно globalwidth,
фактическую callback/отрисовку и сохранение/restart на установленном payload.
Аудитор GUI и код не менял; runtime-результат фиксирует основной агент.
