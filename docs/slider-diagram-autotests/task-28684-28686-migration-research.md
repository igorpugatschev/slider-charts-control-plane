# 28684 / 28686: конвертация metadata MS Office в Р‑7

Дата: 07.10.2026. Статус: **CELL_SCOPED_PASS / TABLE_DURABILITY_FAIL / NEGATIVE_PASS**.
Подготовка выполнялась без GUI; последующие native прогоны выполнял основной агент. Synthetic fixture не
является оригиналом MS Office, клиентским файлом или доказательством MS host
creation pipeline.

## Требования и отсутствующие оригиналы

28684 «Диаграммы. Конвертация из ms office в р7 офис. Баг1»: график создан
в MS Excel, файл открыт в Р‑7; штатная конвертация должна получить рабочий
редактируемый график без ошибки. Original XLSX не приложен к карточке.

28686 «Диаграммы. Конвертация из ms office в р7 офис. Баг2»: таблица после
конвертации не должна становиться меньше собственных границ. Скриншот
media94538 и исходная таблица пока не получены.1034252 допускает любую версию
MS надстройки для создания оригинала; это не разрешение объявить R7-created
fixture настоящим MS-original.

Проверенные product resource PPTX не заменяют originals:
`PowerPointAddIn4/Resources/pres_for_tutorial.pptx` —2слайда,
SHA256 `5C620EBEC18CE456448CEF5D9DC6B85CB427B66F98491B421D30041D588071BD`;
`pres_for_design_element_tutorial.pptx` —1слайд,
SHA256 `927CB4184B85E5E47717190E48CE3203F3B79CF5ED2C12207D6D170B55FA4E61`.
У обоих0Slider metadata markers,0OLE,0native tables,0tagJSON.
Source binary не изменялись; клиентские значения не выводились.

Real Windows scatter control остаётся в Downloads, отдельно от synthetic
fixtures и original table/Excel cases. Его in-memory OLE конвертация наблюдалась
основным агентом; durable результат ещё нельзя считать доказанным.

## Контракт формата и исследование

Source core `eb5c5c51`, desktop `8a987e15`, health/status green.
Desktop2433chunks, graph194files/267edges; штатные watchers активны.
Payload → source commit **UNKNOWN**. Context и includeLinked search выполнены;
linked search выдал общие места/fixture inventory, точный known identifier
ChartShape и TableChartData проверены отдельно.

MS Excel `ExcelAddIn1/Model/ChartShape.cs:64,69`:
GetData читает Shape.Title; UpdateData записывает полученный JSON в Shape.Title
и CacheLinks; UpdateImage:57 вызывает Shape.Fill.UserPicture. Это autoShape
с картинкой заливки и JSON Title, не Excel native chart или обычная picture.
Symbols10, graph5imports; flow UpdateData → CacheLinks → GetData;
impact0 найденных callers — ограничение C#/COM graph, не доказательство
отсутствия dynamic consumers. Host interaction — **DYNAMIC_RUNTIME**.

Common renderer JSON подтверждается MS shape opaque Title и общими
ChartData serialization/copy/migration paths, а также настоящим Windows
scatter Title. Исследованный common TableChartData содержит data.values
TableChartCell(value:CellObject,customFormat), rows/columns(offset,sizes,init).
Табличный prototype — ранее созданный synthetic QA R7 OLE schema16/editor11.0.1;
это структурный base, не original MS attestation. Symbols TableChartData2,
semantic query с узким filter не вернула результат; exact source verified.

R7 migration flow исследован ранее: getAllMSOfficeCharts → getDrawingJson/
findDrawingJson → getDrawingSize → justGetImage → createOleObject → remove
source → refresh. Требуются nvSpPr.cNvPr.name/title и marker.
Table-specific targetSize/scaleFactor — source risk, не numerical oracle.

**ExcelJS.addImage не подходит как единственный fixture:** он даёт xdr:pic /
nvPicPr, тогда как исследованный источник ищет nvSpPr. Новая utility создаёт
valid xdr:sp autoShape / nvSpPr / cNvPr Title / blipFill UserPicture, а PPTX
использует p:sp с тем же состоянием. Это подтверждённый container contract;
host parser и renderer совместимость ещё требуют runtime предпосылок.

## Synthetic fixtures и независимые expected

