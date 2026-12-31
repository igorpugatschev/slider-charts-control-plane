# Асинхронный регресс charts-autotests: исследование и план —21.10.2026

## Цель и решение

Сократить время до первого достоверного результата и полного регресса при
неизменном покрытии. Новые сценарии — TypeScript, async/Promise для сценарных
I/O и жизненного цикла; чистые расчёты остаются синхронными. Асинхронность,
параллельность и headless — три разных свойства. Promise вокруг синхронной
работы её не ускоряет. Зависимые действия одного документа выполняются по порядку.

Это план, не выполненный рефакторинг. GUI/установка не возобновлялись, новые
регрессионные прогоны и benchmark NOT_RUN. Релизные вердикты не меняются.

## Актуальная база и context_gate_v1

Получены и изучены CP62367b2→5475def и FW1e34ead→85fe974; чистые main обновлены
fast-forward. Учтены headless-regression-research, fast-regression.md, Windows
owned lifecycle, native cleanup и CF/TEXT ретесты второго писателя. Старый
fast-runner не заменять новой параллельной реализацией.

Применён skill SocratiCode codebase-exploration. Health Docker/Qdrant/Ollama OK.
FW начальный индекс4263chunks/475files/1120edges; после catch-up incremental
36files/265chunks completed,4379chunks/493files/1157edges, watcher active.
Indexed SHA инструмент не возвращает: UNKNOWN. Первые graph stats не выдаются
за окончательный срез после fetch. Source claims подтверждены exact-content.

Фактические receipts SocratiCode:

- linked search архитектуры нашёл playwright.config, Mac fixtures/isolation;
  запросы fast regression, sync processes и headless editor нашли runners,
  bootstrap, bridge, lock policy; поиск lifecycle нашёл shared ledger и owned host.
- context search FW: NO_CONTEXT_ARTIFACTS. Это пробел retrieval, не отсутствие docs.
- graph R7Application:6imports/137 importer entries; pptx-inspector impact hop1:
  114files. Числа относятся к graph receipt, не гарантируют полноту динамики.
- graph fast-runner: CLI и unit consumers; symbols/flow сначала NO_SYMBOL на
  обновляемом индексе; после catch-up symbols query runFast нашёл функцию line13.
- flow runOwnedWindowsHost: validate → running/launch/inspect → identity →
  withResourceLifecycle → waitForExit; family lease включена.
- graph ms-cf-fixtures: batch fixture input, verifier и2unit consumers.
  graph Mac GUI:license lock dependency,7importers, включая native adapter/fixtures/helper.

Канал: SocratiCode navigation + точное чтение найденных файлов + exact regex
инвентаризация известных Sync/Atomics identifiers. Для нового fast-runner при
первом NO_SYMBOL — RESULT_MISSING, а не утверждение об отсутствии связи.
Product source не изменялся; native UI/SDK связи — DYNAMIC_RUNTIME.

## Официальные рекомендации и применение

