# Windows: дельта исходников для ретеста 20.10.2026

Это source evidence и очередь проверок; runtime PASS здесь не устанавливается.
Установленный пакет и его соответствие исходникам фиксирует основной исполнитель.

## Ревизии и freshness

- Core: `3b732b30c5bf394967416bc0b22c6255d7ee0720` → `c9cee597` (`origin/build/v12`).
- Desktop: `2855c8374574c6d5cff44056a25d521ee457d851` → `21ec720a8b67ef0bbbf0917a00dfb4489d073b49` (`origin/dev-charts`).
- `origin/master` desktop — старый 11.0.1, не релизный источник этой проверки.
- SocratiCode health: Docker/Qdrant/Ollama/model OK; оба watcher активны.
  Status green сам по себе не доказывает актуальность графа: core graph был
  возрастом403225s, desktop505751s. Новый `GetFocusSheetKey` дал NO_SYMBOL.
  Для новой desktop дельты используется **INDEX_STALE fallback**: точный git diff.
  Полный initial reindex и остановка watchers не выполнялись.

## Подтверждённые изменения

### Комбинированная диаграмма

`a2082712`: исправлены `toggleCompositeScaleContextResolver` и
`selectDatasetChartTypeContextResolver`. Выбор целой линии передаёт runtime
dataset index через selection.extras; origin берётся из dataset. Старый путь
читал `item.$context.raw`, которого у целой LineElement нет. Для bar origin
по-прежнему берётся из raw, а переключение оси столбцов остаётся общим.
Ось line индивидуальна; видимость пункта определяется y2.

Путь: selection → resolver → origin → get/setDatasetOption либо
contextService.updateContext → отображение/сериализация. SocratiCode symbols
нашёл класс; impact указал compositeGroupedChartController; graph подтвердил
resolver/interfaces/selection/menuBase и barrel/test. Flow getContext дал
ложноподобный cycle и Label.updateContext: эта часть НЕ считается доказанной
runtime-связью; точный diff является подтверждением описанного алгоритма.
Новые source tests есть, но этим исполнителем не запускались.

### Excel: логические значения условий

`e775b9c`: ExcelAdapter переводит bool в строки TRUE/FALSE. Это изменяет
COM-reader маршрут нормализации условных диапазонов, а не весь XLSX parser.
Нужны оба значения и контроль числовых/строковых условий, файл и live отдельно.

### Excel: отдельные листы диаграмм и фокус

`21ec720`: регистрация перебирает Workbook.Worksheets вместо Sheets, исключая
ошибочное приведение chart sheet к Worksheet. Focus использует session key
конкретного worksheet, а не текущий tab index; удаление очищает mapping.
LinksManager передаёт officeEditorId в controller.Focus. До выбора shape:
проверяются workbook/key/name/видимость/существование, активируется нужная
книга/лист, sheet.Select(true) снимает grouped selection. Добавлены COM tests
WorkbookChartsExcelComTests; наличие tests не означает их исполнение.

### REFRESH-SAVE, TEXT и предупреждения

Core c9cee597 относительно3b732b30 не меняет CF/TEXT/refresh/formula warning.
Предыдущий b02bd962 менял R7 refresh: после OLE update ожидает isLongAction
(25ms, timeout30s), читает history, SetDocumentModified(Have_Changes),
UpdateInterfaceState и _onUpdateDocumentCanSave. Source path поддержан flow
updateR7Chart → updateDataFromLink / getSpreadsheetOleInfo / justGetImage /
getR7PluginApi / getR7PresentationHistory. Полиморфные image ветви не означают,
что каждый тип был проверен. Новый payload требуется ретестировать.

Непросмотренная ранее vendor дельта10385a28→3b732b30 проверена через
sourcesContent обеих sourcemap: единственный изменённый исходный source —
global/api.js, `isFormulaSupportedForImport` стал export. Изменения CF average,
percent, scale или manager этим diff не подтверждаются. Само экспортирование
не доказывает ни правильность уведомления, ни исправление TEXT-HEIGHT.

## Обновление после FF и выбор TS/JS

По новой команде пользователя основной стек — TS/JS; готовый Python требуется
перенести, а не развивать как основной. Нижняя предметная очередь сохраняется,
но реализуется повторяемыми TS/JS сценариями.

