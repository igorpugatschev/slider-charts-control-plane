# Независимая проверка MS Office — исследование 15.10.2026

## Область и статус

Исследование относится к Slider Diagram в Microsoft PowerPoint и Microsoft Excel
под Windows. Пользователь расширил область релиза 28554 на обе платформы.
Результаты Р‑7, исторические PASS в карточках и общность core не являются
доказательством работоспособности MS Office. PowerPoint и Excel также требуют
отдельных native проверок: host controllers, lifecycle и сохранение различаются.
Этот документ фиксирует test basis и source evidence, а не runtime PASS/FAIL.
Результаты фактического выполнения ведёт основной агент отдельно.

Приоритет — ранее исключённые из Р‑7 задачи 28122, 28440, 28506, 28770, 28812,
а также обновление связей, сохранение, rich labels и импорт формул. Битрикс
используется только для чтения; отправка сообщений запрещена пользователем.

## Версии и свежесть

| Источник | Ревизия / состояние |
| --- | --- |
| Desktop source | `2855c8374574c6d5cff44056a25d521ee457d851` |
| Core source | `8270b9b2ae181bb92824be79118b83e2f4cc76ed` |
| SocratiCode desktop | GREEN, 2434 chunks, graph 194 files / 268 edges, watcher active |
| SocratiCode core | GREEN, 3709 chunks, graph 1189 files / 4373 edges, watcher active |
| SocratiCode framework | GREEN, 2133 chunks, graph 355 files / 918 edges, watcher active |
| Infrastructure health | Docker/Qdrant, native Ollama и embedding model доступны |
| Installed payload → commit | UNKNOWN: source commit не аттестует установленный MSI |

`codebase_context_search` desktop и framework сообщил отсутствие context artifacts.
Нормативный контекст взят из сохранённых карточек в
[контексте релиза](task-28554-context.md) и документов применимости:
[28122](task-28122-r7-applicability.md),
[28440](task-28440-r7-applicability.md),
[28506](task-28506-r7-applicability.md),
[28770](task-28770-r7-applicability.md).
Исторические N/A в этих документах относятся к прежней области Р‑7 и не
исключают текущие MS проверки.

## Протокол SocratiCode

Вызваны `codebase_health`, `codebase_status` для desktop/core/framework.
Точные поисковые запросы с `includeLinked: true`:

- `PowerPoint WebView2 remote debugging port update linked Excel data save chart presentation`;
- `MS Office PowerPoint WebView2 driver debugging port installed payload`;
- `embedded fonts ReadFont pptx fontData PowerPoint fonts Excel native selection range`;
- `MigrateFromOtherEditors R7 OLE shape tags Excel worksheet chart conversion`;
- `Excel CustomChartController workbook Save update charts links selected range chart editor`;
- `LabelTemplateInput close cancelled blur Escape outside click commit templates`.

Два linked запроса выполнялись несколько минут, но завершились результатом;
TOOL_UNAVAILABLE и подтверждённый timeout им не приписываются. Точечное чтение
найденных файлов использовалось для exact-content verification. Во время ожидания
поиск известных точных идентификаторов выполнялся через `rg` с обозначенным
`fallback_reason: INDEX_SEARCH_PENDING`; после завершения результаты сверены.

Symbols/symbol:

- `UpdateChartsWithLinks` — `PowerPointAddIn4/Controller/CustomChartController.cs:94`;
- `ChartShape.Update` — `PowerPointAddIn4/Model/ChartShape.cs:40–50`, callers
  `CustomChartController.cs:753,785`, callees UpdateImage/UpdateData/SetLinkSyncStatus;
- `ChartsUpdateService` — `core/src/ms-office-specific/chartsUpdateService.ts`:
  updateAll, update, batchUpdateCharts, updateChart и прочие методы;
- `DisposeClosedPresentations` — `PowerPointAddIn4/Model/ExtendedApplication.cs:120`;
- `DisposeClosedWorkbooks` — `ExcelAddIn1/Model/ExtendedApplication.cs:159`;
- `ChartResizeCoordinator` — Start, RefreshSelection, ScheduleSelectionRetry,
  EnsureTimer, DispatchUpdates, RequestUpdate и другие;
- функции `LabelTemplateInput.svelte` — getTemplates, selection/style accessors.

Flows:

- UpdateChartsWithLinks → IsValidFileLink → RequestChartUpdate → GetData →
  BackgroundChartEditorController.UpdateChart;
- ChartsUpdateService.updateChart → office2px → justGetImage →
  updateChartDataFromLink → getBase64Image → destroy; затем updateLinksStatus;
- OnWorkbookActivated → DisposeClosedWorkbooks → UpdateActiveWorkbook;
- RefreshSelection → ScheduleSelectionRetry / DispatchUpdates / TryReadChartSize /
  UpdateTimerState → EnsureTimer;
- templatesUtils.onClick → close → destroy.

`codebase_flow` для `EmbeddedFontsReader.Read` вернул NO_SYMBOL. Вызов и
реализация подтверждены exact-content, а не выдуманным статическим ребром.

Graph queries:

- `core/src/ms-office-specific/chartsUpdateService.ts`: imports index,
  chartsData, communication, utils, chartDataUtils, dataLinkUtils, controllers;
  dependent rpcServer.ts;
