# MS Office: независимые маршруты ввода, 15.10.2026

## Основание, версии и пределы

Пользователь расширил релизную проверку28554 на Windows MS PowerPoint и MS
Excel. Нельзя переносить PASS/FAIL Р‑7 без самостоятельного MS runtime evidence.
В Bitrix ничего не отправлять. Документ проектирует постоянные тесты; новые
runtime проверки при его подготовке не выполнялись.

Source feeds: core `8270b9b2ae181bb92824be79118b83e2f4cc76ed`, desktop
`2855c8374574c6d5cff44056a25d521ee457d851`. Исходники read-only.
Доступный MS пакет14.10: MSI12.0.0/runtime12.0.0-rc.1; payload→commit UNKNOWN.
Полная [идентичность и фактический ретест](release-28554-ms-office-retest-2026-10-15.md).
Новое уведомление разработчик запросил для следующей сборки: его отсутствие
в пакете14.10 само по себе не дефект.

## Research evidence

SocratiCode health OK: local Ollama/Qdrant/Docker доступны. Desktop status green,
2434chunks, graph194files/268edges; core green3709chunks,1189/4373.
Watchers активны. Desktop context search: нет context artifacts — NOT_APPLICABLE.
Linked search нашёл MSOfficeExcelAdapter, serializer, COM integration tests,
XLSXController и существующие release документы. Symbols/getData flow,
graph_query и impact выполнены для `src/ms-office-specific/utils.ts`.
Impact depth1:7consumers — account, chartsUpdateService, editor,
msOfficeAdapters.test, msOfficeFileSystemAdapter, rpcServer, server.
Graph serializer показывает зависимости ExcelBridge/COM services; native
mediator/COM host — DYNAMIC_RUNTIME, не полностью разрешённый call graph.
Flow `ChartsUpdateService.updateChart` подтверждает justGetImage,
updateChartDataFromLink, saveChart; native persistence/dirty требуют runtime.
Точечное чтение использовано после поиска для exact-content verification.

## Три самостоятельных маршрута

### Живая книга Excel

`MSOfficeExcelAdapter` (`core/src/ms-office-specific/utils.ts:92`) вызывает
`native.excel.getSelection/readRange`. PowerPoint имеет доступ к открытым
внешним книгам; external selection требует persistent path. Excel host имеет
current-file route `local`, включая несохранённую книгу.

COM `ExcelRangeSerializer.Serialize`
(`desktop/ExcelAddIn1/Controller/ExcelAdapter.cs:206`) читает Value2, Text,
HasFormula, Formula2 с fallback Formula, number format, displayed fill,
hidden coordinates и CF rules. Leading `=` без HasFormula не доказывает формулу.
CF правила сортируются Priority, xlExpression имеет отдельную CreateFormulaRule.
`resolveOfficeRangeSnapshot` валидирует snapshot, нормализует formats и возвращает
data/hideConfig/conditionFormats. Это не чтение сохранённых XLSX bytes.

`handleLinkedRangesChange` intentionally no-op: host получает links из
сохранённой модели; отдельного произвольного WebView mutation channel нет.

### XLSX preview и чтение файла при refresh

`XLSXController.getFileSheetsData` читает filesystem bytes через SheetJS,
сохраняет f/v/number formats, получает CF из OOXML, пропускает VeryHidden.
Затем XLSXPreviewSpreadsheetController создаёт actual LS preview; placement
отдельно преобразует диапазон в модель диаграммы.

`getFileSheetData` может сначала вызвать MSOfficeFileSystemAdapter.readSheetRange
→ native.excel.readRange открытой книги, затем читать disk fallback.
`preferWorkbookFirst` меняет порядок. MS adapter openIfMissing:false;
ExcelNotRunning/WorkbookNotOpen/WorksheetNotFound могут возвращать undefined
и разрешать fallback. Одинаковый path не доказывает одинаковый источник данных.

### Clipboard

Vendor `plugin/vendor/luckysheet/luckysheet.umd.js` обрабатывает actual paste:
сначала `text/html`, затем `text/plain`. Это не COM readRange и не XLSX parser.
Внутренний LS clipboard имеет собственные metadata/reference-shift правила.
`src/ms-office-specific/editor.ts/pasteChart` — передача изображения/модели
host Office, а не вставка Excel clipboard в таблицу.

## Уже имеющиеся observations

Ignored receipt `artifacts/ms-formulas-1792029063655/results.json`:
пять integration preview+Cancel, не E2E. SUM30 сохраняет f; unknown cached42
сохраняет f и display42,00; Late sheet42 доступен; numeric CF greaterThan2
parsed priority1 red. CF expression выдаёт старое окно «Недопустимый тип правила
условного форматирования», rule отсутствует. Все5 modelUnchanged:true после
Cancel. Synthetic sheet name пустая строка исключается из feature coverage.

Эти данные не подтверждают chart fill, placement, live COM, clipboard,
refresh или disk/restart. New warning API undefined; next-build requirement
остаётся NOT_RUN. Подготовленный helper не является постоянным автотестом.

## Атомарная матрица постоянных тестов

Каждая строка — самостоятельный oracle и результат. Общий исходный диапазон
для живой книги C4:E5, имена листов/книг явно фиксируются. Первичный E2E
заканчивается native Save/restart и чтением сохранённой MS модели, а не Р‑7 OLE.