Utility framework `src/fixtures/synthetic-ms-migration-fixture.ts`:
attestation **SYNTHETIC_COMMON_JSON_NOT_MS_ORIGINAL** сохраняется в evidence.
Использует QA model prototypes read-only, заменяет значения на заданные,
не вызывает product renderer для создания expected и не меняет product source.

- XLSX line: категорииA/B/C, значения11/22/33; размер127×63.5мм.
- PPTX table:2×3ячейкиA/B/C и11/22/33, явные размеры rows40/40,
  columns120/120/120; frame95.25×21.1667мм и doubled190.5×42.3333мм.
- Координаты shape10×15мм; OOXML EMU вычисляются стандартным36000EMU/мм.
  Это заданная геометрия fixture, не результат product getDrawingSize.
- Independent PNG preview grid+UserPicture relationship; PNG не выдаётся
  за исторический MS screenshot и не служит full visual compatibility oracle.

Static generation трёх файлов в ignored artifacts прошла: все XML парсятся,
12/20/20XML частей и8/19/19relationships указывают на существующие части;
ContentTypes drawing/png присутствуют. PPTX inspector обнаруживает по одному
legacy title shape. Файл XLSX не содержит OLE до конвертации.

## Обязательная runtime предпосылка

До native converter тест проверяет загруженный host object:
autoShape (не OLE), корректные name/title/JSON protected hash,
ширина/высота/координаты равны независимому OOXML expected.
Неизвестный формат, пропавший Title, неверная class/units до конвертации —
**FIXTURE_INVALID**, а не дефект продукта. Synthetic JSON остаётся common
model проверенного QA base; неожиданное renderer/schema нарушение отдельно
разбирать, не объявлять original MS bug по одному synthetic падению.

После этой предпосылки штатная кнопка конвертации должна дать ровно1OLE,
удалить source shape, сохранить данные и заданный внешний frame/позицию.
NativeCtrlS записывает OLE на диск; полный restart восстанавливает модель,
геометрию и редактируемость. Таблица содержит2×3видимые конечные ячейки.

Внутренняя bitmap coverage таблицы относительно полного frame и сравнение
с original MS renderer screenshot — **VISUAL_ORACLE_REQUIRED**. Внешняя
geometry и2×3render не подменяют всю постановку28686; synthetic PASS не
закрывает оригинальные28684/28686 автоматически.

## Пять техник и запуск

| Техника | Предусмотренные проверки |
| --- | --- |
| Эквивалентность | Slide/cell hosts; line/table common JSON; valid autoShape versus rejected fixture metadata |
| Доменное | Container × explicit geometry × native conversion × disk × restart × editable renderer |
| Граничные |0→1OLE,1source removed, scale1/2,2rows/3columns; повторная conversion/idempotence ещё NOT_RUN |
| Позитивное | Metadata/geometry validated, known data hash, outer frame, native save/restart, table cells visibility |
| Негативное | Невалидный host fixture не объявляется продуктовым FAIL; source/данные не теряются и не дублируются |

Framework тест: `tests/r7-desktop/migration-size-release.spec.ts`.
Только штатная native кнопка `#btn-convert-chart`; никакой адаптации модели
в host перед конвертацией. Для XLSX existing discovery/selection helper
используются как preparation/editability seam, не MS Office automation.

```powershell
$env:SLIDER_R7_RUNNER_ENABLED='true'
npx playwright test --project=r7-desktop tests/r7-desktop/migration-size-release.spec.ts --workers=1
```

Table prototype по умолчанию — tracked
`data/common/migration/table-prototype.json`: извлечённая собственная QA
модель с шестью синтетическими значениями A/B/C/11/22/33, темой и размерами
2×3. Проверены отсутствие URL, абсолютных внешних путей и полей секретов;
dataLinks/dependencies пусты. Локальный ignored PPTX больше не нужен.
Подтверждённый дополнительный QA capture можно явно указать через
`SLIDER_TABLE_MIGRATION_PROTOTYPE`; отсутствующий указанный файл отклоняется
без скрытого fallback. Line prototype остаётся tracked
`data/common/pptx/line-editor11-capture.pptx`. Это синтетический common JSON,
а не оригинальный результат MS add-in.