- `ExcelAddIn1/Service/Factory/ChartRangeShapeFactory.cs`: imports ChartRangeShape,
  CustomChartUtils; dependents CustomChartController, WorkbookChartRangesService,
  WorkbookChartsService;
- `LabelTemplateInput.svelte`: imports labelFormatService, utils, templatesUtils;
  dependent EditLabelTemplateOption.

Impact limitations: для EmbeddedFontsReader и ChartResizeCoordinator результат0,
но exact source показывает вызовы из CustomChartController. Для core
chartsUpdateService impact показывает server.ts, а graph_query — rpcServer.ts.
Это неполнота AST/callback анализа, а не отсутствие влияния. COM events,
Svelte events и native/browser messages обозначаются DYNAMIC_RUNTIME.

## Host architecture и хранение

PowerPoint ribbon update (`Ribbon1.cs:1019`) → подтверждение Yes →
CustomChartController.UpdateChartsWithLinks → RequestChartUpdate(:430) →
BackgroundChartEditorController.UpdateChart(:67), message `getUpdated` →
core `ms-office-specific/server.ts` → native Upsert/PasteChart(:744,844) →
ChartShape.Update. Модель пишется в Shape.Title и tag `SLIDER_CHART_DATA`,
preview — через Shape.Fill.UserPicture. Legacy чтение использует
`SLIDERAIWATERFALLCHART` → `SLIDER_CHART_DATA` → Title.

Excel имеет отдельные `ExcelAddIn1/Controller/CustomChartController.cs`
OpenEditor, UpdateSelectedChart(:68), RequestChartUpdate(:122), PasteChart(:298).
Локальные ссылки отслеживает WorkbookChangesWatcher, внешние — MassFileWatcher
через ExcelLinksManager. Поэтому external file и current workbook — отдельные
входные классы, даже если оба дают одинаковую таблицу предпросмотра.

Dirty state проверять нативно через Presentation.Saved / Workbook.Saved,
потом обычный Save, фактический OOXML и reopen. Р‑7 modified/canSave и
OLE-only oracle сюда не переносятся. Preview, модель в памяти, модель на диске
и восстановление — четыре отдельных наблюдения.

Payload resolver `PowerPointAddIn4.ChartEditor/Utils/FileUtils.cs:109`
ищет Program Files/SliderAI/Slider Diagram, затем Program Files (x86), legacy
InstallLocation/Source, затем executing assembly directory. Страницы:
ChartEditorWeb/editor.html, server.html, linksManager.html, account.html.
Это алгоритм поиска, не подтверждение фактического installed location.
MainForm.cs:151 создаёт WebView2 с `--disable-web-security`, source не задаёт CDP port.

## Атомарные MS-only проверки

### 28122 — редактор не закрывается при открытии другого документа

Contract: открытие второй презентации через PowerPoint не закрывает редактор
первой; исправление заявлено также для Excel. Исторические сообщения1010962 и
1013892 не заменяют новый прогон.

Source: PP ExtendedApplication.WindowActivate(:67) вызывает
DisposeClosedPresentations(:120); CustomChartController.OnPresentationClosed(:707)
закрывает редакторы по presentation.Guid. Excel WorkbookActivate(:93) →
DisposeClosedWorkbooks(:159)/UpdateActiveWorkbook(:115).

- EP: один/два документа; активныйA/активныйB; чистый/изменённый редактор.
- Домен: PP/Excel × окно документа × принадлежность editorGUID.
- Границы: создание второго, активация, закрытиеB, закрытиеA.
- Positive: editorA открыт → открытьB → вернутьсяA → продолжить ввод и сохранитьA.
- Negative: закрытьB не должно закрыть editorA или записать его данные вB.
- Oracle: сохранённые значения принадлежатA; редактор остаётся доступным, B
  неизменён. ЗакрытиеA завершает только его редакторы.
- Достаточность: отдельно PP и Excel; минимум переходы A→B→A, closeB, closeA.

### 28440 — удалённая голубая рамка Excel не восстанавливается

Contract из1025394, точный текст сверил root: «Рамка при привязки из текущего
файла в самом excel после удаления диаграммы и самой рамки, перестала появляться
после открытия файла». Обязательная последовательность — удалить диаграмму и
саму рамку, затем reopen. Удаление только рамки при сохранённой диаграмме —
characterization, а не доказанный отрицательный oracle. Дополнительные классы
current/opened source и старых диаграмм проверяются в согласованной области.

Source: ChartRangeShapeFactory создаёт прямоугольник RGB23/180/240 с linkedIDtag
`slider_linked_range_id`. WorkbookChartRangesService при startup восстанавливает
рамки по SliderNamedRanges; OnShapeDeletedByUser удаляет имя; BeforeSave удаляет
orphan names. Ошибка только внешнего вида не должна маскироваться удалением данных.

- EP: current/openedsource; new/legacy; существующая/удалённая рамка.
- Домен: namedrange ↔ frame ↔ chartlink × workbook/sheet ownership.
- BVA: 0/1/2links, последняя/одна из двух рамок.
- Positive: создать реальную привязку, удалить саму диаграмму и оставшуюся
  рамку UI, сменить выделение, Save, reopen: chart/frame/SliderNamedRange
  не возвращаются. Frame-only при сохранённом model link — characterization.
