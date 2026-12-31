# Выполнение замечаний разработчиков — 09.10.2026

Основная задача: 28554 «Диаграммы. Релиз 12.0.0». В Bitrix ничего не опубликовано.
Семь первичных сценариев выполнены: 5 FAIL / 2 PASS. Ниже только проверенные результаты.

Basis: Р‑7 2025.4.1.1604, plugin 11.0.1; core 9d4c1204, desktop b3ad513d.
Соответствие установленного payload исходному commit UNKNOWN.

| Сценарий | Проверено | Текущий результат |
| --- | --- | --- |
| DEV-01: Alt в размещении привязок | Фокус таблицы/шапки, hover, первый и повторный Alt, сохранение и restart | PASS: меню диаграммы не появляется через окно размещения |
| DEV-02: обновление в Таблицах | Лента: источник 10/20/30→11/21/31, native Да, повтор без изменений, exact OLE disk/restart; manager также выполнен; editor update/no-change/save/restart PASS | FAIL ленты и окна привязок: остаются 10/20/30. Editor PASS: после обновления, повторной команды и restart — 11/21/31 |
| DEV-03: толщина линии | Default3, native Delete A1:D2, неизменный XLSX, ribbon restore, три pixel strips, editor Save control | FAIL: после ленты линия примерно в десять раз тоньше; editor Save восстанавливает её при тех же данных и границах |
| DEV-04: подсветка формул | Relative/absolute copy-paste, значение, Esc, новое редактирование, save/restart; scalar-control | FAIL: после вставки остаются две dependency overlays; формулы и числа сохраняются корректно. Scalar PASS |
| DEV-05: типы CF | Оригинал test_ruls.xlsx, numeric/string варианты, точные Excel DisplayFormat цвета | FAIL: D9 оригинала серый вместо оранжевого; numeric/string типы теряются. Позитивные C8/D8 и независимый E2 корректны |
| DEV-06: два слайда с CF | Numeric и original-rules × проблемный первый/второй; native обе диаграммы, save/restart, readonly UI error/console observations | PASS проверенного объёма: ошибка открытия не воспроизведена; цвет DEV-05 отдельно остаётся FAIL |
| DEV-07: CF ссылки/листы | Forward/backward/self/literal/missing, оригинал rule_cell_ref.xlsx, sentinel последующего листа | FAIL: forward/missing прерывают загрузку последующих листов; в оригинале теряется C4 x14 rule. Backward/self/literal PASS |

## Проверяемые evidence

DEV-02 editor: developer-refresh-cell-editor-change-1791540858324.json, complete/PASS; отдельная серия release-28554-developer-cell-editor-final3-20261009.json — 1 PASS. Ожидание асинхронного refresh исправлено: Save baseline снимается после применения независимых ожидаемых данных источника. Старое ожидание 10/20/30 было ошибкой теста.

В `charts-autotests/artifacts`:
- DEV-03: `developer-refresh-slide-ribbon-embedded-empty-1791539241353.json`: baseline blueCoverage 3.33/2.22/3.38 → after 0.28/0.22/0.27 → editor 3.33/2.36/3.36, bounds отличаются не более 1 px;
- DEV-02 manager: `developer-refresh-cell-manager-change-1791537748117.json`; значения старые после native команды и restart;
- DEV-02 ribbon: `developer-refresh-cell-ribbon-change-1791536448503.json`, complete, старые значения после двух команд и restart;
- DEV-01: `developer-DEV01-1791535322310.json`, все checkpoints PASS;
- DEV-04: `release-28554-developer-focus-formula-final-20261009.json`; старый DEV-01 в этой серии — ошибка precondition, не баг;
- DEV-06: `release-28554-developer-two-slides-numeric-final2-20261009.json` (1 PASS) и `release-28554-developer-two-slides-original-final-20261009.json` (3 PASS);
- DEV-05/07: `release-28554-developer-cf-preview-final-20261009.json`, 4 PASS / 8 FAIL; последние variant receipts 1791534836768–1791535171753;
- независимые `.xlsx.oracle.json`: SHA совпадает с проверенным XLSX; Excel COM readonly, исходники не изменены.

Boolean/computed CF: расхождения с Excel обнаружены, но обязательность поддержки
этих operands остаётся UNKNOWN; не оформлять их самостоятельными подтверждёнными
багами без проверки принятого контракта. Исчезнувшее x14 правило и обрыв загрузки
листов не подменять общим утверждением «всё приложение падает».

## Исключённые ошибки тестов

Первоначальный DXF с одним fgColor не применялся Excel: fixtures исправлены на
fgColor+bgColor и oracles получены заново. Старые падения не являются evidence.
В режиме размещения Luckysheet canvas не обязан изменять getRange; проверка TD
и выбранного B2 была неверным precondition. Исправленный native тест прошёл.
Скрытый пустой defaultSheet — штатный placeholder, не потерянный пользовательский лист.

Конвертер закрыт ручной проверкой пользователя. Установку Mac проверяет пользователь.

DEV-03: дополнительный host disk/restart gate остановился на несовпадении модели; отдельный баг сохранения не объявлен. Основные шаги замечания (restore → thin → editor heals) выполнены. Потеря custom segment4 после очистки не используется как oracle; canonical default3 + raster даёт подтверждение.

## Проверки фреймворка

TypeScript PASS; ESLint исходников PASS командой `npm run lint -- --ignore-pattern 'artifacts/**'`.
Обычный `npm run lint` включил два ignored диагностических TS-файла в artifacts и
завершился ошибкой project service; это ограничение конфигурации lint, не продукта.
Полный unit: 461/461 PASS (`release-28554-final-unit-20261009.json`). Python producer:
4/4 PASS с `-B`; PowerShell helper parse PASS, все семь Excel oracle получены.
После генерации карты FW её HTML/JSON и граф ссылок дополнительно проверены: 2/2 PASS.
Hook WARN относятся к изменённым writable деревьям перед commit и ожидаемым
read-only source feeds в detached HEAD; source деревья чистые, запрещённых paths нет.

## Незакрытый инфраструктурный gate

После commit/push два запуска `post-task` завершились `FAIL socraticode-ready`:
`codebase_search` probe не ответил за 60 секунд (`MCP error -32001: Request timed out`).
Health и source status доступны; последний FW/control-plane catch-up ещё выполняется.
Git/secret gates PASS, source detached HEAD — ожидаемый WARN. Повторный прямой MCP
поиск также не дал ответа за ограниченное ожидание; он не используется как evidence.
Семь продуктовых сценариев выполнены, но весь этап по gates не объявлен успешным.
Следующий технический шаг: проверить доступность поиска после catch-up и повторить
`post-task`; конфиги, embeddings model и штатные watchers не менялись.
