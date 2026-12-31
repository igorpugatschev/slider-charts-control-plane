# План: source-aware intake, память проекта и телеметрия

Статус: черновик плана, этапы 0–10.2 зафиксированы; этапы 10.3–14 дописываются.

Основание: сравнительное исследование `slider-web-control-plane`
(Bitrix intake, трёхфазный task-state, `slider-context`, agent telemetry)
применительно к `slider-charts-control-plane` и `charts-autotests`.

## 1. Целевой результат

После завершения работ проект должен поддерживать полный воспроизводимый цикл:

```text
Bitrix intake
→ source inventory
→ materialization вложений
→ delta
→ semantic assessment
→ approval test basis
→ product testing
→ отдельный product verdict
→ post-fix/release regression
→ отдельный regression result
→ user review
→ разрешение публикации
→ Bitrix read-back
→ ретроспектива по telemetry
```

Состояние разделяется между тремя владельцами:

1. **`desktop-qa task-state v3`** — lifecycle, approvals, verdicts, публикация.
2. **`slider-context`** — версии источников, требования, oracle, evidence, snapshots и checkpoints.
3. **Agent telemetry** — минимальные наблюдения за действиями агента без содержимого задач и файлов.

---

# Этап 0. Подготовка и фиксация базовой линии

## Шаг 0.1. Синхронизировать writable-репозитории

Перед реализацией:

```bash
git fetch origin --prune
git status --short --branch
git log --oneline HEAD..origin/main
```

Для:

- `slider-charts-control-plane`;
- `charts-autotests`, если конкретный шаг затрагивает framework.

Прочитать актуальный `PROJECT_STATUS.md` после fetch. Чистое дерево обновить только fast-forward.

## Шаг 0.2. Повторить текущие проверки

```bash
node --test scripts/tests/bitrix/*.test.mjs
node --test scripts/tests/desktop-qa/*.test.mjs
node scripts/codex-hooks/run-codex-hook.js --phase pre-task
node scripts/check-portable-paths.mjs
git diff --check
```

Зафиксировать baseline:

- число PASS/FAIL;
- версию Node и SQLite;
- ОС;
- текущий SHA;
- известный macOS failure `paths.test.mjs`;
- отсутствие runtime/GUI-проверок.

## Шаг 0.3. Разобрать baseline failure Bitrix paths

Сначала написать минимальный воспроизводящий тест для различия:

```text
OUTPUT_SCOPE_BLOCKED
vs
INVALID_MANIFEST
```

Проверить:

- realpath временного каталога macOS;
- symlink normalization;
- порядок проверки scope и структуры manifest;
- ожидаемый fail-closed контракт.

Не менять ожидание теста только ради зелёного результата. Решить, какой код должен иметь приоритет:

- файл вне разрешённого scope → `OUTPUT_SCOPE_BLOCKED`;
- файл внутри scope, но с некорректным содержимым → `INVALID_MANIFEST`.

**Критерий завершения:** полный набор `scripts/tests/bitrix/*.test.mjs` проходит на macOS и не ослабляет path guard.

**Рекомендуемый commit:**

```text
bitrix: исправить классификацию недопустимого manifest
```

---

# Этап 1. Зафиксировать архитектурные контракты

## Шаг 1.1. Добавить ADR общей архитектуры

Новый файл:

```text
docs/slider-diagram-autotests/decisions/source-intake-memory-telemetry.md
```

В документе зафиксировать:

- владельца каждого состояния;
- запрет дублирования полного контекста в task-state;
- запрет сохранения содержимого в telemetry;
- разделение local stores Windows и Mac;
- правила передачи результатов через GitLab;
- lifecycle raw evidence;
- форматы scope;
- границы MCP;
- запрет автоматического запуска следующей фазы.

## Шаг 1.2. Выбрать технологию SQLite

Стек проекта — JS/TS. Сервис памяти, его клиенты и MCP-оболочка пишутся на
Node.js/TypeScript; Python в этом контуре не используется (решение
пользователя 06.11.2026: проект не переписывается на другой язык).

Нужен отдельный короткий spike, потому что в `charts-autotests` целевая версия
Node не зафиксирована (нет `engines`, `.nvmrc` и CI-матрицы), а встроенный
`node:sqlite` появился позже декларируемого в AGENTS baseline Node.js 20+ и не
является переносимым основанием для всей поддерживаемой матрицы.

Проверить на Windows и Mac:

- фактические версии Node;
- наличие `node:sqlite`, точный статус API по документации проверенной
  версии (в Node.js 24.x — release candidate) и фактический набор
  возможностей, а не только номер версии;
- возможность работы SQLite WAL;
- права `700/600` или эквивалент Windows ACL;
- поведение на локальном, сетевом и синхронизируемом диске.

Рассмотреть варианты:

1. Node.js service на встроенном `node:sqlite`;
2. Node.js service на `better-sqlite3`;
3. WASM SQLite (`sql.js` и подобные) — отвергается: хранение требует экспорта
   всей БД, WAL и конкурентная запись недоступны.

### Рекомендация

Для первого этапа предпочтителен:

```text
Node.js (TypeScript) service
+ встроенный node:sqlite
+ Node.js CLI/MCP clients
```

Причины:

- не требует native npm dependency, prebuilt-бинарников и сборочного тулчейна;
- стек остаётся JS/TS, второй язык и второй runtime не появляются;
- SQLite-сервис является инфраструктурной утилитой, а не новым тестовым слоем;
- Bitrix-reader и desktop orchestration остаются на Node.js;
- проверенные транзакционные паттерны переносятся без предметной модели
  web-проекта.

Условия реализации:

- целевая версия Node.js и npm фиксируется один раз для обеих платформ
  (кандидат — версия, на которой выполнен spike) и записывается в `engines`,
  `.nvmrc` и CI-матрицу; Mac и Windows используют один runtime, а не два
  разных стека;
- квалифицируется не номер версии, а фактический набор возможностей
  `node:sqlite`: `DatabaseSync`, `backup`, WAL (`journal_mode=wal`),
  `wal_checkpoint(PASSIVE)`, транзакции `BEGIN IMMEDIATE` и поведение при
  конкурентной записи. Статус API указывается по документации проверенной
  версии: в Node.js 24.x модуль помечен как release candidate, а не как
  стабильный, поэтому квалификация выполняется отдельно на каждой платформе;
- драйвер SQLite ровно один — встроенный `node:sqlite`. Расхождение версий
  окружения устраняется установкой утверждённого runtime, а не вторым
  драйвером и не платформенным стеком;
- `better-sqlite3` в этот план не входит; он может появиться только как
  отдельное решение с отдельной записью в ADR, если утверждённый runtime
  окажется недоступен на платформе;
- сервис обязан падать закрыто с типизированной ошибкой
  `NODE_SQLITE_UNAVAILABLE`, а не переключаться молча на другой драйвер;
- решение подтверждается smoke на обеих платформах; вердикт одной платформы
  не переносится на другую.

## Шаг 1.3. Определить форматы scope