- Negative: соседняя привязка и другая книга сохраняются; удаление обычной фигуры
  не удаляет link. Отмена удаления не теряет frame/name.
- Достаточность: pairwise current/opened×new/legacy; обязательны single-last и
  one-of-two, native deletion именно chart+frame, Save/reopen, отдельная проверка имён.

### 28506 — таблица после изменения нативного шрифта PowerPoint

Contract: сохранить Slider table на слайд, увеличить шрифт средствами PP,
открыть редактор без ошибки; большой native font должен сбрасываться.

Source: CustomChartController вызывает NormalizeChartTextFrame при selection(:342)
и OpenEditor(:592), реализация(:638–661) ставит native Font.Size1 и DeleteText.
Это не сценарий изменения шрифта ячейки внутри редактора Slider.

- EP: исходный/увеличенный nativefont; пустая/заполненная таблица.
- Домен: PPshape textframe × Slider table model × WebView initialization.
- BVA: малый размер, исходный, заведомо большой; повторное увеличение.
- Positive: native font increase → открыть → редактор готов, исходный текст и
  редакторское форматирование сохранены, нет ошибки/белого экрана.
- Negative: не затрагиваются другие shape и их текст; отмена редактора не
  портит таблицу. Недопустимый размер не задаётся в обход валидации PP.
- Достаточность: native действие, повторное открытие и Save/reopen; отдельное
  сравнение модели и native textframe, не только отсутствие исключения.

### 28770 — диаграмма внутри группы PowerPoint

Contract из1037096/1039372: MS PowerPoint, selected groupedchart tracking;
Excel этим изменением не дорабатывался.

Source: ChartResizeCoordinator.Start подписывает selection/window/shape-size;
RefreshSelection(:194) строит selected targets → tracker → DispatchUpdates →
RequestUpdate. CustomChartController создаёт coordinator и запускает Start.

- EP: отдельная/сгруппированная диаграмма; selected/unselected; одна/несколько.
- Домен: group geometry × selection × native update queue × presentationGUID.
- BVA: 0/1/2chart в группе; последовательные resize; смена activepresentation.
- Positive: chart+обычная фигура → group → select chart within group → resize
  дважды → editor → Save/reopen: данные прежние, геометрия и preview согласованы.
- Negative: unrelated shape неизменён; без selectedchart нет непрерывной серии
  refresh. Nestedgroup — отдельный риск, не принимать автоматически.
- Oracle: независимые native bounds, исходные числа и визуальный fit. Source
  timer interval сам по себе не нормативный performance threshold.
- Достаточность: selected/unselected transitions, дваresize, переключение
  презентации, сохранение; CPU/latency количественный порог UNKNOWN.

### 28812 — внедрённые PPTX-шрифты

Source: PP OpenEditor(:606) → EmbeddedFontsReader.Read → SetEmbeddedFonts →
InitializeFonts message → core loadEmbeddedFonts → FontFace.load/document.fonts →
embeddedFontsLoaded → native SendFonts(allowedFamilies).
Reader требует embedTrueTypeFonts=true, saveSubsetFonts=false, полный EOT с
subsetflag0; regular/bold/italic/boldItalic; dedup family/style/weight.
Отдельного Excel embeddedfonts контракта исследование не обнаружило: UNKNOWN.

- EP: none/full/subset/broken/duplicate, systempresent/systemabsent.
- Домен: PPTX XML+relationships × EOTbytes × fontface descriptors × UI × raster.
- BVA: 0/1/2entries; одна/несколько variants; truncated/valid bytes.
- Positive: валидный полный шрифт, отсутствующий в systemfontlist, доступен для
  выбора; actual glyphrender использует его; сохранение и reopen сохраняют выбор.
- Negative: broken/subset не ломает открытие, duplicate не дублирует family;
  отсутствующий relationship не вызывает зависания.
- Oracle: независимая проверка XML/EOTheaders, контрольный glyph raster и font
  загрузка; одно появление family в меню недостаточно.
- Достаточность: полный positive lifecycle плюс negative matrix; нет переноса
  прежнего R7 verdict. Fake FontFace injection запрещён для acceptance.

## Общие release regression checks MS

- Refresh: XLSX10/20/30 →11/21/31 → native refresh → actual values/preview →
  dirty → CtrlS → disk/reopen. Отдельно PP, Excel external и Excel local.
- Labels: plain/mixed/uniform fourlines, sameglyph DOM/raster comparison;
  native триEnter без последнего → normal outsideclick commit → model/disk/reopen.
  EP rich/plain, BVA1/2/4lines, positive intentional newline и negative unintended
  blanklines. Escape не подменяет подтверждённый commit.
- Formulas/CF: native selectedrange и externalfile — разные пути; supported/
  unsupported cellformula, CF-only, both, none, cancel. Числа/цвета рассчитываются
  независимо. Новый warning требует версии payload с включённым изменением8270b9b2.
- Converter: native-produced files, структурный тип OLE/title/tags, число объектов,
  данные/тип/геометрия/editability/Save/reopen. Имя OS не oracle распознавания;
  synthetic metadata fixture не заменяет native исходный файл.

Общий критерий: test basis строка → конкретный native/integration сценарий →
наблюдаемый независимый expected → evidence → host-specific verdict.
Неизвестный contract — ORACLE_REQUIRED; недоступный публичный seam —
TESTABILITY_GAP; неподтверждённый payload mapping — UNKNOWN.

