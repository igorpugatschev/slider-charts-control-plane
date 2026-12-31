# Предупреждение о формулах: basis и квалификация ретеста rc.3

Статус: TEST_DESIGN_READY / native acceptance NOT_RUN. Основной стек TS/JS.
Core c9cee597, desktop21ec720; payload→source UNKNOWN. Этот документ не
объявляет исправление или баг нового пакета.

## Источник и поток

SocratiCode search `unsupported formula warning show once cached import
isFormulaSupportedForImport`, includeLinked=true, нашёл modals и preview.
Flow showUnsupportedFormulasWarning→locale; Svelte dynamic construction
NO_SYMBOL/DYNAMIC_RUNTIME проверено exact source. Impact preview depth2:
chartEditor.ts, XLSXPreviewSpreadsheetController.test.ts,
xlsxConditionalFormatting.test.ts. Health/index core проверены в source-delta:
green3725chunks, graph1190/4382, watcher active. Desktop host route не заменяет
qualification установленного editor.

Input XLSX bytes/cached cells → ChartEditor.openXLSXSpreadsheetPreview →
новый XLSXPreviewSpreadsheetController → addSheet каждого листа →
scheduleAfterInit → luckysheet.isFormulaSupportedForImport(cell.f) →
instance.unsupportedFormulasWarningShown → WarningWindow → visible modal.

Точные точки:

- `src/controllers/editor/chartEditor.ts:170` и241 — создание preview;
- `src/controllers/spreadsheet/XLSXPreviewSpreadsheetController.ts:11` — flag;
  74–81 — проверка всех cells листа после init, до выбора диапазона;
- `src/utils/modals.ts:11` — локализованные title/два абзаца;
- `src/views/svelte/WarningWindow.svelte:14` — showModal;26–38 —
  `dialog.warning-window`, aria-label, h2, два p, `.warning-confirm`;
- preview getRangeDataArray:86 читает исходный sourceSheetData, не только
  вычисленное представление Luckysheet; cached результат надо сравнивать отдельно.

Контракт: предупреждение один раз **на экземпляр preview**, включая несколько
неподдержанных cells/листов. Формула вне выбранного диапазона также предупреждает,
если её лист загружен. Новый preview того же файла получает новый flag и может
показать предупреждение снова. Повторное открытие самой сохранённой диаграммы
без file preview не обязано показывать этот modal. Успешная арифметика и
calculation error вроде1/0 не равнозначны неподдержанной функции.

## Данные и независимый oracle

Нельзя использовать UNKNOWN_FUNCTION как единственное доказательство:
это не корректная функция исходного Excel. Новый source fixture сначала
квалифицировать native Excel, сохранить его hash и DisplayFormat/Value2.

Минимальный валидный кандидат: A2=2,A3=3,B2=42,B3=43;
C2=`_xlfn.XLOOKUP(2,A2:A3,B2:B3)`, cached42; D2=`SUM(B2:B3)`, cached85.
Перед product verdict подтвердить, что Excel принимает C2 и результат42,
а установленный runtime validator read-only возвращает false именно для C2.
Если XLOOKUP поддерживается, fixture не подходит и не является product FAIL.
Контроли: число42, `SUM(20,22)`=42, `1/0` с error cache, literal текст похожий
на формулу (без OOXML f). Отсутствующий cache выделить отдельным domain case:
предупреждение ожидается по f, но numeric fallback contract пока UNKNOWN.

Три source books: positive-only; unsupported на первом листе; positive первый
лист и unsupported на втором. Ещё boundary: несколько unsupported cells на
двух листах. Контроль source SHA до/после каждого прогона обязательный.

## Минимальный TS native сценарий после qualification

Одинаковый state model выполняется отдельно Р7/PowerPoint/Excel с собственными
adapters/doc IDs. Общие fixture/oracle helpers переиспользуются. GUI exclusive;
pure fixture/hash/XML/receipt проверки можно параллелить независимо.

