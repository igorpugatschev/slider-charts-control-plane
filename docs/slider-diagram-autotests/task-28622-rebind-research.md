# 28622 — native перепривязка каскада с изменением ширины

Дата:08.10.2026. **Три GUI-сценария1/2/3 PASS; общий контракт в Р‑7 подтверждён.** Итог и ограничения: [вердикт28622](task-28622-r7-verdict.md). Ниже сохранена история исследования и предпосылок; прежние NOT_RUN относятся к этапам до финальных receipts.

## Требование и независимый oracle

Карточка28622, сообщение1035632: «Добавить привязку с большим числом колонок, чем занято сейчас», затем обновить; «ОР: данные обновлены, ошибок нет». Исходная среда сообщения — MS PowerPoint/Windows11. Оригинальный пользовательский MS pipeline и вложение здесь не воспроизведены. Проверяется общий пользовательский контракт в Р‑7: существующие данные из двух категорий, новая привязка одной/двух/трёх категорий, обновление собственных Excel чисел и сохранение результата.

Минимальный независимый пример: исходные10/20; baseline source100/200; source трёх колонок100/200/300; refresh101/201/301. При ширине1 обновляется только первая привязанная категория, вторая непривязанная200 сохраняется. Никакое соседнее значение не удаляется без пользовательского действия. После Cancel модель и disk SHA неизменны. После ошибки отсутствующего листа старая рабочая привязка и модель восстанавливаются. После успешного сохранения одна OLE содержит всю ожидаемую модель; restart восстанавливает её точно.

## Версии и research route

Core `eb5c5c517bc8caa65647275c3a285a94d1a2ff02`; desktop `8a987e158eb777218bfce7378eb870ccef9abe88`. Р‑7 Desktop2025.4.1.1604. Установленный payload→source commit **UNKNOWN**. Исходники read-only.

SocratiCode08.10: health Docker/Qdrant/Ollama external/nomic зелёный; core3437 chunks, watcheractive, последнее incremental0files798s; graph1143files/4201edges, age75450s. Commit core не изменён, graph возраст отмечен отдельно. Ранее context_search и linked search для данного блока завершились реальным300s timeout: `fallback_reason=TOOL_UNAVAILABLE(timeout)`, exact чтение известных путей. Существующий framework map lock с commitc587bdc старше текущего checkpointbb53270: новые nodes отсутствуют; основной агент обновляет обе карты перед следующим commit. Markdown-граф SocratiCode не заявляется.

Symbols: `ChartEditor.getNewRange`252. Flow `ChartSpreadsheetController.applyChanges`150 возвращает convertCurConfigToHideContext и ошибочно одноимённый utils.add; связь с instance linksController.add подтверждена exact source, dynamic dispatch отмечен **DYNAMIC_RUNTIME**, графовая одноимённая связь не считается доказательством. Impact `chartDataLinksController.ts`:17 файлов, включая ChartDataBase, ChartControllerBase, ChartLinksManager, ChartEditor, R7 plugins main/loader/globallinks/migration, copyStyle selection и MS updateservice. Exact source-verification:

- `src/controllers/editor/chartEditor.ts`165–270: preview читает выбранный диапазон/лист, Apply создаёт новый диапазон и DataMerger. getNewRange выбирает свободную позицию среди существующих links.
- `src/controllers/spreadsheet/chartSpreadsheetController.ts`150–182,784: Apply добавляет новые links, меняет позиции старых; hasIntersections запрещает перекрытия.
- `src/controllers/dataLinks/chartDataLinksController.ts`89–165: add создаёт UUID, remove удаляет связь, данные datasets не очищает.
- `src/views/svelte/DataLinksManager.svelte`57–65,95–150: штатные AddFile/Удалить/Изменить файл/Обновить.
- `src/views/svelte/DataMerger.svelte`: #btApplyRangeMerge/#btBreakRangeMerge.
- `src/r7-specific/r7FileSystemAdapter.ts`28–52: selectSheetFile→OpenFilenameDialog→callback path.
- `src/controllers/dataLinks/chartLinksManager.ts`106–144: path change, чтение прежнего range/sheet; ErrorModal→history undo при отсутствующем листе.
- `src/views/svelte/chartSelectionScreen/ErrorModal.svelte`, Modal.svelte: штатная кнопка закрытия ошибки.
- `plugin/vendor/luckysheet/luckysheet.umd.js.map`, sourcesContent handler.js: trusted mousedown на #luckysheet-cell-main; Shift endpoint selection. Name-box input в данной fork не найден. Координаты берутся из actual cumulative visibledatarow/column; exact selection читается через getRange, без API установки.