## Инструменты и gaps автоматизации

FW generic `src/r7/cdp/cdp-client.ts` — переиспользуемый транспорт. MS editor
instance adapter: `__qaEditor.chartEditor.getChartController()` подтверждается
core index.ts:88,255; получение instance через runtime queryObjects является
integration seam, не пользовательским открытием.

`src/ooxml/pptx-inspector.ts` читает cNvPr.title для Slider-prefixed shapes и OLE.
`synthetic-ms-migration-fixture.ts` генерирует controlled metadata fixtures.
`data/common/xlsx/` содержит XLSX для links/formulas/CF. Их validity для каждого
MS пути необходимо подтвердить, а не принять по успешному запуску Р‑7.

`tests/desktop-office/power-point-launch.spec.ts` — placeholder с явным throw
после runnergate. `webview-fixtures.ts` устанавливает bridge mock и не подходит
для actual native acceptance. CDP layout helper проверяет actual editor/raster,
но не принимает native opening, hostSave или Excel lifecycle.

Непроверенные риски: полный MS task coverage, originalclient workbook28440,
embedded glyph variants/hostrender, grouped performance threshold/nestedgroups,
все виды диаграмм и сохранение на обоих hosts. Количество успешных integration
cases не закрывает эти gaps. Документ не присваивает продуктовых вердиктов.

## Уточнение 28440: удаление рамки и удаление владельца — разные сценарии

Root сообщил candidate: frame удалена native, после CtrlS в OOXML names пусты,
chart с local link сохранён; reopen возвращает рамку. Это observation основного
агента, ещё не самостоятельный FAIL. Старый checklist frame-only выше требует
уточнения нормативного объекта удаления: формулировка «после удаления» без
оригинального контекста не доказывает контракт permanent suppression рамки при
остающейся привязке.

Дополнительный SocratiCode запрос:
`ChartLinksServiceBase LinksChanged Add NamedRangeUtils constructor synchronise chart links`.
Status desktop GREEN2434chunks. Symbols ChartLinksService/ChartLinksServiceBase;
flow HandleLinksChange неоднозначен из-за двух overload в одном файле, несмотря
на filehint: AMBIGUOUS_SYMBOL, exact-content fallback. Graph
ExcelAddIn1/Service/ChartLinksService.cs показывает7dependents, включая
CustomChartController, ExcelAdapter, ExtendedWorkbook, ThisAddIn и три source
OfficeBridge tests. Impact NamedRangeUtils=0 — неполнота C# graph; явные callers
ComAutomationService и WorkbookChartRangesService проверены чтением.

Восстановление оставшейся привязки по source:

1. ExtendedWorkbook создаёт WorkbookChartsService → RegisterCharts →
   RegisterSheetShapes → GetAndRegister → new ChartShape.
2. ChartShape.constructor вызывает CacheLinks; исходный Links=[] сравнивается
   с моделью Shape.Title; каждый сохранившийся link становится change old=null/new=link.
3. Static LinksChanged → Excel ChartLinksService.HandleLinksChange →
   ChartLinksServiceBase.UpdateLink для валидной ссылки.
4. UpdateLink формирует Add → ComAutomationService.ApplyLinkedRangeChanges →
   ApplyLinkedRangeChange → GuidToId → NamedRangeUtils.UpdateNamedRange.
5. CreateNamedRange публикует Created; WorkbookChartRangesService создаёт frame.
   При startup порядок ChartsService до RangesService также позволяет последнему
   увидеть уже созданное имя в CreateShapes.

Удаление frame не удаляет link из модели chart. Поэтому отсутствие names на
диске до reopen совместимо с их повторным созданием из сохранённого ownerlink.
Это объяснение алгоритма, не принятие неоднозначного пользовательского контракта.

Отдельный source-backed сценарий удаления владельца:
WorkbookChartsService.OnShapeDeletedByUser → HandleShapeDelete → для local или
своего FullName ComAutomationService.DeleteLinkedRange; для external — Remove
через bridge. При удалённом ownerchart источник восстановления отсутствует.
Обязательный контроль: native удалить сам chart, сменить selection, Save/reopen;
chart/frame/SliderNamedRange не должны возвращаться. Дополнительно unlink через
редактор должен удалить model link, а не только видимую рамку. Третий контроль —
две независимые привязки: удаление одной не затрагивает другую. Если исходная
карточка явно требует удаления только frame без возврата при сохранённом link,
frame-only candidate оценивается по этому отдельному контракту после повторения.
До проверки точного объекта удаления продуктовый verdict ORACLE_REQUIRED.

Точное сообщение1025394 сверено root после source анализа: требуется удаление
диаграммы **и** рамки. Поэтому frame-only восстановление не является подтверждённым
дефектом28440; prior candidate исключён из FAIL. Обязательный native chart+frame
контроль выполняет root отдельно; в этом документе runtime verdict не присвоен.

## Подготовленные fixtures 28812

Native проверка PowerPoint по этим файлам в данном исследовании **NOT_RUN**.
Они подготовлены для основного агента; наличие файла не означает приёмку шрифтов.

