# Четыре Windows host: подготовка Р7 Таблиц20.10.2026

Scope: source/installed read-only research. GUI, установка, licensing,
product source и другие документы не изменялись. Результаты PP/Excel/Р7
Презентаций не являются PASS Р7 Таблиц.

## Поддержка установлена или предполагается

Фактически прочитан installed
`C:/home/qa/AppData/Local/R7-Office/Editors/data/sdkjs-plugins/{CBDE4269-B6EB-4EDE-82F4-0DC75A77D64E}/config.json`:
version12.0.0-rc.3, GUIDasc.{CBDE4269-B6EB-4EDE-82F4-0DC75A77D64E},
EditorsSupport=[slide,cell], events=[onDocumentContentReady]. Это один установленный
плагин, объявленный для обоих Р7 host, а не доказательство успешного native
insert/Edit/save в Таблицах. Installed runtime qualification — NOT_RUN.
Source `plugin/config.json` подтверждает обе support-ветви.

Core c9cee5975da2fa79e02af9bca4c6908cc7495bd4, desktop21ec720;
payload→source UNKNOWN. Health/embedding core green3725chunks, graph1190files /
4382edges, watcher active. SocratiCode query `r7 spreadsheet editorType cell
supportedEditors insertOleObject editOleObject`, includeLinked=true, нашёл
R7ExcelAdapter и update-all/data-links-manager.

## Уже исполняемые TS сценарии

Из корня charts-autotests, только в согласованном GUI слоте:

`npx playwright test --project=r7-desktop tests/r7-desktop/developer-refresh-comments-release.spec.ts --grep 'DEV02: cell' --workers=1 --retries=0 --output=artifacts/r7-cell-refresh-<run-id>`

Три cell routes: ribbon, manager, editor; отдельный собственный XLSX создаётся
ExcelJS. Suite содержит `SpreadsheetDiscovery` с doctype=spreadsheet,
unique target/title, SDK wb/objectRender и OLE disk identity guard. Внутри
используются controlled setData и XlsxPreviewDriver import seam: это integration
с native refresh/save/reopen, не доказательство каждого native import picker.
До принятия результата проверить актуальную recovery/path квалификацию.

R7 CF suites:
`tests/r7-desktop/conditional-chart-colors-release.spec.ts`,
`conditional-priority-release.spec.ts`, `conditional-rule-transitions-release.spec.ts`,
`developer-cf-comments-release.spec.ts`, `bar-xlsx-conditional-formatting.spec.ts`.
Они преимущественно создают PPTX и используют slide host; наличие общего editor
не делает их автоматически тестами Р7 Таблиц. Native CF четырёх сценариев
на cell требует отдельного host adapter и фиксации границ.

Настройки: SLIDER_R7_RUNNER_ENABLED=true, SLIDER_R7_EXECUTABLE,
SLIDER_R7_DEBUG_PORT (обычно8080), SLIDER_R7_ARTIFACT_ROOT=новый run каталог.
Проверки запуска единичного host сохраняются: runningR7Processes учитывает
editors/DesktopEditors, порт/pid/executable owner, unique application lock.
R7Application.openPresentation(file) передаёт путь даже для XLSX, но default
discovery ищет presentation; поэтому cell требует явный SpreadsheetDiscovery.
Нельзя просто открыть XLSX через default presentation discovery.

## Алгоритмы и граф

- `src/r7-specific/utils/r7Utils.ts:50` getSpreadsheetOleInfo извлекает GUID,
  m_sData, objectId и размер в mm из drawing; slide использует другой API/units.
- Там же:87 createOleObject: cell+create вызывает AddOleObject, идентифицирует
  новый drawing относительно прежних, ожидает до80×25ms; positioning при наличии
  positionMm пересчитывает обе стороны two-cell anchor. Update должен сохранить
  object ID/размер; отсутствие ID/некорректный preview не допускается.
- Там же:508 getAllCharts: slide перебирает slides; cell — GetSheets /
  GetAllOleObjects, привязывает Parent sheet и фильтрует application GUID.