## Уточнение бизнес-процесса

AddExcel **не означает замену перекрывающей link**. Нельзя ожидать автоматически одну link вместо прежней: source выбирает свободное место и сохраняет старую. Поэтому тест сначала создаёт durable baseline link2, проверяет две фактические категории, затем штатно удаляет только привязку с exact guard сохранённых100/200, после чего AddExcel width1/2/3 размещается0/0. Это явная пользовательская последовательность удаления/создания связи, а не скрытая API-замена. Для width3 проверяется обязательный literal trigger «больше колонок, чем занято»: непосредственно перед AddExcel actual two-category data присутствует.

Старая `categories-data-links-release.spec.ts` width3 проверяет first import3 и refresh той же ширины; её after-import before не доказывает actualold2. Новый spec закрывает именно эту предпосылку и отдельный durable lifecycle.

## Граница автоматизации

Файл `tests/r7-desktop/source-rebind-width-release.spec.ts` использует **HYBRID_NATIVE_BUSINESS_PICKER_FIXTURE**. Только OpenFilenameDialog временно возвращает путь собственной тестовой книги; original callback method восстанавливается вfinally. Windows OS picker **NOT_ATTESTED**. Native AddExcel, выборrange click+Shift, preview/merge Apply/Cancel, Удалить, Изменить файл, error close и refresh — реальные CDP inputs. Нет setRangeShow/API update/apply/internal handlers/forced DOM selection. Public count/adapter API применяется только при начальной собственной fixture до любых проверяемых операций. Customer files не используются.

Raw meaningful данные не фильтруются: общий snapshot исключает только полностью null/undefined placeholder rows, сохраняет numeric values и row indices. Full serialized model сравнивается отдельно. Save barrier требуетmtime advance+одна OLE+exact model; host filename/loadComplete/slide/type/modelSHA и restart exact model защищают от stale CDP/document.

## Пять техник и достаточность

| Техника | Проверка | Состояние |
|---|---|---|
| Классы эквивалентности | newwidth меньше/равно/больше old2; valid owned sheet против missing sheet | NOT_RUN |
| Доменное | baselinebind→save/restart→cancel→remove link→AddFile→range→merge→refresh→save/restart; path-rebind error→rollback | NOT_RUN |
| Границы | N−1/N/N+1 категории при N=2; одна link до/после и0после удаления; exact rectangle A1:B2/C2/D2 | NOT_RUN |
| Позитивное | независимые100/200/300→101/201/301; native business apply; exact full disk/restart | NOT_RUN |
| Негативное | previewCancel/mergeCancel ничего не меняют; валидный XLSX без прежнего sheet даёт штатную ошибку и сохраняет старую модель | NOT_RUN |

Numeric min/max размера range, malformed address input, другие family/layouts **NOT_RUN/ORACLE_REQUIRED**, не подменяются width1/2/3. Source используется для маршрута/ветвей; expected numbers и пользовательская сохранность — независимые constants/contract. Runtime неподтверждённый selector/selection/focus должен классифицироваться TESTABILITY_GAP, не product FAIL.

## Запуск и следующие действия

`SLIDER_REBIND_WIDTHS=1,2,3` по умолчанию; разрешены уникальные1/2/3 для узкого повторения. Основной агент запускает обычный r7-desktop project с `--grep "28622: existing old2"` и отдельным JSON manifest, после завершения текущего GUI. Новый spec не импортирует чужой test spec; его native harness скопирован из существующего categories spec и зависит от CdpClient/SliderDiagramDriver/R7Application/PPTX inspector/ExcelJS.