Проверенный full source:
`C:\work\slider\charts-autotests\artifacts\embedded-font-complete-1791969883153.pptx`.
SHA256 `f13f60b779887bc98ed911d1f2c13543374c59d70a819a5503514eacf0660105`.
XML разобран штатным XML parser: embedTrueTypeFonts=1, saveSubsetFonts=0,
единственное семейство FontAwesome; regular/rIdEmbeddedQA связан с
fonts/font1.fntdata через font relationship. EOT byte-identical tracked fixture
`data/common/fonts/fontawesome-complete.eot`, SHA256
`7bfcab6db99d5cfbf1705ca0536ddc78585432cc5fa41bbd7ad0f009033b2979`.

Проверены EOT заголовки: actual/declared165742bytes, FontDataSize165548,
flags0 (не subset), magic0x504c; выделенный TTF начинается00010000.
Происхождение по `data/common/fonts/README.md`: FontAwesome4.7.0,
sourcefeed `plugin/vendor/luckysheet/fonts/fontawesome-webfont.eot`, SIL OFL1.1.
Это полный существующий font, не синтетический EOT.

Read-only System.Drawing InstalledFontCollection вернул259семейств,
FontAwesomePresent=false. Шрифты Windows не устанавливались. `fontTools`
в локальном Python отсутствует; библиотеки не устанавливались. Независимый
stdlib SFNT/cmap parser проверил format4 subtables (platform0/encoding3 и
platform3/encoding1): U+F000→glyph13, U+F001→glyph14, U+F005→glyph18.
Эти PUA символы подходят для проверки actual glyphrender; обычный HHHH не
подходит для fidelity иконного FontAwesome.

Ignored рабочие копии находятся в
`C:\work\slider\charts-autotests\artifacts\ms-office-retest-20261015`:

- `font-full-source.pptx` — копия проверенного full source с тем же SHA256;
- `font-none-source.pptx` — копия existing none1791969862493;
- `font-duplicate-source.pptx` — копия existing duplicate1791969903295;
- `font-broken-source.pptx` — копия existing broken1791969924759.

Native план: none→actual editor без FontAwesome; full открыть из savedpath,
создать bar штатным UI, выбрать FontAwesome и PUA, проверить actual menu,
document.fonts и raster раздельно; SaveChart→обычный PP CtrlS→close/reopen→
проверить family/символы. Duplicate не даёт двух одноимённых family; broken
не блокирует редактор и не регистрирует повреждённый face. До первой проверки
не выполнять SaveAs: PowerPoint может нормализовать/переписать embedded parts;
при изменении пакета сравнить XML/bytes до/после и отделить host rewrite от
ошибки loader. Дополнительные styles/bold/italic в этих regular-only fixtures
не покрыты и остаются NOT_RUN.

## Коррекция font oracle: FontAwesome уже загружен vendor-кодом

Root проверил actual PP editor без внедрения:
`charts-autotests/artifacts/ms-font-no-embedded-runtime.json` содержит loaded
FontAwesome400, iconfont-luckysheet и Nunito. Поэтому отсутствие FontAwesome
в Windows fonts НЕ делает его независимым embedded-font контролем. Предыдущие
FontAwesome PPTX структурно корректны, но непригодны для положительного oracle
происхождения glyphrender: vendorfont маскирует отсутствие загрузки из PPTX.
Проверки по ним не объявлять PASS28812. Отрицательный none должен учитывать
runtime document.fonts, а не только системный список.

Вместо переименования шрифта найден реальный full font:
`slider-charts-core/plugin/vendor/luckysheet/assets/iconfont/Pacifico-Regular.ttf`.
СемействоPacifico, Regular, Version2.100; name13 содержит SIL OFL1.1,
name0 — Copyright2011 The Pacifico Project Authors. Pacifico отсутствует в259
системных families и в actual none runtime evidence root.

Создана только ignored обёртка полного **неизменённого** TTF в EOT2.0001:

- TTF229996bytes, SHA256
  `5e8c9c1d067ebc5f79edb7fc8e1656ef7ac637f85fec51b167cf51fd79e3161a`;
- все18табличных SFNT checksums проверены (head с нулевым checkSumAdjustment
  для table checksum), wholefont checksum `0xb1b0afba`;
- TTF name tables/glyphs/checksums не изменялись, rename не выполнялся;
- EOT metadata собраны из настоящих OS/2 PANOSE/weight/fsType/unicode/codepage,
  head.checkSumAdjustment и name1/2/5/4; flags0, fsType0, weight400,
  magic0x504c, dataoffset188, все строки UTF16LE с padding;
- независимый обратный разбор заголовка/metadata восстановил
  Pacifico/Regular/Version2.100/Pacifico Regular; извлечённый TTF byte-identical;
- EOT230184bytes, SHA256
  `bd9522c0069103ccba394b3b94ddcbcada7212c26b900ac935f9611085260bb0`.

Новый файл:
`C:\work\slider\charts-autotests\artifacts\ms-office-retest-20261015\font-pacifico-full-source.pptx`,
SHA256 `133f5644c7fd07363fff7a53d7f4a58bec23b5c23202f53bc1791756fd963353`.
В проверенном полном PPTX заменены fontdata и объявленное family; остальные
части сохранены. Подготовительный script `prepare-pacifico-font.py`, EOT
`pacifico-full.eot` и manifest `font-pacifico-validation.json` находятся рядом,
в ignored artifacts. Никакие шрифты не установлены, fake FontFace injection нет.