```text
task:slider-diagram:<BITRIX_ID>
function:slider-diagram:<STABLE_KEY>
release:slider-diagram:<BUILD_OR_RELEASE>
host:slider-diagram:<PLATFORM>:<HOST>
```

Примеры:

```text
task:slider-diagram:28554
function:slider-diagram:table-conversion
release:slider-diagram:rc3
host:slider-diagram:macos:r7-presentation
```

**Критерий завершения этапа:** архитектурное решение reviewed пользователем до реализации хранилища.

**Commit:**

```text
docs: определить intake, память и telemetry Slider Diagram
```

---

# Этап 2. Manifest v2 и source-aware модель

## Шаг 2.1. Добавить модуль source model

Новые файлы:

```text
scripts/bitrix/source-model.mjs
scripts/tests/bitrix/source-model.test.mjs
docs/slider-diagram-autotests/schemas/bitrix-source-intake-v2.schema.json
```

Manifest получает:

```json
{
  "schemaVersion": 2,
  "contract": "bitrix-source-intake-v2",
  "rootTaskId": "28554",
  "inventoryStatus": "COLLECTED",
  "requirementsReadiness": "NOT_ASSESSED",
  "sources": []
}
```

Каждый source:

```json
{
  "sourceId": "bitrix:group16:task:28554:message:12345",
  "kind": "BITRIX_MESSAGE",
  "required": true,
  "provenance": {
    "taskId": "28554",
    "messageId": "12345"
  },
  "metadataSha256": "...",
  "contentSha256": "...",
  "materialization": {
    "status": "NOT_REQUESTED"
  }
}
```

## Шаг 2.2. Ввести устойчивые `sourceId`

Минимальный набор:

```text
bitrix:group16:task:<id>
bitrix:group16:task:<id>:description
bitrix:group16:task:<id>:message:<message-id>
bitrix:group16:task:<id>:attachment:<file-id>
bitrix:group16:task:<id>:message:<message-id>:attachment:<file-id>
wiki:<canonical-page-id>
figma:<file-key>
figma:<file-key>:<node-id>
external:<sha256-canonical-url>
```

Signed URL и session parameters не должны входить в ID.

## Шаг 2.3. Разделить metadata и content hashes

- `metadataSha256` — имя, размер, MIME, timestamps, relation metadata.
- `contentSha256` — фактический нормализованный текст или байты.
- отсутствие байтов не должно давать фиктивный `contentSha256`.

Нормализацию текста сделать детерминированной:

- UTF-8;
- нормализация line endings;
- без transport-only полей;
- без signed URL;
- без `collectedAt`.

## Шаг 2.4. Сохранить совместимость с v1

- `get` и `validate` продолжают читать v1.
- v1 никогда не получает semantic `READY`.
- v1 возвращает `requirementsReadiness: NOT_ASSESSED`.
- новые `fetch` создают только v2 после переключения producer.
- старые immutable manifests не переписываются.

## Шаг 2.5. Перестроить `scripts/bitrix-context.mjs`

Изменить:

```text
scripts/bitrix-context.mjs
scripts/bitrix/context.mjs
scripts/bitrix/paths.mjs
scripts/tests/bitrix/context.test.mjs
scripts/tests/bitrix/paths.test.mjs
```

CLI пока сохраняет прежние actions:

```text
fetch
login
get
validate
```

Но `fetch` формирует source-level manifest v2.

**Критерий завершения:**

- одинаковый вход даёт одинаковые source hashes;
- `collectedAt` не меняет content hash;
- сообщение и его вложение имеют разный source ID;
- v1 читается;
- v1 не получает readiness;
- v2 проходит schema и path validation.

**Commit:**

```text
bitrix: добавить source-aware manifest v2
```

---

# Этап 3. Delta между intake-снимками

## Шаг 3.1. Добавить модуль delta

Новые файлы:

```text
scripts/bitrix/delta.mjs
scripts/tests/bitrix/delta.test.mjs
```

Добавить CLI:

```bash
node scripts/bitrix-context.mjs delta <current-manifest> --previous <previous-manifest>
```

## Шаг 3.2. Определить категории delta

```text
ADDED
CHANGED
REMOVED
UNCHANGED
METADATA_ONLY
MATERIALIZATION_CHANGED
```

Правила:

- изменился `contentSha256` → `CHANGED`;
- изменился только `metadataSha256` → `METADATA_ONLY`;
- источник исчез → `REMOVED`;
- появился → `ADDED`;
- изменился статус materialization без изменения bytes → `MATERIALIZATION_CHANGED`.

## Шаг 3.3. Ввести invalidation set

Delta должен возвращать:

```json
{
  "changedSourceIds": [],
  "removedSourceIds": [],
  "staleAssessmentRefs": [],
  "requiresContextReview": true
}
```

Сам delta не интерпретирует требования. Он только вычисляет изменение источников и ссылок.

## Шаг 3.4. Защититься от неправильного previous

Проверять:

- тот же Bitrix portal;
- тот же root task;
- совместимые schema;
- существование manifest;
- разрешённый path;
- SHA самого previous manifest.

**Критерий завершения:**

- изменение одного сообщения не инвалидирует несвязанные sources;
- удаление required source всегда требует context review;
- metadata-only изменение не становится изменением требования автоматически;
- порядок sources не влияет на delta.

**Commit:**

```text
bitrix: добавить delta источников контекста
```

---

# Этап 4. Ядро `slider-context`

## Шаг 4.1. Создать локальный сервис

Предлагаемая структура:

```text
scripts/slider-context/service.mjs
scripts/slider-context/store.mjs
scripts/slider-context/schema.sql
scripts/slider-context/client.mjs
scripts/slider-context/runtime.mjs
scripts/slider-context/backup.mjs
scripts/slider-context/restore.mjs
scripts/slider-context/verify.mjs
scripts/tests/slider-context/
```

Сервис, хранилище, клиент и утилиты обслуживания реализуются на
Node.js/TypeScript. Python в этом контуре не используется ни на одном шаге:
единый стек проекта, единый runtime, единый драйвер.

## Шаг 4.2. Создать отдельное хранилище

По умолчанию:

```text
~/.local/state/slider-diagram-context/
  context.sqlite3
  access-token
  service.json
  blobs/
  spool/
```

Требования:

- loopback only;
- случайный access token;
- отсутствие token в логах;
- каталог не шире `700`;
- файлы не шире `600`, где применимо;
- symlink для home/database отклоняется;
- network/cloud filesystem — warning или block по утверждённому контракту.

## Шаг 4.3. Реализовать schema v1

Таблицы:

```text
metadata
contents
items
revisions
scopes
scope_items
sources
fetch_attempts
snapshots
snapshot_items
relations
relation_observations
stage_runs
stage_evidence
events
outbox
operations
blobs
revision_blobs
read_receipts
```

FTS использовать только для санитизированного текстового содержимого.

## Шаг 4.4. Реализовать операции

Read:

```text
read
read_part
list_context
search
get_source
diff_snapshots
get_relations
get_stage
list_stages
get_event
health
```

Write:

```text
append
link
start_refresh
finish_refresh
snapshot
link_context
start_stage
checkpoint_stage
rebase_stage
complete_stage
stop_stage
record_qa_output
```

## Шаг 4.5. Идемпотентность и concurrency

Каждая write-операция требует:

```text
operationId
sessionId
expectedRevision
```

Правила:

- точный повтор возвращает прежний receipt;
- другой payload с тем же `operationId` → conflict;
- stale `expectedRevision` → conflict;
- неизвестный revision нельзя заменять текущим автоматически.

## Шаг 4.6. Snapshots

Snapshot должен закреплять:

- scope revision;
- конкретные item revisions;
- relation observations;
- createdAt;
- store identity.

Новый snapshot создаётся только при совпадении ожидаемой scope revision.

## Шаг 4.7. Backup и recovery

Добавить:

```text
scripts/slider-context/backup.mjs
scripts/slider-context/restore.mjs
scripts/slider-context/verify.mjs
```

Проверки:

- backup при параллельном writer;
- restore в новый каталог;
- совпадение revisions/events/blobs;
- невозможность одновременного запуска clone и original;
- отсутствие секретов в архиве, кроме локального access token, который лучше не переносить и создавать заново.

**Критерий завершения:**

- 8 параллельных клиентов;
- конфликт не приводит к silent overwrite;
- restart сохраняет receipts;
- snapshot diff воспроизводим;
- backup/restore подтверждён;
- сервис не нужен для штатного запуска пользовательских автотестов.

**Commits:**

```text
context: добавить транзакционное хранилище
context: добавить snapshots и recovery
```

---

# Этап 5. Интеграция Bitrix intake с памятью

## Шаг 5.1. Добавить capture-параметры

Для `fetch`:

```bash
node scripts/bitrix-context.mjs fetch 28554 \
  --context-home ~/.local/state/slider-diagram-context \
  --scope task:slider-diagram:28554 \
  --session-id <session>
```

Все три параметра задаются вместе. Один или два параметра должны отклоняться.

## Шаг 5.2. Начинать refresh до сетевого чтения

Для каждого source:

1. `start_refresh`;
2. выполнить чтение;
3. `finish_refresh SUCCESS|NOT_MODIFIED|FAILED`;
4. сохранить typed gap;
5. получить receipt.

Ошибка сети не должна удалять прошлую успешную revision.

## Шаг 5.3. Создать collection item

Коллекция хранит:

- root task;
- source receipts;
- status;
- gaps;
- started/finished;
- snapshot ID.

Она не хранит вторую копию текста карточки.

## Шаг 5.4. Добавить context receipt в CLI

```json
{
  "storeId": "...",
  "scopeId": "task:slider-diagram:28554",
  "collectionRevisionId": 123,
  "snapshotId": "...",
  "eventId": "..."
}
```

Успешный exit code без receipt в capture-режиме должен давать `CONTEXT_RECEIPT_MISSING`.

**Критерий завершения:**

- manifest остаётся диагностическим экспортом;
- база является durable copy;
- повторный intake создаёт delta;
- failed refresh виден;
- прежняя revision не теряется;
- snapshot создаётся только после завершения collection.

**Commit:**

```text
bitrix: сохранять intake в slider-context
```

---

# Этап 6. Безопасная materialization вложений

## Шаг 6.1. Добавить CLI action

```bash
node scripts/bitrix-context.mjs materialize <manifest>
```

Новые файлы:

```text
scripts/bitrix/materialize.mjs
scripts/bitrix/media.mjs
scripts/tests/bitrix/materialize.test.mjs
```

## Шаг 6.2. Ввести typed statuses

```text
NOT_REQUESTED
DISCOVERED
MATERIALIZED
ACCESS_DENIED
AUTH_REQUIRED
NOT_FOUND
TOO_LARGE
MIME_MISMATCH
SIGNATURE_MISMATCH
UNSUPPORTED
REDIRECT_BLOCKED
PATH_BLOCKED
DOWNLOAD_FAILED
```

## Шаг 6.3. Реализовать guards

- allowlist Bitrix host;
- bounded redirects;
- HTTPS only;
- size limit до чтения и во время stream;
- MIME и magic signature;
- no execution;
- no archive extraction по умолчанию;
- safe generated filename;
- path containment после realpath;
- SHA-256 фактических байтов;
- `wx`/exclusive creation;
- права файла;
- signed URL не сохранять.

## Шаг 6.4. Связать media с сообщением

Attachment source должен содержать provenance:

```json
{
  "taskId": "28554",
  "messageId": "12345",
  "attachmentId": "67890"
}
```

Task-level и message-level attachments не смешиваются.

## Шаг 6.5. Отделить download от review

```text
MATERIALIZED != READ
```

Для изображений нужен отдельный inspection receipt. Для видео:

- duration;
- просмотренные интервалы;
- начало/середина/конец;
- короткий repro — целиком;
- thumbnail не считается review.

**Критерий завершения:**

- скачанный файл не делает semantic readiness READY;
- access denied даёт `INCOMPLETE`;
- MIME spoof блокируется;
- changed bytes меняют content hash;
- повтор не создаёт дубли blob.

**Commit:**

```text
bitrix: добавить безопасную materialization вложений
```

---

# Этап 7. Адаптеры Wiki, Figma и внешних источников

## Шаг 7.1. Ввести общий adapter interface

```text
discover(source)
materialize(source)
inspect(source)
refresh(source)
```

Каталог:

```text
scripts/bitrix/adapters/wiki.mjs
scripts/bitrix/adapters/figma.mjs
scripts/bitrix/adapters/external-url.mjs
scripts/tests/bitrix/adapters/
```

## Шаг 7.2. Wiki

Сохранять:

- canonical page ID;
- title;
- body hash;
- revision/version, если доступна;
- provenance исходной Bitrix-ссылки;
- typed access gaps.

## Шаг 7.3. Figma

Идентичность:

```text
figma:<fileKey>
figma:<fileKey>:<nodeId>
```

Не переиспользовать cache только по `nodeId`.

Разделять:

- metadata read;
- selected node read;
- full design coverage;
- exported image;
- semantic inspection.

## Шаг 7.4. Другие URL

По умолчанию:

- inventory only;
- no arbitrary download;
- отдельное allowlist-решение;
- unknown external source может оставаться `OPTIONAL` только после явного scope decision.

**Критерий завершения:** недоступный required Wiki/Figma источник блокирует readiness, но не уничтожает уже собранный Bitrix-контекст.

**Commit:**

```text
bitrix: добавить adapters внешних источников
```

---

# Этап 8. Semantic assessment и readiness gate

## Шаг 8.1. Добавить assessment schema

Новые файлы:

```text
scripts/bitrix/assessment.mjs
scripts/bitrix/readiness.mjs
scripts/tests/bitrix/readiness.test.mjs
docs/slider-diagram-autotests/schemas/context-assessment-v1.schema.json
```

Формат:

```json
{
  "schemaVersion": 1,
  "manifestSha256": "...",
  "sourceReviews": [],
  "requirements": [],
  "oracleDecisions": [],
  "scopeDecisions": [],
  "gaps": [],
  "contextBasisId": "..."
}
```