1. [Playwright parallelism](https://playwright.dev/docs/test-parallel): workers —
   процессы; fullyParallel требует независимости tests. Глобальное workers=1
   замедляет независимые слои, а workers>1 не делает общий desktop безопасным.
2. [Playwright best practices](https://playwright.dev/docs/best-practices):
   изоляция, пользовательский результат, auto-wait и web-first assertions.
   Событие download/popup/response подписывать до triggering action. Для native
   ожидать конкретное состояние с deadline, а не фиксированную паузу.
3. [Node FS](https://nodejs.org/api/fs.html): promises API не блокирует event loop,
   но конкурентные записи одного файла всё равно требуют координации.
   [Child processes](https://nodejs.org/api/child_process.html): spawn/execFile
   асинхронны; Sync блокируют. Дожидаться close для полного stdout/stderr.
4. [Worker threads](https://nodejs.org/api/worker_threads.html): CPU-heavy JS
   требует отдельного worker/process, не косметического async. Пул только после
   профилирования; сначала использовать уже имеющиеся Playwright processes.
5. [typescript-eslint no-floating-promises](https://typescript-eslint.io/rules/no-floating-promises/):
   ловить потерянные Promise. Дополнить no-misused-promises/await-thenable и
   явно проверяемым запретом async forEach, Sync I/O и Atomics.wait в runtime.
6. [Playwright sharding](https://playwright.dev/docs/test-sharding): независимые
   CI jobs на нескольких runners; объединять blob reports с уникальными IDs.
   [Headless options](https://playwright.dev/docs/test-use-options#other-options):
   браузер headless применим редактору, но не превращает native Office в headless.

Документация Node открыта для актуального26; CI сейчас node20. Выбор APIs сверять
с минимальной поддерживаемой версией, не переносить новые26-only возможности.

## Что уже есть и что ограничивает скорость

| Зона | Подтверждённое состояние | Вывод |
| --- | --- | --- |
| playwright.config.ts | fullyParallel=true; CI2workers; r7-desktop/r7-macos1worker; desktop-office наследует общий режим | Не включать desktop-office массово без resource classification |
| fast-regression-runner.ts |3async children, allSettled, budget6/2/2≤10, UUID output, JSON, monotonic timing, явные skips/errors | Переиспользовать; добавить ранние события, deadline/cancellation и политику опций |
| src и scripts | Regex: src0 sync process calls; scripts80files/81sync process calls;2Atomics.wait в wrappers | Главный блок переноса — CLI, не повторный wholesale rewrite Mac adapters |
| Sync операции | src2files/4calls — fflate unzipSync/zipSync; scripts85files/119generic Sync calls; tests16files/42calls | Это текстовые кандидаты, не AST/профиль hot paths. Не все Sync — filesystem; считать и классифицировать отдельно |
| OOXML | async-archive уже даёт Promise fflate; inspector имеет114direct impact entries | Заменять остаточный CF ZIP через существующий helper, проверяя parity |
| headless | webview fixture ставит mock bridge; bootstrap проверяет URL/console и skip без editor URL; нет webServer | Реальный browser editor regression ещё не обеспечен этим набором |
| CI | quality lint/typecheck; contract/smoke; inventory manual; нет unit и editor job | Значительная часть быстрого контроля не входит в обязательный pipeline |
| evidence | Mac UUID case/retry scope, immutable receipts, SHA checks; fast UUID group outputs | Сохранить; прямые обычные запуски всё ещё имеют общие HTML/JUnit пути |
| native | Mac общая GUI очередь; Windows family lease и owned cleanup; legacy R7Application ещё forced cleanup | Семейство процесса не защищает общий фокус между разными hosts; нужен общий desktop resource contract |
| лицензии | SharedKeyLedger атомарно резервирует до активации | Не ускорять расходом лишних реальных ключей, не добавлять local bypass |

Regex scope: все *.ts под src/scripts/tests с шаблонами Sync function call и
Atomics.wait; строки/imports сами по себе не квалифицировались как вызов.
Числа не равны количеству дефектов. Скан исключает runtime generated/ignored evidence.

Fast runner сейчас накапливает process log и возвращает его при завершении child;
готовые тестовые результаты не обязательно видны потребителю немедленно.
Лимит лога есть; явного общего deadline/AbortSignal в прочитанном API нет.
Это кандидаты улучшения обратной связи, не измеренное доминирующее время.

## Целевая схема исполнения

| Полоса | Что выполняется | Параллельность и критерий |
| --- | --- | --- |
| Быстрые функции/файлы | oracles, schema, OOXML, fixture/evidence contracts | bounded workers; отдельные input copies/output для каждого case |
| Реальный editor headless | actual pinned bundle, импорт, формулы, переходы, render | Chromium context per case; mock bridge только в явно отдельном mock-проекте |
| Native Windows | Excel, PowerPoint, Р7 Презентации/Таблицы | одна GUI lane на интерактивную сессию; family/document/license leases дополнительно |
| Native Mac | Р7, Excel, PowerPoint | существующая общая GUI lane; own fixtures, restart внутри lease |
| Подготовка/постобработка | подготовка owned копий, анализ immutable snapshots | можно перекрывать с GUI при отсутствии зависимости/конфликта и в CPU/RAM budget |

Editor headless не доказывает Office SDK/COM/VSTO, OnlyOffice host integration,
native focus/picker/clipboard, registration, licences, install, Save/restart.
Запуск скрытого native окна не заявляется headless без квалификации.
Windows и Mac native могут исполняться параллельно на разных физических ПК,
но результаты и installed payload остаются раздельными.

## Порядок рефакторинга и критерии приёмки

### P0. Измерение, каталог и async-политика

Файлы: playwright.config.ts, eslint.config.js, test inventory, fast-runner.
Создать каталог scenario ID → oracle/layer/resources/isolation/retry policy.
Реальный CPU/RAM budget общий для nested processes; не складывать без контроля
Playwright workers, ZIP workers и browser processes. Typed lint внедрять по
мигрированным зонам, с временным реестром legacy исключений; no-empty async
обёртки не считать миграцией. Контрольный тест должен ловить dropped Promise.

Перед ускорением снять5сопоставимых прогонов без GUI:1/2/4workers и общий бюджет;
зафиксировать сборку, Node/OS, число executed/skip/flaky, cache cold/warm, CPU/RSS,
queue/setup/body/cleanup, time-to-first-failure и total wall time.
Сравнивать медиану, разброс и максимум; для p95 нужно больше наблюдений.
Текущие Windows durations не использовать как Mac baseline.

### P1. Неблокирующие CLI и ZIP

Файлы: scripts/run-r7-*.ts, archive-enterprise-visual-candidates.ts,
src/desktop-office/ms-cf-fixtures.ts, ms-cf-artifact-verifier.ts,
существующий src/ooxml/async-archive.ts.
Общий subprocess helper: shell:false, executable+args, immutable env, bounded
streams, close/error/signal, deadline и отмена только owned children.
Перенос wrappers батчами с сохранением порядка, env/roles, exit codes и locks.
Atomics.wait заменить проверкой освобождения host с deadline; timer сам по себе
не доказывает готовность. Документальную codemap CLI не ставить выше hot paths.
ZIP async + parity XML/entries/oracle; байтовое равенство архивов не обязательно
при изменении metadata, но fixture semantic identity должна сохраниться.
Приёмка: exit/signal/error/cancel, timeout/drain, два параллельных invocation,
no leaked children, no shared reports. GUI квалификация после снятия паузы.

### P1. Ранние результаты и ограниченная параллельность

Развивать runFastRegression: события group/test start/end и heartbeat в NDJSON,
streaming terminal output с group ID, bounded output и итог после allSettled.
Каждый runnable имеет собственный timeout, cleanup budget и статус incomplete.
Promise.all rejection не отменяет siblings: дождаться cleanup; не освобождать
leases при продолжающемся child. Ошибка одного независимого теста не должна
обнулять оставшееся покрытие. Stop-on-infrastructure contamination отделить
от product failure. Change-impact подбор даёт раннюю очередь, не заменяет full run.
Приёмка: быстрый failure виден до медленного sibling; сохраняются оба результата,
отмена/timeout не дают PASS или потерянных evidence.

### P1. Реальный headless editor и CI

Разделить mock qualification и actual editor projects. В charts-autotests
поднимать изолированный pinned bundle/server с health check, уникальным портом,
readiness и teardown; source feeds не редактировать. Не считать HTTP200/DOM ready
готовностью chart state. Начать с CF, TEXT и formulas: literal/independent oracle,
state+render, negative control, сохранение сериализованного состояния.
Связь source SHA → bundle SHA → installed payload явно UNKNOWN до доказательства.
Повторять native regression там, где браузер не воспроизводит host contract.

CI: обязательные unit, contract/config/inventory и actual editor jobs;
не запускать тот же дорогой набор в нескольких jobs. Согласовать Node20 CI с
локальным runtime и @types/node26; pin проверенные версии и lockfile.
Browser image/dependencies согласовать с Playwright1.61.0; выбор проверить,
не менять версии по статье. Сначала bounded workers, затем shard1/N с blob merge.
Каждый shard свой output/run ID; merge проверяет ожидаемые shards и пропуски.
При обязательном editor недоступный target — BLOCKED/FAIL инфраструктуры,
а не тихий успешный pipeline со SKIP.

### P2. Native lifecycle и уменьшение дорогого GUI объёма

Сохранить Windows owned lifecycle и Mac coordinator, не создавать второй набор
locks. Постепенно мигрировать legacy callers через fixtures; единый порядок
GUI→family→document→license ресурсов исключает deadlock. Audit всех прямых CLI.
Разные family leases сами по себе не разрешают одновременный native input.
Restart/stateful сценарий держит lease до read-back и cleanup, не только launch.

Вынести матрицы преобразований в headless, но сохранить компактные native
representatives каждого значимого host seam. Удалять дубли только по traceability
и доказанному эквивалентному oracle; не сокращать обязательный полный релизный
прогон ради более красивого времени. Python scenario remnants портировать с
parity test IDs/ожиданий; полезные helpers вызывать async, чистые oracle не оборачивать.

## Как доказать ускорение и не потерять качество

- Одинаковый inventory, проверяемые assertions и fixtures/build; отдельно source,
  mock, headless bundle и native результаты. Ускорение=S/T для сопоставимых прогонов.
- Предварительная цель пилота: сократить median fast wall time минимум на20%
  против baseline либо показать, почему bottleneck не параллелится. Это цель,
  не обещание; прирост за счёт skipped/удалённых tests не принимается.
- Синтетический ранний failure попадает в progress stream до завершения slow case;
  measured feedback latency публикуется отдельно от total duration.
- Unit/self-tests проверить deliberately corrupted receipt, dropped Promise,
  чужой workspace, занятую GUI lane, malformed/missing shard, cancelled child.
  Product assertions проверить known-bad/known-good fixture/build, когда доступны.
- Flaky/retry-only PASS, unexpected skip, cleanup failure и неполный отчёт не
  превращаются в release PASS. Ретрай только после доказанной изоляции состояния.
- На каждом этапе небольшие commits, current main, обе карты собственными
  генераторами; Windows квалификацию выполняет Windows-писатель, Mac — Mac-писатель.

Рекомендуемый первый implementation block: typed async guards + общий subprocess
helper и5representative wrappers + streaming fast results. Actual headless editor
пилот — следующий самостоятельный проверяемый блок. Пока выполняются только
исследование и план, без установки и GUI.