Повторный status: core3725chunks/1190files/4382edges, graph обновлён;
desktop2441chunks/195files/273edges, graph обновлён. Оба green/watchers active,
incremental completed. `GetFocusSheetKey` всё ещё NO_SYMBOL: отсутствие C#
символа не равно устаревшему файловому графу. Новые связи desktop до полноты
AST не заявляются; exact diff остаётся подтверждением алгоритма.

### Существующие команды из корня charts-autotests

Каждый GUI command запускается с `--workers=1 --retries=0` и отдельным
`--output=artifacts/<run-id>`; нельзя запускать общий desktop-office suite
параллельно на одном mutable editor. В Playwright config глобально
fullyParallel=true, desktop-office отдельного ограничения не имеет.

| Объём | Команда/файл | Запуск и границы |
| --- | --- | --- |
| REFRESH-SAVE R7, DEV02 | `npx playwright test --project=r7-desktop tests/r7-desktop/refresh-imported-link-durability-release.spec.ts --workers=1 --retries=0` | GUI exclusive, настоящий XLSX import/ribbon/save/disk/reopen |
| DEV02/DEV03 refresh controls | `npx playwright test --project=r7-desktop tests/r7-desktop/developer-refresh-comments-release.spec.ts --workers=1 --retries=0` | GUI exclusive, slide/cell/no-change/empty/restore; не дублировать без необходимости весь пакет |
| TEXT R7, TEXT-HEIGHT-001 | `npx playwright test --project=r7-desktop tests/r7-desktop/multiline-label-editor-height-release.spec.ts --workers=1 --retries=0` | GUI exclusive; uniform20/mixed20-18/mixed18-20/three/four lines |
| TEXT MS | `npx playwright test --project=desktop-office tests/desktop-office/multiline-label-layout-integration.spec.ts --workers=1 --retries=0` | Actual deployed integration, не native save/restart; варианты plain4/richuniform4/richmixed4 |
| Формулы R7,28200/28604 | `npx playwright test --project=r7-desktop tests/r7-desktop/formulas-preview-release.spec.ts --workers=1 --retries=0` | GUI exclusive; bar/groupedBar/100percent; это ещё не отдельный qualified warning oracle |
| Старый MS XLSX suite | `tests/desktop-office/ms-file-import-integration.spec.ts` | На новой warning-сборке НЕ запускать как acceptance: guard требует isFormulaSupportedForImport===undefined и намеренно завершится TEST_PRECONDITION |
| Чистые oracle/fixture | `npx playwright test --project=unit tests/unit/ms-cf-fixtures.spec.ts tests/unit/ms-cf-artifact-verifier.spec.ts tests/unit/desktop-office/ms-cf-snapshot-oracle.spec.ts tests/unit/fixtures/ms-cf-batch-fixture.spec.ts` | Независимая parallel lane, без host/GUI; отдельный output/reporter чтобы исключить перезапись receipts |
| Syntax gates TEXT | `npx playwright test --project=unit tests/unit/ms-office-layout-evaluate-syntax.spec.ts tests/unit/multiline-label-evaluate-syntax.spec.ts` | Независимая pure lane; не product PASS |

MS TEXT требует явных `MS_OFFICE_LAYOUT_INTEGRATION=1`,
`SLIDER_MS_OWNED_FIXTURE=1`, `MS_OFFICE_CDP_ENDPOINT`,
`MS_OFFICE_INSTALLED_EDITOR_PATH`, `MS_OFFICE_OWNED_MODEL_SHA256`.
Значения endpoint/path/own SHA подтверждаются после установки и создания
собственного документа. Чужой открытый editor использовать нельзя.

Отдельных готовых tracked native TS acceptance сценариев для composite-menu
и новых Excel chart-sheet/grouped-focus fixes в tests/desktop-office не найдено.
Это TEST_DESIGN_QUEUE, не молчаливый PASS. Source COM tests существуют отдельно
в продукте и не заменяют installed host. Новый warning требует квалификации
отдельного TS scenario вместо обхода old-suite guard. MS REFRESH durability
пока опирается на прежние receipts/runbook; R7 тест нельзя выдавать за MS тест.

## Предметная очередь сценариев (TS/JS)

