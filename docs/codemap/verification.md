# Подтверждение карты репозитория

## 22.12.2026 Удаление SocratiCode

На базе `0d722bc` запрос `socraticode` в Graphify вернул `NO_MATCH`.
Проверка `git diff HEAD` и `git grep` подтвердила удаление запускающего
скрипта, модуля хуков и конфигурации MCP. Из модели убраны узел `socraticode`
и связи `hooks → socraticode`, `socraticode → qa-methodology`.
Для `context` путь `.context-artifacts.json` подтверждён функцией
`checkContextArtifacts` в `scripts/check-agent-prompt-regression.js`.
Предыдущие записи относятся к соответствующим историческим ревизиям.

## 21.12.2026 Поиск по задаче

| Узел или связь | Подтверждение |
| --- | --- |
| `graphrag` | `scripts/graphrag.mjs` вызывает memory, contracts и impact |
| `governance → graphrag` | AGENTS.md, раздел «Обязательная QA-вики Slider Diagram» |
| `graphrag → qa-knowledge` | `scripts/graphrag/memory.mjs`: lookup |
| `graphrag → graphify` | `scripts/graphrag/sources.mjs`: inspect |
| `graphrag → bitrix-context` | `scripts/graphrag/memory.mjs`: readBundle |
| `qa-knowledge` | `scripts/qa-knowledge.mjs` передаёт запрос в lookup |
| `governance → qa-knowledge` | `git grep -n qa-knowledge.mjs AGENTS.md`: status и bundle |
| `qa-knowledge → slider-context` | `git grep -n listStages scripts/qa-knowledge/lookup.mjs`: чтение этапов через existingClient |

`git grep -n 'graphrag.mjs task' AGENTS.md` подтверждает governance → graphrag.
Graphify control-plane, запросы `scripts/graphrag/memory.mjs::memory`,
`scripts/graphrag/contracts.mjs::contracts`, `scripts/graphrag/impact.mjs::impact`
вернули соответствующие файлы. `git grep -n 'lookup(' scripts/graphrag/memory.mjs`
подтверждает переход в qa-knowledge, `git grep -n 'readBundle(' scripts/graphrag/memory.mjs`
в bitrix-context. `git grep -n graphify-workspace.mjs scripts/graphrag/sources.mjs`
подтверждает вызов Graphify. Протоколы проверяет `scripts/tests/graphify/graphrag.test.mjs`.

## 18.12.2026 Пять продуктовых графов

Lock `1fed938`, HEAD до изменений `f189c22`. Запрос Graphify
`graphify-workspace paths repositories` (6474 узла, 11643 ребра, PARTIAL).
Проверка ребра `graphify → workspace-config`:
`git grep -nE 'graphify.json|config.repositories' -- scripts/graphify/paths.mjs scripts/graphify-workspace.mjs`.
`repositoryPaths` проверяет имя по декларации, массовый запуск берёт весь список.
Состав и защиту записи проверяет `scripts/tests/codex-hooks/config.test.js`,
маршрутизацию по символам — `scripts/tests/smoke-graphify-workspace-mcp.mjs`.

## 14.12.2026 Память QA

Lock `d7412e7`, до изменений HEAD `1fed938`. Graphify по `createClientFromHome
checkpointStage` вернул клиент и хранилище; новый узел отсутствовал в снимке.
`git grep -n qa-knowledge AGENTS.md` подтверждает маршрут из правил к CLI
и руководству. `git grep -nE 'existingClient|listStages' scripts/qa-knowledge/lookup.mjs`
подтверждает чтение этапов через локальный клиент. Проверка:
`node --test scripts/tests/qa-knowledge/*.test.mjs`.

## 04.12.2026 QA-flow списка задач

Lock `f9e3fee` сравнен с HEAD `d7412e7`; чужих рабочих правок карты нет.
Graphify ensure READY/CURRENT/PARTIAL (6292 узла), реальный query по doc:QA-LAUNCH.md
вернул точный узел; truncated-ответ использован только как навигация, содержание
подтверждено чтением. Callers: README и QA-process → QA-LAUNCH; QA-LAUNCH →
desktop workflow и task loop. Меняется flow подготовки списка и согласования
очереди внутри существующих governance/desktop-docs/desktop-agents; code-call
рёбра, схемы state и runner не меняются. Профиль покрыт существующим
check-workflow и 46 desktop-qa tests (Windows/Node22.22.0: 46 PASS, 0 SKIP).
Новые узлы/рёбра не добавлены; пояснение governance актуализировано и карта
перегенерирована собственным генератором. Продуктовый runtime — NOT_RUN.

## 04.12.2026 Уточнение единого сценарного контракта

Проверен lock `f9e3fee` при текущем HEAD `b3c7104`; рабочих изменений тройки нет.
Изменения внутри существующих governance/desktop-agents/desktop-docs:
AGENTS, QA-LAUNCH, desktop workflow и сравнение явно направляют в уже описанный
platform-parity-plan. Новые узлы и границы модулей не добавлены; модель и тройка
не перегенерируются ради рядового изменения текста. Exact links подтверждены.

Framework изучен отдельно, без правок: ensure CURRENT/PARTIAL, source `f9eb350`,
graph hash `198e8a576c43b3f5ec28629c81b6cecafa78420382d1c5aba28df8d4264d5f2e`.
MCP graph_stats — 7792 nodes/22940 edges; query выбрал selectArchitectureNodes,
transformWindowsCandidate и regression-plan; get_node подтвердил точный путь
selectArchitectureNodes (degree 11). Обрезанный query дополнен exact read.
Проверены callers run-test-suite → architecture runner → selection и
run-regression-plan → scheduler. Эти межрепозиторные наблюдения не добавлены
как неподтверждённые code edges в карту control-plane.

## 04.12.2026 Единый запуск desktop QA и сравнение с Web

Перед правкой прочитаны model/lock: lock ссылался на `509a7cf`, main после
безопасного rebase — `f9e3fee`; pending-правок тройки карты не было.
Graphify ensure READY/CURRENT/PARTIAL (6257 узлов), реальные graph_stats и
query_graph по `desktop-qa-task-loop` и его точному doc ID успешны; query
обрезан бюджетом, поэтому содержание и зависимости сверены exact read/diff.
Граф даёт структурную навигацию Markdown, не семантический verdict.

Callers/влияние: AGENTS и корневой README направляют в QA-LAUNCH; agent README
и desktop-task-runner направляют туда же. QA-LAUNCH явно ссылается на профиль
desktop-qa-task-loop и desktop-qa-workflow, workflow — на QA-процесс, Bitrix
reader, память, runner, методологию и ub-mode. Это проверяемые документные
связи уже имеющихся governance/desktop-agents/desktop-docs/qa-methodology.
К governance добавлен путь QA-LAUNCH.md; новые code-call edges не заявлены.