## Шаг 8.2. Source review

Для каждого required source:

```text
UNREVIEWED
READ
PARTIAL
BLOCKED
STALE
EXCLUDED
```

`EXCLUDED` требует:

- причину;
- approver;
- evidence;
- текущий source hash.

## Шаг 8.3. Atomic requirements

Каждое требование:

- stable ID;
- текст;
- source revision/hash;
- точный fragment reference;
- expected behavior;
- platform/host applicability;
- risk;
- open questions.

## Шаг 8.4. Oracle decisions

Статусы:

```text
CONFIRMED
EXCLUDED
UNKNOWN
CONFLICT
ORACLE_REQUIRED
```

`CONFIRMED` требует независимого основания. Текущая реализация продукта сама по себе не является нормативным oracle.

## Шаг 8.5. Рассчитать `contextBasisId`

Включить:

- task ID;
- source IDs и content hashes;
- atomic requirements;
- oracle decisions;
- scope exclusions;
- принятые knowledge references.

Не включать:

- generated timestamps;
- локальные paths;
- runtime payload SHA;
- telemetry.

## Шаг 8.6. Добавить CLI

```bash
node scripts/bitrix-context.mjs readiness <manifest> --assessment <assessment>
```

Статусы:

```text
NOT_ASSESSED
IN_REVIEW
INCOMPLETE
CONFLICT
READY
```

Детерминированный validator не должен выполнять NLP. Он проверяет уже сохранённые решения.

## Условия `READY`

- manifest v2 valid;
- все required sources прочитаны на текущем hash;
- нет stale review;
- все требования имеют provenance;
- все ожидания имеют oracle decision;
- нет `UNKNOWN`, `CONFLICT`, `ORACLE_REQUIRED`;
- exclusions обоснованы;
- `contextBasisId` совпадает;
- snapshot существует и соответствует assessment.

**Commit:**

```text
bitrix: добавить semantic readiness gate
```

---

# Этап 9. Task-state v3

## Шаг 9.1. Не расширять текущий плоский mode

`scripts/desktop-qa/validate-state.mjs` v2 хранит один `mode` и один `verdict`. Для нового процесса этого недостаточно.

Новый v3 должен содержать одновременно:

```json
{
  "schema_version": 3,
  "task_id": "28554",
  "contextReview": {},
  "productTesting": {},
  "releaseRegression": {},
  "publication": {}
}
```

## Шаг 9.2. Добавить отдельную schema

Новые файлы:

```text
docs/slider-diagram-autotests/schemas/desktop-qa-state-v3.schema.json
scripts/desktop-qa/state-v3.mjs
scripts/tests/desktop-qa/state-v3.test.mjs
```

`validate-state.mjs` остаётся CLI facade и вызывает валидатор нужной версии.

## Шаг 9.3. `contextReview`

Хранит только ссылки:

```text
storeId
scopeId
snapshotId
assessmentRevisionId
contextBasisId
readiness
testBasisApproval
```

Approval:

- explicit;
- actor;
- time;
- basis-bound;
- stale при изменении context basis.

## Шаг 9.4. `productTesting`

Содержит:

- frozen `contextBasisId`;
- `runtimeBasisId`;
- exact payload identity;
- source commits;
- loaded plugin hashes;
- tests revision;
- platform/host matrix;
- denominator;
- runs;
- cleanup;
- отдельный `PASS|FAIL|BLOCKED`.

## Шаг 9.5. `releaseRegression`

Содержит:

- ссылку на прежний product verdict;
- причину регресса;
- новый exact payload;
- context delta;
- payload delta;
- reasoned targeted scope;
- current targeted runs;
- отдельный result;
- residual full-regression gap.

Regression result не перезаписывает product verdict.

## Шаг 9.6. `publication`

Содержит:

- user review;
- publication approval;
- destination task ID;
- report hashes;
- publication receipt;
- read-back receipt;
- status.

## Шаг 9.7. Совместимость

- v1/v2 только читаются и валидируются прежними правилами;
- `retest` читается как legacy alias;
- новые task-state создаются только v3;
- автоматическая миграция verdict запрещена;
- добавить явную команду:

```bash
node scripts/desktop-qa/migrate-state.mjs <v2-state> --output <v3-draft>
```

Она создаёт draft с `MIGRATION_REVIEW_REQUIRED`.

**Критерий завершения:**

- context review не допускает runtime;
- product verdict нельзя получить без frozen context;
- platform `NOT_RUN` не становится PASS;
- regression требует предыдущий verdict и новый payload;
- публикация невозможна без user review и отдельного approval.

**Commits:**

```text
desktop-qa: добавить task-state v3
desktop-qa: добавить безопасную миграцию v2
```

---

# Этап 10. Трёхфазный workflow

## Шаг 10.1. Обновить prompt

Изменить:

```text
agents/slider-diagram-autotests/prompts/desktop-qa-task-loop.md
```

Разделить команды:

```text
context-review
product-testing
release-regression
publication-review
```

Каждая команда:

- исполняет только назначенную фазу;
- завершается checkpoint;
- не запускает следующую автоматически;
- возвращает точный resume trigger.

## Шаг 10.2. Обновить workflow checker

Изменить:

```text
scripts/desktop-qa/check-workflow.mjs
scripts/tests/desktop-qa/workflow.test.mjs
```

Проверить разрешённые переходы:

```text
CONTEXT_REVIEW
→ TEST_BASIS_APPROVED
→ PRODUCT_TESTING
→ PRODUCT_VERDICT_READY
→ RELEASE_REGRESSION
→ REGRESSION_RESULT_READY
→ USER_REVIEW
→ PUBLICATION_APPROVED
→ PUBLISHED_AND_READ_BACK
```

## Шаг 10.3. Встроить фазы в `charts-autotests`

Трёхфазная модель не должна остаться описанием в prompt. Ей нужны реальные
точки запуска в framework, иначе каждая сессия будет трактовать фазы по-своему.

### 10.3.1. Добавить модуль фаз

Новые файлы:

```text
charts-autotests/src/qa/task-phases.ts
charts-autotests/src/qa/__tests__/task-phases.test.ts
```

Модуль содержит только чистое описание контракта, без IO:

```ts
export type QaPhase =
  | 'context-review'
  | 'product-testing'
  | 'release-regression'
  | 'publication-review';

export type PhaseOutcome =
  | 'CONTEXT_REVIEW_COMPLETE'
  | 'PRODUCT_VERDICT_READY'
  | 'REGRESSION_RESULT_READY'
  | 'PUBLICATION_READY';
```

Каждая фаза объявляет:

- какие входы обязательны;
- какие состояния она вправе менять;
- какие состояния она обязана оставить неизменными;
- какой terminal outcome возвращает;
- какой resume trigger выдаёт при остановке.

Ключевое ограничение: модуль не содержит разрешения запускать следующую фазу.
Это осознанно — переход между фазами выполняет пользователь или отдельная
команда с собственным approval.