Все строки ниже — NOT_RUN на новой установленной сборке. Разные host/сценарии
получают отдельные IDs, fixtures, артефакты, процессы и payload hashes.
Независимые pure/oracle задачи можно запускать параллельно; общий Windows
GUI и Office restart требуют очередности, чтобы не исказить сценарии.

1. Composite: line/bar, оба порядка dataset, различающиеся model/runtime
   индексы, y2 видима/скрыта, обе оси, смена line↔bar, save/newPID/reopen.
   Проверять native ПКМ без исключений и изменение только нужного ряда.
2. Excel: workbook с0/1/несколькими chart sheets; открытие add-in и регистрация
   обычных worksheet. Фокус из links после перестановки вкладок; grouped
   selection; удалённый/заменённый/hidden лист не должен выбирать чужой shape.
3. TRUE/FALSE: положительный и отрицательный boolean, строковый контроль,
   число0/1; native DisplayFormat того же источника и реальные pixels.
4. CF четыре старых дефекта: inclusive mean2/5/8; top/bottom10% трёх значений;
   custom anchors0/4/10; manager reorder двух пересекающихся условий.
   Native import → from-table fill → no-selection raster → SaveChart →
   disk model → newPID/Edit. PP/Excel результаты отдельны.
5. REFRESH: поменять linked source → native ribbon refresh → немедленный
   native save без открытия редактора → disk/newPID проверка. Ошибки ожидания
   и cleanup отделять от отсутствия persisted данных.
6. TEXT-HEIGHT: rich multiline20/18/20pt и затем uniform20pt; проверить
   редактор/график, переносы и line height; не подменять видимую высоту метрикой
   контейнера. Старые FAIL не переносить на новый payload автоматически.
7. Формулы: поддерживаемая SUM/СУММ, неподдерживаемая формула с cached value,
   обычное число; видимость/однократность уведомления, неизменность данных,
   сохранение/reopen. Строка100%= не поддерживает формулы по принятому правилу.

Исторический Python adapter имел HWND TypeError; его развитие остановлено по
решению пользователя. TS capture и native workflow квалифицируются отдельно:
ни receipt replay, ни unit PASS не заменяют новый native прогон.
CF candidate fixtures требуют native Excel oracle,
особенно fg/bg DXF; literal XML expectation недостаточен.

## Ограниченный разбор rc3: подсказки и TEXT readiness

`bar-formulas-1792472222001.json`: единственный failures — formula-hint-missing.
Driver собирает suggestions ДО Enter, но ПОСЛЕ ввода полного выражения
`=СУММ(10,5; 9,5)` с caret после закрывающей скобки. Поэтому это не квалифицированный
oracle подсказки. Source vendor sourcemap global/formula.js:1157 searchFunction
получает текущий selection token; regex1169 допускает только имя функции,
а не полное выражение. Search Enter1221 вставляет `(`, скрывает autocomplete
и запускает helpFunctionExe. Для ретеста нужны отдельные стадии `=СУ`/`=SUM`
и `=СУММ(` с caret внутри аргументов; autocomplete и argument-help различны.
Широкий `[class*=formula]` без проверки конкретного контейнера/ancestor также
не является достаточным oracle. SocratiCode search нашёл старый bug/test;
vendor helper — DYNAMIC_RUNTIME/NO_SYMBOL, exact sourcesContent подтверждает
описанный token contract. Исходный formula-hint-missing пока ORACLE_REQUIRED,
не новый подтверждённый product FAIL. Арифметика/СУММ/persistence receipts
сохраняют свой ограниченный PASS независимо от неквалифицированной подсказки.

TEXT report-four-lines1792472339880: fresh/mixed/unified/reopened имеют текст
296/eg/wegi/gi, clipped=[], focus=true, scrollHeight=clientHeight117,
height116.6875; mixed line2=24CSSpx, остальные26.6667. Layout symptom на этом
proxy не воспроизведён. После SaveCommitted подтверждены load=true/1OLE/ownpath.
Дальнейший TypeError WordControl возник в test hostModels сразу после нового
openPresentation, до SDK readiness. Это ошибка теста, не product FAIL.

Исправлены только R7 TEXT spec и его unit: exact assertDocument после restart,
null-safe hostModels pending и30s poll. Actual generated expression протестирован
при noframe/noSDK/noWordControl и ready model;3/3 unit PASS. Новый GUI ретест
после исправления этим исполнителем не запускался; final durability NOT_RUN.