Переносимые unit проверки: `tests/unit/fixtures/synthetic-ms-migration-fixture.spec.ts`.
Три положительных случая line/XLSX, table/PPTX 1×/2× проверяют nvSpPr/name/title,
независимые значения и размеры, координаты OOXML, все внутренние relationship
targets, content type PNG, размеры, CRC каждого PNG chunk, распаковку пикселей
и synthetic attestation. Отдельный негативный случай проверяет отсутствующий
явно указанный prototype. Результат 07.10.2026: 4/4 PASS, TypeScript и lint PASS.

```powershell
npx playwright test --project=unit tests/unit/fixtures/synthetic-ms-migration-fixture.spec.ts
```

Static validation не запускает Р‑7. Runtime выполнять только в свободной
общей GUI lane. Требуемые originals остаются явным testability gap:
MS-created Slider XLSX и MS-created Slider table PPTX/независимый screenshot.

## Внутреннее заполнение таблицы: независимый oracle

Постановка28686 требует совпадения внутренней таблицы с её внешними границами;
physical OLE geometry/dataHash без изображения не закрывают задачу. В spec
добавлена проверка **нового** единственного host OLE: его blipFill.RasterImageId
связывается с уже загруженным host ImageLoader Image. PNG fixture не берётся
как изображение результата; внешние fetch и вызовы product renderer для
expected не используются. Если binding недоступен — TESTABILITY_GAP.

У своей модели заливка182/56/84 и нулевой padding. Bounding box пикселей этой
заливки должен доходить до четырёх краёв OLE raster с допуском одного raster
pixel; aspect ratio сравнивается с заданной fixture frame. Проверка повторяется
после native disk save/restart и дополняет прежние payload/geometry guards.

Три равных столбца/две равные строки задают независимые границы1/3,2/3,1/2.
Они проверяются по видимым DOM cell bounds с допуском1CSS pixel; все шесть
текстов A/B/C/11/22/33 и измеренные glyph bounds должны находиться внутри
своих ячеек. DOM Range используется только для измерения, без DOM Selection.
Текущая TableJSON не задаёт обязательную чёрную границу: поэтому наличие
чёрных separator pixels dummy PNG не переносится в product expected.
Raster проверяет full frame fit, DOM — пропорции ячеек и видимые тексты.
Это не OCR-доказательство текста внутри host PNG и не MS-original attestation.
Runtime этих новых метрик ещё NOT_RUN; один geometry PASS не становится
полным PASS28686 автоматически.

## Классификация native-fit прогона 07.10

`release-28554-migration-native-fit-20261007.json`: три failed случая.
XLSX `migration-size-cell-line-1-1791362699469.json` прошёл host metadata и
геометрию; API GetAllDrawings также вернул name/title, но ToJSON отсутствует.
Native click acknowledged, спустя60с OLE0. Отсутствие GetParent в pre-probe
не доказывает причину: converter getAllDrawings сам назначает его wrapper.
Нужны исключения runtime и подтверждение converter invocation; пока UNKNOWN.

Обе table scales достигли нового OLE и ImageLoader binding, затем fill
bounding box left4 нарушил прежний expected≤1. Full metric раньше терялась
при throw; теперь сохраняется до assertions. Эти инварианты сохранены как
soft characterization, чтобы независимые disk/restart checks выполнялись;
они всё равно делают тест failed, evidence classification IMAGE_FIT_ORACLE_REQUIRED.

Exact source eb5c5c51: TableChartService441 выбирает default border0.5pt, если
customFormat.border отсутствует; getOuterBorders получает его ширину;
TableChart.svelte606–610 добавляет её как padding table_data. Поэтому отсутствие
явного padding в fixture **не означает border-free zero padding**. left4 может
включать border и raster scale; source объясняет риск неправильного oracle,
но не задаёт новый expected числом4. Product FAIL по этому одному inset не
объявляется. Строгий threshold не расширен до наблюдаемого результата.

Следующий независимый basis: либо явно собственная border:null fixture,
либо измерить наружный content/table-border bounding box отдельно от fill,
с подтверждением отсутствия watermark-влияния. После этого сравнить framefit
до/после conversion при обоих размерах и завершить cell/text/дисковый lifecycle.

## Явная собственная no-border fixture и invocation probes

