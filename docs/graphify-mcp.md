# Graphify: локальные графы, freshness hook и MCP

## Назначение

С27.10.2026 Graphify — основной source intelligence charts-control-plane.
Он заменяет обязательный SocratiCode/Docker/Ollama gate, но не product oracle,
runtime evidence и курируемую codemap. Основной маршрут агента —
[Graphify-first](../agents/slider-diagram-autotests/graphify-first.md).

Штатный Graphify строит локальный AST-граф без embeddings/векторной базы.
Control-plane дополняет его структурным Markdown-графом и локальным proxy
проверки свежести. Установка/GUI Diagram в эту инфраструктурную задачу не входят.

## Отказ Graphify не блокирует исполнителя

В проектном `opencode.json` для `mcp.servers.graphify` явно задан
`protocol: "legacy"`. На macOS 04.12.2026 автоматическое согласование протокола
OpenCode завершалось ошибкой `initialize handshake is not accepted`, хотя тот
же launcher отвечал на классический MCP `initialize`. Режим `legacy` устраняет
этот сбой без изменения backend, графов и глобальных настроек клиента.
Проверка подключения — `opencode mcp list`; проверка реального запроса —
`node scripts/graphify-query.mjs graph_stats slider-charts-control-plane`.
После изменения конфига проверить статус MCP; если открытый клиент сохранил
старое подключение, выполнить `/reload`.

Общий `pre-task`/`post-task` hook выводит `WARN graphify-ready:
FALLBACK_REQUIRED`, если граф не подтверждён после одной штатной попытки
`--ensure`. Такой WARN не блокирует новое сообщение OpenCode. Исполнитель
читает актуальный `PROJECT_STATUS.md`, сохраняет причину отказа, затем
продолжает scoped search/read исходников. Это не PASS полноты контекста:
`BLOCKED_CONTEXT_GATE` остаётся допустимым, если и fallback не дал доказательств.

MCP по-прежнему отклоняет неподтверждённый граф; подделывать CURRENT/READY или
обходить source-bound checks нельзя. Ошибки обязательного контекста, секретные
файлы, запрещённые пути и некорректный конфиг остаются FAIL и блокируют работу.
При настоящем FAIL OpenCode plugin продолжает отклонять prompt.

После Git-обновления pin зависимости локальная `.venv` сама не обновляется.
Если версии расходятся, установить `requirements-tools.txt` проектным Python.
На Windows перед установкой штатно отключить только Graphify MCP этого
проекта, затем подключить обратно: работающий `graphify-mcp.exe` удерживает
файл и вызывает `WinError 32` у pip. Не останавливать весь сервис OpenCode,
чужие процессы или MCP других проектов. После прерванной установки проверить
`pip check`, версию через `importlib.metadata.version('graphifyy')` и реальный
`--ensure`; наличие новой metadata само по себе не доказывает завершение pip.
Исторический патч 0.9.94 к версии 0.9.102 не применять.

Регрессии: `node --test scripts/tests/codex-hooks/graphify-fallback.test.js`.
Проверяется настоящий hook и CLI в изолированном Git fixture: отказ Graphify
не даёт ложный READY и не маскирует секреты/отсутствие обязательного контекста.

## Source bindings (пакет C, доставлен)

`scripts/graphify_bindings.py` вызывается из `checked_resolvers` после upstream
resolvers и до source identity/publication. Recipe включает hash модуля;
установленный Graphify не изменяется. Проверка настоящего extractor:

```text
.venv/bin/python -m unittest discover -s scripts/tests/graphify -p test_bindings.py
```

На Windows использовать `.venv/Scripts/python.exe`. Выполнение Windows/Linux
этой командой отдельно не подтверждено.

Границы доказательства: локальный constructor, lexical alias либо однозначный
TS/Python import alias; единственный метод и одиночное наследование с приоритетом
override. C# namespace учитывается, overload/dynamic parameter не выбирает
произвольный subtype. Python параметр закрывает одноимённый внешний callable.
Доказанный literal object handler даёт `calls/EXTRACTED`; неизвестный subscript
даёт только `possible_calls/INFERRED`. Mutation/escape снимает доказательство.
Returned callable ограничен sync zero-argument factory с единственным прямым
literal object return и `const` destructuring; произвольный dataflow не вычисляется.
Proof разделён на summary, тождество lexical factory binding и alias/callsite.
Локальная function declaration (в том числе hoisted), параметр или неизвестная
запись закрывает внешний binding; module import не освобождается от проверки
переназначений. Это не удаляет законный вызов самой локальной фабрики.