### 10.3.2. Добавить CLI оркестрации фаз

Новый файл:

```text
charts-autotests/scripts/qa/task-phase.mjs
```

Команды:

```text
node scripts/qa/task-phase.mjs status <state>
node scripts/qa/task-phase.mjs context-review <task> --state <path>
node scripts/qa/task-phase.mjs product-testing <task> --state <path>
node scripts/qa/task-phase.mjs release-regression <task> --state <path>
node scripts/qa/task-phase.mjs publication-review <task> --state <path>
```

Требования к CLI:

- не запускает GUI и не устанавливает продукт;
- не вызывает следующую фазу;
- не пишет verdict;
- в конце печатает машинно-читаемый результат;
- при блокировке возвращает `BLOCKED` и точный resume trigger.

### 10.3.3. Разделить native GUI от неграфических проверок

Фаза `product-testing` не должна быть монолитной. Внутри неё нужны две
независимые полосы:

```text
test design + неграфические проверки   → доступны без GUI
native GUI-проверки                    → только после подтверждения пользователя
```

Неграфическая полоса использует уже существующие entrypoints
control-plane:

```bash
node scripts/run-charts-checks.mjs --check
node scripts/run-charts-checks.mjs --typecheck
node scripts/run-charts-checks.mjs --lint
node scripts/run-charts-checks.mjs --unit
```

Правило вердикта: неграфическая полоса не даёт product PASS. Она даёт
`SUPPORTING_EVIDENCE` и не заменяет native host-проверку.

### 10.3.4. Связать фазы с платформенными вердиктами

Каждая фаза `product-testing` завершается набором независимых результатов
по комбинациям host:

```text
macOS   × Р-7 Презентации
macOS   × Р-7 Таблицы
macOS   × PowerPoint
macOS   × Excel
Windows × PowerPoint
Windows × Excel
Windows × Р-7 Презентации
Windows × Р-7 Таблицы
Linux   × Р-7 Презентации (Debian, Альт, РЕД ОС)
```

Правила:

- отсутствующая комбинация — `NOT_RUN`, не PASS;
- `macOS PASS` не доказывает `Windows PASS` и не доказывает `Linux PASS`;
- aggregate product verdict выводится только из явно перечисленных
  комбинаций;
- при частичном покрытии вердикт помечается `SCOPED`.

### 10.3.4.1. Разделение ответственности между ПК

Окружение единое, но исполнение платформенных проверок разделено. Ни один ПК
не выполняет вердикт за другой.

| ПК | Зона ответственности | Не выполняет |
| --- | --- | --- |
| Mac | сборки и проверки для macOS: Р-7 Презентации, Р-7 Таблицы, PowerPoint, Excel, headless-полоса, file/contract-проверки | Windows-хосты, Linux-хосты |
| Windows | сборки и проверки для Windows (PowerPoint, Excel, Р-7 Презентации, Р-7 Таблицы) и для Linux (Debian, Альт, РЕД ОС) | macOS-хосты |

MS Office на macOS 27 сейчас имеет известный блокер установки; пока он не снят,
строки `macOS × PowerPoint` и `macOS × Excel` остаются `NOT_RUN` с указанием
причины, но зона ответственности за них — Mac, а не Windows.

Правила взаимодействия:

- обе платформы используют один runtime, один драйвер SQLite и одни
  закреплённые версии инструментов (см. `environment-unification-plan.md`);
  различия допустимы только там, где их требует сама ОС: формат путей, права
  файлов и ACL, установка Graphify, доступные host-приложения;
- результаты не переносятся между ПК: `NOT_RUN` одной платформы не закрывается
  PASS другой;
- передача результатов — только через GitLab: план, схемы, task-state,
  принятые документы и тесты; локальные stores памяти и телеметрии не
  копируются между ПК;
- каждая платформа пишет свою секцию в `PROJECT_STATUS.md`; платформенные
  секции друг друга не переписываются;
- если проверка требует обоих ПК, она сначала выполняется на ответственной
  платформе, а вторая платформа фиксирует `NOT_RUN` с причиной.

### 10.3.5. Отчёт фазы

Каждая фаза формирует отчёт до публикации. Структура отчёта:

```text
scope
platform/host/build
источник expected
выполненные команды
результаты
evidence paths
ограничения
cleanup
следующий шаг
```

Отчёт адресован пользователю, а не Bitrix. Публикация — отдельная фаза
с отдельным approval.

**Критерий завершения:**

- все четыре фазы имеют реальные entrypoints;
- ни одна фаза не запускает следующую;
- неграфическая полоса не даёт product PASS;
- отсутствующая platform-комбинация даёт `NOT_RUN`;
- `status` показывает текущую фазу и resume trigger без запуска работы.

**Commits:**

```text
autotests: описать контракт фаз задачи
autotests: добавить CLI фаз задачи
```

---

# Этап 11. Интеграция `slider-context` с intake и task-state

## Шаг 11.1. Определить точку входа в память

Память не должна быть обязательной для пользователя, запускающего автотесты.
Она нужна агенту и контроллеру. Поэтому вход в неё — отдельный флаг, а не
умолчание.

Три режима:

```text
без памяти        → текущее поведение, manifest как диагностический экспорт
с памятью         → durable revisions, snapshots, receipts
память недоступна → typed degradation, работа продолжается
```

Третий режим принципиален: недоступность локального сервиса не должна
превращаться в блокер QA.

## Шаг 11.2. Создать клиент

Новые файлы:

```text
scripts/slider-context/client.mjs
scripts/tests/slider-context/client.test.mjs
```

Клиент:

- знает адрес loopback из `service.json`;
- читает access token из локального файла;
- не логирует token и заголовки;
- ограничивает размер ответа;
- различает transport failure и conflict;
- возвращает typed error, а не stack trace наружу.

## Шаг 11.3. Связать intake с памятью

Итог `fetch` при включённой памяти:

```json
{
  "manifestPath": ".reports/bitrix-context/28554/<run>/manifest.json",
  "contextReceipt": {
    "storeId": "...",
    "scopeId": "task:slider-diagram:28554",
    "collectionRevisionId": 123,
    "snapshotId": "...",
    "eventId": "..."
  }
}
```

Manifest остаётся файлом для человека и для диагностики. Источником истины
по версиям становится store.

## Шаг 11.4. Записать assessment в память

Assessment из Этапа 8 сохраняется как immutable revision:

```text
item: assessment:<task>
provenance: agent + session + contextBasisId
contentSha256: ...
```

Правила:

- повторная запись того же assessment не создаёт новую revision;
- изменённый `contextBasisId` создаёт новую revision;
- прежняя revision остаётся читаемой;
- связи с источниками оформляются как `derived_from`;
- связи с требованиями — как `verifies`.

## Шаг 11.5. Связать task-state v3 с памятью

Task-state хранит только ссылки:

```json
{
  "contextReview": {
    "storeId": "...",
    "scopeId": "task:slider-diagram:28554",
    "snapshotId": "...",
    "assessmentRevisionId": 42,
    "contextBasisId": "...",
    "readiness": "READY",
    "testBasisApproval": {
      "status": "APPROVED",
      "actor": "user",
      "at": "...",
      "contextBasisId": "..."
    }
  }
}
```