Первый GUI должен подтвердить actual picker realm, trusted range selection и отсутствие modal normalization при Cancel. Если missing-sheet rollback меняет другое состояние history, сохранить receipt и классифицировать по пользовательскому oracle; не ослаблять exact model. Затем проверить все три receipts и независимый повтор requiredwidth3 при дефекте. Static PASS не закрывает28622 и не подтверждает original MS reproduction.

## Delta исходников08.10: CF commits и влияние на текущие проверки

Обновлённые source feeds: core `dc11d699ad34cb9ea553e546594891e882e8f7a3`, desktop `b3ad513d45a6eca8676d56affa06e5a3b46ea56a`. Между прежнимcoreeb5c5c5 и новымHEAD дваcommit: fc1d11cc — сброс условной заливки при выходе значения из класса правила; dc11d699 — «Не равно»/«Вне». Установленный payload не обновлялся; его source lineage **UNKNOWN**, поэтому runtime исправление28132/других задач не заявляется.

Health08.10: Docker/Qdrant/Ollamaexternal/nomic OK; core3462chunks/graph1146files4215edges (age681s), desktop2434chunks/194files267edges (age1446s); watchersactive. Context search28132/28622/28180 успешно вернул существующие oracle/bug/copy receipts. Linked search вернул ChartDataLinksController/ChartDataBase и новый setCellBackground с __sliderConditionalBackground; stale timeout предыдущего исследования здесь не повторился.

Символ applyImportedConditionFormatsToData найден; graph импортов актуально показывает новый conditionalCellValue и потребителей ChartEditor, ChartSpreadsheetController, SpreadsheetLinkService, два product unitfile. Impact evaluator depth2=8: три прямых потребителя и SpreadsheetLinkController/EditorWithSpreadsheet/ChartSpreadsheet/DataMerger/SheetSelection. **Частичная AST freshness проблема**: flow evaluator ещё показывает прежние строки/вызовы toHexColor и не показывает новый matchesNegativeCellCondition; его flow возвращает NO_SYMBOL несмотря на существующий новыйsource и актуальный semanticchunk. Для новой ветви `fallback_reason=INDEX_STALE(symbol-flow)`; exact source проверен, отсутствие call-edge не считается отсутствием вызова. Полный initial reindex/watchers не менялись.

Подтверждённый input→output delta: OOXML/R7/MSCF rules→парсероператоров/nullable operands→crop/offset→evaluator→CellObject.bg и сохранённая пара original/applied. Перед каждым reevaluation прежняя условная заливка снимается, если пользователь не изменил bg после предыдущего применения; metadata очищается и заполняется новым правилом. notEqual/notBetween сравнивают number/text/bool без числового coercion текстовых ячеек, учитывают blank/error/недостающие operands и включённые края интервала. Nullable conditionRange и отсутствующий format теперь копируются безопасно. MS ExcelAdapter добавил аналогичныеоператоры/типовые сравнения; это MS COM code, не запускаемый текущим Р‑7 GUI.

Влияние по задачам:

- **28622 width**: shared import/refresh действительно проходит SpreadsheetLinkService.prepareExternalFileData→applyImportedConditionFormatsToData (exact167–170), ChartEditorpreview и DataMerger/controller используют тот же evaluator/crop. Однако ownwidthfixture не содержитCF, поэтому новая numeric comparison ветвь не активна; обязательный2→3/nativeCancel/refresh/durable oracle не меняется. Дополнительный риск после смены payload — CFrange resize/nullable rule fields и прежняя заливка при refresh; это отдельная проверка, новыйplainwidthPASS её не закрывает.
- **28306 стрелки**: changedfiles не содержат diffArrow/controller/index/move арифметику. Shared spreadsheet fixture/value-change может попасть в evaluator, но текущие bar4/family19 fixtures безCF не активируют новый формат. Числовые независимыеcaption и ORACLE_REQUIRED остаются прежними. Нового прямого arrow-flow из CFdelta не доказано; побочный цветовой regression отдельно.
- **28180 copy style**: chartStyle.ts не менялся; graph ChartStyle→R7copyclipboard/plugin подтверждён. Exact createChartStyleSnapshot/applyDatasetStyle копирует datasetcolors, а не contexts.spreadsheet/links/values. Новая условная заливка может изменить computedcolors до Copy и повторно после targetrefresh, поэтому сохраняются обязательные guard recipientCF/links/data и отдельныеcopy/refresh/restart checks. Metadata __sliderConditionalBackground относится к ячейкам; directcopy такого поля не доказан. Delta не является причиной отменить ранее проверенные copy contracts или объявить copiedCFправиламистиля.

Связанные source unit tests прочитаны, **не запускались**: importedConditionalFormattingEvaluator.test.ts проверяет reset→original/default, removedrules, повторное reevaluation/ruleswitch, 2/3color gradient numeric→text, serializedcopy и пользовательскоеbg; conditionalFormatting.test.ts добавляет notEqual/notBetween type classes, reversed/equal bounds, lower/equal/upper, malformed/error/blank operands, XLSX/R7 parsing. Наличие тестов не заявляется PASS. После подтверждённого нового installedpayload минимальная delta-регрессия: matching→notmatching→matching, numeric→text/blank/error, bounds0/10±1 и equal/reversed, CFrange shrink/expand+refresh, Copy→targetCFrefresh→restart. Старыйoriginalpriorityreceipt сохраняется; prioritybug исправленным по этимcommit не считается.

### Повторная проверка AST после штатного graph rebuild

08.10 выполнен разрешённый codebase_graph_build core; initial reindex/удаление collection/смена config/watchers не выполнялись. graph_status: READY,1146files/4215edges,21.8s; symbolgraph5586symbols/25713calls,58.1% unresolved. Повторный symbols теперь находит matchesNegativeCellCondition23; evaluator flow соответствует текущему source: applyImportedConditionFormatsToData5→applyColorGradationRule42/applyDefaultRule130. Flow нового сравнения также возвращает compareCellValue/normalizeConditionOperand/unwrapConditionOperand. Ранее наблюдавшееся INDEX_STALE(symbol-flow) для этих запросов **устранено** перестроением; высокий общий unresolved не позволяет заявлять полноту всех динамических связей.

### Native preview49983: точная причина предпосылки

`release-28554-rebind-more-three-ready-preview-20261008.json`, собственный per-case `source-rebind-width-3-1791429592525.json`: startup и preview открылись, initialbaselineAddRange2 остановился до business Apply. Bounded geometry: единственный visible fullscreen preview/root, active sheetИсточник, scroll0, viewport1200×683, root1144×507. **rows/cols cumulative fields отсутствуют в getSheet()**, points=[]; это первая ложная предпосылка, не неверное попадание в уже вычисленную ячейку. PNG показывает загруженные собственные A1:D2, Loading overlay предыдущего прогона исчез. Нельзя исправлять это увеличением timeout или считать failure дефектом28622.

Exact vendor sourceMap: public getSheet→sheetmanage.getSheetByIndex→Store.luckysheetfile; cumulative arrays формируются в Store.rhchInit, не гарантированы в возвращаемом sheet. Public read-only getRowHeight/getColumnWidth получают размеры из config/defaults; renderer rhchInit добавляет1gridline и zoom. Возможный ограниченный native geometry seam должен подтвердить собственный zoom100%, отсутствие hidden/auto/frozen, actual public dimensions и readonly exact getRange после trusted click+Shift. Пока этот seam **NOT_RUN**, required old2→more3 остаётся непроверенным; APIsetRangeShow запрещён и не применяется.

### Guarded read-only native geometry исправление