Не поддерживаются: произвольные/async/generator factories, параметры фабрики,
непрямой или множественный return, rest/default/computed destructuring,
межпроцедурные мутации и escape analysis, namespace/star imports как constructor
proof, multiple inheritance/MRO, выбор overload по типам и runtime dispatch.
Mutation-проверки консервативны и не вычисляют достижимость ветвей или порядок
исполнения между функциями. Такие случаи не получают новый EXTRACTED proof.

Svelte script blocks разбираются отдельно с исходными byte/line offsets;
markup/event reference не считается исполненным вызовом. Ошибки script AST
записываются как parser gaps и не маскируются статусом COMPLETE.
Coarse rescue import records получают `source_byte`, `source_location` и
`producers` только при точном совпадении количества с source declarations.
Разные imports одного модуля сохраняются: дедупликации по паре source/target нет.
Несопоставимые occurrences остаются без выдуманных координат.

Все эти рёбра — статические source evidence, не доказательство COM, UI events,
runtime dispatch или пользовательского product contract. Отсутствие binding
не означает отсутствие зависимости. Review C и полная parity — отдельные gates.
Rollback требует согласованно вернуть integrity, bindings и recipe runner,
затем штатно перестроить граф; старый receipt не переименовывать в новый.

## Cross-repo overlay (пакет E, ожидает review)

`scripts/graphify-overlay.mjs` вычисляет единственный доказанный cross-repo
контракт из замороженного `E-contract.frozen.json` (ignored, SHA в checkpoint)
и двух registry-графов:

```text
node scripts/graphify-overlay.mjs .reports/graphify-parity/E-contract.frozen.json \
  .reports/graphify/workspace/registry.json .reports/graphify-parity/E/overlay.json
```

Контракт E-a — статическая literal protocol surface WebView2-моста:
core `officeMediator.ts` (postMessage / addEventListener message) ↔
Office `WebCommunicationService.cs` (WebMessageReceived / PostWebMessageAsJson).
Это не runtime IPC/COM/host lifecycle доказательство.

Fail-closed: reject при dirty source любой стороны, freshness != CURRENT,
несовответствии source SHA/fingerprint/graph hash registry или заморозке,
отсутствии anchor-узла, дрейфе строки/файла или несовпадении literal surface;
каждый reject — с явной причиной, overlay.json не пишется. Графы только
читаются; overlay — отдельный детерминированный byte-stable артефакт
(schema_version 1). Proof разделён на этапы: стороны → anchors/literal →
сборка артефакта (CC ≤ 12). Литеральные тесты — `scripts/tests/graphify/overlay.test.mjs`.
Запуск Windows/Linux отдельно не подтверждён (NOT_RUN).

Lifecycle: overlay нигде не устанавливается и вычисляется по требованию;
повторный запуск на неизменных входах побайтово идентичен (проверено cmp на
реальных графах). Инвалидация не требует отдельного кода: любое изменение
исходников/recipe пере-собирает граф, live hash расходится с заморозкой и
CLI reject'ит до ручного обновления контракта. Пути передаются аргументами —
глобальных путей нет; вызов с относительными путями из cwd проекта даёт тот
же артефакт (тест). Миграция схемы: новая версия формата контракта требует
новой `schema_version` и rejects старые формы; reject также при отсутствующей
или неподдерживаемой версии схемы контракта. Потребители overlay обязаны
проверять `schema_version` вывода.

## Контекстные профили и retrieval (пакет D)

Профильная фильтрация запроса: префикс `search:profile:<authored|test|bundled|mirror|all>`
перед поисковыми терминами (`search:profile:test helper`). Профиль берётся из
аннотации `context_profile` (см. выше). `profile:all` отключает фильтр; неизвестный
профиль даёт `NO_MATCH` с перечнем допустимых. Границы: фильтр действует на выбор
кандидатов/seeds; соседи traversal при `depth>0` могут пересекать профили.
Continuation (`cursor:`) сохраняет scope исходного запроса, включая профиль.
Форма префикса внутри `search:` отличается от отдельного `profile:`-маршрута
эталона web CP — расхождение задокументировано в отчёте ревью D.
Проверка одним процессом на реальном графе: interleaved cursors не смешивают
snapshots, все записи scoped-страниц принадлежат профилю (`.reports/graphify-parity/D4/`).

### Профили (D1)