| ID | Данные и действие | Независимый oracle / предел |
| --- | --- | --- |
| MS-LIVE-01 | Saved book C4:E5:10/20/30, blank,false,text; native selection import PP | Excel Value2/Text, точный offset/размер/hidden; chart и сохранённая модель совпадают |
| MS-LIVE-02 | Unsaved book: current-file link Excel; external import PP | Excel local работает; PP требует сохранить; baseline не теряется |
| MS-LIVE-03 | Две открытые книги: одинаковые sheet/range, значения10 и99; сменить active | Выбранная книга/path однозначны, refresh не берёт вторую |
| MS-LIVE-04 | Disk10, живая книга11 без Save; отдельно live и closed-file preview | Live11, disk10; несохранённое и disk не обязаны совпадать |
| MS-FORM-01 | SUM10+20; текстовая константа с ведущим=; mixed cells | SUM30; HasFormula отличает constant; formula/plain сохраняются |
| MS-FORM-02 | Formula2/implicit intersection; relative/absolute references | Excel Formula2/Value2 после Calculate; допустимая нормализация@ отделена от потери выражения |
| MS-FORM-03 | Live1/0/unknown UDF; отдельно XLSX cached42 | Live error не подменяется42; cached fallback только disk route; вычислительная ошибка не unsupported function |
| MS-CF-01 | B2=5,priority1<6blue,priority2>2red; переходы1/2/3/5/6/7 | Excel DisplayFormat и заранее заданные expected; preview/chart/disk согласованы |
| MS-CF-02 | notEqual/notBetween; boundary2/3/5/6; совпадение→несовпадение | Fixed expected цвета и его снятие, включая повторный refresh |
| MS-CF-03 | Live xlExpression B2=5,$B$2>2; затем тот же disk XLSX | COM/OOXML branches отдельно; scope unsupported CF уточняется developer contract, не предполагается одинаковым |
| MS-DATE-01 | Date1904 false/true,19.02.2014 14:30 | Serial41689.6041667/40227.6041667 различны, calendar/time одинаковы на chart и после restart |
| MS-DATE-02 | Date/time-only/0/negative serial, quoted AMPM | Excel Text и принятая совместимость1900; negative UX отдельно, без выдуманного expected |
| MS-CLIP-01 | Actual Excel CtrlC→native paste: number/text/blank/date/percent | Recorded MIME+Excel Text/Value2; display/value сохранны; link не появляется сам |
| MS-CLIP-02 | Excel formula clipboard и LS internal copy/paste отдельно | Preservation f для Excel HTML ORACLE_REQUIRED; LS relative shift/absolute invariant заданы явно |
| MS-REFRESH-01 | PP native ribbon: saved10→11;1chart/2slides | Dirty/Saved state, CtrlS, reopen и persisted11 без стороннего dirty action |
| MS-REFRESH-02 | Закрыть/переименовать source/удалитьsheet→восстановить | Baseline сохранён, понятная ошибка/recovery11; COM/disk fallback записан |
| MS-NOTIFY-01 | Next build: supported/unknown cached0/42/−1,2sheets,CF-only | 0/1warning на операцию; нет false trigger для1/0/string literal; CF-only отдельно |
| MS-CANCEL-01 | Native picker Cancel/Esc, preview Cancel, warning OK/X/Esc | Нет mutation/link/dirty, baseline disk прежний, взаимодействие продолжается |

## Пять техник, состояния и достаточность

Классы эквивалентности: числовое/text/blank/error/date; supported/unknown formula;
numeric/expression CF; сохранённая/несохранённая и открытая/закрытая книга.
Домен: source route×host×link scope×value/format, включая offset C4:E5,
одинаковые имена в разных книгах и локальный current workbook.
Границы:1cell/1row/1column/matrix,0/1/2formulas/rules/charts, значения на CF
пороге и с обеих сторон;0/negative cached отдельно от отсутствующего cache.
Позитивные: import/apply/refresh/save/reopen ожидаемых данных.
Негативные: unsaved external,missing book/sheet,unknown/error,cancel,
no-change refresh и recovery. Это не отдельные общие галочки: каждая строка
получает применимые partition/state transitions до реализации.

Минимум постоянных слоёв: unit serializer/format/ref преобразований,
actual bridge integration, native E2E selection/clipboard/Save/restart.
Не дублировать одинаковые числа по всем типам диаграмм: базовый bar для
input contract, целевой date/таблица/прочие consumers по impact. TEXT renderer
общий, но native host/DPI/save иной: отдельный MS verdict обязателен.
Критерий достаточности — все atomic primary oracles и рисковые recovery,
а не сумма PASS из preview helpers.

## Оставшиеся неопределённости

- Date1904 передаётся в native source; прочитанный resolveOfficeRangeSnapshot
  не показывает явной нормализации и возвращает data без source. XLSX workbook
  route имеет отдельную1904нормализацию. Это риск, не доказанный баг:
  actual date1904 normalized path нужно трассировать до final cell/date display
  и проверить runtime; metadata/serial на bridge недостаточно для FAIL.
- Host mediator,COM dirty/history/persistence — DYNAMIC_RUNTIME. Source flow
  не доказывает native Save.
- Excel HTML clipboard formula preservation — ORACLE_REQUIRED до проверки
  MIME/Excel output и действующего product contract.
- CF-only уведомление следующей сборки не подтверждено source cell.f scan;
  не объединять его с обычной неизвестной формулой.
- Поддержка exact UX без cached value и negative dates отдельно требует
  подтверждения; characterization не превращать в product FAIL.

Supporting source tests: `msOfficeAdapters.test.ts`, `nativeBridge.test.ts`,
`Slider.OfficeBridge.Tests/ExcelComIntegrationTests.cs`,
`ExcelRangeSerializerTests.cs`, `XLSXController.test.ts`,
`luckysheetFormula.test.ts`. Их существование/сценарии сверены; **NOT_RUN**.
Внутренний clipboard unit использует jsdom/mock clipboard и не заменяет
системный Excel clipboard E2E. Product tests/dependencies не изменялись.
