# DEV05/06/07: research gate и runtime проверки — 09.10.2026

Основание — сообщения разработчика 1041840/42, 1041844, 1041924;
[ручные сценарии](developer-comments-test-scenarios-2026-10-09.md).
Core 9d4c1204016dbae3cdc1c1fbd6e2cf1ee772d017, desktop b3ad513d;
Р‑7 2025.4.1.1604/plugin 11.0.1, payload → commit UNKNOWN.

SocratiCode health OK; core GREEN 3554 chunks/1162 files/4254 edges,
FW GREEN 2103 chunks/343 files/872 edges, watchers active. Context search нашёл
сценарии и прежние CF findings; linked search нашёл normalizeConditionValue
и spreadsheetLinkService.normalizeConditionFormatsToSourceRange. Symbol
normalizeConditionValue найден (7callee, vendor/JS unresolved); symbols
XLSXController20. Первый flow без file ambiguous; уточнённый flow:
getFileSheetsData → getWorkbook +getWorkbookSheetData → getSheetDataArray,
getSheetNumFmtIds, getSheetHidden, getSheetConditionalFormats → parser/crop.
Impact luckysheetConditionalFormatting2 hops8 files; graph XLSXController
5 imports/4 consumers, включая unit tests и spreadsheetLinkService.

Exact verification: XLSXController49 последовательно извлекает видимые листы,
207 собирает data+CF. applyImportedConditionalFormats24 сортирует rules,
normalizeConditionValue81 снимает quotes у positiveoperators, превращает
numeric string в Number, передаёт vendor setRangeConditionalFormatDefault.
Сопутствующие vendor exception/clipboard edges DYNAMIC_RUNTIME. Эти ветви —
гипотезы; source не является oracle.

Новые FW файлы: tests/r7-desktop/developer-cf-comments-release.spec.ts,
developer-cf-fixtures.ts, developer-cf-two-slides.py. Existing helpers/specs и
product source не изменены. Карта FW прочитана; новый spec зависит от config,
SliderDiagramDriver, R7Application, XLSXPreviewDriver, PPTXinspector и producer.
Генерация карты основным агентом после общей проверки.

## Покрытие и oracle

DEV05 integration: numeric/quotednumeric/quotedtext/boolean/computed,
B2number.5, B3string0.5, B4.4999, B5.5001, B6boolean,B7blank; E2independent7.
Реальный Preview canvas сравнивается с независимым Excel DisplayFormat sidecar,
привязанным к SHA256. Без sidecar PRECONDITION_FAILED, не продуктовый FAIL.
Numeric↔text не объявляется контрактом лишь по предположению парсера.

DEV07 integration: оригинальная readonly копия rule_cell_ref.xlsx +synthetic
x14forward/backward/self/literal/missing. Original SHA
8FB049AD6DB86BC135AEAC259A3780A91CE6984A331B0D3C6398E96A4D9B8422.
x14 schema сверена с exact original: xm:f непосредственно в x14:cfRule.
В syntheticcases Sheet3 AFTER/B1=12345, E2equal7 GREEN — независимые loader/rule
инварианты, не требование поддержать произвольную invalidreference.
Отсутствие поздних листов/обычных данных нельзя оправдать неподдержанной CF.
Порядок backward переставляет Sheet2 перед Sheet1; missing отдельный негатив.

DEV06 E2E: numeric/quotednumeric/computed ×first/second (6cases). Producers
создают native linked OLE singles; OOXML helper импортирует closure второго
слайда с remappingrelationships. Во время проверки native Home/Down выбирают
слайды, doubleclick OLE проверяется readonly coordroundtrip+actualcanvas hit;
редакторы открываются, сохранение и повторное открытие обоих слайдов.
Подготовка модели/путь XLSX integration; firstslide business настоящий native.
Точный test_ruls.xlsx отсутствует: ORIGINAL_OPERAND_UNKNOWN, syntheticPASS
сам по себе не закрывает оригинальный пример.

Пять техник: equivalence типов operand/ячейки/refs; domain тип ×порядок ×слой;
boundary .4999/.5/.5001 и first/second; positive numeric/literal/self;
negative quoted/boolean/computed/missing с сохранностью независимых данных.
Методология применяет карточки из исходного design: stateintegration,
asyncconvergence, visualstableproperties, reproducibility, keyboardfocus.