1. Native Links/file picker открыть source book в fresh preview; до выбора range
   дождаться либо source-ready positive, либо одного видимого
   `dialog.warning-window[open]` с точным aria-label и обоими русскими абзацами.
   Проверять ancestor visibility, bounds, native screenshot; один DOM count
   невидимых окон недостаточен. CF-warning считать другим modal, не совпадением.
2. Native `.warning-confirm` click → окно исчезло; переключить лист туда/обратно,
   выбрать/поменять range. На том же preview повторного formula modal нет.
3. Place в диаграмму, сравнить42/85 и контрольные cells с native Excel;
   сохранить/закрыть/новыйPID/Edit. Проверить исходные данные, формулы/cached
   значения и независимый raster без selection. Наличие f в stored модели
   фиксировать как source evidence, не спорить с UX-текстом про cached numbers.
4. Вновь native открыть file preview того же source: modal снова один.
   Закрыть preview без placement, диаграмма/links должны остаться исходными.
5. Positive-only и literal formula-like text: отсутствие modal после полной
   загрузки всех листов; таймаут не заменяет source-ready gate.

Позитивные/негативные/EP: поддержана/не поддержана/неформула/error;
границы0/1/manyunsupported, первый/поздний лист, selected/outside range,
cached numeric0/42/negative и missing cache (последний ORACLE_REQUIRED).

## Почему сейчас plan, а не ещё один запускаемый old-suite

`tests/desktop-office/ms-file-import-integration.spec.ts:50` явно запрещает
новый exported validator: тест разработан для14.10 и не обрабатывает новый
blocking dialog. Убирать guard без state-machine ACK означает менять trigger
и неправильно классифицировать timeout. R7 формульный suite проверяет вычисление,
но не квалифицированный warning lifecycle. Native picker/preview seams уже есть,
однако новый modal и валидный unsupported source ещё не квалифицированы на rc.3.
Поэтому этот этап выдаёт точный test basis и native очередь; новый runnable
TS acceptance следует реализовать после наблюдения actual modal и проверки
fixture. Никаких product setter/model injection для обхода окна.

## Реализованные TS fixtures

В charts-autotests добавлены `src/fixtures/unsupported-formula-warning-fixture.ts`,
CLI `scripts/prepare-formula-warning-fixtures.ts`, unit
`tests/unit/unsupported-formula-warning-fixture.spec.ts`.
Команда из корня framework:
`npx tsx scripts/prepare-formula-warning-fixtures.ts artifacts/retest-warning-20261020`.
Async ExcelJS создаёт4 независимых XLSX и manifest, каждый write с wx;
существующие файлы не заменяются. Повтор команды требует нового output directory.

Actual fixtures уточняют кандидат выше: F2/F3=1/2, G2/G3=11/42,
formula `_xlfn.XLOOKUP(2,F2:F3,G2:G3)` с authored cache42. Selected A1:D2:
B2=SUM(1,2) cache3, C2=42, D2=lookup42 либо7 для supported/outside.
Outside-case имеет lookup в H2, two-case содержит его на обоих листах
«Данные» и «Второй». Все manifest status=NATIVE_NOT_QUALIFIED; native Excel
принятие/вычисление и runtime rejection ещё квалифицирует основной исполнитель.
Unit проверяет inputs/cache различие, formula locations, two-sheet control и
EEXIST с побайтовой неизменностью исходного файла:2/2 PASS.

## Native qualification и новый MS integration

Root подтвердил unsupported-one в native Excel: локализованный ПРОСМОТРX=42,
CtrlAltF9=42, изменение входа G3:42→43→42 меняет результат соответственно.
Книга закрыта без Save, SHA60ddd19f8e9b72a3aa8cc1ceba5e52d2e692a488f4b44a00478305423a4b5322
не изменился. На Excel rc.3 actual native file preview показал русские title,
оба абзаца и «Хорошо». Это квалифицирует candidate; другие книги по-прежнему
имеют authored manifest status до их отдельной проверки.