В собственном spec заменено ошибочное ожидание cumulative fields в getSheet на public getRowHeight([0,1])/getColumnWidth([0..3]). Exact sourceMap api.js подтверждает массив индексов и получение размеров из config/defaults; rhchInit.js подтверждает cumulative Math.round((size+1)*zoomRatio), где1 — gridline. Выбор координат ограничен собственной newpreview с единственным visiblefullscreen root/activeИсточник/scroll0. Требуются конечные положительные numeric размеры, видимый #luckysheet-zoom-ratioText='100%' и sheet.zoomRatio отсутствующийdefault или точно1; hidden/auto/nonemptyfrozen отвергаются, размеры другихstates не угадываются. Эти getters только читают текущую геометрию, диапазон не устанавливают. После trustedA1click+Shiftendpoint обязательный exact getRangeA1:end2 сохранён. Bounded metadata содержит sizes/zoom/guards/root/hit, не данные ячеек. GUI исправления NOT_RUN; статические typecheck/eslint/diffcheck PASS.

### Width3 native business пройден; нейтральные tick slots перед final Save

`release-28554-rebind-more-three-public-size-repeat-20261008.json`, per-case `source-rebind-width-3-1791430760569.json`: actual baseline100/200, native rebound100/200/300, refresh101/201/301; preview/mergeCancel и missingSheetRollback=true. Final exactdisk завершился, остановка произошла при restart fullmodel: только contexts.scales.x.ticks.colors/fonts/templates получили третийnullslot вместо двух. Общий сценарий остаётся FAIL предпосылки до подтверждённого финального restart, task PASS не поставлен.

Health/Socrat core3462green, graph1146/4215; linkedsearch нашёл ScaleTicksContext, symbols WaterfallBarDataContextService11, flow resolveIndexTicks99 и graphfactory dependency проверены. Generic changeDataPointsCount AST отсутствует, NO_SYMBOL → exact ChartJSChartDataBase130 и WaterfallBarDataContextService16–125: count меняет labels/values, waterfall context хранит category-sized ticks и отдельно options итогового столбца; resolve/cache totalbar на восстановлении дополняет slots. Это storage representation, не изменение пользовательских numbers/labels/link widths. Установленныйpayload всё ещёUNKNOWNlineage; exact actual restart receipt подтверждает конкретное нейтральное отличие, source служит supporting evidence.

Public fixture canonicalWaterfallTicks теперь до финального Save приводит **только полностьюnull/undefined** colors/fonts/templates к actual dataLabels.length через contextService.setContext('scales',...,true). Для growth2→3 добавляется пустойslot, для shrink убирается только пустой хвост. Непустые styles не обрезаются и не заменяются. Before→after fullserialized equality с заранее построенным expected разрешает только эти три массива; отдельный snapshot guard сохраняет exact categories/numericrows/linkIDs/ranges/positions. Затем обычные fullmodel SDK/disk/restart equality остаются точными — игнорирования полей или проекции payload нет. Новая fixture preparation GUI NOT_RUN; targeted statics проверяются основным gate.

## Финальные receipts08.10 — подтверждённый Р‑7 контракт

Независимо сверены: release-28554-rebind-more-three-neutral-slots-20261008.json1PASS80.522s и release-28554-rebind-smaller-equal-neutral-slots-20261008.json2PASS107.663s;0errors/unexpected/skipped/flaky. Собственныеwidth3-1791431820803,width1-1791432160950,width2-1791432215142: cancelUnchanged/missingSheetRollback/finalNeutralTickSlots/durableFullModel=true. NativeRemove оставил100/200; refresh1→101/200,2→101/201,3→101/201/301. Positive/EP/domain/N−1/N/N+1/negative/fullSave/restart выполнены, literal1035632actualold2→more3 подтверждён. ИтогPASS ограничен общим контрактом в Р‑7; directoverlapreplace/originalMS/OSpicker не подменяются. Полный чек-лист, нейтральныйfixture seam и numeric min/max ограничения вынесены в task-28622-r7-verdict.md. Реестр/навигация/PROJECT_STATUS изменяет основной агент.