Покрытие затронутого профиля: check-workflow.mjs читает точные desktop loop,
runner guide и state validators; scripts/tests/desktop-qa/*.test.mjs проверяют
согласованность и негативный случай отсутствующей команды, state v2/v3,
runner, identity и approval freshness. 46/46 PASS на Windows, Node v22.22.0;
это supporting evidence управляющего слоя, не GUI или product PASS.
Продуктовые и framework-файлы не изменяются; генератор карты framework не нужен.
Карта control-plane генерируется только tools/codemap/generate.py собственной модели.

## Подтверждения новых модулей 06.11.2026

Mac, этап 13: scoped чтение `analyze.mjs` подтверждает readonly вызов
`openTelemetry` → `observations`, а `evaluate.mjs` — pure review API и отдельную
файловую проверку evidence до записи. Тесты `evaluate.test.mjs` импортируют
публичные функции, `analysis-integration.test.mjs` запускает реальные CLI над
SQLite и файлами. Это внутренние связи узла `agent-telemetry` и уже описанное
ребро `control-tests → agent-telemetry`; новых межмодульных рёбер нет. Реальный
клиент/продукт этими тестами не квалифицирован, Graphify fallback сохраняется.

Mac, локальная квалификация этапа 14: точное чтение `qualify.mjs` подтверждает
уже описанное ребро `agent-telemetry → slider-context`: используются
`ensureRuntime`, `backup`, `verify`, `restore` и durable outbox. Тест
`qualification.test.mjs` вызывает публичный `runQualification`; backup-тест
запускает отдельный Worker с собственным SQLite connection. Новых
межмодульных рёбер нет. Это локальный Node/HTTP/SQLite scope, не квалификация
OpenCode runtime, Bitrix или native hosts. Причина Graphify fallback ниже
остаётся в силе; актуальность старого графа этим чтением не утверждается.

Mac, этап 12: `--ensure slider-charts-control-plane` вернул
`FALLBACK_REQUIRED`, `refresh-failed/GRAPHIFY_REFRESH_FAILED` на extract;
последний валидный граф сохранён, но не считается текущим. Применён объявленный
scoped source/link fallback. Ниже отдельные подтверждения новых маршрутов,
не семантический вывод из старого графа:

| Ребро | Точный запрос/проверка | Подтверждение |
| --- | --- | --- |
| `desktop-docs → slider-context` | Чтение `README.md` и `slider-context.md` | Явная ссылка навигатора, документ описывает CLI и API памяти. |
| `desktop-docs → agent-telemetry` | Чтение `README.md` и `agent-telemetry.md` | Явные ссылки на руководство, observer и CLI. |
| `opencode-client → agent-telemetry` | Чтение `.opencode/plugins/charts-qa.js` | Импорт `createTelemetryObserver`, вызовы before/after/close; ошибки только observer изолированы. |
| `agent-telemetry → slider-context` | Чтение `cli.mjs`, `outbox.mjs` и client/service/store | `createClientFromHome`; `pendingTelemetry` → telemetry commit → `ackTelemetry`. |
| `control-tests → agent-telemetry` | Чтение imports в telemetry/observer/cli/outbox tests | Тестируются публичные API, fail-open, privacy и потеря ACK. |
| `control-tests → slider-context` | Чтение `scripts/tests/slider-context/` | Store, HTTP, client, runtime, backup и несколько писателей проверяются отдельно. |
| `slider-context` | Чтение `scripts/slider-context/` | Store на `node:sqlite`, WAL и revision CAS; service/client/backup/restore вызываются из CLI и owner tests. |
| `agent-telemetry` | Чтение `scripts/agent-telemetry/` | observer → outbox → telemetry store; analyze/evaluate/CLI и owner tests в `scripts/tests/agent-telemetry/`. |

Обновлены узлы памяти, telemetry и описание OpenCode observer. Реальный клиент,
Windows ACL и native hosts этими структурными связями не квалифицированы.
История Windows ниже сохранена без переоценки её результатов.

Graphify repair r1, Windows: внутренние связи существующего узла graphify
проверены exact source: workspace runner → unique attempt/cache root,
graphify_extract → checked_resolvers и generated_payload_graph;
graphify_bindings → AST scope summaries/exact occurrence index. Existing
hooks/proxy callers и межмодульные границы сохранены. Source feeds read-only.
Независимые source reviews G1–G4 и owner tests подтверждены main: Node50/0/17,
Python54/0/1. Generated HTML→payload только фактические script-src, exact
canonical core linkage UNKNOWN; новые cross-repo рёбра в модель не добавляются.
Сгенерированная карта остаётся на ожидающей синхронизации с remote Mac тройке;
не перезаписывается до безопасного применения remote active-plugin изменений.

SC3A offline, Windows: source подтверждает внутренние вызовы существующего узла
shared-checkout: opencode-v2 → workspace/readContextDigest; prototype → guarded
factory, publisher и admission; owner tests вызывают реальные workspace API.
Live OpenCode wiring не изменено, межмодульные рёбра runtime не добавляются.
41 owner/prototype тест прошёл независимо со стабильными source hashes;
отдельный reviewer подтвердил clean-room без ignored candidate. Actual SDK
и step freshness NOT_RUN, prototype не является готовым live entry.
Модель и сгенерированная карта будут сверены при синхронизации новых remote
Mac-изменений карты и завершении отдельной приёмки Graphify; неподтверждённые
новые рёбра не добавлены.

SC2 r2, Windows: exact source подтверждает `cli.mjs` → commitExact и
runWithProvenance; Git module использует file/resource leases общего workspace,
provenance вызывает readTracked, write/delete повышают cooperative generation
до изменения bytes. Это внутренние связи уже описанного shared-checkout узла,
новых межмодульных рёбер нет. Полный recursive Node suite (46 файлов, без
исключений EU6/SC2) независимо дал 286 PASS / 0 FAIL / 17 SKIP; Git-visible
fingerprint 650 файлов не изменился во время прогона. Hook/ABA/cancel probes
прошли; Windows index rollback отдельно повторён 5/5. Mac NOT_RUN.

EU6 r2, Windows: точное чтение подтверждает прежние межмодульные рёбра:
hooks → ensureFresh, proxy routeRequest → ensureFresh, runOwnedCli → общий
runOwnedProcess. Внутри узла graphify refreshUnderOwnedLock вызывает
prepareRefreshRepository, worker lifecycle обновляет owner receipt, затем
publishPrepared публикует checked graph. Новый helper находится внутри уже
включённого `scripts/graphify`; новых межмодульных рёбер не добавлено.
Graphify ранее вернул refresh-failed/GRAPHIFY_REFRESH_TIMEOUT при scoped 5s
проверке; source review выполнен по exact files/diff, CURRENT не заявлен.
Независимый фиксированный регресс baseline+EU1+EU6 (41 файл) после исправления
табличной записи карты: 257 PASS / 0 FAIL / 17 SKIP. Активный SC2 исключён.
Отдельные spawn/callback/killer контрпримеры закрыты; cleanup fake-killer
вернул UNVERIFIED за 67ms при grace50ms вместо ожидания 1200ms. Mac NOT_RUN.

Ниже табличная форма ранее выполненных Graphify/source/link проверок EU1/SC1.
Это дополнение к датированным receipts, не повторный семантический анализ графа.

| Элемент | Механизм и запрос | Подтверждение |
| --- | --- | --- |
| `environment-doctor` | Реальный Graphify query `doctor captureEnvironment compareSnapshots`, затем точное чтение | `scripts/env/doctor.mjs` вызывает `captureEnvironment` и `compareSnapshots`; публичные CLI-тесты в `scripts/tests/env/doctor.test.mjs`. |
| `shared-checkout` | Реальный Graphify query `recover acquireResolvedLease register`, затем точное чтение | `scripts/shared-checkout/cli.mjs` использует reusable `workspace.mjs`; owner tests в `scripts/tests/shared-checkout/`. |
| `desktop-docs → environment-doctor` | Отдельная проверка Markdown-ссылки | `docs/slider-diagram-autotests/README.md` явно ссылается на `scripts/env/doctor.mjs` и руководство. |
| `control-tests → environment-doctor` | Отдельное чтение production caller | `scripts/tests/env/doctor.test.mjs` формирует путь CLI и запускает его через `spawnSync`. |
| `environment-doctor → hooks` | Отдельное чтение import/call | `scripts/env/probes.mjs` импортирует `resolveLocalWorkspaces` из `scripts/codex-hooks/lib/config.js` и вызывает resolver без запуска hooks. |
| `desktop-docs → shared-checkout` | Отдельная проверка Markdown-ссылки | `docs/slider-diagram-autotests/README.md` явно ссылается на `scripts/shared-checkout/cli.mjs` и `docs/shared-checkout.md`. |
| `control-tests → shared-checkout` | Отдельное чтение production callers | `scripts/tests/shared-checkout/cli.test.mjs` запускает CLI; `race.test.mjs` загружает workspace API и использует child processes. |
| `shared-checkout → hooks` | Отдельное чтение import/call | `scripts/shared-checkout/cli.mjs` импортирует `loadHookConfig`, выбирает только configured writable workspace roots. |

06.11.2026, Windows, SC1 review-1: Graphify query по recover/acquireResolvedLease/
register на d1020fe вернул точные scripts/shared-checkout/workspace.mjs узлы,
PARTIAL/truncated. После исправлений точное чтение подтверждает:
cli.mjs импортирует loadHookConfig и выбирает writable workspace roots;
cli.test.mjs запускает CLI, race.test.mjs импортирует production API и создаёт
реальные child processes. Навигатор desktop-docs явно ссылается на CLI и
docs/shared-checkout.md. Эти три отдельные source/link проверки подтверждают
рёбра desktop-docs → shared-checkout, control-tests → shared-checkout,
shared-checkout → hooks. Добавлен отдельный узел SC1 и собственная генерация.
Независимый owner suite 14/14; отдельный CLI smoke и one-owner registration
успешны, hashes пяти файлов стабильны. Полный suite отложен до handoff EU6.
Mac и активация OpenCode tools NOT_RUN. Hard-crash coordinator имеет только
bounded fail-closed для одного ресурса и требует ручной диагностики; это
явное ограничение, не автоматический recovery и не глобальная блокировка.

06.11.2026, Windows, EU1: реальный Graphify graph_stats вернул 5113 узлов;
query_graph по doctor/captureEnvironment/compareSnapshots вернул точные
scripts/env/probes.mjs:L265 и contract.mjs:L81, но усечённый PARTIAL subgraph.
Точное чтение подтверждает CLI → captureEnvironment/compareSnapshots;
probes.mjs:11,292 импортирует и вызывает resolveLocalWorkspaces из hook config,
не исполняя hooks. doctor.test.mjs:9,20 запускает реальный CLI через spawnSync.
Навигатор docs/slider-diagram-autotests/README.md явно ссылается на doctor.mjs.
Этими тремя отдельными проверками подтверждены новые рёбра desktop-docs →
environment-doctor, control-tests → environment-doctor, environment-doctor → hooks.
Узел новый, карта регенерируется собственным генератором control-plane.
Независимый Windows baseline+EU1: 244 PASS / 0 FAIL / 17 SKIP (40 файлов);
новые параллельные SC1-тесты не входят. Mac и product GUI NOT_RUN.

06.11.2026, Windows: подтверждён прежний маршрут `charts-qa.js` → общий
`run-codex-hook.js` (`pre-task`) → `ensureFresh` → Graphify CLI. Прямое чтение
и CLI-regression подтверждают: только ошибка Graphify классифицируется как
WARN/FALLBACK_REQUIRED; секреты и отсутствие обязательного контекста сохраняют
exit 1. Новый regression входит в существующий `control-tests` через
`scripts/tests`; новых модулей или рёбер нет, модель не требует перегенерации.
Реальный `--ensure` после обновления проектной .venv до 0.9.102 на Windows
вернул READY/CURRENT/PARTIAL. Это не полнота графа и не product/platform PASS.

05.11.2026, пакет E: `scripts/graphify-overlay.mjs` добавлен в paths узла
graphify. Подтверждение — точное чтение CLI-модуля и реальный запуск на
настоящих registry/контракте: overlay читает два registry-графа, fail-closed
проверки SHA/fingerprint/graph hash/anchors, артефакт вне графов. Тесты
`scripts/tests/graphify/overlay.test.mjs` покрывают valid/reject-причины и
входят в существующий узел control-tests через путь `scripts/tests`. Новые
межмодульные рёбра не заявлены; E-contract и receipts — ignored evidence.

05.11.2026, пакет C (ожидает review): реальный `get_node(checked_resolvers)`
сохранён в `.reports/graphify-parity/C-context-query.json`. Прямое чтение
подтверждает `graphify_extract.install → checked_resolvers → constructor_calls /
object_calls / returned_calls / import_occurrences` из `graphify_bindings.py`.
Binding adapter включён в recipe; ошибки адаптеров проходят в health до publish.
Повторное review C: `FileBindings.binding` закрывает fallback после присваивания
импортированному имени; factory summary связывается с точным AST declaration,
а не только именем. Literal CLI-регрессии проверяют оба контрпримера, сохранение
положительных вызовов и легитимного вызова локальной фабрики. `returned_calls`
разделён на summary/binding/callsite helpers без изменения границ A/B.
Потребители hooks/proxy/CLI прежние. `test_bindings.py` запускает настоящий
production CLI на literal fixtures с независимыми owner/target/callsite ожиданиями,
включая Python shadow, C# ambiguity, Svelte coords и import occurrences.
Добавлен путь внутри существующего узла graphify; новые межмодульные рёбра не заявлены.

05.11.2026, пакет B: реальный stdio `get_node(routeRequest)` вернул
`scripts_graphify_mcp_proxy_routerequest` (до правки L10); после правки реальный
`query_graph(routeRequest)` через тот же launcher вернул schema 1 с source
`scripts/graphify-mcp-proxy.mjs`, hash и indexed SHA. Receipt
`.reports/graphify-parity/B-first-stdio.json` (ignored). Точное чтение подтверждает:
`serve → backendPlan → graphify_mcp.py`, `install → ContextPages.render_query`.
Потребители proxy/CLI/hooks прежние, extraction A не меняется. Проверки:
`test_context.py`, `context-mcp.test.mjs` и прежние lifecycle/publication tests.
Добавлены два пути внутри узла graphify; source/runtime-связи не означают product PASS.

05.11.2026, пакет Graphify A (локальная реализация, без commit/push): реальный
stdio `node scripts/graphify-query.mjs get_node slider-charts-control-plane
'{"label":"checked_resolvers"}'` вернул
`scripts_graphify_integrity_checked_resolvers`, source `scripts/graphify_integrity.py`.
Receipt: ignored `.reports/graphify-parity/A-codemap-query.json`.
Точное чтение `refreshRepository` подтверждает запуск `graphify_extract.py`;
`install` импортирует `checked_resolvers`, `main` импортирует `classify/finish`.
Потребители runner — прежние hooks/proxy/CLI; тесты
`scripts/tests/graphify/publication.test.mjs` и `test_extraction.py` проверяют
fault publication, recipe/cache, lexical ownership и input accounting.
Добавлены пути внутри существующего узла graphify, новых межмодульных рёбер нет.
Это структурные/source связи, не семантическая полнота и не product PASS.

21.10: mixed migration, база CP72b73ad/FW2131661. Исследование
[context_gate_v1](../slider-diagram-autotests/test-architecture-mixed-2026-10-21.md)
содержит status/search/symbols/flow/impact и exact source связи. Навигатор
desktop-docs явно ссылается на новый отчёт; PROJECT_STATUS содержит итоговые
результаты Windows отдельно от Mac. CP executable dependencies не менялись.
Новые Markdown узлы не выдаются за AST граф; собственная карта регенерируется
из прежней подтверждённой модели с обновлёнными документами.

21.10: второй async CLI batch/guards, FWeb0f26e и CP206dfdb. Research через
SocratiCode search/impact и exact source указан в async-guards-pilot. Добавлены
явные ссылки из статуса/навигатора внутри desktop-docs, CP runtime не менялся.

21.10.2026: async-subprocess pilot research и результаты включены в desktop-docs;
явные ссылки из навигатора/PROJECT_STATUS. FW graph/impact и runtime contracts
зафиксированы в исследовании; CP executable flows не менялись.

21.10.2026: документальный async-regression план на CP5475def/FW85fe974.
Health OK; FW после catch-up4379chunks/493graphfiles/1157edges; indexedSHA UNKNOWN.
Search/graph/flow/impact receipts и unresolved symbols описаны в плане. Новый
Markdown внутри desktop-docs; явные ссылки из навигатора и PROJECT_STATUS.
Новых executable flows нет; maps регенерированы собственным генератором.

20.10.2026: аудит MS Office installation evidence, база ad285b0. SocratiCode
search «MS Office Mac investigation архив developer package experimental results evidence»
вернул PoC node и solution-feasibility; health OK, incremental indexing warning.
Точный README получил ссылку на evidence-review-2026-10-20.md внутри desktop-docs.
Потребители/границы прежние; новых executable flows и product changes нет.
Сохранённый архив проверен по его MANIFEST до переноса; новый ZIP содержит
неизменённые pkg/evidence и новый отчёт. GUI/install не выполнялись.

20.10.2026: компактный принцип research gate. База 4363cee, SocratiCode
health OK, status green/watch active; indexed SHA инструмент не предоставляет.
Search «research gate qa-process независимый oracle инструкция агента» вернул
qa-process строки44–99; точное чтение подтверждает содержание. После fetch
получены e4a5bc2/18fe65d/4363cee, целевые документы ими не менялись.
Impact для Markdown qa-process вернул file not found: это ограничение AST,
а не отсутствие потребителей. Карта и явная ссылка из README подтверждают
существующее ребро desktop-agents → desktop-docs; добавлен якорь research-depth.
Новых модулей и потоков нет; продуктовые тесты неприменимы к этой правке правил.
Тройка карты регенерируется собственным генератором; исходная remote-карта
не прошла --check (model changed), до редактирования выполнена регенерация.

06.10 дополнительный checkpoint: exact-content навигатора подтверждает ссылки
на BUG-R7-OLE-001, task-28420-r7-verdict и task-28662-release-research.
Дополнительно подтверждена ссылка на task-28302-release-research.
Они находятся внутри существующего desktop-docs узла; модель межмодульных
зависимостей не меняется. Source graph/flow evidence записано в исследованиях;
для Markdown доказательство — реальные ссылки README, не AST.

06.10.2026 текущий checkpoint: навигатор desktop-docs имеет явные ссылки
на release-28554-task-verdicts, task-28122/28440/28506/28770 applicability,
task-28132/28142/28180/28304/28812 research и BUG-R7-INSTALL/LINE/FONT.
Проверка exact-content README и этих документов подтверждает связи внутри
существующего desktop-docs узла; новых межмодульных рёбер нет. Источники
документальных рёбер — явные Markdown-ссылки, не AST SocratiCode.

06.10.2026: обновлены инструкции пяти техник и добавлен рабочий цикл
`docs/slider-diagram-autotests/release-28554-qa-flow.md`. Связь
`desktop-agents → desktop-docs` дополнительно подтверждена явной ссылкой
из `agents/slider-diagram-autotests/README.md` на этот цикл. Context search
по запросу «независимый oracle классы эквивалентности зависимые домены границы
негативные проверки» вернул агентские правила и методологию. Границы узлов и
межмодульные рёбра не изменились. Старый lock сравнен: revision был `7fe0afd`,
текущий HEAD перед изменением — `73265e9`; тройка обновляется генератором.

Карта относится к `slider-charts-control-plane/main`. Модель находится в
`tools/codemap/model/slider-charts-control-plane.json`. Ниже приведены запросы,
которыми подтверждены основные узлы и все показанные связи. Поиск выполнялся
по индексу этого репозитория, кроме отдельного вложенного индекса методологии.
Наличие пути дополнительно проверяет генератор. Для Markdown-ссылок AST-граф
SocratiCode неприменим: связь подтверждается содержимым файла, а не сходством
тематики документов.

| Элемент | Механизм и запрос | Подтверждение |
| --- | --- | --- |
| `governance` | `codebase_search`: `AGENTS.md правила репозитория исследование исходников границы доступа` | `AGENTS.md:1-100`, правила и навигация. |
| `desktop-agents` | `codebase_search`: `цикл задач QA SDET Slider Diagram agents slider diagram autotests` | `agents/slider-diagram-autotests/README.md:1-100`. |
| `qa-methodology` | `codebase_search` во вложенном проекте `qa-agent-methodology`: `README.md универсальная QA методология qa-test-design knowledge` | `qa-agent-methodology/README.md:1-100` и `skills/qa-test-design/SKILL.md:1-67`. |
| `task-cycle` | `codebase_search`: `validate-state.mjs run-tests.mjs compare-payload.mjs desktop-qa` | `scripts/desktop-qa/validate-state.mjs:1-79`; также найдены тесты состояния и пакета. |
| `hooks` | `codebase_search`: `run-codex-hook.js pre-task pre-edit pre-commit` | `scripts/codex-hooks/run-codex-hook.js:139-157`. |
| `socraticode` | `codebase_search`: `run-optimized.mjs canonicalProjects createLaunch` | `scripts/socraticode/run-optimized.mjs:65-76`; `codebase_symbols` дополнительно нашёл `canonicalProjects` и `createLaunch`. |
| `context` | `codebase_context_search` для `desktop-context-registry`: `desktop-context-registry desktop-dot-agent-guidance` | `.socraticodecontextartifacts.json:1-63`; конфигурация включена в контекстный индекс как dot-файл. |
| `router` | `codebase_search`: `scripts/opencode-router/router.js validatePaths chooseModel read-only` | `scripts/opencode-router/router.js:44-70`, проверки путей и выбор модели. |
| `desktop-docs` | `codebase_search`: `docs/slider-diagram-autotests/README.md рабочие документы Windows setup QA process` | `docs/slider-diagram-autotests/README.md:1-19`. |
| `workspace-config` | `codebase_search`: `configs/codex-hooks.slider-diagram.json requiredContextFiles socraticode` | `configs/codex-hooks.slider-diagram.json:1-82`. |
| `codemap` | `codebase_search`: `docs/codemap/codemap.json Управление QA SDET SliderDiagram Desktop primary_count edges` | `tools/codemap/generate.py:69-132`, `docs/codemap/codemap.json:1-100` и `scripts/generate-codemap.mjs:107-203`; новый генератор также прошёл локальный запуск и `--check`. |
| `governance → desktop-agents` | `codebase_search`: `AGENTS.md Навигация статус слой агентов QA-методология` | `AGENTS.md:1-100`, явная ссылка на `agents/slider-diagram-autotests/README.md`. |
| `governance → qa-methodology` | Тот же запрос `codebase_search` | `AGENTS.md:1-100`, явная ссылка на `qa-agent-methodology/README.md` и обязательное применение методологии. |
| `desktop-agents → desktop-docs` | `codebase_search`: `agents slider-diagram-autotests README Начните с рабочих документов и методологии` | `agents/slider-diagram-autotests/README.md:6`, ссылка на рабочие документы. |
| `desktop-agents → qa-methodology` | Тот же запрос `codebase_search` | `agents/slider-diagram-autotests/README.md:6`, ссылка на методологию. |
| `desktop-agents → hooks` | `codebase_search`: `agents slider-diagram-autotests README Invoke-CodexHook.ps1 pre-task` | `agents/slider-diagram-autotests/README.md:51`, команда обязательной проверки. |
| `hooks → workspace-config` | `codebase_search`: `ConfigPath = Join-Path RepoRoot configs codex-hooks.slider-diagram.json` | `scripts/codex-hooks/run-codex-hook.js:158-177`, путь к конфигурации. |
| `hooks → socraticode` | `codebase_search`: `run-codex-hook.js checkSocraticode readSocraticodeSnapshot` | `scripts/codex-hooks/run-codex-hook.js:127-138`, проверка состояния индекса. |
| `socraticode → qa-methodology` | `codebase_search`: `run-optimized.mjs canonicalProjects qa-agent-methodology` | `scripts/socraticode/run-optimized.mjs:31-40`, методология входит в перечень индексируемых проектов. |
| `desktop-docs → qa-methodology` | `codebase_search`: `docs slider-diagram-autotests README Каноническая методология тест-дизайна` | `docs/slider-diagram-autotests/README.md:19`, явная ссылка на методологию и навык. |
| `codemap → markdown-graph` | `codebase_graph_query(filePath="scripts/generate-codemap.mjs")` | Импорт `scripts/codemap/markdown-graph.mjs`; это реальная кодовая зависимость. |
| `mac-ms-installation-poc` | exact-чтение: `ms-office-mac-installation-investigation/developer-changes.md build-experimental-package poc-preinstall manifest-minimal` | Все 7 путей узла существуют; `developer-changes.md:9,15,34,36` явно ссылается на patch, entitlements, сборщик и preinstall; `test_experimental_package.py:10,38` грузит сборщик и читает zsh-шаблон. |
| `graphify` | exact-чтение: `scripts/graphify-mcp-proxy.mjs routeRequest ensureFresh`, `scripts/graphify-workspace.mjs sourceSnapshot` | Proxy вызывает `ensureFresh` до `tools/call`; `sourceSnapshot` сверяет SHA, содержимое и внутренние symlink; индексы лежат в ignored `.reports/graphify/`, legacy SocratiCode выключен. |
| `opencode-client` | exact-чтение: `opencode.json mcp.servers instructions`, `.opencode/plugins/charts-qa.js`, `scripts/run-charts-checks.mjs checkPlan` | В `opencode.json` нет `model`/`provider`/`permission`/`agent`; `charts-qa.js:18` запускает pre-task hook, `:34` вызывает `classifyPathAccess`; `checkPlan` выполняет только typecheck/lint/unit FW. |
| `governance → desktop-docs` | exact-чтение: `AGENTS.md docs/slider-diagram-autotests README` | `AGENTS.md:3` (навигация) и `AGENTS.md:202` (курируемая карта) ссылаются на `docs/slider-diagram-autotests/README.md`. |
| `desktop-docs → converter-kit` | exact-чтение: `converter-verification-kit.md assemble-converter-kit` | `docs/slider-diagram-autotests/converter-verification-kit.md:55-56` явно ссылается на сборщик и инвентаризатор файлов QA-набора. |
| `control-tests → converter-kit` | exact-чтение: `scripts/tests/test_converter_kit.py` | `scripts/tests/test_converter_kit.py:13-14` исполняет `scripts/charts-autotests/assemble-converter-kit.py` через `runpy` и проверяет сохранность OLE. |
| `desktop-docs → mac-ms-installation-poc` | exact-чтение: `developer-changes.md manifest-minimal build-experimental-package` | `docs/slider-diagram-autotests/ms-office-mac-installation-investigation/developer-changes.md:9,15,34,36` — явные ссылки на patch, entitlements, сборщик и preinstall. |
| `hooks → graphify` | exact-чтение: `run-codex-hook.js checkGraphify ensureFresh` | `scripts/codex-hooks/run-codex-hook.js:119-124` импортирует `ensureFresh` из `graphify-freshness-hook.mjs`; вызов в pre-task/post-task (`:131`, `:142`). |
| `graphify → workspace-config` | exact-чтение: `scripts/graphify/paths.mjs declaration` | `scripts/graphify/paths.mjs:8` читает `configs/mcp/graphify.json`, `:10` — локальный override `configs/mcp/graphify.local.json`. |
| `control-tests → graphify` | exact-чтение: `scripts/tests/graphify/workspace.test.mjs imports` | Импорты `sourceSnapshot/workspaceRoot/repositoryPaths/validateGraph`, `runOwnedCli`, `serve/stopBackend/routeRequest`, `configureText/configureHooks` (`:8-15`). |
| `governance → opencode-client` | exact-чтение: `AGENTS.md opencode-qa-sdet` | `AGENTS.md:339` («Клиенты Codex и OpenCode») ведёт на `agents/slider-diagram-autotests/opencode-qa-sdet.md`. |
| `opencode-client → hooks` | exact-чтение: `.opencode/plugins/charts-qa.js` | `charts-qa.js:9` импортирует `classifyPathAccess` из `scripts/codex-hooks/lib/path-policy.js`, `:18` запускает `scripts/codex-hooks/run-codex-hook.js --phase pre-task`. |
| `opencode-client → graphify` | exact-чтение: `opencode.json mcp.servers.graphify`, `run-charts-checks.mjs` | `opencode.json:9-21` — `mcp.servers.graphify.command` = `node ./scripts/run-graphify-mcp.mjs`; `scripts/run-charts-checks.mjs:6-7` импортирует `repositoryPaths` и `runOwnedCli`. |
| `control-tests → opencode-client` | exact-чтение: `scripts/tests/opencode/client.test.mjs imports` | Импорты `createChartsHooks`/plugin из `.opencode/plugins/charts-qa.js`, `runOwnedCli`, `checkPlan`, `ROOT/repositoryPaths` (`:5-9`). |
| `desktop-agents → graphify` | exact-чтение: `agents/slider-diagram-autotests/skills/graphify-first/SKILL.md` | Канон skill задаёт маршрут `node scripts/graphify-workspace.mjs --ensure` (`:17`, `:49`, `:57`); discovery-зеркало `.agents/skills/graphify-first/SKILL.md` совпадает по содержанию. |
| `opencode-client → desktop-agents` | exact-чтение: `opencode.json instructions`, `.agents/skills` | `opencode.json:3-6` — `instructions` указывают `agents/slider-diagram-autotests/{opencode-qa-sdet,graphify-first}.md`; discovery-зеркала `.agents/skills/{graphify-first,gitlab-mcp}` существуют. |
| `bitrix-context` | exact-чтение: `scripts/bitrix-context.mjs actions`, `scripts/bitrix/context.mjs collectContext`, `scripts/bitrix/mcp.mjs tools` | Все 4 пути узла существуют: `scripts/bitrix/` (`api.mjs`, `browser.mjs`, `context.mjs`, `mcp.mjs`, `paths.mjs`, `source-model.mjs`), `scripts/bitrix-context.mjs`, `configs/mcp/slider-context.json`, `tools/bitrix-runtime/`. `scripts/bitrix-context.mjs:1-44` — actions `fetch`, `login`, `get`, `validate`; `scripts/bitrix/context.mjs` экспортирует `collectContext`/`contextLinks`; `scripts/bitrix/mcp.mjs` — 5 read-only tools поверх CLI; `scripts/bitrix/paths.mjs` — `reportPath`/`validateBundle`. Покрытие: `node --test scripts/tests/bitrix/*.test.mjs` → 61 pass на Mac 06.11.2026; runtime — MCP-чтение задачи 28554. |
| `governance → bitrix-context` | exact-чтение: `AGENTS.md Главное правило bitrix-context` | `AGENTS.md:75-77` — обязательный общий reader `node scripts/bitrix-context.mjs fetch <ID\|URL>`, ссылка на CLI и канон CLI/MCP. |
| `desktop-docs → bitrix-context` | exact-чтение: `docs/slider-diagram-autotests/bitrix-context.md` | `bitrix-context.md:8` — явные ссылки на CLI и модули `scripts/bitrix/`; `:30`, `:57` — команды `login` и `fetch`. |
| `desktop-agents → bitrix-context` | exact-чтение: `agents/slider-diagram-autotests/opencode-qa-sdet.md` | `opencode-qa-sdet.md:14-16`, `:22`, `:24` — тот же CLI (`fetch`/`get`/`validate`) и MCP `scripts/bitrix/mcp.mjs` для обоих клиентов. |
| `control-tests → bitrix-context` | exact-чтение: `scripts/tests/bitrix/*.test.mjs imports` | `context.test.mjs`, `mcp.test.mjs`, `paths.test.mjs`, `source-model.test.mjs` импортируют collector, CLI, MCP и проверку путей; прогон 61 pass на Mac. |

Дополнительная проверка dot-каталога: `codebase_context_search` для
`desktop-dot-agent-guidance` по запросу `README.md навигация по локальным навыкам
агентов` вернул `.agents/skills:1-76`. Каталог содержит локальные указатели на
исторические навыки; он не считается отдельным исполняемым модулем карты.

Неподтверждённые связи намеренно не внесены в модель. Семантический поиск не
подменяет доказательство направления связи: для каждой строки с ребром выше
есть явная ссылка, вызов, путь конфигурации или импорт в указанном источнике.

## Замена провайдера OpenCode — 06.10.2026

HEAD перед изменением: `ff29ea7`; предыдущий lock указывал `f581150` и dirty.
Health MCP: Docker/Qdrant/native Ollama OK; status green, watcher active,
476 chunks. Incremental context update продолжается: `INDEX_STALE` для
неподтверждённых новых текстов; текущие router/config/tests проверены exact-content.
Context search: `OpenCode Router models.json ExampleCompany read-only pending_review`.
Linked source search: `chooseModel models.json router tests ExampleCompany` —
найдены config, chooseModel и setup.md; затрагивается только control plane.
Symbols router.js: chooseModel, main, runOpenCode, validatePaths, extractText.
Flow main: parseArgs → validatePaths → chooseModel → runOpenCode/buildPrompt →
extractText. Graph/impact router.js: consumer `scripts/tests/opencode-router/router.test.js`.
JSON config → runtime CLI/provider и provider auth — `DYNAMIC_RUNTIME`;
для JSON/Markdown symbols и flow `NOT_APPLICABLE`.
Точечное чтение подтверждает `CONFIG_PATH` и provider/model аргумент runOpenCode;
тест `scripts/tests/multi-model-orchestrator/skill.test.mjs` дополнительно читает
models.json. Все границы узлов и межмодульные рёбра остаются прежними: изменены
provider и модели, а не зависимости. Курируемая модель не расширяется.
Тройка карты перегенерирована собственным генератором вместе; запуск на Windows
выполняется с локальным `$env:PYTHONUTF8='1'`, затем штатным `--check`.

## Удаление автоматического вызова моделей — 07.10.2026

HEAD до изменения 9b2eb37; старый lock a18edd2/dirty сравнен с текущим Git.
Пользователь отменил внешние API/model routing: допускаются встроенные
субагенты; OpenCode только explicit user request в указанной ранее
использованной отдельной сессии, без выбора модели/настроек агентом.

Research route для control-plane:
- MCP health: Docker/Qdrant/native Ollama OK; status green, watcher active.
  Incremental embedding/context update продолжается: свежесть новых текстов
  INDEX_STALE. Context search нового запроса вернул старую Router policy;
  эти результаты не использованы как действующая инструкция.
- Context query: multi-model-orchestrator opencode-router router models
  policy dependencies tests. Linked source query: opencode-router router.js
  runOpenCode loadConfig models spawnSync. Нашёл launcher/config/tests/docs.
- Symbols router.js: main/chooseModel/runOpenCode/parseArgs/validatePaths.
  Flow main → parseArgs/validatePaths/chooseModel/runOpenCode/buildPrompt/extractText.
  Graph и impact(depth2): один consumer router.test.js. Он удалён вместе с
  launcher; models.json, skill/installer и старые routing tests удалены.
- Новый cleanup graph: policy.test.mjs импортирует
  scripts/remove-external-model-settings.mjs. Installer graph не нашёл
  dependency information: NO_SYMBOL/INDEX_STALE; чтение/копирование skill через
  fs/path — DYNAMIC_RUNTIME, подтверждено exact-content source.
- fallback_reason для новых документов: INDEX_STALE. Точечное чтение AGENTS,
  desktop README, новых skill/installer/tests подтвердило действующую policy.
  Markdown symbols/flow NOT_APPLICABLE; связи документов — явные ссылки.

Модель: удалён primary router (его исполняемых файлов больше нет); secondary
multi-model заменён subagents по существующему agents/subagent-orchestrator.
Два новых ребра отдельно подтверждены exact-content:
1. governance → subagents: AGENTS.md, явная Markdown-ссылка
   agents/subagent-orchestrator/SKILL.md.
2. desktop-agents → subagents: agents/slider-diagram-autotests/README.md,
   явная ссылка ../subagent-orchestrator/SKILL.md.
Остальные десять рёбер не изменены; генераторы Python и legacy mjs принадлежат
этому workspace, framework map не переносится. Тройка генерируется вместе.

Внешние модели/OpenCode в этом аудите не вызывались. Независимое review
встроенным субагентом выявило partial legacy check и junction traversal;
оба исправлены и покрыты тестами. Cleanup/installer parser и policy tests
6/6 PASS. CLI vault dry-run → apply → dry-run выполнены на локальном vault:
удалены семь прежних переменных, повтор пуст; значения не выводились.
OpenCode config SHA-256 до/после совпал; config/auth не изменялись.

| Элемент | Механизм и запрос | Подтверждение |
| --- | --- | --- |
| `governance → subagents` | Exact-content AGENTS.md после INDEX_STALE context query | Явная ссылка agents/subagent-orchestrator/SKILL.md в разделе делегирования. |
| `desktop-agents → subagents` | Exact-content agents/slider-diagram-autotests/README.md после INDEX_STALE context query | Явная ссылка ../subagent-orchestrator/SKILL.md. |

Предкоммитный hook сначала дал FAIL по имени публичного tracked скрипта
sync-secrets-to-env.js. В path-policy добавлено исключение только для его
точного пути в настроенном control-plane; соседние/поддельные secret paths
остаются запрещены. Graph/impact path-policy.js: runner и path-policy.test.js;
flow isForbiddenSecretPath → isExamplePath/normalizeWindowsPath. Exact-content
подтверждает передачу config runner-ом. Новых границ модулей нет.
Policy+installer+cleanup+codemap+hook unit: 30/30 PASS после исправления.

## QA checkpoint 07.10.2026: 26 из 33 вердиктов

Сопоставлены HEAD `b77a415`, dirty tree и прежний lock того же HEAD.
Изменения этапа — исследования, реестр, вердикты и ссылки навигатора внутри
существующего узла `desktop-docs`, а также `PROJECT_STATUS.md`. Границы
исполняемых модулей и двенадцать курируемых рёбер не изменялись; новые связи
из Markdown AST не выводились. Exact-content модель и навигатор проверены
отдельным чтением. Карта framework имеет свой генератор и не переносится сюда.

MCP health подтвердил Docker/Qdrant и external Ollama; core status green,
3437 chunks, graph1143 files/4201 edges, watcher active. CLI hook WARN о Docker
относится к изолированному CLI-профилю. Независимое чтение закрытых вердиктов
28604/28132/28234 и квитанций не выявило существенных расхождений; счёт
9 PASS/12 FAIL/4 N/A/1 BLOCKED/7 открытых согласован с реестром. Новый вердикт
28536 и BUG-R7-TEXT-001 дополнительно проверены по guarded mouse phase/hit,
предварительному PNG и отдельному keyboard control; причина UNKNOWN.
Текущие
GUI-сценарии и исправления предпосылок не объявлены общим PASS релиза.

## QA checkpoint 07.10.2026: 29 из 33 вердиктов

HEAD a3e1b39/main и прежний lock b77a415 сверены: изменились документы
существующего desktop-docs и PROJECT_STATUS, границы модулей прежние.
Отдельное exact-content чтение навигатора и реестра подтверждает ссылки на
27740/28684/28686 verdict и BUG-R7-MIGRATION-002; модель10 узлов/12 рёбер
не расширялась неподтверждёнными AST-связями Markdown.

29/33:11 PASS/13 FAIL/4 N/A/1 BLOCKED, четыре открыты. 27740 проверена по
native line6, blank1 и area0, hide/restore4; line disk защищает arrow/data
projection, hide — full model. 28684 synthetic XLSX convert/data/geometry/
disk/restart и cell negatives PASS. 28686 размеры/fit двух таблиц PASS в
памяти, native Save не записал новый OLE: FAIL; original MS pipeline не аттестован.

MCP health: Docker/Qdrant и external Ollama OK; core3437/1143 files/4201edges,
watcher active; source eb5c5c51 неизменён. Framework2038chunks/337files/836edges,
watcher active, latest graph627s; давний incremental timestamp не доказывает
freshness каждого изменённого spec, поэтому known files сверены точечно.
CLI hook WARN о Docker не отменяет actual MCP health. Ошибка pre-edit относительного
пути исправлена повтором абсолютного пути: PASS. Watchers не останавливались.

MoveFrom/To4 PASS, copy-style actual-paint smoke1 PASS и WaterfallDesc1 PASS
не закрывают оставшиеся четыре задачи. Unit baseline440 PASS предшествует
новому diff; GUI каталог продолжает выполняться и не объявлен зелёным.

## QA checkpoint 08.10.2026: проверка модели перед обновлением

HEAD20127e7/main и locka3e1b39 сверены. Exact-content запрос навигатора
`rg -n '28552|28622-rebind|port-owner' docs/slider-diagram-autotests/README.md`
подтверждает явные ссылки на новый verdict28552 и два research-документа.
Они входят в существующий desktop-docs; границы модулей и рёбра модели прежние.
Markdown AST-граф не предполагается. PROJECT_STATUS подтверждает30/33:
12PASS/13FAIL/4N/A/1BLOCKED; три задачи остаются открыты.

Реальный SocratiCode health: Docker/Qdrant/native external Ollama OK.
Source feed безопасно обновлены: coredc11d699/desktopb3ad513d; incremental
update завершён (3462/2434chunks), watchers active. После обнаружения старого
AST-flow при green индексе штатный core graph rebuild21.8s восстановил
актуальные symbols/flow:1146files4215edges. Runtime payload прежний,
source fixes не объявлены runtime исправлениями.

Framework graph_query нового source-rebind-width-release подтверждает шесть
внутренних imports (config/CDP/presentation/inspector/driver/R7Application).
Это существующий r7-tests→r7-runtime контур, не новый control-plane модуль.
Штатный framework graph rebuild7.4s подтвердил новые WindowsTargetDiscovery
и PortOwnerCdpNotReady; qualified owner flow остаётся NO_SYMBOL/AST gap.
Exact source и unit покрытие дополняют этот пробел; карты двух репозиториев
должны генерироваться своими генераторами последовательно после фиксации diff.

08.10 checkpoint32: health OK, framework индекс green2085chunks/watchersactive,
graph339files848edges. Отдельный graph_query
`tests/r7-desktop/line-arrows-source-contract-release.spec.ts` подтвердил6imports:
config, blank-presentation, inspector, CDP, slider driver, R7Application.
Новый spec остаётся в существующем r7-tests контуре; новых control-plane рёбер нет.
Native negative/zero LEVEL/TOTAL4PASS поддерживают source-backed contract,
но не закрывают весь family regression28306. Research/verdict документы связаны
из существующего навигатора, Markdown AST графом не объявлены.

08.10 final33: framework indexgreen2089chunks, graph340files854edges/watchersactive.
Отдельный graph_query `line-arrows-lifecycle-release.spec.ts` подтвердил6imports:
config, presentation, inspector, CDP, slider driver, R7Application. Тот же
r7-tests→r7-runtime контур, новых module edges нет. Exact document links
README/ledger/research/27740→28306 подтверждены текущими Markdown файлами;
они остаются курируемыми документными связями, не AST-графом SocratiCode.
Family union19 и точный Area−25 проверены actualreceipts; release33verdicts
содержат13FAIL иBLOCKED, не означают all-regressionPASS.

08.10 финальныйhook: directMCPhealth/status/search подтвердили свежий33/33
ledger, но CLIgate имел жёсткийsearchtimeout15s приуспешномdirectquery27s.
Exactcheck-gate source изменён только15→60s; successpredicate/FAIL/linkedprojects
и внешний120s timeout не менялись. Graph_query подтвердилimportsrun-optimized/
call-tool. Flowmain показалcanonicalProjects/root/version; withSocraticodeClient/
execFileSyncsubprocess — DYNAMIC_RUNTIME/ASTgap. Impact0 не означает отсутствие
hookcaller: lib/socraticode.js53 вызываетscript. Новыхmoduleedges нет.

Runtime проверкиtimeoutpatch: node--check PASS;10 existinghelperguards PASS,
включая searchHealthy=false→FAIL. Реальный post-task PASS:linkedsearch3207ms,
5canonicalindexesREADY/watchersactive. Никакой диагностики успеха по одномуhealth
илиgreen статусу не введено. ПервоначальныйtimeoutFAIL superseded этимповтором.

08.10 переаудит28554: existing CPmap targetb0d4cfd/dirty сверён сHEAD9f8ee9d;
framework map target311f00b/dirty сbasis4ff9cf7. Новые research/verdict/manualdocs
лежат в существующем desktop-docs узле; agentprompt вdesktop-agents. Exactlinks
README→revalidation/manual/rounding/28904 иprompt→featureaudit подтверждены.
MarkdownAST не заявляется, новых курируемых рёбер/границ нет, model не расширен.
SocratiCode graph_query nativeformula подтвердил7imports (config/presentation/
inspector/CDP/sliderdriver/xlsxpreview/R7Application), nativeOLE6imports,
conditional-rule-transitions5imports (config/CDP/presentation/driver/R7Application).
Все остаются existing r7-tests→r7-runtime контуром. CF flow/impact10files и
rounding exactsource + ограничениеTOOL_TIMEOUT описаны вresearch документов.
Первый CFgraph_query завершился approval-reviewdeadline; один повтор дал
реальные5imports. Это не отказ поunsafe и неoverallTOOL_UNAVAILABLE.

Runtime receipts: nativeOLE1791448400922PASS, legend4PASS/5FAIL1791448733549,
numeric100%=1791449382758PASS, nativeformula fullSDK/disk/restartdatafail,
28904 validXML/positivecontrol thennegativeoperators/resetFAIL. Реальные unit457
PASS15.3s, type и полный lintPASS. Продуктовые sourcefeeds не редактировались,
watchers неостанавливались. Собственные генераторы двух карт запускаются
основным агентом последовательно; path/edge/HTMLJSON/lock consistency обязательны.

08.10 второй аудит28554: три independent docs входят в existing desktop-docs;
README и PROJECT_STATUS явно ссылаются на них. Новых модульных рёбер нет.
SocratiCode nativeformula graph7imports, impact0 downstream; symbols/flow
expectedAfterTableOpen NO_SYMBOL при реальном файле — ASTgap, exactsource verified.
Unknown/error fallback требует пересмотра oracle: BAR015 ORACLE_REQUIRED.
Подтверждение пользователя СУММ добавлено без выдуманного нового runtime.

09.10 context intake28554: README/status/task-context явно ссылаются на
task-28554-developer-replies-2026-10-09.md. Existing desktop-docs node, новых
модульных рёбер нет; links exact-content verified. Browser DOM chat39184
message1041592–1041924, quote исключены из replies; runtime graph не заявлен.

09.10 FAIL reassessment: README/status/revalidation явно ссылаются на новый
release-28554-fail-reassessment и три reply-delta. Existing desktop-docs,
новыхmoduleroutesнет. R7FontService symbol/flow46, graph3imports/3consumers
иimpact0 подтвержденыреальнымиMCP; runtimehostcallнеAST. SourceHEADcheckedclean
dc11d699/b3ad513d, frameworkmainclean. Классификацияcapabilitygapнеизменяет
обязательныйusercontract инеобъявляетновыйruntimePASS.

09.10 converter-kit: новый узел scripts/charts-autotests. Подтверждение ребра
 desktop-docs→converter-kit: converter-verification-kit.md явно ссылается на
assemble-converter-kit.py и inventory-converter-fixtures.py. Подтверждение
control-tests→converter-kit: test_converter_kit.py строит точный Path сборщика,
загружает runpy.run_path и вызывает build/closure/resolve. Внутренний сборщик
загружает inventory через runpy (DYNAMIC_LOAD; не заявлять AST import).
SocratiCode FW symbols/flow inspectSliderShapes→readOleShapes→parseOleModel,
graph1import/105consumers; runtime SDK53models/read-only host подтверждён.
Новые helper-файлы проверены exact-content; штатному watcher дать catch-up,
не приписывать им уже существующий AST-граф. Продуктовые исходники неизменны.
Unit3/3, package0findings,53disk/native models,53native screenshots PASS.

09.10 финальный ретест и developer-comments: README/status явно ссылаются на
release-28554-final-check и developer-comments-execution/scenarios. Это явные
Markdown-ссылки, не AST Markdown graph. Existing desktop-docs node сохраняется.
Узел converter-kit сохраняет id/path scripts/charts-autotests, название расширено
до инструментов QA fixtures; сценарии явно ссылаются на read-excel-cf-oracle.ps1.
Helper открывает XLSX readonly в собственном Excel COM, пишет oracle sidecars;
runtime/COM связь DYNAMIC_RUNTIME, продуктовые исходники не изменяются.
FW три новых specs: реальные SocratiCode graph queries подтвердили imports
CDP/R7Application/SliderDriver/config, CF дополнительно inspector/XlsxPreviewDriver/
fixtures, focus дополнительно inspector/XlsxPreviewDriver. Python producer вызывается
execFileAsync, DYNAMIC_EXEC; не заявлять AST TypeScript→Python import.
Новых модульных границ CP нет; документы и scripts принадлежат существующим узлам.

09.10 финальный graph query refresh spec: SocratiCode подтвердил 7 imports,
включая XlsxPreviewDriver после добавления native очистки таблицы.
Индекс FW: incremental catch-up активен, graph query содержит новый import;
не объявлять завершённым ещё выполняющийся embedding catch-up.

14.10: PROJECT_STATUS и docs/slider-diagram-autotests/README.md явно ссылаются
на task-28554-update-2026-10-14.md. Документ остаётся внутри existing desktop-docs;
новых узлов/рёбер модели нет. Это Markdown-ссылки, не AST SocratiCode graph.
Source metadata подтверждены git log/diff; алгоритмический audit не заявлен.

14.10 навигация текущего ретеста: README desktop-docs явно ссылается на
release-28554-retest-2026-10-14.md и исследования retest-cf, retest-numeric,
retest-refresh-ui, retest-converter-fonts, retest-refresh-save с той же датой.
Подтверждение — exact-content ссылок README и существование каждого target.
Все файлы входят в существующий узел desktop-docs
(docs/slider-diagram-autotests); новых границ модулей, узлов или рёбер модели нет.
Это курируемые Markdown-ссылки, не AST-граф SocratiCode. Тройка карты здесь не
генерировалась: основной агент обновляет её собственным генератором при общей
интеграции этапа. Live report содержит runtime verdict; research-ссылки не
заменяют его и не объявляют новые PASS.


14.10 TEXT-HEIGHT-001: exact-content README desktop-docs содержит ссылку
multiline-label-editor-height-research-2026-10-14.md, target существует.
Документ входит в существующий desktop-docs; новой границы модуля нет.
Ссылка подтверждена чтением README, не приписывается AST SocratiCode.
Карта не генерировалась в подзадаче; пять runtime-сценариев подготовлены,
но полная GUI-квалификация ещё не пройдена. Вердикт находится в live report.

14.10 REFRESH-SAVE-001: README desktop-docs явно ссылается на
BUG-R7-REFRESH-SAVE-001-ribbon-update-not-dirty.md и
retest-refresh-save-research-2026-10-14.md; оба target существуют.
Exact-content проверка ссылок подтверждает документную навигацию внутри
существующего desktop-docs. Это не AST Markdown graph SocratiCode.
Новые module boundaries/узлы/рёбра модели не введены; генерация тройки карты
оставлена основному агенту при общей интеграции. Product verdict основан на
ручных native snapshots1791971951266, а не на наличии документной ссылки.

14.10 интеграция основным агентом: собственный CP генератор выполнен,
--check PASS (290 файлов, 10 primary). Собственный FW npm run docs:codemap
выполнен отдельно:14nodes/19edges/34flows; HTML/JSON consistency и документные
ссылки проверены двумя unit checks PASS. Состояние dirty и исходные commit
в lock отражают момент генерации до commit; карты проектов не копировались.


14.10 TEXT-HEIGHT-001 final: exact-content desktop-docs README и TEXT research
ссылаются на существующий BUG-TEXT-HEIGHT-001-multiline-label-editor-height.md.
Это Markdown-ссылки в прежнем узле desktop-docs, новых границ/AST связей нет.
Report создан по native manual evidence1791977605286, сохранённая SDK-модель
независимо сравнивалась с disk OLE: exacttrue,1OLE. Новых runtime в подзадаче
нет, полная квалификация автоматизации не объявляется. Карту подагент не генерировал.

14.10 продолжение TEXT: root перестроил FW SocratiCode graph — READY355files/
918edges; graph_query нового multiline-label-layout-integration-release.spec.ts
подтвердил5imports: r7-options, blank-presentation, cdp-client,
slider-diagram-driver, r7-application. API seam menu.getContext/action проверен
по source и runtime; это DYNAMIC_RUNTIME, не выдуманное AST-ребро до installed
payload. Current spec находится в существующем модуле tests, новой границы нет.
CP собственный generator/check PASS291files/10primary; FW собственный generator
14nodes/19edges/34flows, две HTML/JSON/link unit проверки PASS.
Source-derived алгоритмы подтверждены research; verdict дополнен independent
canvas raster/DOM control1PASS2FAIL, не только графом зависимостей.

15.10: exact-content проверены ссылки PROJECT_STATUS и desktop-docs README на release-28554-retest-preparation-2026-10-15.md. Документ существует в прежнем узле desktop-docs; новых границ и рёбер модели нет. Source review через SocratiCode: core READY1189/4373, rich flow и73 impacted files; warningWindow imports Svelte, consumers modals/test; spreadsheet graph6 consumers при symbol impact0 (ограничение AST). Новая source-архитектура продукта не приписывается Markdown-графу control-plane.

15.10 MS ретест: exact-content README и PROJECT_STATUS явно ссылаются на существующий release-28554-ms-office-retest-2026-10-15.md. Документ входит в прежний desktop-docs; новых границ, узлов и рёбер модели нет. Связи Markdown проверены чтением, не приписаны AST SocratiCode. MS source flow и runtime evidence отделены в отчёте; actual disk/restart двух слайдов подтверждены root.

15.10 независимый MS аудит: README и PROJECT_STATUS явно ссылаются на ms-office-independent-execution-2026-10-15.md, ms-office-independent-research-2026-10-15.md и ms-office-input-routes-research-2026-10-15.md; все target существуют. task28440 ссылается на execution с уточнённым oracle. Это ссылки прежнего desktop-docs узла, не AST Markdown edges. Новых границ модулей нет. Runtime evidence не подменено source graph, снятые ложные кандидаты отражены отдельно.

## Windows SocratiCode: проверка 15.10.2026

В существующем инфраструктурном узле scripts/socraticode проверены точные
импорты: run-optimized -> one-shot-loader (только ephemeral lifecycle),
check-gate -> upstream lock.getLockHolderPid; installer -> incremental patcher
-> single-flight helper. Новые межмодульные рёбра модели не добавлены.
Test evidence: scripts/tests/socraticode/*.test.mjs и hook tests, 25/25 PASS.
Курируемая модель не менялась; собственный generator и --check PASS
(305 файлов, 10 primary в текущем dirty workspace). Полную локальную тройку
не публикуем поверх параллельных изменений другого писателя.
Runtime: health OK, 5 живых watcher owners, linked search 7464ms; CP catch-up
ещё активен, поэтому свежесть всех context artifacts не объявлена.


15.10 Mac hooks recovery: реальные MCP graph_query path-policy.js подтвердили
consumer run-codex-hook.js и path-policy tests; impact run-optimized.mjs depth2
показал12 CLI/gate/legacy/patcher/test consumers.55 Node tests PASS; exact imports
и default config resolution проверены. Hooks и SocratiCode остаются прежними
primary nodes; новых границ нет. Mac report и formula defect связаны через
актуальный Mac verdict. Частичные source индексы не используются как источник
продуктового PASS; индексная готовность проверяется отдельно.

15.10 Windows, legacy one-shot startup: SocratiCode search нашёл loader,
createOneShotLaunch и tests. Graph loader показывает импорт из unit;
impact не видит callers, symbols даёт NO_SYMBOL. Node --experimental-loader
из createOneShotLaunch → load → upstream startup — DYNAMIC_RUNTIME,
подтверждён exact source и исполнением fake startup в unit. Installed1.12
startup65–89 трактует off/empty как fallback CWD; index.js327 запускает
autoResume, startup246–269 вызывает updateProjectIndex. Installed пакет
вне канонических source indices: fallback_reason=внешняя runtime dependency,
точечная exact-content проверка. Новый guard относится только к oneshot;
постоянные startup/watchers неизменны.19/19 связанных unit PASS, real gate
linked search307ms/5green/5watchers/indexOwner=null. Новых подтверждённых
межмодульных рёбер курируемой модели нет; это исправление внутри узла SocratiCode.


##15.10.2026: изолированный MS Mac installer PoC

Новый узел mac-ms-installation-poc вызывается вручную CLI build(original,output),
а не из рабочего task-cycle/hook. developer-changes.md содержит явные ссылки
на builder/zsh/patch; подтверждена единственная новая связь desktop-docs→PoC.
Source paths узла перечислены явно; symbol build/patch_manifest в Python.
Builder читает три poc-{preinstall,postinstall,rollback}.zsh из собственного
каталога; DYNAMIC_RUNTIME: codesign/pkgbuild/Installer/LaunchAgent, не AST edge
на product source. Tests test_experimental_package.py:8PASS; exact SHA refuse,
manifest patch, native zshsyntax, ordering/foreign-state guards. Runtime:
negative preflight оставилPID26005, actual InstallerSUCCESS иPID78654→79233,
manualExcel/PPcreate supporting, vendorrelease не принят. Новые источники не
приписаны product indexedSHA: packageSHA известен, sourcebinding UNKNOWN.

## Windows20.10: TEXT input qualification

Изменения в status и существующем research document относятся к текущему
узлу desktop-docs; новых межмодульных рёбер не добавлено. Core Сократ GREEN,
3725chunks/1190files/4382edges, watchers active; actual post-hook5индексов и
search270msPASS. MoveLabelPositionOption8imports/2consumers; labelsSelection5/1,
chartJSSelection15/40entries. Exact templatesUtils getTemplates131/175/178–179
сопоставлен с runtime Enter v3: rich parts содержат trailing newline, plain
after trimmed. Report-proxy height PASS не обобщён на hidden-value текст или
MS hosts. Документ содержит command/evidence/NOT_RUN. Product source readonly,
карту framework генерирует его собственный script; здесь только CP generator.

## Windows20.10: CF rc.3, native Office и transition oracle

Новые два отчёта CF находятся внутри существующего узла desktop-docs;
PROJECT_STATUS и навигатор явно ссылаются на них. Межмодульных рёбер не добавлено.
Exact receipts сверены отдельно для Excel/PowerPoint, current rc.3, IDs/SHA,
values/range, read-only state, три interior pixels и savedDocument. Operator GUI
и TS capture/replay разделены; replay не доказывает native запуск.
Core health/status GREEN3725chunks/1190files/4382edges. Повторный SocratiCode
flow syncCurrentSheetConditionalFormatsToContext из
src/controllers/spreadsheet/chartSpreadsheetController.ts подтвердил696→737,
741→760→conditionalFormattingRules.getLuckysheetConditionFormatKey57 и745→756.
Первый file hint без /spreadsheet дал NO_SYMBOL; исправленный запрос успешен.
Полиморфные Gantt edges не приняты за runtime связь. Vendor inclusive и
percentile source audit приведён в отчётах; source→payload commit UNKNOWN.
Framework pure oracle и его карта публикуются в собственном репозитории;
здесь используется только собственный CP generator.

## Windows20.10: обязательные слои регресса

По прямому указанию пользователя обновлены AGENTS, qa-process и audit prompt:
быстрый слой, реальный headless editor, компактный native E2E четырёх хостов;
async изоляция и explicit leases. Изменения относятся к существующим
governance/desktop-agents/desktop-docs. Новые research documents связаны
навигатором; новых межмодульных рёбер нет. Новое правило Bitrix требует
ревью пользователя до публикации и двух отдельных файлов при ошибках.
Runtime qualification MS parallel записана отдельно от mock/headless PASS.

## Windows21.10: async framework batch6

Новый async-windows-batch report связан явными ссылками PROJECT_STATUS и
docs/slider-diagram-autotests/README. Это существующий desktop-docs node,
новые межмодульные рёбра не добавлены. CP context search вернул прежние
документы; новые Mac pilot и собственный report сверены exact-content.
FW symbols/flow/graph + import/call evidence описаны в context_gate_v1;
ошибочный impact0 не принят. CP/FW используют собственные генераторы.
Product feeds не изменены, GUI/установка/Bitrix NOT_RUN.

## Windows21.10: следующий lifecycle batch5

PROJECT_STATUS явно ссылается на FW docs/async-cli-batch4.md (context_gate_v1).
Это cross-project ссылка документа, не AST ребро SocratiCode. Control-plane
модули/межмодульные границы не менялись; собственный генератор обновляет ревизию
и три согласованных файла карты. FW imports/calls пяти новыхCLI→runSubprocess
проверены отдельно и внесены только собственной картой FW в e72a901.

## Windows21.10: завершение простых percent CLI

PROJECT_STATUS ссылается на FW docs/async-cli-batch5.md. Cross-project Markdown
ссылка не объявляется AST ребром. FW fab4e01 содержит9проверенных CLI→helper
imports/calls в своей карте; control-plane границы/ребра не менялись. Собственный
CP generator обновляет только свою тройку и проверяет её согласованность.

## Windows21.10: исследование слоёв и платформ

PROJECT_STATUS явно ссылается на FW docs/test-architecture-plan.md в a50d378.
Это проект будущей архитектуры, не реализованные узлы/AST edges. Общий control-
plane поток не менялся; собственный генератор синхронизирует revision/lock и
тройку карты. Source evidence, remote fallback32 и current caller graph
описаны в context_gate_v1 самого плана. Статус не приписывает migration PASS.

## Windows21.10: внедрение архитектурного реестра

Exact verification: AGENTS.md, раздел «Обязательные слои регресса», явно
ссылается на docs/slider-diagram-autotests/test-architecture-rollout-2026-10-21.md.
Это подтверждает governance→desktop-docs; добавлено одно курируемое ребро.
README навигатора и PROJECT_STATUS также явно ссылаются на протокол.
AST call/flow для Markdown: NOT_APPLICABLE. Сам FW имеет собственный
генератор и карту; сюда его AST узлы/HTML/JSON не переносились.

## 27.10.2026 Graphify

Source gate: CP df56ac1; SocratiCode status1752chunks/watchactive, graph93/81, indexedSHA UNKNOWN. Search указал run-codex-hook/checkSocraticode и config.js; graph_query config.js callers runner/config tests. Нулевой impact runner не принят за отсутствие CLI callers. Новый модуль проверен exact source и тестами.

- hooks→graphify: run-codex-hook.js checkGraphify динамически импортирует ensureFresh.
- graphify→workspace-config: paths.mjs declaration читает configs/mcp/graphify.json.
- tests→graphify: scripts/tests/graphify/workspace.test.mjs явные imports.
- MCP routeRequest→ensureFresh→workspace --ensure; runtime smoke четырёх repo, включая query_graph/get_neighbors. Это локальный индекс, не продуктовая приёмка.

## 27.10.2026 OpenCode как основной QA/SDET клиент

Graphify query configureText/configureHooks указал callers в main и workspace tests;
проектный OpenCode config до задачи отсутствовал. Новые рёбра подтверждены exact
source: opencode.json MCP.command → run-graphify-mcp.mjs; charts-qa.js imports
classifyPathAccess и запускает pre-task; run-charts-checks.mjs импортирует
repositoryPaths/runOwnedCli; tests/opencode/client.test.mjs импортирует factory,
plugin setup и checkPlan. Конфиг не содержит model/provider/permission/auth.
Official docs: https://opencode.ai/docs/mcp-servers/ и /docs/plugins/; V2 adapter
перенесён из web-control-plane c1c959af. Component тесты не равны real model run.

## 27.10.2026 Skills graphify-first и gitlab-mcp

Новые файлы agents/slider-diagram-autotests/skills/{graphify-first,gitlab-mcp}/SKILL.md
вошли в существующий узел desktop-agents (явные пути из AGENTS.md, разделы
Graphify и GitLab MCP); зеркала .agents/skills/* учтены узлом dot-skills
(count=false). Подтверждённые связи exact-текстом: AGENTS.md ссылается на оба
канона и зеркала; SKILL graphify-first ссылается на scripts/graphify-workspace.mjs,
docs/graphify-mcp.md и agents/slider-diagram-autotests/graphify-first.md;
SKILL gitlab-mcp — на opencode.json и .opencode/gitlab-token; opencode.json
инструкциями подключает agents/slider-diagram-autotests/*.md. Добавлены два
курируемых ребра: desktop-agents→graphify и opencode-client→desktop-agents.
AST для Markdown NOT_APPLICABLE; официальные источники discovery skills:
https://opencode.ai/v2/docs/skills.

## 27.10.2026 (вторая запись) Чистка discovery-слоя skills

Рёбер не добавлено: изменение состава, не границ. Подтверждено `ls -la` и
`git ls-files -s .agents/skills`: 17 legacy Slider AI записей были symlink'ами
на agents/slider-ai-qa/codex/skills/ и удалены из discovery; остались только
реальные каталоги-копии graphify-first и gitlab-mcp (проверка идентичности —
scripts/check-codex-skills.js, git-diff зеркал отсутствует). README слоя
переписан под текущий проект. stats-диф карты: total_files 396→398,
desktop-agents files 11→13 (добавлены evals/evals.json обоих скиллов);
узел dot-skills (count=false) и ребро opencode-client→desktop-agents
неизменны. Аудит и норматив: agentskills.io best-practices; запись в
PROJECT_STATUS (Mac27.10d).

## 29.10.2026 Переносимый framework и исправления hook paths

Graphify ensure CP/FW READY; MCP отсутствует в текущем tool discovery
(`tool-unavailable`, до fallback). Выполнено точное чтение imports/calls:
run-codex-hook.js импортирует loadHookConfig и вызывает его; config.js
loadHookConfig вызывает resolveLocalWorkspaces. Тот выбирает target path
dialect (win32/posix), actual Git common-dir читается только на native platform.
run-codex-hook.js импортирует classifyPathAccess из path-policy.js;
classifyPathAccess → getWorkspaceParent/normalizePath, isInside и
isForbiddenSecretPath → normalizePath. Для отсутствующего drive/share root
lexical путь остаётся под обычной deny-политикой; EACCES/broken ancestor не
маскируются. Тесты config.test.js/path-policy.test.js покрывают обе связи,
target Windows/Mac/Linux, UNC и native junction. RED28/32 → PASS35/35×2.
Эти узлы/рёбра уже представлены в hook-layer; новые неподтверждённые связи
не добавлены. Состав и fingerprints перегенерируются собственным генератором.

Документные связи проверены exact links: docs/slider-diagram-autotests/README
и agents/slider-diagram-autotests/README ссылаются на portable-execution-2026-10-29;
AGENTS.md и qa-process.md задают independence rule. Это документная навигация,
не semantic code graph. Сам runtime и его CLI/GUI находятся в charts-autotests;
карта того проекта обновляется его собственным npm generator отдельно.

29.10 Bitrix tool-plane: Graphify CP ensure READY4083; MCP tool отсутствует,
tool-unavailable зафиксирован до scoped reads. Reference web GitLab61,
9e417484a8234a69bfb57c6bd54047a73d807c6b прочитан git show из FETCH_HEAD,
грязная ветка CodexCLI/main-charts не менялась. Для object-only reference
центрального графа нет (index-missing); source/actual API подтверждались отдельно.

Документные запросы: AGENTS.md явно ссылается на scripts/bitrix-context.mjs;
docs/slider-diagram-autotests/bitrix-context.md ссылается на CLI, API, browser,
collector и MCP; opencode-qa-sdet.md ссылается на тот же CLI. Это навигационные
связи, не семантический анализ текста. Отдельный primary node bitrix-context
группирует только подтверждённые пути; limit20 не ослаблялся.

Code queries: CLI импортирует parseTask/collectContext, openBitrixBrowser,
readTaskContext и readBundle. MCP executeCli создаёт child process текущего
Node с CLI и literal argv (DYNAMIC_RUNTIME). API readTaskContext вызывает
readChat/session.children и read-only Related/Gantt.list; browser возвращает
AjaxSession. Тесты импортируют именно эти функции. Все четыре новых ребра
модели подтверждены ссылками либо imports; отдельные cross-repo edges не выдуманы.
Runtime обычного Node MCP client подтвердил init,5tools, fetch/get/task/validate
на28554. COLLECTED inventory не даёт требованиям/readiness product PASS.

## 29.10.2026 Параллельные Graphify-сессии

Источник: exact query `rg -n 'refreshWhenStale|withFileLock|checkRepository' scripts/graphify-workspace.mjs`;
`rg -n 'spawn|launcher|tools/call' scripts/graphify-query.mjs`;
`rg -n 'query|Promise.all|rejected' scripts/tests/smoke-graphify-parallel.mjs`.
Подтверждение: CLI запускает штатный launcher и вызывает initialize/tools/list/tools/call,
proxy сохраняет freshness-проверку; ensure использует refreshWhenStale, повторный check
под refresh-lock переиспользует готовый индекс. Набор locks.test.mjs проверяет двух
writers, исключение extractor и запрет кражи lock. CLI smoke создаёт два независимых
MCP-процесса и проверяет отрицательные controls. Границы модулей прежние; новый CLI
включён в узел graphify. Недоступность tools текущей сессии не равна успешному MCP query.

Финальная проверка29.10: после refresh MCP стал доступен. graph_stats дал4268nodes/5916edges; query_graph collectContext/readTaskContext/inspectTaskContext вернул22узла/50рёбер, включая imports CLI/tests и calls readChat/inspectTaskContext. Это реальный Graphify receipt, не замена раннему fallback.
# Проверка source identity пакета A — 05.11.2026

`graphify_extract.source_bound_extract` задаёт snapshot root; финальный
`graphify_integrity.checked_resolvers` вызывает `graphify_identity.protect`
до завершающей нормализации upstream. Это внутренняя связь существующего
узла Graphify, не новый межрепозиторный edge. Подтверждение: точные imports
и вызовы этих трёх файлов; `scripts/tests/graphify/test_identity.py` проверяет
collision, attribution и fatal ambiguity. Реальный Office ensure:
`.reports/graphify-parity/office-identity-after.log`. Статус PARTIAL не является
доказательством семантической полноты; независимая приёмка A ещё не выполнена.