Добавлены TS read-only `src/desktop-office/warning-observer.ts`, CLI
`scripts/warning-observer-snapshot.ts` (параметр — options JSON),
`tests/desktop-office/ms-formula-warning-integration.spec.ts`.
Observer проверяет local9335/exactinstalledtarget/sourceSHA/unique queryObjects
и own chart ID, direct serialize before/after, читает modal DOM и validator;
ничего не нажимает и не синхронизирует facade cache.

Integration запускается только после GUI согласования:
`npx playwright test --project=desktop-office tests/desktop-office/ms-formula-warning-integration.spec.ts --workers=1 --retries=0 --output=artifacts/warning-integration-<run-id>`.
Обязательные env: MS_FORMULA_WARNING_INTEGRATION=1, MS_OFFICE_HOST=excel,
SLIDER_MS_OWNED_FIXTURE=1, MS_OFFICE_CDP_ENDPOINT,
MS_OFFICE_INSTALLED_EDITOR_PATH, MS_OFFICE_OWNED_CHART_ID,
MS_FORMULA_WARNING_MANIFEST. Manifest — созданный warning-manifest.json.

Проверяется4cases, repeated preview unsupported-one, literal modal и screenshot
до ACK, native CDP ACK/tab switch/Cancel, source SHA и full model неизменны.
openXLSXSpreadsheetPreview — явный product integration seam: OS picker
NOT_ATTESTED. Placement/save/restart этим suite не заявлены. Перед запуском
требуется закрыть уже открытый preview/modal в собственной сессии.
Unit guards и generated-JS syntax3/3 PASS; scoped lint/typecheck PASS.
Actual integration v3: Windows Excel/editor12.0.0-rc.3 assertions прошли,
1test14.4s, но общий вердикт INCONCLUSIVE_NATIVE_ERROR. Позднее прочитан
Event14985 PID29512,13:17:58.872: getContext undefined в Luckysheet; receipt
записан13:18:03, то есть ошибка попала в интервал теста. Native modal виден
после прогона. Причина product vs test lifecycle ещё UNKNOWN. Общий PASS снят.
Receipt FW artifacts/retest-warning-20261020/integration-v3/**/warning-evidence.json.
Все4cases, повтор unsupported-one, ACK, переключение листов и Cancel прошли;
source SHA и исходная полная модель не изменились. OS picker NOT_ATTESTED;
placement/save/restart NOT_RUN. Native независимая квалификация вычисления
в Excel выполнена только для unsupported-one; остальные authored fixtures
проверены через integration preview, без отдельного native пересчёта.

Предыдущие v1/v2 — ошибки теста: пустой безымянный staging sheet ошибочно
включался в количество source sheets; клик выполнялся до стабильной готовности,
а cleanup скрывал первичную ошибку. Исправлены guards и сохранение evidence;
клики не повторяются, модель продукта не изменяется через setter.

## Чистый повтор с native health

integration-v5: Excel PID2984/editorrc.3,1test28.9s, PASS. Настоящий preview
Promise сохраняется как CDP remote object; после Cancel awaitPromise=false.
Между этапами и в finally читаются Editor native errors и Runtime exceptions;
в receipt обе коллекции пустые, dropped0, primary/cleanup errors отсутствуют.
Evidence FW artifacts/retest-warning-20261020/integration-v5.

Одиночный native supported-only picker→preview→Cancel выполнен отдельно
на PID28024 безgetContext (native-supported-cancel-health.json). Медленная
предыдущая попытка выбора файла дала OfficeBridge timeout15009, а неgetContext;
эти наблюдения не смешиваются. Один недостигнутый v4 — отсутствующий9335:
новый Excel запущен с process-local debug env, глобальные настройки не менялись.

Source/exact vendor stack старого14985 ведёт к CFref timer1ms → redraw →
freezen_3.getContext после удаления canvas. По NTFS: supported-onlyPNG13:17:58.558,
error13:17:58.872, первый unsupported modalPNG13:17:59.190. Причина UNKNOWN;
сама неподдерживаемая формула не доказана как trigger. Cancel синхронно
destroy→afterInit→resolvefalse, но Promise не ждёт всех vendor timers.
Чистый PASS не доказывает устранение этой потенциальной lifecycle гонки.