- `src/r7-specific/utils/chartUtils.ts:8` updateR7Chart: updateDataFromLink →
  cell getSpreadsheetOleInfo → image export → createOleObject(data.serialize).
  Проверки positive frame width/height и image действуют на cell.
  Дополнительный dirty-history fix с SetDocumentModified после longAction
  действует **только slide**; его прохождение не означает cell save PASS.
- `src/r7-specific/controllers/r7ExcelAdapter.ts`: режим local workbook зависит
  от editorType=cell; импорт native данных/форматов и file-preview — разные input
  routes. Native colorScale parsing около201 не передаёт scalePoints в этой
  ветви: не переносить file-parser evidence на local workbook без проверки.

SocratiCode flow updateR7Chart подтвердил updateDataFromLink,
getSpreadsheetOleInfo→unwrapSpreadsheetDrawing, justGetImage и history helpers.
Конкретная полиморфная chart/image ветвь — DYNAMIC_RUNTIME; граф не означает
прохождение каждого типа. Impact chartUtils depth2: copyStyle/updateCharts,
data-links-manager, update-all, chartUtils.test, далее copy-style plugin.
Вызовы Asc.executeMethod и SDK drawing callbacks требуют runtime proof,
а не придуманного полного AST edge.

## Native квалификация host и persistence

1. В отдельном own run создать blank XLSX, записать до запуска SHA/ZIP состав.
   Открыть Р7 Таблицы; подтвердить unique CDP doctype=spreadsheet, actual
   LocalFileGetSourcePath, название листа и wb SDK. Не ограничиваться title:
   ранее recovery мог давать чужой контент при ожидаемом title.
2. Открыть вкладку Slider; из plugin frame read-only подтвердить
   Asc.plugin.info.editorType=cell, установленный editorVersion и payload hash.
   Наличие файла config и записи версии — только preflight, не product PASS.