Статическая валидность headers/checksums подтверждена. Actual conversion
установленным MS embeddedloader/FontFace и native Save/reopen остаются NOT_RUN
в этом исследовании. До product verdict проверить успешную actual загрузку;
при отказе отделить fixture/loader error. Для Pacifico обычные буквы подходят:
сравнивать cursive raster с none fallback, сохраняя одинаковый текст/размер.
Если root runtime найдёт Pacifico в none, этот новый oracle также отклонить.

## Граница 28812: чтение шрифта и сохранение embedded parts — разные контракты

Root сообщил actual MS наблюдение: при открытии Pacifico full fixture,
NewChart и native выборе шрифта actual document.fonts содержит loadedPacifico,
cursive glyphs видимы. Это evidence root, не самостоятельный runtime прогон
автора исследования. После SaveChart и PP CtrlS в blank fixture исчезли
fontparts/embeddedFontLst. В blank файле Pacifico использован только внутри
растровой Slider диаграммы, без нативного text run. Такое наблюдение не доказывает
ошибку чтения28812 и может быть host pruning неиспользуемых embedded fonts.
Требование чтения не приравнивается к обязательству сохранять неиспользуемые
nativefonts. До дополнительного контроля вердикт сохранения ORACLE_REQUIRED.

Подготовлен новый отдельный файл, открытый/изменённый root файл не перезаписан:
`C:\work\slider\charts-autotests\artifacts\ms-office-retest-20261015\font-pacifico-native-text-source.pptx`.
SHA256 `47f4551ffefe06e0edf4ae81d6bd90acd92b87c1499e8f83cbafe69006b47445`.
В основе исходный FontAwesome full source; font заменён на проверенный полный
Pacifico EOT с SHA256bd9522c0069103ccba394b3b94ddcbcada7212c26b900ac935f9611085260bb0.
В slide1 добавлена нативная текстовая фигура `QA Pacifico Native Text`,
`Pacifico native text`,32pt, явные a:rPr/a:latin/ea/cs typefacePacifico.
Положение0.5in/0.5in, размер9in/1.5in. Проверены XML parse, уникальный shapeID,
native family reference, embedded list/relationship и embedTrueTypeFonts1,
saveSubsetFonts0. Script `prepare-pacifico-native-text.py` и manifest
`font-pacifico-native-text-validation.json` лежат рядом в ignored artifacts.

Этот контроль требует native PP glyphrender до первого сохранения и после
Save/reopen, а также сравнения embedded parts до/после. Он отделяет pruning
пустой презентации от actual native embedding/rendering и потенциальной ошибки
fixture. Runtime нового native-text файла в этом исследовании NOT_RUN.

## DATE1904 — самостоятельный MS test basis и fixtures

Runtime этого блока NOT_RUN: результаты Р‑7 не используются. Fresh health
Docker/Qdrant/Ollama/model GREEN; desktop2434chunks/194files268edges,
core3709chunks/1189files4373edges, watchers active; commits прежние2855c837/8270b9b2.
Linked query: `Date1904 date1904 Excel serial date NumberFormat Serialize clipboard workbook date system`.
Symbols resolveOfficeRangeSnapshot, flow этого символа →
validateNativeExcelRangeSnapshot → validateNativeExcelRangeSource и
resolveOfficeSheetData → getOfficeCellNumberFormat → resolveCellNumberFormat.
Graph core ms-office-specific/utils.ts имеет7dependents: account,
chartsUpdateService, editor, msOfficeAdapters.test, msOfficeFileSystemAdapter,
rpcServer, server. Symbol impact depth2 также7; это широкий файловый impact,
не доказательство выполнения всех семи маршрутов при каждой дате.

Точное source evidence:

- ExcelRangeResolver.cs:246 пишет source.date1904 из workbook.Date1904.
- ExcelAdapter.cs:206 Serialize читает raw Range.Value2, displayText, numberFormat,
  formula/fill; CreateCellObject(:263) сохраняет числовые serials без epochnormalization.
- core ms-office-specific/utils.ts:75 resolveOfficeRangeSnapshot валидирует metadata,
  но source.date1904 не использует; resolveOfficeSheetData переносит numberformat
  и преобразует только t=d. Датакакчисло остаётся исходной.
- MSOfficeExcelAdapter.getData → native.excel.readRange(openIfMissing:false) →
  resolveOfficeRangeSnapshot. Это current local и external openedbook COM пути.
- MSOfficeFileSystemAdapter.readSheetRange тоже вызывает native.readRange; при
  WorkbookNotOpen/ExcelNotRunning/WorksheetNotFound возвращает undefined.
- XLSXController.ts:78 сначала пробует adapter.readSheetRange, затем file путь;
  getSheetDataArray(:229) при WBProps.date1904 добавляет1462 числовым ячейкам,
  у которых формат распознан как дата. Generalnumbers не меняются.
- Clipboard не следует автоматически этому маршруту: tableChart selectionController
  читает text/plain, табличный Luckysheet имеет собственный clipboard handler.
  Метаданные workbookepoch в clipboard пути не подтверждены: DYNAMIC_RUNTIME/
  TESTABILITY_GAP, не объявлять его COM/file эквивалентом без наблюдения MIME/output.

