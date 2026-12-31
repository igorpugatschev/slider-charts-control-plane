# Windows: следующий async CLI batch —21.10.2026

## context_gate_v1

CP5475def→e6f2846 и FW85fe974→03fb189 обновлены fast-forward после fetch;
изучены оба PROJECT_STATUS и все5новых commits Mac. Деревья были чистыми,
main сохранён. Product sources readonly, установка/GUI в этой задаче запрещены.
Прочитаны план и два Mac pilot, fast/guards/owned-host документы и точный source.

SocratiCode health: native Ollama, Docker/Qdrant OK. После catch-up FW2559chunks,
497files/1171edges, incremental23files/62chunks завершён190.9s, watchers active.
Indexed commit инструментом не возвращается: UNKNOWN; exact baseline FW03fb189.
Context search CP вернул прежние QA/state/evidence документы, FW не имеет
context artifacts; нужные новые pilot подтверждены exact чтением, не выдуманным
retrieval. Linked search нашёл percent specs, Windows/Mac wrappers и shared locks.
Symbols runSubprocess line20; flow без file-hint подтвердил append→emit→stop,
abort/close. Первый forward-slash file-hint дал NO_SYMBOL и impact0: ошибочный
нулевой blast не принят. Backslash graph query подтвердил12importers:
10CLI, fast-runner и unit. holdLicenseRunLock graph15callers/flow holdRunLock→
enterMutation/readOwner/isProcessAlive/release; сам helper менять не требуется.

Карта FW хранит config/runner/locks и подтверждённые calls; lock записан на
предшествующий commit с dirty snapshot. Новые связи добавляются только по
imports/calls и проверяются собственным генератором каждого проекта.
Native host связь DYNAMIC_RUNTIME/NOT_RUN. Source→payload NOT_APPLICABLE:
проверяется framework transport, не продуктовый алгоритм.

## Test basis и модель до реализации

5простых wrappers: percent-core→percent-core-runtime; label-format→percent-label-
format-regression; label-layout→percent-label-layout-regression; scale-range→
percent-scale-range-regression; xlsx-lifecycle→bar-xlsx-number-formats.
Порядок args [cli,test,--project=r7-desktop,spec] сохраняется. enabled=true,
inherited role/environment не переписываются; lifecycle добавляет
SLIDER_XLSX_CHART_TYPE=100percent. Shell/timeout/cancel не добавляются.

Шестой wrapper run-r7-regression: argv→валидированные роли→FREE затем ENTERPRISE
(по умолчанию)→child close→release license lock→exit/fail-stop. Только ENTERPRISE
берёт существующий lock. Последовательность зависима, Promise.all запрещён.
Spec bar-regression-smoke, роли/selector/env/exit остаются прежними. Ключи и
активации не нужны для stub. Atomics wrappers отложены: state predicate перед
их переносом ещё не квалифицирован, замены на фиксированный sleep нет.

Oracle — заранее заданные literal argv/env/exit и Node stub journal, не чтение
новой реализации для вычисления expected. Классы:0/7, missing CLI module,
настоящий ENOENT executable через test-only loader существующего helper;
FREE/ENTERPRISE/неизвестная роль; lock free/busy; последующий шаг после failure.
Границы:первый/второй child, output до close, close до release, повторные
изолированные invocation. Positive и negative controls реального ESLint API
сохраняют lost Promise/async forEach/await assertion/import alias/hash/count.
Недостающий pre-abort control исправляется: marker реально передаётся child,
отдельный positive запуск должен создать его. Node timeout тестируется только
на собственном прямом Node child, не Office/Playwright дереве.

Методики: K-KULIKOV-STATE-SEQUENCE, K-KULIKOV-EQUIVALENCE-REPRESENTATIVES,
K-MOHAN-FASTEST-SUFFICIENT-LAYER, K-TANG-MOCK-LIMIT,
K-TANG-TEST-DATA-ISOLATION. Конфликты и technique IDs сверены с taxonomy.
K-TANG-ASYNC-CONVERGENCE применён лишь как принцип observable deadline;
UI-specific часть NOT_APPLICABLE. Primary layer: framework unit/subprocess
integration; native E2E и реальные spec routes NOT_RUN.

## Начальная Windows qualification

37focused tests исходного Mac checkpoint:35PASS/2POSIXSKIP38.3s на Windows.
Этот результат не Mac PASS и не обещание ускорения. Новые tests/полный unit,
lint/typecheck и окончательные counts фиксируются после завершения batch.

## Итоговая Windows qualification

Windows10.0.26220, Node22.22.0, Playwright1.61.0; framework base03fb189.
Все6CLI:24PASS18.6s (Node stubs, без native). После исправлений guards:
focused64×2:124PASS/4POSIXSKIP,1.3m; полный unit990:985PASS/5SKIP,1.7m.
SKIP не включён в PASS. Полный lint и typecheck PASS. Evidence в FW
artifacts/async-windows-batch-20261021/{unit,repeat,lint,typecheck}.log (ignored).
Команды: npm run test:unit -- --workers=2 --reporter=line; focused те же
4файла async-safety/async-subprocess/async-windows-cli/fast-regression-runner
с --project=unit --workers=2 --repeat-each=2; npm run lint; npm run typecheck.

Typed scope расширен6CLI, всего15percent+ordered regression, src/config,
fastCLI и async unit. Baseline уменьшен ровно6записями:105identities/109calls.
Новых исключений legacy нет. На Windows выявлены ошибки инфраструктуры:
CRLF ломал exact call hashes — нормализован только CRLF→LF, с real ESLint
positive/changed/duplicate controls; общий lint захватывал локальный Python
runtime и сохранённые копии — исключены конкретные .local/python-ms-cf и
.local/shared-ledger-preserved, src/scripts остаются под guard. Генератор карты
принимал только single-quoted import; теперь проверяет оба вида кавычек и
обновляет старое spawnSync evidence перенесённых CLI. Это не баги продукта.

Pre-abort test усилен реальным marker positive/negative control. Проверка
timeout выполняется только на собственном Node child. Fast-runner spawn error
не отменяет siblings, пишет RUN_ERROR/group-end и даёт aggregate exit1.
Дополнительный impact с backslash тоже вернул0, вопреки graph12importers:
IMPACT_RESULT_INCOMPLETE; отсутствие callers не принято за отсутствие влияния.
Guard search вернул нерелевантные chunks во время incremental — INDEX_STALE;
callers blockingRule/Key проверены exact import/call ESLint config/unit.

Native Office/Р7, реальные spec routes, Mac runtime нового batch и полная
очистка дерева subprocess NOT_RUN. Установка/GUI/Bitrix не выполнялись.
Structured test-end fast-runner не добавлялся. Atomics wrappers — следующий
отдельный batch только после выбора resource-release predicate/deadline.
Дождались штатного окончания context catch-up и освобождения index locks.
Повторные pre-task/post-task hooks PASS: SocratiCode1.12.0,5индексов готовы,
поиск242/229ms. Watchers не отключались. WARN: source feeds находятся на ранее
закреплённом detached HEAD, а hook ожидает master; деревья source чистые.
Публикация: FW3f4f015, CPee2e2bb; это handoff завершённого framework batch,
не приёмка native routes.