Следующая fixture задаёт `customFormat.border` с null для all/top/right/bottom/left
во всех шести ячейках. Это публичный TableChartCellFormat schema
`chartsData/tableChartData.ts:12`; exact service getBorder825 возвращает null
для явно null стороны. Только top-level border:null либо отсутствующее поле
недостаточны: они возвращали бы default border. Host Title precondition и
portable unit проверяют все стороны; tracked table JSON также обновлён.
Значения/размеры не меняются, порог fill/frame±1pixel не расширен и вновь
используется как строгий independent oracle explicit no-border fixture.
Metrics по-прежнему сохраняются до assertion. Старый default-border left4
не выдаётся за product FAIL или retest новой fixture.

До native converter click включаются bounded5s read-only CDP probes:
Runtime exceptions/console error events, Page frame navigation и listener
metadata для настоящих toolbar span/button (type/scriptId/line/column).
Capture не пишет arguments values, remote object previews, locals или модели;
сохраняет только error class/message и очищенные от query URL. Нет monkeypatch
функций/handlers и вызова converter API. Native ack вместе с navigation/
exceptions отличает отсутствие запуска от обработанного ошибки source drawing.
GetAllDrawings metadata проверяется независимо; отсутствие ToJSON допускает
ветку toJSON/recursive object, а GetParent назначается wrapper внутри converter.
Новому GUI прогону ещё предстоит подтвердить invocation и no-border frame fit.

SocratiCode targeted search `tableChart render getBorderOffsets padding targetSize image background`
для core с includeLinked завершился tool timeout300s. Для этого уточнения
использован fallback_reason=TOOL_UNAVAILABLE(timeout): exact чтение ранее
известных TableChart/Service/Layout и public schema на eb5c5c51. Полный initial
reindex не запускался, watcher не останавливался. Portable unit no-border
после правки:4/4PASS (отдельный output, активные GUI traces не очищались).

## Native no-border результат и Save target delta

`release-28554-migration-no-border-20261007.json` / основной прогон64147:
XLSX снова OLE0; обе table scales создали1OLE, сохранили данные/геометрию
в памяти и прошли строгий image-fit. Scale1 raster720×160, fillBB0/0/719/159;
scale2 raster1440×320, BB0/0/1439/319. Это подтверждённая положительная
проверка внутреннего заполнения собственной no-border таблицы, но не полный
вердикт задачи: native disk save/restart не прошли.

FrameNavigated зафиксировал настоящий migrate-from-ms-office/index.html во
всех трёх случаях, поэтому запуск modal подтверждён независимо от пустых
toolbar listener arrays (delegation возможна). XLSX exceptions пусты;
отсутствие exception не означает успешную обработку каждого drawing.
Причина OLE0 пока UNKNOWN. Dirty/history/API drawing wrappers исследуются
read-only; source getAllMSOfficeCharts99 и recursive cell reader совпадают
с ранее описанным маршрутом, payload→commit UNKNOWN.

Table saveBefore/saveAfter показали невалидные прежние focus targets:
scale1 center id_main попадал в DIV; scale2 — в converter iframe, modal ещё
видим. После такого клика CtrlS мог уйти не в host canvas. Диск остался
исходным; это ещё не доказательство product persistence defect.
Save helper теперь ждёт закрытия converter iframe, выбирает только реальную
видимую enabled toolbar Save с hit-test либо настоящий id_viewer(_overlay)
canvas, затем отправляет native CtrlS. Невидимый btn-save или DIV не принимаются.

Дополнительный read-only evidence: asc_isDocumentModified/isDocumentModified,
asc_isDocumentCanSave/isDocumentCanSave, History Can_Undo/Have_Changes и saved
indices, DOM Save nodes id/title/role/disabled/class/rect/hit до/после действия.
Методы Save API не вызываются. RasterImageId в новом evidence заменён только
типом/длиной: base64 изображения не выводится. Новый native Save delta ещё NOT_RUN.

SocratiCode flow getAllMSOfficeCharts99 depth3 подтвердил getDrawingJson149 →
findDrawingJson159 (рекурсия), getDrawingSize184 и getSpreadsheetPosition203 →
unwrapSpreadsheetDrawing33. Generic `filter` ошибочно связался с одноимённым
chartDataUtils.filter; эта грань не считается подтверждённым execution flow.
SDK wrapper/DOM ribbon/native modal invocation остаются DYNAMIC_RUNTIME.
Impact plugin file depth2:0 static callers; HTML/plugin modal entrypoint
не является TypeScript import edge, поэтому это ограничение графа, а не
отсутствие runtime blast radius.
Targeted TypeScript program migration spec+imports:0diagnostics, lint PASS.
Полный project typecheck в это время обнаружил concurrent незавершённый
line-arrows-hide spec; общий PASS до завершения того writer не заявляется.