3. Native вставить bar, задать простые2категории/1ряд, SaveChart. До/после
   сравнить число OLE на собственном worksheet, GUID и unique data.id;
   нативно сохранить XLSX CtrlS. Проверить xl/embeddings/*.bin и drawing anchor,
   модель на диске, размер, preview. Продуктовые setters здесь не замена input.
4. Native doubleclick OLE: использовать worksheet.objectRender actual drawing
   canvas, convertCoordsToCursorWR и inverse wb.ConvertXYToLogic roundtrip;
   подтвердить hit canvas, visual selection и тот же ID. Не пользоваться slide
   координатами. Такой host-specific helper уже есть в developer-refresh suite.
5. Изменить данные, SaveChart/CtrlS → disk полная модель → полностью закрыть
   только собственный Р7 host → newPID → тот же source path/worksheet/OLE ID →
   native Edit. Подтвердить данные, preview/anchor и отсутствие лишних OLE.
   R7session.close принудительно завершает own process; recovery identity gate
   обязателен, stale cache не очищать глобально ради получения PASS.

## CF очередь после host smoke

Переиспользовать qualified source XLSX и независимый literal oracle:
extra12 inclusive, edges20 top/bottom%, custom scale0/4/10 и remaining29 manager
перестановка. Каждый host получает own document/chart/source provenance,
native fromTable, минимум3opaque interior probes на целевую ненулевую ячейку.
Нули — MODEL_ONLY;1LSB — review; manager user-action oracle отдельно от
fg-only import equivalence. File-preview, local native workbook и external
live workbook хранить разными сценариями, не считать их одним покрытием.

На каждом case: import/Cancel/Confirm или Refresh → model+visible raster →
SaveChart/host CtrlS → disk → newPID/Edit. R7 cell вызывает иной OLE SDK save,
поэтому даже общий Luckysheet FAIL должен быть подтверждён в этом host.
Нельзя напрямую запускать ms-cf-capture9335 на Р7iframe8080: переиспользовать
pure compareSnapshot/fixture manifests, выделив read-only frame adapter с own
ID/exacthost/sourcehash, а не MS facade alias или R7 slide фальшивую оболочку.

До runtime подтверждения вкладки/insert/Edit/cell persistence —
TESTABILITY_GAP/NOT_RUN, не дефект только из-за адаптера. Общий Windows GUI lane
остаётся последовательным; fixture generation, unit oracle, source research
и обработка завершённых receipts выполняются асинхронно независимо.

## Одновременные R7 slide/cell: отдельный research, не runtime обещание

20.10.2026: без запуска приложения/CLI и без вмешательства в активный host.
SocratiCode search includeLinked нашёл R7Application/license-run-lock и исторический
INVALIDATED_TEST_RUN BUG-R7-BAR-023 (параллельное владение license state не было
доказано). Graph R7Application:6imports,136callers — изменение общего launcher
имеет большой blast radius. Exact source: src/r7/windows/r7-application.ts104–210,
process-backend.ts35–94, license-run-lock.ts18–64, cdp/cdp-targets.ts.

Текущий Windows launcher приобретает application lock, запрещает любой уже
работающий editors/DesktopEditors и владельца debug port, запускает только
`--ascdesktop-support-debug-info` плюс файл либо `--new:slide`. Session.close
завершает own PID tree. Следовательно два независимых R7Application сейчас
**не совместимы с параллельным запуском**: второй обязан fail-closed. Разные
artifactRoot не дают изоляции — process/port guard останется глобальным.

Ни подтверждённого Windows --user-data-dir/--profile-directory, ни qualified
single-instance override в исследованных adapters/docs/tests нет. Chromium flags
нельзя приписывать R7 executable. Нет доказательства, что два произвольных debug
port дадут отдельные профили, лицензию и plugin state. Не менять профиль/ключи,
не обходить lock ради четырёх jobs.

CDP /json по структуре возвращает массив targets; selector отбирает уникальную
presentation по doctype и title. Cell требует отдельный doctype=spreadsheet
selector. Это допускает архитектуру нескольких targets, но **не доказывает**
фактическую одновременную жизнь двух документов, отсутствие shared editor/focus
state или корректность двух независимых SDK. Это DYNAMIC_RUNTIME/NOT_RUN.

Минимальный безопасный проект адаптера — новый opt-in session-group coordinator,
не ослабление существующего R7Application:

1. Одна group владеет прежним глобальным application lock, исходным snapshot
   процессов/порта, единственным verified host PID/path и generation token.
   Без неизвестных owners; существующие single-session callers не менять.
2. Native открыть два собственных документа в этой group. Получить два уникальных
   targetId/WebSocket, exact filename/path, doctype, SDK document identity и
   unique chart/OLE IDs. Не выбирать просто первый target и не путать title с
   абсолютным путём. Проверить, что подключение второго не изменило первый SDK.
3. Выдать document leases (slide/cell) на generation. Read-only snapshots и
   вычисления могут идти Promise.all; trusted UI ввод, host dialogs, editor
   open/close и Save должны проходить общий UI mutex с повторной проверкой
   foreground/target/hit перед каждым действием. Одновременные jobs не означают
   одновременные клики в одном Windows desktop.
4. Document lease.close отключает только свой CDP после native закрытия своего
   документа и проверки disk/dirty state; **не** taskkill. Процесс закрывает
   только group, когда leases отсутствуют. Никакого foreign document cleanup.
5. Полный restart — group barrier: запрет новых операций, дождаться обеих jobs,
   сохранить/закрыть оба own documents, disk receipts; завершить owned PID tree,
   доказать PID gone, начать новую generation, reopen оба exact paths, заново
   квалифицировать target/SDK/OLE и лишь затем отпустить barrier. Старые leases
   fail-closed. Один job не может перезапускать host под вторым.
6. License/profile/install tests остаются exclusivity barrier для всей group;
   SharedKeyLedger не заменяется локальными ключами или повторной активацией.
   Состояние лицензии общее, пока обратное не доказано.

До реализации нужны fake-backend unit: foreign owner, ambiguous targets,
wrong doctype/path, stale generation, cancelled lease, failed save/restart,
cleanup без удаления lock при живом PID. Затем один ограниченный runtime smoke:
slide+cell simultaneous existence → независимые readback → поочерёдный native
edit/save → disk обоих → общий restart → reopen обоих. Только он квалифицирует
multi-document group. Сейчас готового executable group adapter нет: **DESIGN_ONLY,
NOT_IMPLEMENTED/NOT_RUN**. Полные4host jobs могут асинхронно готовить fixtures,
проверять source/evidence/unit; native UI и R7 restart пока требуют очереди.