`context_profile` — аннотация узла после сборки графа, не отдельный проход
extraction: `canonical_id → mirror`, пути `src/packages|vendor|dist|build|
node_modules → bundled`, `tests|__tests__|[._]test[._]|[._]spec[._] → test`,
иначе `authored`. Правила детерминированы, identity/учёт входов не меняются.
Повреждённый узел валит refresh ошибкой `GRAPHIFY_PROFILE_ERROR` с записью
в health — молчаливого дефолта нет. Учёт состава хранится в
`graph.graph.context_profiles` (counts + mirror_criterion). В текущих графах
`canonical_id` отсутствует, поэтому `mirror_criterion: canonical_id:absent`:
mirror = N/A, фиктивные mirror-узлы не создаются. Отчёт по четырём реальным
графам — `.reports/graphify-parity/D1/accounting.json`.

### Retrieval (D2)

Концептуальный поиск — явный префикс `search:`. Такой вопрос обрабатывает
детерминированный rank (`scripts/graphify_search.py`): camelCase/underscore-токенизация, удаление
только служебных STOPWORDS, расширение RU-терминов через GLOSSARY без моделей
и embeddings. Узел-кандидат обязан покрыть ВСЕ term-группы вопроса
(identity=id+label весит 4, body=description/attributes.text — 1, путь
source_file даёт бонус). Неполное покрытие — отказ `NO_MATCH`, а не частичный
common-word hit. Свободный текст БЕЗ префикса не подменяется и остаётся
upstream-маршрутом, как до пакета D. Symbol-маршрут (`path::symbol`, слово)
остаётся точным: ASCII-идентификаторы идут в exact-поиск, кириллица — нет;
C#-label `.Handle()` сравнивается без ведущих точек; несколько одинаковых
label дают `AMBIGUOUS`. Glossary-пары доказаны фактической терминологией
графов: alias/shadow/handler/constructor/rebound — fixtures пакета C и
Bindings-раздел выше; click/point/mouse/update/controls/step —
`slider-charts-core` SheetSelection и `slider-charts-ms-office` TutorialForm;
node/section/document/markdown — documentGraph; snapshot/fingerprint/graph —
`graphify-workspace.mjs` и настоящий runbook. Отрицательные контроли
(glossary не подставляет нерелевантный узел, no-hit отказ, AMBIGUOUS
сохраняется, plain free-text не перехватывается) обязаны присутствовать в
`test_retrieval.py`, не только в тексте.
Rank не является semantic recall: морфология вне перечисленных форм,
синонимы без пары и вопросы про поведение runtime остаются NO_MATCH.
Сценарные мульти-концептные вопросы (вопрос описывает ситуацию, а не узел)
могут не иметь ни одного узла, покрывающего все группы, — это граница
полного покрытия, а не ложный отказ; такие вопросы не переводятся в hit
ослаблением фильтра.

## MCP: ограниченный контекст (пакет B)

Штатный proxy запускает локальный Python `scripts/graphify_mcp.py` версии
Graphify 0.9.102. `graphify_context.py` формирует страницы без изменений
extraction/resolvers и без правок установленного пакета. Явный
`GRAPHIFY_MCP_EXECUTABLE` или `mcp_executable` сохраняет прежний backend override:
контракт B для произвольного внешнего backend не гарантируется. Override
`GRAPHIFY_PYTHON` выбирает Python; проверка закреплённой версии остаётся обязательной.

`query_graph` принимает существующие аргументы. Точный ID, одиночный symbol и
`repo-relative-path::symbol` разрешаются без fuzzy fallback. Ответы `NO_MATCH`
и `AMBIGUOUS` не являются найденными source anchors. Для обычной фразы используется
прежний upstream ranking, без обещания улучшенного поиска (это отдельный пакет).

Успех — JSON schema 1: `snapshot`, `graph_hash` (байты graph.json),
`indexed_source_sha`, `extraction_status`, `project_path`, `seeds`, `traversal`,
`records`, `counts`, `offset`, `truncated`, `next_question`. Counts относятся
только к выбранному подграфу. Дуги сохраняют исходное направление и attributes
в `evidence`, включая source location/confidence при их наличии; отсутствующие
source evidence не выдумываются. Встречные, параллельные и одинаковые исходные
дуги — отдельные записи с разными `record_index`.

Весь text ограничен оценкой **3 × token_budget символов Unicode**, включая JSON
metadata, но не внешнюю JSON-RPC/MCP оболочку. Это не provider-tokenizer лимит.
Запись не режется; первая страница содержит seed и дугу, если дуги есть, иначе
возвращается `BUDGET_TOO_SMALL`. При совсем маленьком бюджете даже diagnostic
JSON не помещается: возвращается префикс diagnostic status, при нуле — пустая
строка. Это не успешная страница и cursor в ней отсутствует.