## Опциональный probe пойманных drawing exceptions

Installed converter SHA256, подтверждённый основным агентом:
C3AEB874DFAF81FF756152A9F95BB7D56D47C2E858FCB85AA25C8B361A4C52E2.
Содержит нынешний recursive cell reader; отсутствие ToJSON само по себе
не объясняет skip. getAllMSOfficeCharts содержит silent catch, поэтому пустой
Runtime.exceptionThrown не исключает пойманную ошибку drawing.

Явный `SLIDER_MIGRATION_PAUSE_CAUGHT=true` включает Debugger pauseOnExceptions=all
только в собственной converter-сессии теста. Observer проверяет paused events
каждые50мс и **всегда** отправляет resume, включая нерелевантные pauses.
Сохраняются только до12 function/url/line/column кадров, exception class и
whitelist enum DRAWING_SERIALIZATION/WIDTH/HEIGHT/POSITION_UNREADABLE,
DRAWING_SOURCE_DELETE_FAILED/DRAWING_API_TYPE_ERROR либо unclassified enum.
Query/hash и data-script содержимое URL не сохраняются; locals/scope/remote
objects/arguments/model values отсутствуют. Для чужих pauses — только noise count.
Commands bounded5s; finish перед session close и в finally возвращает
pauseOnExceptions=none, resume, disable и останавливает captures/timer.
Функции converter не вызываются и не оборачиваются. Probe меняет debugger
режим диагностически, поэтому требует отдельного ретеста без пауз, если
наблюдение связано со временем. Новый native caught-exception прогон NOT_RUN.

07.10 пользователь подтвердил: исходного файла нет, создать самостоятельно.
Поэтому отсутствие originals больше не блокирует выполнение согласованного
объёма: используются описанные выше MS-compatible synthetic fixtures с явной
attestation. Они не называются файлами, реально экспортированными MS add-in.
Независимый oracle геометрии — фиксированные EMU/мм и положение в OOXML до
конвертации; данные — известные значения и hash common JSON. Историческое
визуальное совпадение MS bitmap не утверждается без соответствующего oracle.

## Уточнение XLSX render и native Save, 07.10.2026

В `migration-size-cell-line-1-1791365290912.json` последний relevant pause — `promiseRejection/TypeError`: installed633.js81:371052 → getDatasets → update → getSaveOnlyEditor → justGetImage → migrate D. Это проход enumeration и ошибка image renderer; гипотеза silently skipped getDrawingJson этим прогоном не подтверждается. Бounded exact-content fallback установленного bundle (payload не индексируется; sourceMap marker отсутствует) совпадает с `src/utils/colorSchemeUtils.ts:106` resolvePointColorOption, строки138–144: default с одним color stop добавляет undefined вторым, затем читает `.value`. Наш QA helper самостоятельно создавал одноэлементный solid fill. Это **FIXTURE_COMPATIBILITY_ORACLE_REQUIRED**, не доказанная недопустимость public schema и не достаточный basis для FAIL28684. Собственный fixture теперь содержит два одинаковых stop #225588; защищённые данные/размеры остаются теми же. Unit проверяет каждый stop; повтор native conversion обязателен. Исходный renderer не менялся.

Последние две table cases прошли независимые geometry/data/raster-fit checks, затем остановились до native Save: скрытый disabled id-toolbar-btn-save и SaveBefore.isDocumentModified=false / asc_isDocumentCanSave=false при History.Have_Changes=true. Это наблюдение, не самостоятельный persistence FAIL. Exact installed presentation app.js создаёт Common.UI header Save `.btn-save` внутри `#slot-btn-dt-save`; прежний selector его пропускал. Добавлен исключительно этот подтверждённый элемент, с visible/enabled/descendant-hit guard; generic DIV не разрешён. Native Save и durable/restart barriers остаются обязательными и пока NOT_RUN после изменения.