Запрещено:

- копировать в task-state полный текст требований;
- хранить в task-state содержимое вложений;
- хранить в task-state историю revisions.

## Шаг 11.6. Проверка stale approval

Валидатор task-state v3 должен уметь:

1. прочитать `contextBasisId` из approval;
2. запросить актуальный basis у памяти;
3. сравнить.

Правила:

- совпадает → approval актуален;
- не совпадает → `TEST_BASIS_STALE`, testing запрещён;
- память недоступна → `UNVERIFIED`, решение фиксируется явно;
- подмена недоступности на «актуально» запрещена.

## Шаг 11.7. Stage checkpoints

Каждая фаза открывает stage в памяти:

```text
start_stage    phase=context-review | product-testing | release-regression
checkpoint_stage  candidate, gaps, nextAction, evidence revision ids
complete_stage    только при выполненных obligations
stop_stage        BLOCKED | INTERRUPTED + resume trigger
```

Obligations по фазам:

| Фаза | Обязательства |
| --- | --- |
| context-review | все required sources reviewed, requirements, oracle decisions, assessment, snapshot |
| product-testing | frozen basis, test design, runs, platform results, cleanup, findings |
| release-regression | прежний verdict, новый payload, delta, targeted scope, targeted runs |
| publication-review | user review, approval, отчёты, read-back |

Завершённый stage не равен product PASS, не равен приёмке и не разрешает
публикацию.

## Шаг 11.8. Захват прогонов автотестов

Опционально: при явно заданном `--evidence` framework добавляет ссылку на
память:

```json
{
  "context": { "storeId": "...", "runId": "...", "sessionId": "..." }
}
```

Правила:

- запись имеет статус `OBSERVED`, не PASS;
- exit 0 без завершённого журнала — ошибка;
- при недоступности памяти результат прогона не отменяется;
- сырые stdout, stack traces и содержимое документов в память не пишутся.

## Шаг 11.9. Продвижение переиспользуемой истины

После приёмки результат раскладывается по назначению:

```text
принятое знание о продукте      → docs/slider-diagram-autotests/
исполняемая проверка            → charts-autotests
правило процесса                → agents/ или AGENTS.md
```

Raw evidence остаётся в `.reports/` и не коммитится. Память хранит ссылки
и принятые проекции, а не свалку прогонов.

**Критерий завершения:**

- intake работает с памятью и без неё;
- недоступность памяти не блокирует QA;
- task-state не содержит копий содержимого;
- stale approval блокирует testing;
- stage checkpoint содержит `nextAction`;
- завершённый stage не даёт PASS;
- повторный assessment не создаёт дубль revision.

**Commits:**

```text
context: добавить клиент slider-context
bitrix: связать intake с памятью
desktop-qa: связать task-state v3 с памятью
```

---

# Этап 12. Agent telemetry

## Шаг 12.1. Определить, что telemetry НЕ делает

До кода зафиксировать границы. Telemetry:

- не является gate;
- не влияет на результат инструмента;
- не отменяет context commit, verdict, приёмку или публикацию;
- не доказывает соблюдение правил;
- не заменяет память проекта;
- отсутствие события не означает, что действие не выполнялось.

## Шаг 12.2. Создать хранилище

Каталог:

```text
~/.local/state/slider-diagram-agent-telemetry/
  events.sqlite3
  config.json
```

Требования:

- одна БД на ПК для всех сессий и worktree;
- каталог `700`, файлы `600` или эквивалент;
- symlink отклоняется;
- сетевой и синхронизируемый диск отклоняется;
- файл конфигурации создаётся выключенным.

Схема `user_version=1`:

```text
sessions
events
context_versions
collector_health
review_annotations
slider_context_references
```

## Шаг 12.3. Определить допустимые и запрещённые поля

Разрешено:

```text
псевдоним сессии (SHA-256)
псевдоним источника
тип события
нормализованная категория инструмента
terminal status
наблюдаемый интервал
хеш фрагмента без текста
usage snapshot при реальной поддержке
факт загрузки skill
collector health
task id и phase при явной привязке
```

Запрещено:

```text
prompts и ответы модели
команды и аргументы
содержимое файлов и документов
тексты ошибок
stack traces
Bitrix-контент и вложения
секреты, токены, cookies
скрытые рассуждения
```

Ограничения:

- событие ≤ 4 КиБ;
- БД + WAL ≤ 100 МиБ;
- retention 30 дней;
- обслуживание пакетами, не непрерывно.

## Шаг 12.4. Подключить observer

Не создавать второй плагин. Расширить существующий:

```text
.opencode/plugins/charts-qa.js
```

Правила:

- рядом с path gate, не вместо него;
- ошибка телеметрии перехватывается и не всплывает в результат инструмента;
- при выключенном конфиге плагин ничего не пишет;
- парность `before`/`after` по идентификатору вызова;
- при потере пары событие помечается незавершённым, а не выдуманной длительностью.

Интервал между callback-ами — наблюдение, а не чистое время инструмента.
Это должно быть в поле, а не в комментарии.

## Шаг 12.5. Явная привязка сессии к задаче

Команда:

```bash
node scripts/agent-telemetry/bind.mjs \
  --session <id> \
  --task 28554 \
  --phase context-review \
  --evidence-ref <источник>
```

Правила:

- выполняется только по указанию пользователя;
- одноразовая, повтор отклоняется;
- угадывать фазу по тексту чата или порядку инструментов запрещено;
- без привязки `task` и `phase` остаются `null`;
- старые события не переписываются.

Допустимые фазы:

```text
context-review
product-testing
post-fix-regression
release-regression
analysis
implementation
verification
publication-review
```

## Шаг 12.6. Связь с памятью через outbox

```text
context commit → outbox → запись ссылки в telemetry → ACK после commit
```

Правила:

- в telemetry пишется только `storeId` и `eventId`;
- содержимое памяти не копируется;
- потеря ACK допускает безопасный повтор;
- статус ссылки не подменяет недоступность сервиса успехом;
- разрешение ссылок: `EXPIRED`, `UNKNOWN`, `AUTH_BLOCKED`, `UNAVAILABLE`.

## Шаг 12.7. Команды управления

```text
status    состояние сбора
report    сводка за период
maintain  обслуживание и retention
prune     удаление с --dry-run по умолчанию
disable   выключение с сохранением БД
```

Правила:

- `prune` без `--apply` ничего не удаляет;
- `disable` не удаляет данные;
- перезапуск общих служб и глобальная перезагрузка запрещены;
- включение телеметрии — отдельное решение пользователя, не побочный
  эффект установки.

**Критерий завершения:**

- при выключенном конфиге нет записей;
- ошибка телеметрии не меняет результат инструмента;
- запрещённые поля не попадают в БД (проверяется тестом);
- повторная привязка отклоняется;
- `prune --dry-run` не удаляет;
- недоступная память даёт typed статус, а не падение.