Для продолжения передать `next_question` как новый `question` в **том же MCP
процессе**, с тем же `project_path`. Последние восемь query snapshots хранятся
локально в процессе. Cursor недействителен после перезапуска, вытеснения, смены
пути или байтов графа: `INVALID_CURSOR`, `EVICTED_CURSOR`, `STALE_CURSOR`.
Для диагностики вытеснения хранятся последние 256 cursor tombstones; более старый
cursor считается неизвестным. `STALE_GRAPH` не позволяет загрузке старого графа
приписать hash новых байтов файла, `GRAPH_CHANGED_DURING_READ` прерывает загрузку
при обнаруженном изменении файла во время чтения.
Повтор cursor в неизменном snapshot возвращает ту же страницу. `shown` — текущая
страница, `remaining` — ещё не показанные записи после неё; `total` — весь
выбранный подграф. Одноразовый CLI `graphify-query.mjs` завершает процесс после
ответа и не предназначен для продолжений между отдельными запусками.

Проверки без GUI:

```text
.venv/bin/python -m unittest discover -s scripts/tests/graphify -p 'test_*.py'
node --test scripts/tests/graphify/*.test.mjs
```

На Windows использовать `.venv/Scripts/python.exe`; Mac PASS не означает Windows
PASS. Rollback B: вернуть согласованную версию proxy и двух project adapters;
диски графов и schema 2 registry из A не мигрируют, старые cursors не переносить.

## Репозитории, пути и границы записи

Декларация — `configs/mcp/graphify.json`; локальные абсолютные paths — только
ignored `configs/mcp/graphify.local.json`. Не копируйте его между Windows/Mac.
Поддерживаемые ключи overrides:

- `workspace_root` — корень соседних source/test репозиториев;
- `executable` — локальный CLI Graphify;
- `mcp_executable` — локальный backend Graphify MCP;
- `source_roots` — явные roots выбранных репозиториев, если используются отдельные worktree.

Без override корень соседних репозиториев определяется через Git common-dir
основного checkout. Текущий control-plane берётся из текущего checkout/worktree,
а не из имени родительского каталога `.codex/worktrees/...`. Проверяйте итоговые
`source_root` в registry: совпадение имён не доказывает совпадение checkout.

| Граф | Источники | Допустимая запись |
| --- | --- | --- |
| `slider-charts-control-plane` | Текущий control-plane, включая `qa-agent-methodology` | Код/документы по задаче, граф и кэш |
| `charts-autotests` | Репозиторий фреймворка | По задаче автотестов; граф и кэш всё равно в control-plane |
| `slider-charts-core` | TypeScript/Svelte source feed | Только чтение источников |
| `slider-charts-ms-office` | C#/VSTO source feed | Только чтение источников |
| `slider-charts-office-js` | Надстройка Office.js | Только чтение источников |
| `slider-charts-server` | Сервер и обмен с клиентами | Только чтение источников |
| `slider-charts-installers` | Сборка и установка пакетов | Только чтение источников |