Отсюда source-derived риск: current/opened COM может трактовать1904serial как1900,
а closedfile parser нормализовать. Это гипотеза, не продуктовый FAIL; displayValue
и последующие mapper transformations могут менять итог. Нужно сравнить actual
input snapshot, preview, модель, raster и Save/reopen. Строковый clipboard может
иметь корректную дату без какого-либо serial, это иной класс данных.

Ignored fixtures:
`C:\work\slider\charts-autotests\artifacts\ms-office-retest-20261015\date1904`.

| Файл | SHA256 | Calendar B2/C2/D2 |
| --- | --- | --- |
| calendar-1900.xlsx | 7ba97682374a7d353c8c8f408cbeb32befe4308ddd11cc0876f96f4364bc62f7 |1462/45351/46310|
| calendar-1904.xlsx | d68bad2bfaf6cd0fe139b75d67bcd71ad2697a9b49cea427388090b3aa3f4cb6 |0/43889/44848|

В каждом файле четыре sheets, импортный range A1:D2:

- Calendar: yyyy-mm-dd, ожидаемые1904-01-01 /2024-02-29 /2026-10-15;
- DateTime: yyyy-mm-dd hh:mm:ss,2026-10-15 в00:00:00 /12:00:00 /23:59:59;
- TimeOnly: hh:mm:ss, raw0 /.5 /86399/86400, те же времена в обоих epoch;
- Numbers: General, raw0 /1462 /.5, числа не должны изменяться при сменеepoch.

Preparer `charts-autotests/artifacts/prepare-ms-date1904.ts` использует ExcelJS,
но raw serials рассчитаны отдельно UTC Gregorian calendar;1900 phantomleapday
учтён только для дат после1900-03-01. Основной receiptfixture-receipt.json
содержит expected/rawvalues/formats и XML. Второй независимый
`independent-xml-receipt.json` создан XML parser: прочитаны workbookPr.date1904,
cellvalues и styles/numFmt; calendar/dateTime delta1462 и неизменность time/general
assertions PASS. Это fixture-validation, не MS product verdict.

Native последовательность для каждой PP/Excel платформы:

1. Проверить исходный Excel display Calendar в обоих файлах; не менятьepochUI
   после создания и не копировать datecells междуepochbooks до baseline.
2. Закрыть sourcebook. Открыть Slider import externalfile, Calendar A1:D2;
   проверить preview и наглядную table/метку даты; Save/reopen destination.
3. Открыть sourcebook в Excel и повторить externalOPEN путь; запись native source
   metadata.date1904 и rawsnapshot отличает COM от filefallback.
4. Для Excel host отдельно currentfile/localrange A1:D2; PP currentfile N/A,
   доступен выбранный диапазон другой открытой Excelкниги.
5. Повторить DateTime/TimeOnly/Numbers; raw numericGeneral1462 не дата.
6. Clipboard: native copy Calendar range изExcel→native paste в Slider table,
   отдельно capture MIME/text/HTML; ожидать те же календарные значения, но не
   требовать сохраненияepochmetadata, если clipboard содержит лишь displaytext.
7. Источник изменить в пределах той жеepoch (дата+1день), Save→native refresh
   destination→disk/reopen. Остаток времени и остальные данные неизменны.

EP:1900/1904, numericdate/textdate/timeonly/general, closed/open/current,
PP/Excel. Домен: serial×format×sourceepoch×inputpath×destination lifecycle.
Границы:1904epochserial0, leapdate2024-02-29, midnight/noon/lastsecond; negative
контроль General1462 и cancelimport. Positive — равные календарные/временные
значения в обоихepoch; negative — нет сдвига1462дня/суток/часов и ненамеренного
преобразования обычного числа. Независимый oracle — заданная UTCGregorian дата,
а не нормализующее выражение из product source. Допуск времени ≤1секунда только
для бинарного округления serial; дата должна совпадать точно.

Критерий достаточности: отдельно PPexternalCLOSED/OPEN и Excelcurrent/OPEN/CLOSED,
обеepoch, Calendar+DateTime+TimeOnly+General, минимум один Save/reopen и refresh
для1904livepath. Clipboard выполняется отдельно, не подменяет native linking.
До этого общий MS DATE1904 PASS не заявляется.

Linked DATE1904 search завершился успешно. Найден дополнительный supporting
source test `Slider.OfficeBridge.Tests/ExcelComIntegrationTests.cs:196–225`,
`SelectionServiceReadsRealRangeAndWorkbookDateSystem`: для одной даты
2014-02-19 14:30 expected raw41689.604166666664 в1900 и40227.604166666664 в1904;
проверяется source.date1904 и тип n. Это подтверждает намеренный rawserial COM
контракт, но не правильное отображение downstream. Тест здесь не запускался;
его наличие не считается MS runtime PASS. Calendar oracle downstream требует
одинаковую реальную дату несмотря на разные rawserial.

### DATE1904 — runtime root опровергает прежнюю гипотезу для file link

Root actual PP import Calendar1904 A1:D2 дал правильные даты1904-01-01 /
2024-02-29 /2026-10-15 и нормализованные LSraw1462/45351/46310;
evidence `charts-autotests/artifacts/ms-date1904-live-placement.json`.
После native placement Save actualmodel сохраняет эти значения,
formats['d','d','d']; evidence `ms-date1904-live-model.json`.
Ошибкаepoch на этом пользовательском пути НЕ подтверждена.