SocratiCode health OK, core3437chunks/1143files4201edges watcheractive, последняя index operation0files18166s и graph17694s: source commit eb5c5c51 неизменён, freshness новых QA-файлов не заявляется. Semantic search pointBackgroundColor/line запущен отдельно; точное сопоставление установленного throw выполнено bounded fallback с явно указанным отсутствием indexed payload. Связь native loader→save-only renderer DYNAMIC_RUNTIME; imagegeneration failure не равен metadata rejection.

Semantic search завершён: lineSegmentStyleUtils31–50, lineChartDataService127–226 и colorSchemeUtils105–184 подтверждают color-flow; symbols: function resolvePointColorOption106. Нормативный MS serialization contract для одного stop пока UNKNOWN: TypeScript Fill/source alone не заменяют такой contract. Минимальная совместимая fixture correction не доказывает исправление продукта. Targeted TypeScript diagnostics0, eslint helper/spec/unit PASS; portable fixture unit4/4 PASS, отдельный output artifacts/unit-migration-two-stops-output. Первичная sandbox unit попытка EPERM mkdir до исполнения проверок; повтор в разрешённой framework зоне завершён PASS. Header Save и 2-stop native migration после этих изменений NOT_RUN.

Socratic flow resolvePointColorOption → toResolvedColorsFill → ColorSchemeService.getDefaultColorOptions; toSolidColor → toKurkleColor; toCanvasColor → toFillObject/toGradientCanvasColor/createHatchingPattern. Qualified-entry запрос дал NO_SYMBOL, bare symbol route подтверждён. Дополнительные renderer consumers (radar/line) — supporting source scope, не runtime defect claim.

## Disk serializer и host readiness после прогона86218

Cell после двухstop преобразован: memory1OLE, dataHash32a7ac5a3f151d94d56752d5d14d1065d709933aa27b6a521f97ea91b2422d41/geometry PASS; native header click20/14, dirtytrue→false, screenshot без save dialog. На диске есть xl/embeddings/oleObject1.bin с ТЕМ ЖЕ dataHash; старый predicate false из-за пустого xdr:wsDr. XLSX сериализатор использовал worksheet oleObject shapeId2048 и VML _x0000_s2048, а не drawing/a:xfrm. Это parser gap, не доказанный native Save defect.

Новый fallback связывает legacyDrawing r:id через worksheet .rels с VML part и oleObject shapeId с соответствующим v:shape. Геометрия независимо в pt: 360pt=127mm,180pt=63.5mm. Position left28pt/top42pt — целочисленная VML characterization; гипотеза nearest rounding±0.5pt отвергнута unit, поскольку15mm=42.519685pt. Итоговый position oracle берётся строго из worksheet OLE anchor: col0/colOff359999EMU→9.999972mm; row2×defaultRowHeight14.25pt +rowOff178049EMU→14.999972mm. Допускposition остаётся±0.1mm. Scoped col0/no-customrows: другие layouts явно TESTABILITY_GAP. VML размеры сохраняют±0.1mm; PPTX xfrm guard не менялся. Unit отвергает missing/wrong shapeId, смещение больше округления, неправильную ширину/высоту; mtime,exactly1binary и actualmodelhash остаются обязательными.

Table1 screenshot показал правильный filename, но5 старыхroundingslides; фактический файл содержит1slide/metadata shape/noOLE. Это document content readiness mismatch до теста. До первого fixturevalidation добавлен poll exact1shape/name/TitledataHash текущего fixture; наличие какого-либо объекта больше не readiness. Table2 screenshot correcttable, Savegrey; native Save отсутствовал. Диагностика теперь включает header descendant classes/disabled/hit, а semantic CtrlS разрешён только при уже подтверждённом doc.hasFocus + outeractive===frameEditor + activeTEXTAREA#area_id. DisabledSave не включается и не forceclick; при отсутствии подтверждённого focus остаётся TESTABILITY_GAP. Native Save/restart после изменения требуют нового прогона.

Итоговый target TypeScript diagnostics0/eslint PASS, portableunit5/5 PASS8.2s; последняя явная unsupportedlayout guard дополнительно проверяется точечнымunit. Readonly screenshots86218: CellправильныйcurrentXLSX/noSaveDialog, Table1wrongold5slides/currentfilename, Table2correcttable/greySave. Все новые native GUI guards/restart остаются NOT_RUN до основного прогона.

## Post-checkpoint diagnostic delta