**Commits:**

```text
telemetry: добавить локальное хранилище наблюдений
telemetry: подключить observer к charts-qa
telemetry: добавить явную привязку к задаче
```

---

# Этап 13. Evaluation и ретроспектива

## Шаг 13.1. Отделить оценку процесса от вердикта по продукту

Это главное правило этапа. Product FAIL может быть хорошей QA-работой, а
Product PASS — плохой, если он получен без покрытия или на неверном oracle.

Ретроспектива:

- не меняет verdict;
- не меняет приёмку;
- не запускает повторное тестирование;
- не является основанием для публикации.

## Шаг 13.2. Добавить команду анализа

Новые файлы:

```text
scripts/agent-telemetry/analyze.mjs
scripts/agent-telemetry/evaluate.mjs
scripts/tests/agent-telemetry/evaluate.test.mjs
```

Команды:

```bash
node scripts/agent-telemetry/analyze.mjs --session <id> --days 7
node scripts/agent-telemetry/evaluate.mjs --analysis <file> --review <out>
```

Анализ работает только по сохранённым наблюдениям и не обращается к
содержимому задач.

## Шаг 13.3. Формат карточки review

```json
{
  "schema_version": 1,
  "task_id": "28554",
  "stage": "product-testing",
  "next_improvement": "...",
  "scope": {
    "association": "VERIFIED_STAGE",
    "session_id": "...",
    "from": "...",
    "to": "...",
    "evidence": []
  },
  "criteria": []
}
```

Каждый criterion:

```json
{
  "id": "...",
  "axis": "result | reliability | efficiency | constraints",
  "expectation": "...",
  "fact": "...",
  "status": "FULFILLED | DEFICIENCY | INSUFFICIENT_DATA | NOT_APPLICABLE",
  "owner": "agent | product | tool | environment | request | observability | unknown",
  "evidence": { "id": "...", "path": "...", "sha256": "..." },
  "action": "..."
}
```

## Шаг 13.4. Разделить владельца проблемы

`owner` обязателен. Без него ретроспектива превращается в обвинение агента.

Правила:

- `product` — дефект продукта, не ошибка процесса;
- `agent` — ошибка исполнения агентом;
- `tool` — ограничение инструмента;
- `environment` — стенд, ОС, Office, Р-7;
- `request` — неполное или противоречивое требование;
- `observability` — нет данных для вывода;
- `unknown` — только при явной фиксации, почему не установлено.

## Шаг 13.5. Смешанная сессия

Признак: события сессии покрывают больше одной задачи или фазы без явной
привязки.

Правило:

```text
association: MIXED_SESSION → INSUFFICIENT_DATA
```

Нельзя выводить качество работы по смешанной сессии. Это защита от красивых
графиков на грязных данных.

## Шаг 13.6. Ровно одно следующее улучшение

Карточка содержит ровно один `next_improvement`.

Причины:

- список из десяти улучшений не выполняется;
- выбор одного заставляет ранжировать по доказанности;
- результат проверяем на следующей задаче.

## Шаг 13.7. Момент выполнения ретроспективы

Ретроспектива выполняется после:

- доставки автотестов;
- публикации QA-документов;
- cleanup.

Для активной фазы допустима только промежуточная оценка с явной пометкой,
что она не является итоговой.

## Шаг 13.8. Что не является метрикой качества

Запрещено выводить качество работы из:

- числа вызовов инструментов;
- числа токенов;
- длительности сессии;
- количества прочитанных файлов;
- факта загрузки skill.

Эти величины допустимы как наблюдения, но не как оценка.

**Критерий завершения:**

- ретроспектива не меняет verdict и приёмку;
- `owner` обязателен в каждой criterion;
- смешанная сессия даёт `INSUFFICIENT_DATA`;
- ровно один `next_improvement`;
- отсутствие данных даёт `NOT_APPLICABLE` или `INSUFFICIENT_DATA`, а не
  выдуманный вывод.

**Commits:**

```text
telemetry: добавить анализ сессии
telemetry: добавить карточку ретроспективы
```

---

# Этап 14. Runtime qualification Windows и Mac

## Шаг 14.1. Разделить контрактную и runtime-приёмку

Контрактные тесты доказывают, что код ведёт себя по спецификации. Они не
доказывают, что реальный клиент, реальная ОС и реальный продукт работают.

Нужны три независимых вида доказательств:

```text
контрактные тесты
наблюдение реальных версий клиентов
native-проверка на реальном стенде
```

Ни один из них не заменяет остальные.

## Шаг 14.2. Зафиксировать матрицу стендов

```text
macOS  + Р-7 Презентации
macOS  + Р-7 Таблицы
macOS  + PowerPoint
macOS  + Excel
Windows + PowerPoint
Windows + Excel
Windows + Р-7 Презентации
Windows + Р-7 Таблицы
```

Для каждого стенда фиксировать:

- версию ОС;
- версию продукта и payload SHA;
- версию Office или Р-7;
- версию Node и SQLite;
- версию клиента агента;
- версию framework (tests revision).

## Шаг 14.3. Проверить память на реальном стенде

Проверки:

- сервис стартует за ограниченное время;
- права каталога и файлов соответствуют контракту;
- parallel writers не приводят к silent overwrite;
- restart сохраняет receipts;
- backup при параллельной записи;
- restore в новый каталог;
- недоступность сервиса даёт typed degradation.

## Шаг 14.4. Проверить telemetry на реальном клиенте

Проверки:

- при выключенном конфиге записей нет;
- при включённом — события появляются;
- парность вызовов сохраняется;
- запрещённые поля отсутствуют;
- накладные расходы в пределах согласованного порога;
- падение телеметрии не меняет результат инструмента;
- `prune` и retention работают пакетами.

Порог накладных расходов фиксируется до замера, а не после.

## Шаг 14.5. Проверить intake на реальной карточке

Обязательно на реальной задаче Slider Diagram, а не на фикстуре:

- чтение описания;
- полный чат с пагинацией;
- вложения с реальными типами;
- Wiki/Figma при наличии ссылок;
- повторный intake даёт корректную delta;
- изменение карточки делает assessment stale.

## Шаг 14.6. Проверить фазы end-to-end

Один реальный прогон:

```text
context-review → approval → product-testing → verdict
→ release-regression → результат → user review
```

Проверить:

- ни одна фаза не запускает следующую;
- resume trigger корректен при блокировке;
- публикация недоступна без отдельного approval;
- read-back подтверждает фактическое состояние карточки.

## Шаг 14.7. Записать результаты по платформам

Правила отчёта:

- PASS указывается с платформой, host и build;
- Windows PASS не доказывает Mac PASS и наоборот;
- непроведённая проверка — `NOT_RUN`, не пропуск;
- проблема стыка платформ — `TESTABILITY_GAP`;
- результат записывается в соответствующую секцию `PROJECT_STATUS.md`,
  без замены секции другой платформы.

**Критерий завершения:**