При дополнительном чтении найден пропущенный развилочный узел:
SpreadsheetLinkService.isWorkbookPreferred(:17) возвращает updatable!==false.
getFileData(:141) передаёт preferWorkbookFirst=true в XLSXController.getFileSheetData;
тот(:70) сначала getWorkbook→getWorkbookSheetData и возвращает результат до
adapter.readSheetRange/COM. Actual rootmodel имеет typefile/updatabletrue/fullpath,
что соответствует file-first ветви. Открытая sourcebook сама по себе не доказывает
liveCOM. Прежнее упрощение current/opened/closed недостаточно: добавляется
домен link.type/path/updatable/preferWorkbookFirst и подтверждение actual seam.
Нормализация1462 в fileparser объясняет наблюдение без предположения о несовпадении
payload и source. Точный rawbridge snapshot в этом receipt отсутствует;
действительный COM-only epoch путь остаётся отдельно NOT_RUN/UNKNOWN.

Для decisive nativeCOM использовать currentExcel pathlocal либо записать
native snapshot source.date1904/rawv и actual callback route. Не менять payload
или переключать production настройки ради получения ожидаемого FAIL.

formats'd' — намеренный type marker DatasetValueFormat (dataset.ts:9),
а точный шаблон отдельно contexts.numberFormats.formats (adapterBase:355–360,
readback:431). Rootreceipt действительно содержит yyyy-mm-dd. Поэтому 'd' не
является потерей форматирования. Числовые segmentlabels при defaultgeneral
LabelFormatService не доказывают датуошибку: labelrule и spreadsheet display —
разные контракты. Проверка labeldateformat требует actual native setting и
согласованного expected, не вывода из одной datasets.formats.

## Диагностика Excel WebView2 initialization — без продуктового вердикта

Root сообщил: ранее Excel editor успешно открывался; позднее NewChart показывает
«Для работы Слайдер-Диаграмм требуется WebView2», тогда как PP продолжает работать.
Повтор после штатного закрытия собственных Excelокон и запуска Excel/x с отдельным
process-onlyCDP9336 дал тот же результат. Это TEST_ENVIRONMENT/INIT_UNKNOWN;
не доказан продуктовый дефект, не доказано отсутствие WebView2 на машине.

Source desktop2855c837; SocratiCode status GREEN2434chunks/graph194/268, watchers
active. Symbols MainForm.cs: InitializeWebView, ConfigureBrowser, OnProcessFailed;
async InitializeCoreWebView2Async в AST ошибочно представлен Task:146.
Flow InitializeWebView→ConfigureBrowser→Logger; async call пропущен,
exact-content подтверждает awaitInitializeCoreWebView2Async. Graph MainForm
imports ChartUtils/AppSettings/Logger; impact0 ограничен C# analysis.

MainForm.cs:146–171 оборачивает одновременно CreateAsync и EnsureCoreWebView2Async
в общий catch(Exception). Любое исключение создаёт эту надпись и ставит
NoWebViewOnPC=true; ConfigureBrowser затем сразу возвращается. Поэтому сообщение
не классифицирует точную причину. В catch логируются e.Message, e.StackTrace,
GetAvailableBrowserVersionString (либо notfound), сообщение «Ошибка при загрузке webview2».

Logger.cs:80 пишет Windows EventLog через source `Slider_AI`, eventid0;
поля «Ошибка» и «Дополнительная информация» содержат message/stack. Если запись
не разрешена или source отсутствует, logger молча проглатывает ошибку — пустой
журнал не доказывает отсутствие исключения. Успешная загрузка логируется
`Chart editor loaded successfully` с windowtype/hidden. Поздний renderercrash
имеет другой marker `Webview process failed` (MainForm.cs:220), JSONevent и Reload.

UDF общий для PP/Excel: AppSettings.cs:57,113 возвращает `%APPDATA%\SA`;
CreateAsync(:151) использует его напрямую, Chromiumданные — SA/EBWebView.
Оба host создают environment с sourceoptions `--disable-web-security`.
Отличающиеся process-onlyCDP9335/9336 при одном UDF — проверяемая гипотеза
конфликта browserreuse/options, не установленная причина. Старый tempEBWebView
мигрируется только когда новый каталог ещё отсутствует.

Read-only diagnostic основного агента: найти providerSlider_AI и его logname,
прочитать события вокруг удачного Excelстарта и последнего FAIL; сравнить
exception text/HRESULT/stack, available runtimeversion, тип окна/hidden,
PID/commandline и actual browser UDF двух hosts. Отдельно проверить, где именно
CreateAsync/EnsureCore падает. Сообщение о ненайденном editor.html логируется
позднее отдельным marker и не совпадает с этим initializationcatch.
Никаких удаленийprofile/cache, переустановок, registrychanges, kill/restart
в этом исследовании не выполнялось и из этой гипотезы не следует.

[MS: отдельный research Ганта, таблиц и копирования стиля](ms-office-gantt-table-style-research-2026-10-15.md).

[28812: MS отрицательные font domains, fixtures и native план](ms-office-font-negative-research-2026-10-15.md).
