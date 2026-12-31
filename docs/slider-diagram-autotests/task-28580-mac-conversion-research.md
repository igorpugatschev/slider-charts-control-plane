# 28580: штатная конвертация оригинальной Mac-презентации

Дата: 07.10.2026. Статус: **RUNTIME_FAIL_MAC / WINDOWS_SAVE_UNRESOLVED**.
Пользователь подтвердил, что конвертация оригинального Mac-файла обязательна.
Это дополнение к контракту штриховки, не исключение задачи из Р‑7.

## Версии, оригинал и oracle

Core исследован после обновления основным агентом до `eb5c5c51`, desktop —
`8a987e15`. Полные commit и installed payload идентичности фиксирует основной
release evidence; payload → source commit **UNKNOWN**. Р‑7 Desktop
`2025.4.1.1604`, ранее восстановленный пользователем payload.

Оригинал `C:/home/qa/Downloads/ОП_ЛЯ.pptx`, SHA256
`B6C28EE958651A6A0E2B4187D140D82E459FE32FE102D53B58C2674CD93F6285`,
1 795 389 байт. Один слайд, один график, без OLE. Объект с маркером
`SLIDERAIWATERFALLCHART` имеет только id/name, без cNvPr.title. Настоящий
JSON расположен в `ppt/tags/tag1.xml`, tag `SLIDER_CHART_DATA`: waterfall,
editor10.1.0, schema14, четыре ряда и восемь категорий; привязок нет.
Embedded theme содержит font/labels/segments/colorScheme/annotations,
themeVersion2, 12 themeColors slots. Исходной штриховки/userColor нет.
Коммерческие значения и подписи в документацию не копируются.

Независимый expected: штатная конвертация обнаруживает график, создаёт
редактируемый Р‑7 OLE, сохраняет тип, числовые значения, подписи, количество
рядов/категорий. После native сохранения и полного restart тот же график
открывается в редакторе. Далее добавление штриховки к столбцу работает,
видно на canvas и сохраняется; конвертация не заменяется адаптацией JSON.

Позитивный control: `Downloads/Диаграммы в презентацияхсо связями.pptx`,
SHA256 `74BE3C77A431C0BC470FFC745D751E75AEABF3C954536068A86EDD934DA238AD`.
Один MS metadata график scatter editor9.0.1 на слайде8, данные в cNvPr.title.
Это контроль поддерживаемого Windows metadata пути, а не original Excel/table
сценарий задач28684/28686.

## Research route и предполагаемый риск

SocratiCode health PASS, core green3437chunks, graph1143files/4201edges;
framework green1999chunks, graph317files/719edges, штатные watchers активны.
Context/release карточки и exact ZIP metadata прочитаны отдельно.
Linked search нашёл migration plugin/config, symbols/flow/impact/graph
подтвердили entrypoint и зависимости. Framework driver graph1import,
104consumers; отдельного migration helper нет.

Source flow: loader toolbar → startModal(migrate-from-ms-office) → init/login
→ onLoggedIn → updateAllCharts → getAllMSOfficeCharts → getDrawingJson/
getDrawingSize → justGetImage → createOleObject → deleteSourceDrawing →
recalculate. Graph migration7imports, impact внешних consumers0: самостоятельный
plugin entrypoint. AST-полиморфные calls и host bridge — **DYNAMIC_RUNTIME**.

Exact source `src/r7-specific/plugins/loader/plugin.ts:99,155` создаёт
`#btn-convert-chart button` и запускает штатный modal. Config GUID
`BC022010-1E3C-408E-8EBD-D17CFD37DE47`, поддержка slide/cell.
`src/r7-specific/plugins/migrate-from-ms-office/plugin.ts:99` требует
непустой props.title у графика. У оригинала такого поля нет: вероятно, он
будет пропущен. Это **SOURCE_HYPOTHESIS**, не runtime FAIL.

Existing `inspectSliderShapes` читает title или OLE, но не Mac tags;
нулевой результат до конвертации не означает отсутствия исходного графика.
Новый тест независимо читает tag JSON, не изменяет package и не подставляет
его в host. Для converted результата использует OLE inspector и protected
data hash; plaintext пользовательских данных не пишет в evidence.

## Пять техник и достаточность

| Техника | Случаи / независимый expected |
| --- | --- |
| Эквивалентность | Реальные Mac tags и Windows title; оба распознаются и становятся редактируемыми |
| Домен | source metadata × штатный convert × OLE × native save × restart/editor; original hash сохраняется |
| Границы | 0 исходных Р‑7 OLE → ровно1 после конвертации; один график на первом/восьмом слайде; повторы не должны создавать дубликат |
| Позитивное | Windows control, защищённые данные, durable OLE, повторное открытие редактора |
| Негативное | Пропуск настоящего Mac graph — нарушение обязательного контракта; без успешного OLE не продолжать adapted hatch и не выдавать PASS |

Достаточность для подтверждения конкретного migration FAIL: подтверждённый
оригинал, native штатная кнопка, готовый host, ожидание конвертации, отсутствие
OLE при intact исходном файле; положительный Windows control усиливает
локализацию. Молчаливое закрытие modal не означает успешную конвертацию.

## Новый тест и протокол исполнения

Файл framework: `tests/r7-desktop/mac-original-migration-release.spec.ts`.
Создаёт только рабочие копии в artifacts. Original hash проверяет до/после;
native pointer нажимает реальную кнопку, runtime OLE считает по всем слайдам;
native Ctrl+S → disk OLE → полный restart → открытие редактора через existing
driver. Для Windows control переход к слайду8 — host navigation preparation,
не изменение данных. GUI в ходе подготовки не запускался.

```powershell
$env:SLIDER_R7_RUNNER_ENABLED='true'
npx playwright test --project=r7-desktop tests/r7-desktop/mac-original-migration-release.spec.ts --workers=1
```

Команда выполняется из charts-autotests только после освобождения общей GUI
lane. Для явных путей доступны `SLIDER_MAC_ORIGINAL`/`SLIDER_MS_ORIGINAL`;
хэши fixtures остаются фиксированными. GUI execution **NOT_RUN** при создании.

Дальнейший native hatch протокол, только если original conversion прошла:
1. Открыть созданный OLE обычным редактированием; проверить waterfall4×8.
2. Выбрать первый/последний столбец, штатная палитра → штриховка диагональная.
3. Проверить отличимые полосы canvas и pattern модель; соседний столбец,
   значения/тип/размер графика неизменны. Повторить none/reset/cancel.
4. Native сохранить PPTX, закрыть Р‑7, открыть копию, проверить редактируемость,
   паттерн и видимые полосы. Зафиксировать original SHA invariant.

Hatch после конвертации, геометрия frame и повторная idempotent conversion
в новом тесте пока **NOT_RUN / NOT_IMPLEMENTED**. Не объявлять полный28580PASS
по одной готовности OLE; если conversion FAIL, сохранить evidence и дать
вердикт по обязательному пользовательскому контракту.

## Результат исполнения 07.10

`release-28554-original-migration-20261007.json`: два падения. Native команда
для Mac завершилась без OLE (0 после 60 секунд); Windows title control создал
1 OLE в памяти, но запись на диск не подтвердилась за 30 секунд. Причина
сохранения UNKNOWN; Windows restart не выполнен. Оба original SHA неизменны.
Наблюдение Mac является подтверждённым нарушением обязательного контракта:
[вердикт 28580](task-28580-r7-verdict.md),
[BUG-R7-MIGRATION-001](BUG-R7-MIGRATION-001-mac-original-not-converted.md).