Критерий достаточности: source hash+oracle, независимые controls, realcanvas,
loadercompleteness, native first/second open/edit/save/restart; classifyfixture
ошибку отдельно. Chartpixel/rebindDEV05 и mutation5 → 6DEV07 этим spec не закрыты:
остаточный риск, не автоматический PASS полной фичи.

Typecheck PASS, targeted ESLint проверен отдельно. GUI/runtime агентом не
запускались; основной агент запускает последовательно. Команда:
`npx playwright test --project=r7-desktop tests/r7-desktop/developer-cf-comments-release.spec.ts --workers=1 --retries=0`.
Перед запуском fixtures создаются createDeveloperCfFixture;
`artifacts/developer-cf-fixtures/<variant>.xlsx.oracle.json` хранит
`sourceSha256` и `cells[{sheet,address,rgb,value}]`, без секретов.

## Дополнение: получен оригинальный test_ruls.xlsx

Основной агент загрузил original через штатную кнопку скачивания; копия
`artifacts/developer-cf-fixtures/original-rules.xlsx`. Exact OOXML:
один лист Лист 1; D9 содержит четыре cellIs: priority1 greaterThan "0.5",
priority2 greaterThan0.5, priority3 equal".5", priority4 lessThan1000000000000.
Другие правила/данные оригинала сохранены. Этот oracle не подменяется
synthetic equalnumeric. Независимый Excel DisplayFormat sidecar original-rules
обязателен; DEV06 original-rules включён для first/second (ещё 2cases).
Исходный operand теперь KNOWN. Старые UNKNOWN ссылки выше относятся к этапу
до загрузки original; для exact original variant заменены обновлённым basis.

## Коррекция numeric precondition: служебный лист

Свежий runtime numeric показал getAllSheets=[Sheet1,Sheet2,Sheet3,''].
SocratiCode targeted search → exactSpreadsheetController87: defaultSheet
{name:'',hide:1,celldata:[],row:1,column:1}, defaultOptions.data=[defaultSheet].
addSheet 143 добавляет workbook листы, не удаляя defaultSheet. Следовательно,
assert полного raw массива ошибочно считал этот служебный placeholder багом.
Новый assertion фильтрует только пустое имя; named листы по-прежнему обязаны
точно соответствовать ожидаемому порядку (дубликаты/пропуски FAIL). Raw name,
hide/index/rows/columns сохраняются в receipt и на ошибке. TypeError config
фиксируется отдельно; наличие placeholder не является его доказанным cause.
Fixtures и независимые Excel oracle не пересозданы.

## Коррекция synthetic DXF и DEV06 test basis

Exact synthetic DXF содержал solid/fgColor only, тогда как оригинальный
Excel DXF содержит solid/fgColor+bgColor одинаковые. Независимый Excel readback
WHITE даже на numeric B2 и independent E2 означает непригодность прежнего
synthetic positive control, а не доказанный Slider BUG. Генератор изменён на
оба цвета; существующие fixtures/runtime не изменены. После остановки old batch
основной агент пересоздаёт synthetic copies и заново снимает COM oracle.
Нужно подтвердить FormatConditions.Interior.Color/Pattern и DisplayFormat,
не объявлять fgColor причиной без независимого восстановления контрольных RGB.

DEV06 до save/baseline извлекает все conditionValue из serialized model.
Quoted/original должны сохранять exact string "0.5" с quotes, computed SUM,
numeric literal принимается number 0.5 или строка 0.5 без quotes. Потерянный тип
даёт PRECONDITION_FAILED, не результат first slide. Raw operands в receipt.

Typed fixture seam подтверждён graph chartDataLinksController 6 imports/3 consumers
и exact chartDataBase 195:getDataLinks возвращает dataLinks reference;
linksController 104 создаёт resolvedLink(conditionFormats) и pushes тот же array.
Перед baseline DEV06 восстанавливает requested typed conditionValue именно
link.conditionFormats, сохраняя исходный source path и независимые rules;
serial gate+saved OLE gate требуют exact operand. Это создание fixtures, не stub
открытия/загрузки продукта. Зафиксированы before/after/changed в receipt.
DEV07 original проверяет наличие обоих standard+x14 records и independent
Excel pixels, поэтому mere named лист loader PASS не закрывает потерю C4 rule.

## DEV06 диагностические и producer gates

Opening/each slide/failure PNG плюс readonly visible dialogs/error dialogs,
window errors/rejections, Runtime.consoleAPICalled/exceptionThrown captures
(max 100 с dropped counts). Error dialog — observation; crash/утрата данных
оценивается самостоятельным invariant. Неизвестные диалоги не dismiss.
Startup до получения CDP session UNKNOWN, что явно записано в receipt.