Checkpoint control a3e1b39/frameworkc587bdc, fullunit440PASS и static gates подтверждены основным. Migration75670: cell diskPayloadValidatedtrue, JSONhash correct, но прежний hostreader отдавал rawspPr.xfrm нули после restart при видимой diagram127×63.5. Новый cell reader сохраняет raw/computed/APIGetWidth/GetHeight/bounds metadata отдельно; использует computed o.extX/o.extY/o.x/o.y только когда все finite и размерыpositive. Числа сравниваются с прежними независимыми127×63.5/10/15mm, допуски не расширяются. Единицы lowleveldrawingextX/extY поддержаны source getDrawingSize184–192 (mm→EMU); APIreturned numbers толькоdiagnostic, неизвестные единицы не угадываются. PPTXreader остаётся rawxfrm. Runtime совпадение computed/bounds ещё NOT_RUN.

Table1/2 в75670 afternativeCtrlS сохранили побайтноисходныеPPTX, disk0OLE/sourceShape1 при memorycorrect1OLE/geometry/internalfit. Нативный фокусTEXTAREAarea_id, CtrlSacktrue/noDialog, hostdirtyfalse до/после при HistoryHaveChangestrue. Это persistence candidate, не утверждение installedrootcause. Добавлен отдельный bounded native File→Save probe только после5s отсутствия diskdelta: nativevisibleФайл, polled #fm-btn-save (exactinstalledpresentation app.js miSave action save), enabled/visible/descendant-hit guards. DisabledSave не включается, записывается и меню закрывается nativeEscape. Внутренние save/handler API не вызываются; повторный diskmodel/mtime/geometry и restart обязательны. NativeprobeNOTRUN.

После diagnostic delta targeted migration TypeScript diagnostics0 и eslint PASS. Unit/GUI не запускались: frameworkfullunitcheckpoint440PASS относится к предыдущему snapshot; новый runtime fallback/native File Save ещё требует основного GUI-прогона.

Подготовлены отдельные два native negative case в migration-size-release.spec.ts: emptyPPTX и existing ownR7OLE. Expected no-applicable-source→без изменения IDs/fullmodels/data/geometry/fileSHA; это independentno-corruption invariant. ActualFrameNavigated migrant обязательно подтверждает invocation, затем modalclosed; никакого guessedwarning. Source0charts имеет ready/close, отдельного warning нет. Baseline counts0/1, exactsame snapshots и fileSHA before/after, artifact содержит толькоcounts/hash/собственные fixture metadata. Existing3positive не смешаны повторнойконвертацией. Nativenegativeexecution NOT_RUN; draft persistencecandidate [BUG-R7-MIGRATION-002](BUG-R7-MIGRATION-002-slide-conversion-not-durable.md) не является окончательным taskFAIL.

## Квитанция77477 и negative observation correction

release-28554-migration-five-native-save-20261007.json:1PASS4FAIL/228s. Cell migration-size-cell-line-1-1791372247624.json fullPASS nativeconvert/data/geometry/disk/restart/editability. Table1/2 per-case1791372295412 и1791372355336: memorycard-fit/data/geometryPASS, CtrlS+nativeFileSave LI fm-btn disabled, diskbyteidenticaloriginal0OLE. BUG-R7-MIGRATION-002 подтверждён какdurableconversion дефект; sourcecausalrootUNKNOWN. Task28684 scoped draftpendingnegative,28686FAILdraftexplicitcard-specificfitPASS. Ledger/status не менялись.

Два negative-case FAILED только Page.frameNavigated observation: CdpClient.connect не включает Page domain; positive captureConverterProbe включает Page.enable, negative этого не делал. Это подтверждённый дефект test observer, не продукта. Новая negative версия включает Page.enable передcapture/nativeclick, не ослабляетactualframe launch proof. Frame events сохраняются bounded40/query+hashstripped; failure hostcount/IDs/modelhash/geometry/filehash иconverterframesmetadata включены, rawmodel/base64/locals не выводятся. AlreadyR7 fixture теперь native line11/22, реально сохраняется до отрицательного действия и diskfullmodel равен memoryfixture; baselineprepared а не unsavedobject. Исправленный native negative NOT_RUN.

Последний target TypeScript diagnostics0/eslint PASS. Native Page.enable correction/durable negative fixture/failure metadata после77477 GUI NOT_RUN; unitнеперезапускался. Finalbugдокумент ссылаетсятольконаточныеexistingreceipt/case IDs, drafttaskverdictsawaitmainreview.