- каждый стенд имеет собственный вердикт;
- `NOT_RUN` нигде не превращён в PASS;
- память и telemetry проверены на реальных клиентах;
- intake проверен на реальной карточке;
- end-to-end прогон фаз выполнен хотя бы на одной платформе, остальные
  помечены явно.

**Commits:**

```text
docs: зафиксировать runtime-квалификацию памяти
docs: зафиксировать runtime-квалификацию telemetry
docs: зафиксировать end-to-end прогон фаз
```

---

# Сводный порядок работ

Порядок выбран так, чтобы каждая следующая ступень опиралась на уже
проверенное основание, и чтобы ни один этап не требовал переделки предыдущего.

| № | Этап | Зачем именно здесь |
| --- | --- | --- |
| 1 | 0 — baseline | без зелёного baseline нельзя отличить свой дефект от существующего |
| 2 | 1 — ADR, SQLite, scope | решения о владельцах состояния и технологии блокируют всё остальное |
| 3 | 2 — manifest v2 | source IDs нужны и памяти, и delta, и assessment |
| 4 | 3 — delta | дешёвая проверка модели источников до появления хранилища |
| 5 | 4 — ядро памяти | хранилище нужно для receipts, snapshots, stages |
| 6 | 8 — assessment и readiness | семантика требований до интеграции с task-state |
| 7 | 11 — интеграция памяти | связывает intake, assessment и task-state |
| 8 | 9 — task-state v3 | форма состояния под трёхфазную модель |
| 9 | 10 — workflow и фазы | команды и точки запуска поверх готового состояния |
| 10 | 6 — materialization | вложения нужны для полноты, но не блокируют каркас |
| 11 | 7 — Wiki/Figma adapters | внешние источники как расширение, не как фундамент |
| 12 | 12 — telemetry | наблюдения имеют смысл, когда фазы уже существуют |
| 13 | 13 — evaluation | ретроспектива требует накопленных наблюдений |
| 14 | 14 — runtime qualification | финальная проверка на реальных стендах |

Технический долг, который сознательно остаётся на потом:

- FTS и полнотекстовый поиск — после появления реального объёма;
- независимый clone хранилища между ПК — только через принятые документы,
  не через копирование БД;
- автоматическое включение telemetry — отдельное решение пользователя;
- единый runtime и единый драйвер SQLite на обеих платформах — часть
  отдельного плана унификации окружения, а не второго драйвера здесь.

---

# Матрица зависимостей

```text
0  baseline
└─ 1  ADR / SQLite / scope
   ├─ 2  manifest v2
   │  ├─ 3  delta
   │  ├─ 6  materialization ── 7  adapters
   │  └─ 8  assessment / readiness
   ├─ 4  ядро памяти
   │  └─ 11 интеграция памяти ◄── 2, 8
   │     └─ 9  task-state v3
   │        └─ 10 workflow / фазы
   │           ├─ 12 telemetry
   │           │  └─ 13 evaluation
   │           └─ 14 runtime qualification ◄── 4, 6, 7, 12
```

Жёсткие зависимости:

- **2 → 3, 6, 8** — без source IDs delta и assessment не определены;
- **4 → 11** — без snapshots и revisions нечего связывать;
- **8 → 11 → 9** — readiness должен существовать до того, как task-state
  начнёт на него ссылаться;
- **9 → 10** — workflow проверяет переходы состояния, которого ещё нет;
- **10 → 12** — фазы должны существовать, чтобы привязка к фазе была осмысленной;
- **12 → 13** — ретроспектива без наблюдений не имеет данных;
- **14** — последний, требует всё остальное.

Мягкие зависимости (можно параллелить):

- 6 и 7 независимы друг от друга;
- 3 можно делать параллельно с 4, если зафиксирован manifest v2;
- документация ADR (1) может обновляться в течение всей работы.

---

# Общие критерии приёмки

Работа не считается завершённой, пока не выполнено всё перечисленное.

## Контракт

- [ ] все новые модули имеют тесты, падающие при пустых реализациях;
- [ ] схемы v1/v2 читаются, новые артефакты создаются только в актуальной версии;
- [ ] ни одна старая запись не переписана молча;
- [ ] `validate` различает scope violation и некорректное содержимое.

## Разделение состояния

- [ ] task-state не содержит копий требований и содержимого вложений;
- [ ] память не содержит verdict и approvals;
- [ ] telemetry не содержит содержимого задач и файлов;
- [ ] связи между контурами — только идентификаторы.

## Вердикты

- [ ] `NOT_RUN` нигде не превращается в PASS;
- [ ] неграфические проверки не дают product PASS;
- [ ] platform PASS не переносится на другую платформу;
- [ ] regression result не перезаписывает product verdict;
- [ ] завершённый stage не равен приёмке;
- [ ] публикация требует отдельного approval и read-back.

## Отказоустойчивость

- [ ] недоступность памяти не блокирует QA;
- [ ] недоступность telemetry не меняет результат инструмента;
- [ ] конфликт revision не приводит к silent overwrite;
- [ ] повтор операции идемпотентен;
- [ ] backup и restore подтверждены.

## Процесс

- [ ] каждая фаза имеет отдельную точку запуска;
- [ ] ни одна фаза не запускает следующую;
- [ ] блокировка оставляет точный resume trigger;
- [ ] отчёт пользователю предшествует публикации;
- [ ] отчёт содержит platform/host/build, команды, результаты, evidence,
      ограничения и cleanup.

## Платформы

- [ ] Mac и Windows имеют независимые записи в `PROJECT_STATUS.md`;
- [ ] непроведённые проверки обозначены `NOT_RUN`;
- [ ] проблемы стыка платформ обозначены `TESTABILITY_GAP`;
- [ ] переносимость путей проверена `node scripts/check-portable-paths.mjs`.

---

# Итоговый список commit-ов

Порядок соответствует сводному порядку работ.

```text
bitrix: исправить классификацию недопустимого manifest
docs: определить intake, память и telemetry Slider Diagram
bitrix: добавить source-aware manifest v2
bitrix: добавить delta источников контекста
context: добавить транзакционное хранилище
context: добавить snapshots и recovery
bitrix: добавить semantic readiness gate
bitrix: сохранять intake в slider-context
context: добавить клиент slider-context
bitrix: связать intake с памятью
desktop-qa: добавить task-state v3
desktop-qa: добавить безопасную миграцию v2
desktop-qa: связать task-state v3 с памятью
autotests: описать контракт фаз задачи
autotests: добавить CLI фаз задачи
bitrix: добавить безопасную materialization вложений
bitrix: добавить adapters внешних источников
telemetry: добавить локальное хранилище наблюдений
telemetry: подключить observer к charts-qa
telemetry: добавить явную привязку к задаче
telemetry: добавить анализ сессии
telemetry: добавить карточку ретроспективы
docs: зафиксировать runtime-квалификацию памяти
docs: зафиксировать runtime-квалификацию telemetry
docs: зафиксировать end-to-end прогон фаз
```

Commits для `charts-autotests` выполняются в его собственной ветке `main`
и не смешиваются с control-plane. Каждый commit — отдельный проверенный блок,
а не накопление за несколько дней.