На Windows, Linux и macOS [подготовьте все пять продуктовых графов](../README.md#продуктовые-исходники).
При исследовании задачи запрашивайте только графы функции и её зависимостей.

Все графы/AST-cache/registry хранятся в ignored
`.reports/graphify/workspace/<репозиторий>/` текущего control-plane.
В product repos не создаются ни `.reports`, ни кэш. Центральное хранение локально
для одного ПК, а не единый облачный или cross-repository граф. Разные ветки и
worktree должны иметь однозначную привязку source root/SHA.

## Symlink и freshness

Снимок учитывает HEAD и пути/содержимое Git-visible tracked/untracked файлов;
ignored evidence/cache не должны участвовать. Внутренний symlink учитывается
как link text вместе с целевым Git-visible файлом. Alias не парсится повторно.
Ссылка за пределы checkout не разыменовывается и блокирует недоказанный scope;
не обходите запрет копированием постороннего каталога в индекс.

Граф строится по одному источнику и публикуется вместе с receipt после сверки
снимков до/после. Locks защищают конкурентную пересборку и обновление registry.
Fingerprint не является атомарным snapshot файловой системы или гарантией
полного call graph. Изменения во время сборки должны приводить к отказу, а не
к фиктивному READY. Version/recipe и исключения также относятся к основанию графа.

## Команды и автоматический маршрут

Из корня control-plane:

```text
node scripts/graphify-workspace.mjs --check slider-charts-control-plane
node scripts/graphify-workspace.mjs --ensure charts-autotests
node scripts/graphify-workspace.mjs --refresh slider-charts-core
node scripts/run-graphify-mcp.mjs --configure
node scripts/graphify-query.mjs graph_stats charts-autotests
node scripts/graphify-query.mjs query_graph charts-autotests '{"question":"runSubprocess","depth":1,"token_budget":1500}'
```

`--check` только проверяет, `--refresh` явно перестраивает выбранный граф,
`--ensure` выполняет check → при необходимости один refresh → recheck.
Перед запросами в другой repo нужен именно его `project_path` из registry,
не `source_root` и не случайный default-граф.

Hook `pre-task`/`post-task` вызывает `scripts/graphify-freshness-hook.mjs`
для default control-plane. MCP launcher запускает локальный freshness proxy;
перед backend startup проверяется default-граф, перед source tool-call —
граф выбранного repo. Проверка/обновление выполняется в отдельном процессе,
а не в event loop асинхронного продуктового регресса. При неуспехе MCP возвращает
`isError`/`FALLBACK_REQUIRED`, backend со stale-графом не вызывается.

`--configure` настраивает локальное проектное MCP-подключение. После настройки
переподключите клиент штатно: уже запущенные MCP не меняют executable и env от
редактирования конфига. Codex/OpenCode должны использовать один launcher;
наличие файла конфигурации не заменяет initialize/tools-list/реальный query.
Конфигуратор пишет только ignored `.codex/config.toml` и `.codex/hooks.json`
текущего control-plane; пользовательский `~/.codex/config.toml` не меняется.
В уже открытой сессии без Graphify tools используйте `graphify-query.mjs`:
он выполняет initialize → tools/list → настоящий read-only tools/call через тот
же freshness proxy, а не читает JSON-граф вместо MCP. Repo определяет
`project_path`; подмена этого поля через JSON запрещена. Вывод содержит receipt.
В PowerShell JSON передаётся строкой в одинарных кавычках, как в примере выше.
Если sandbox не имеет прав на source/cache либо Git сообщает dubious ownership,
повторите эту адресную команду с разрешённым повышенным доступом. Не добавляйте
глобальный `safe.directory=*` и не отключайте freshness. Недоступный runtime
остаётся явным отказом, а не обещанием безусловной доступности.
Upstream `graphify install` здесь не нужен. Не используйте системный pip;
локальный Python runtime/версия фиксируются зависимостями инструментов проекта.

## Проверки

```text
node --test scripts/tests/graphify/*.test.mjs
node scripts/tests/smoke-graphify-workspace-mcp.mjs
```

Unit/contract проверяет paths, symlink scope, fingerprint и ошибки freshness.
MCP smoke должен подтвердить реальные tools и маршрутизацию всех семи
построенных графов; один PASS control-plane не принимает весь workspace.
Для TS/Svelte/C# нужны известные source/test узлы и подтверждённые связи.
Результат запуска, время, ограничения и реально проверенные платформы
фиксируются в PROJECT_STATUS; эти команды сами по себе не означают PASS.

## Отказы и восстановление

При stale/missing выполните адресный `--ensure`; не обновляйте весь workspace
из-за отсутствия одного символа. При ошибке проверьте `build.log`, source root,
версию runtime, exclusions и receipt. Сохраните typed fallback до чтения source.

### Bounded refresh и owned cleanup

Прямой `--ensure` имеет внутренний wall-clock deadline: по умолчанию 180 секунд.
Для детерминированных fixtures его можно уменьшить через
`GRAPHIFY_REFRESH_TIMEOUT_MS`; это не настройка производительности extractor.
Cleanup grace по умолчанию 2 секунды (`GRAPHIFY_CLEANUP_GRACE_MS`). Hook передаёт
тот же deadline внутрь CLI, а внешний supervisor имеет дополнительно grace и
5 секунд на startup/scheduler: он остаётся аварийной границей, а не штатным
владельцем cleanup.

Deadline проверяется на границах синхронных Git/filesystem/JSON фаз; таймер
не прерывает зависший синхронный вызов ОС внутри Node. Version probe и extractor
являются действительно прерываемыми owned children. Жёсткая preemption любого
синхронного шага этим механизмом не заявляется.

Во время extraction lock принадлежит живому Node coordinator. Extractor
запускается как собственное process tree: Windows дожидается адресного
`taskkill /PID <owned-root> /T /F`, POSIX посылает TERM собственной detached
process group, после grace — KILL, затем дожидается close. Процессы по имени и
чужие PID не завершаются. После подтверждённой остановки coordinator выходит
через `finally` и снимает только lock с теми же owner bytes. Внешний hard kill
самого coordinator не может гарантировать исполнение `finally`; такой предел
не скрывается обещанием cleanup.

Ошибки `spawn` у worker и Windows killer обрабатываются с момента создания
`ChildProcess` и возвращаются как typed rejection, а не как unhandled event.
Синхронное исключение consumer в `onStdout`/`onStderr` также не выходит из
EventEmitter: supervisor прекращает дальнейшие callback-вызовы, управляемо
останавливает своё дерево и возвращает
`GRAPHIFY_CONSUMER_CALLBACK_FAILED`. Нормальный поток байтов и накопление
последнего MiB stdout/stderr сохраняются.
Если process tree не подтверждён как не запущенный или остановленный,
`worker_state` становится `unknown`, cleanup — `OWN_PROCESS_TREE_UNVERIFIED`,
а lock сохраняется для ручной диагностики. Только `NOT_STARTED` или
подтверждённый `close` разрешают `worker_state=none` и штатный release.

На Windows один `cleanupGraceMs` ограничивает весь lifecycle `taskkill`: его
`spawn`, `close` и последующее подтверждение `close` owned root. Если killer не
завершился до общего deadline, supervisor вызывает `kill` только для созданного
им killer, делает `unref` без рекурсивного запуска ещё одного supervisor и
немедленно возвращает `GRAPHIFY_CLEANUP_FAILED` /
`OWN_PROCESS_TREE_UNVERIFIED`. Owned child и lock при этом не объявляются
очищенными без доказательства.

Timeout даёт `FALLBACK_REQUIRED`, `attempt_status=refresh-failed`, стабильный
`reason_code=GRAPHIFY_REFRESH_TIMEOUT`, фазу, cleanup и состояние lock.
Последняя попытка атомарно записывается в
`.reports/graphify/workspace/<repo>/last-attempt.json`. Ошибка extraction,
валидации или timeout не заменяет прежнюю READY-запись registry и не меняет
байты прошлого valid graph/health. Для изменившихся source прежний graph
обозначается `PRESERVED_NOT_CURRENT`, а не CURRENT. MCP возвращает typed
`isError/FALLBACK_REQUIRED` и не пересылает source request stale backend.

### Fail-closed lock без автоматического recovery

Любой существующий lock сохраняется неизменным и даёт bounded typed
`GRAPHIFY_LOCKED`; waiter не останавливает owner. Автоматического recovery по
возрасту, PID, process-start identity или `worker_state=none` нет. Обычный
read-check-rename не является файловым CAS: между проверкой и rename новый
живой owner может занять тот же path, после чего recovery вытеснит уже его.

Поэтому active, dead, foreign, legacy, unparsable и любой недоказанный lock
обрабатываются одинаково fail-closed. После внешнего crash нужна ручная проверка
coordinator и descendants, затем адресное удаление оператором вне автоматического
acquire path. Это ложный отказ только конкретного repository graph, а не общий
repo/task mutex; независимые lock paths продолжают работать.

Одновременные `--ensure` используют lock конкретного графа, а не общий task/repo
lock, и повторно проверяют freshness под lock. Поэтому первый writer выполняет
единственную extraction, второй переиспользует receipt либо bounded получает
`GRAPHIFY_LOCKED`; lock другого repository не блокирует этот путь. Явный
`--refresh` сохраняет смысл принудительной пересборки.

Windows lifecycle fixtures подтверждены 06.11.2026. POSIX-ветка реализует
TERM→KILL process-group semantics, но Mac runtime этого correctness-блока —
`NOT_RUN`; Windows PASS на неё не переносится.

Для `graph.json not found` сверяйте `project_path` с registry и конфиг MCP.
После изменения launcher/env переподключайте старый процесс, не создавайте
копию графа под неверным путём. Структурный parse success не равен полноте
связей; сомнительные узлы/рёбра уточняйте по исходникам и runtime.

## Локальная установка

### Пакет A: доверие к сборке и публикации

`graphify-workspace.mjs` запускает проектный `scripts/graphify_extract.py`,
который использует API закреплённого Graphify. `graphify_integrity.py` проверяет
parser/resolver ошибки и локальное владение JS/TS callable;
`graphify_inputs.py` учитывает каждый Git-visible путь с причиной результата.
Это не полный dataflow-анализ, не межрепозиторный граф и не семантическая
полнота. Svelte не имеет отдельной дополнительной проверки syntax recovery.

Receipt registry schema 2 отделяет `freshness_status=CURRENT` от
`extraction_status=COMPLETE|PARTIAL`. READY означает валидный свежий граф,
но PARTIAL сохраняет parser recovery, ограничения размера JSON, входы без
узлов и внешние AST-ссылки. Health хранит полный input accounting и до 200
внешних ссылок с общим числом. Только AST import-reference, вызов такого
импортированного external target и явно помеченный upstream unresolved re-export
допускаются без target node; прочие
невалидные endpoints приводят к отказу. Ошибка extractor/resolver, отсутствие
graph/health, повреждённый health или невалидный итоговый граф блокируют
публикацию. Валидация выполняется до замены прежнего графа.
Одинаковые raw node records объединяются с записью количества в health;
различающиеся только label записи одной source identity сохраняют aliases.
Конфликт ID с разными source paths не исправляется произвольным слиянием:
это `CONFLICTING_NODE_ID`, не основание объявить граф READY.
До финальной lossy-нормализации upstream `graphify_identity.py` защищает
ещё различимые entities: repo-relative source path и source location входят
в SHA-256 суффикс `__src_`. Provenance сохраняет producer files и исходный
projected ID. Перенос endpoint требует однозначного raw entity и доказательства
через per-file record, точный raw path ID либо явный `target_file`.
Уже неоднозначный raw ID или недоказуемое ребро — fatal, без выбора первого
файла и без частичной мутации. `pipeline_status=FAILED` и `integrity_failures`
блокируют READY независимо от `extraction_status=PARTIAL`.
Identity schema 1 меняет затронутые node IDs; внешние сохранённые ID нужно
получить заново после пересборки. Хэш identity adapter входит в recipe,
поэтому прежний cache/receipt не принимается без scoped `--ensure`.

Кэш: `.build/<recipe-sha256>/<source-fingerprint>/`. Recipe включает версию,
excludes и хэши проектных adapters/runner/path resolver/Python runtime. Warm refresh повторно
использует AST cache только при том же recipe и fingerprint. Changed-file
создаёт отдельную сборку, а не обещает дешёвый incremental across snapshots.
Старые receipts проходят одну scoped пересборку через `--ensure`.
Явный `GRAPHIFY_EXECUTABLE` — отдельный custom extractor: он должен создавать
graph и успешный health по `GRAPHIFY_EXTRACTION_HEALTH`; это не прежний
непроверяемый произвольный CLI override. `GRAPHIFY_PYTHON` выбирает Python
для проектного bootstrap; версия пакета проверяется перед extraction.

Проверки из корня (только fixtures, без GUI):

```text
node --test scripts/tests/graphify/*.test.mjs
.venv/bin/python -m unittest discover -s scripts/tests/graphify -p 'test_*.py'
```

На Windows для второй команды: `.venv/Scripts/python.exe`.
POSIX executable fault fixtures имеют явный Windows NOT_RUN; переносимые
проверки не заменяют Windows qualification.

Rollback выполнять только после решения о возврате согласованного набора
runner/adapters/config/requirements: установить прежний pin в своей `.venv`,
затем пересобрать выбранный граф штатным `--ensure`. Не смешивать registry
schema 2 / health schema 1 с прежним runner и не копировать опубликованные графы между ПК.
Старый граф при неудачной попытке сохраняется как файл, но BLOCKED receipt
не позволяет выдавать его за CURRENT. Эта документация не разрешает commit,
push, изменение глобального MCP или установку продукта.

### Проверка SQL-зависимости на Mac 09.11.2026

В проектной `.venv` установлен `tree-sitter-sql==0.3.11` через requirements;
`pip check` завершился без нарушенных зависимостей. Штатный
`node scripts/graphify-workspace.mjs --ensure slider-charts-control-plane`
вернул READY/CURRENT: 5847 узлов, extraction PARTIAL, fatal errors отсутствуют.
Отдельный прямой вызов SQL-парсера вернул `has_error=true`: это не проверка
pipeline и не основание объявлять полную поддержку грамматики SQL.

MCP переподключён в существующем OpenCode через `opencode api` с project location:

```text
opencode api experimental.mcp.connect --param server=graphify --param 'location[directory]=<корень текущего checkout>'
```

`mcp.list` подтвердил connected; реальные `graph_stats`, `get_node` и
`query_graph(question="charts-qa.js", depth=1, token_budget=1500)` ответили.
Последний запрос вернул OK, но был усечён бюджетом: это подтверждение работы
transport/query, а не полноты графа. Запросы `Graphify` и `graphify_extract`
вернули NO_MATCH.

Дополнительный регресс `node --test scripts/tests/graphify/*.test.mjs`:
47 PASS, 11 FAIL, 2 SKIP. В fixtures profiles/publication обнаружены отсутствие
`scripts/graphify/owned-process.mjs` и последующие ENOENT для build.log.
Регресс не объявляется PASS; исправление fixtures не входило в эту задачу.
Локальные логи сохранены в ignored `.reports/graphify/sql-dependency-tests.log`,
состояние MCP — в `.reports/graphify/mcp-after-reconnect.local.json`.
Глобальные конфигурации, provider/model и продуктовые исходники не менялись.

Закреплено `graphifyy[mcp,sql]==0.9.102` в requirements-tools.txt. Extra `sql`
устанавливает `tree-sitter-sql`, необходимый для `scripts/slider-context/schema.sql`.
Без него extraction-health фиксирует fatal parser error, а MCP не запускается
из-за неуспешного refresh. Создайте отдельную
проектную .venv существующим доверенным Python, затем установите зависимости
через `.venv/bin/python -m pip install -r requirements-tools.txt` (Windows:
`.venv/Scripts/python.exe`). Не переносите .venv между путями: shebang содержит
исходный абсолютный путь. Для временного worktree можно указать executable и
mcp_executable стабильной .venv основного checkout в ignored local config.
`--configure` сохраняет остальные MCP-секции и UserPromptSubmit hooks, добавляет
freshness-hook. Глобальный config не меняет.

### Windows 09.11.2026: пин SQL-грамматики

Закреплены `graphifyy[mcp,sql]==0.9.102` и явный `tree-sitter-sql==0.3.11`: extra `sql` задаёт только имя пакета без версии, поэтому явный pin сохраняет воспроизводимость между ПК. Windows bootstrap проверен на cp310-abi3 wheel с Python 3.12, установленная версия совпадает с пином. После установки обязательны `pip check` и реальный SQL extraction owner test, а не только import.

### Исторический патч 0.9.94 для case-sensitive каталогов Windows

На NTFS-каталоге с включённым атрибутом case-sensitivity (его создаёт git при
`core.ignoreCase=false`, см. `.git/config`) штатный graphify 0.9.94 не работает:
`cache._normalize_path` приводит путь к нижнему регистру (`os.path.normcase`) и
приводит этим путём и к файловой системе, поэтому `file_hash` не находит файлы
с заглавной буквой в имени (`K-*.json`, `Invoke-CodexHook.ps1`). Итог:
`refresh-failed` → `graph.json` отсутствует → чек `graphify-ready` даёт FAIL →
pre-task hook бросает ошибку → запрос промта в OpenCode возвращает HTTP 500.

Для прежней 0.9.94 использовался локальный патч (не применять автоматически к 0.9.102):

```powershell
.venv\Scripts\python.exe scripts\graphify\apply-case-sensitive-path-patch.py
```

Исторический скрипт идемпотентен, проверяет версию и компилируемость результата, сохраняет
исходные переводы строк; `--check` сообщает состояние без изменений. Патч
живёт только в site-packages старой .venv 0.9.94. Это историческая инструкция,
не действие после установки 0.9.102: на новой версии патч не применять. Альтернатива того исследования —
снять атрибут case sensitivity с каталогов репозитория, но это меняет семантику
`core.ignoreCase=false` (Mac-совместимое поведение) и требует отдельного
решения пользователя. Upstream (Graphify-Labs/graphify 0.9.94 и master) дефект
не исправил на момент того исследования. В установленной 0.9.102 точное чтение
`graphify.cache._normalize_path` и `file_hash` подтверждает сохранение регистра
ключа и отдельный filesystem path. Новый bootstrap не меняет site-packages.
Это source evidence, не Windows runtime PASS: Windows qualification — NOT_RUN.

Проверка после патча:

```powershell
node scripts/graphify-workspace.mjs --ensure slider-charts-control-plane
node scripts/codex-hooks/run-codex-hook.js --phase pre-task
node --test scripts/tests/graphify/*.test.mjs
```

Смена исходников после сохранённого графа проверяется реальным MCP proxy на
каждом tools/call. Проверка версии CLI и SHA адаптера входят в build recipe.
Файлы активных .env/auth.json и приватных ключей исключены из snapshot.
Отмена/timeout своего refresh завершает собственную Unix process group; Windows
ветка taskkill /T требует отдельной проверки на Windows и не объявляется PASS.

## OpenCode как основной клиент

Проектный opencode.json включает тот же Graphify launcher.
Для OpenCode не запускать --configure: это конфигуратор Codex; opencode.json
и .opencode/plugins/charts-qa.js читаются клиентом при открытии проекта.
Plugin использует общий pre-task и path policy, не копирует auth/model/provider.
Маршрут: [OpenCode QA/SDET](../agents/slider-diagram-autotests/opencode-qa-sdet.md).
Неграфические команды: `node scripts/run-charts-checks.mjs --check|--typecheck|--lint|--unit`
(одна опция за вызов). CLI передаёт вывод по мере выполнения и ждёт close.
Проверки: `node --test scripts/tests/opencode/*.test.mjs`.
Конфигурация и component PASS не заменяют реальное подключение в разрешённой
сессии OpenCode; её ID выбирает пользователь. Проверяемая локальная версия2.1.4.