## Финальные квитанции и объём, 07.10

Negative repeat16689: release-28554-migration-negative-page-enabled-20261007.json2PASS/52.951s. Empty case1791372917686 count0→0/snapshotSHA4f53cda1…/fileSHAequal; saved ownR7 case1791372940238 count1→1/snapshotSHA53826bc3…/fileSHAequal,existingR7FixtureDurabletrue. Pageenabled, realmigrateframeURL recorded, nativeack иmodalclosedtrue; IDs/fullmodels/data/geometries/filebytes неизменны. Это runtimePASSnegative invariants, неscriptreadyclaim.

[28684](task-28684-r7-verdict.md) PASS scoped synthetic: nativeXLSX→OLE→Save→actualdiskdata/geometry→restart→editability +дваnegative. MSoriginal pipeline/другиелэйауты неаттестованы. [28686](task-28686-r7-verdict.md) FAILdurableconversion: cardmemorysize+fitPASS двухпредставителей, SaveCtrlS иFileSaveDisabled оставляюторигиналбезOLE; sourcecausalrootUNKNOWN. Commonnegative2PASS неустраняютdefect.

Пятьтехник applied: классыlegacy/empty/alreadyR7; доменload/convert/save/restart/edit; границыcount0/1 ичетыреrasteredgebounds; позитивныеknowndata/geometries; negative noapplicablesource/nochange. Scale1/2 — представителиequivalence/domain, НЕnumericminmaxboundaries. Min/maxsize/valuesUNKNOWN,ORACLE_REQUIRED/NOT_RUN. TablepostrestartDOM6texts/cellboundsNOT_RUNпослеdefect. Ledger/status/navigation/maps меняетосновнойпослеревью, здесьнеправились.

## Cell negative coverage gate до закрытия28684

Main review потребовал отрицательные сценарии именно spreadsheethost, поэтому28684 окончательное закрытие pendingcellnegative. Spec параметризованhostcell/slide: ownblankXLSX создаётExcelJS иQA sheet; SpreadsheetDiscovery принимает толькоdoctype spreadsheet/currentfilename. AlreadyR7cell nativeLINE11/22 создаётсяfixtureprep, Save→actualxl/embeddings exactly1.bin/fullmodelmatches доbaseline. Nativeaction/eventPageenable/FrameNavigated/modalclosed, before/afterIDs/fullmodels/data/geometries/fileSHA одинаковы сslidehost; ожидание nochange независимое.

Новая команда основного: SLIDER_MIGRATION_NEGATIVE_HOSTS=cell и Playwright --grep negative. Допустимыеall(default)/cell/slide; неизвестное значение FIXTURE_INVALID. Поумолчаниюnegative4cases(2наhost), триpositiveнеизменны. CellnegativeGUI NOT_RUN после изменения; старые2PPTXnegativePASS не приписаныXLSX. Новаяdirectspec→ExcelJS dependency потребует frameworkmap обновления основнымнаследующемcheckpoint.

## Проверенная клеточная квитанция85396: gate28684 закрыт

release-28554-migration-cell-negative-20261007.json2PASS/58.685s.
Empty1791373696750: hostcell/Pageenabled/nativeack/actualmigrateframe/modalclosedtrue, count0→0, exactsnapshot/fileSHAequal. AlreadyR71791373719601: count1→1, snapshotSHA6644b2bc…equal,fileSHA58afaefa…equal,existingR7FixtureDurabletrue. В specexactsnapshot включаетID/fullmodel/data/geom; исходный файлнеизменён. Observer Page.enable исправление провереноruntime обоихhosts.

28684finalPASSscopedsynthetic: positiveXLSXconvert/data/geometry/Save/disk/restart/edit +cellnegative2PASS+slideобщаяветвьnegative2PASS. 28686durabilityFAIL остаётся, cardfitPASS2domainrepresentatives. Пятьтехник scope:3classes/host×workflowdomain/0-1objectbounds иrasteredgebounds/positive/negative. Scale1/2 неminmaxграницы, numericminmaxORACLE_REQUIREDNOTRUN. ИсторическиеMSoriginals/pipelineнеаттестованы. Ledger/navigation/status/maps/Git не менялись.