Producer проверяет duplicate parts/duplicate relationship IDs/dangling targets,
one-slide basis и import name/rId collision до записи output. Независимый unit
`tests/unit/developer-cf-two-slides.test.py` проверяет две различные binary
OLE fixtures: SHA256 каждого payload сохранён,2 slideIds, all targets resolved,
absolute OPC target; dangling/duplicate part/duplicate RelID дают ValueError.
4/4 PASS. Это минимальные OPC templates для unit producer, не реальный runtime
продукта. Ранее native artifact preflight:50 parts/27 relationships / 0 dangling.
Команда из FW: `C:/home/qa/slider/slider-charts-control-plane/.venv/Scripts/python.exe tests/unit/developer-cf-two-slides.test.py`.

## DEV06 runtime precondition SyntaxError

Первая first/second matrix остановилась в fixture, до product opening:
в строке CDP evaluate rule literal был пропущен закрывающий brace внешнего rule object.
Typecheck это не видит (JS внутри template). Исправлено добавлением brace,
бизнес ожидания не изменены. Unit `developer-cf-evaluate-syntax.spec.ts` извлекает
именно фактический runtime template, подставляет реальные 4 variant inputs,
компилирует Node vm.Script без DOM выполнения. 4/4 PASS; это syntax gate,
а не повтор CF алгоритма. Команда из FW:
`npx playwright test --project=unit tests/unit/developer-cf-evaluate-syntax.spec.ts --workers=1`.
Первый matrix 80748 не является проверкой первого слайда продукта.

## DEV06 producer совместимость с текущим inspector

Второй matrix останавливался до открытия: merged native PPTX содержал legal
qa2_slide1.xml, а текущий inspector перечисляет лишь slideN.xml. Кроме того,
ElementTree переписывал Relationships на ns0 prefix; inspector использует
unprefixed Relationship regex. Это ограничения fixture/inspector, не продукт.
Producer теперь canonical slide2.xml/slide2.xml.rels и default R namespace,
стандартные presentation p/r/a. Binary OLE/image parts сохраняют namespace qa2_.
Unit 4/4 PASS с дополнительными canonical path/rel prefix assertions. Офлайн merged
из двух реальных single fixtures: inspectSliderShapes возвращает две native OLE
bar модели на slide 1/2. Product inspector не изменён. GUI ещё не проверен этим gate.

## DEV06 native thumbnail testability correction

Numericсценарий открыл2OLE иeditorслайда0, затем Home/Down не выбирал1:
center всего#id_thumbnails попадал на пустую областьcanvas. Не productbug.
ExactinstalledSDK2025.4.1build1604 (виндексе productfeed отсутствует:
fallback_reason=exact installedhostSDKgeometryverification) содержит
WordControl.Thumbnails.m_arrPages rectanglebitmap иreadonly ConvertCoords:
при строгоinsideY возвращаетPage, безперехода. CalculatePlaces рассчитывает
left/top/right/bottom дляреальныхминиатюр; onMouseDown меняетpage толькопри
validhit. Nativehelperтеперьберётцентр именноm_arrPages[index], переводит
bitmap→DOMrect, проверяетConvertCoords.Page, actualcanvashit, outerframehit,
затемtrustedCDPmouseclick. ПереходпоAPIне вызывается. Bounds/bitmap/roundtrip
вtestattachment, итогexpectedcurrentpageстрогий. ОфлайнgeneratedJSparse
дляindex0/1PASS; дальнейшаяruntimeпроверка — уосновногоагента.

## Thumbnail после внешнего editor: focus/input probe

Геометрия второйминиатюры соответствуетфактическомуPNG, но первыйclick может
бытьпоглощён earlyreturnSDKexternalChangeFocus; SDKonMouseDown также имеет
IsLocked/Senderguard. Это sourceгипотеза, не объявленный UIbug.
Helperсохраняет trustedpointer/mouse/clicks50bounded, documentfocus/activeElement,
SDKselectedpages/globalmouseSender/lock до/после. До2nativeclicks допускают
focusreactivation, итогpageстрогий. Только при реальнопрочитанномIsLocked=true
иSenderнеthumbnail выполняетсяtrustedmouseMoved+mouseReleased, безAPImouseunlock
илиGoToPage. Sourceмодельнеизменена; inputdiagnostics вattachments.
