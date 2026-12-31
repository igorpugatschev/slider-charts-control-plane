# Память проекта Slider Diagram (`slider-context`)

Локальное хранилище версий контекста QA: источники, требования, evidence, snapshots
и checkpoints этапов. Реализация — Node.js и встроенный `node:sqlite`, без отдельного
Python-контура и без second-driver.

## Границы

| Слой | Владелец | Что хранит |
| --- | --- | --- |
| task-state | `scripts/desktop-qa/validate-state.mjs` | lifecycle, approvals, вердикты, публикация |
| `slider-context` | `scripts/slider-context/` | версии источников, требования, oracle, evidence, snapshots, checkpoints |
| telemetry | отдельный каталог (этап 12) | только псевдонимизированные наблюдения |

Связь между слоями — только идентификаторами (`storeId`, `scopeId`, `revisionId`,
`snapshotId`, `eventId`). Копий содержимого в task-state нет.

## Расположение и права

```text
SLIDER_DIAGRAM_CONTEXT_HOME  или  ~/.local/state/slider-diagram-context/
  context.sqlite3   база (600)
  access-token      токен loopback-сервиса (600)
  service.json      url, токен и pid запущенного сервиса (600)
```

Каталог создаётся с правами `700`. Symlink на каталог или на файл базы отклоняется
кодами `HOME_IS_SYMLINK` и `DATABASE_IS_SYMLINK`. На Windows права проверяются как
ACL, ошибка `chmod` не фатальна.

Одна база на ПК для всех сессий и worktree. Копирование базы между ПК запрещено:
перенос результатов идёт только через GitLab.

## Схема

`scripts/slider-context/schema.sql`, `PRAGMA user_version = 1`, двадцать таблиц:
`metadata`, `contents`, `items`, `revisions`, `scopes`, `scope_items`, `sources`,
`fetch_attempts`, `snapshots`, `snapshot_items`, `relations`, `relation_observations`,
`stage_runs`, `stage_evidence`, `events`, `outbox`, `operations`, `blobs`,
`revision_blobs`, `read_receipts`.

Содержимое адресуется по `content_sha256`, поэтому повторная запись того же текста не
создаёт новую копию.

## Гарантии записи

- `operationId` делает запись идемпотентной: точный повтор возвращает прежний receipt
  с `replayed: true`, другой payload даёт `IDEMPOTENCY_CONFLICT`.
- `expectedRevision` защищает от перезаписи: устаревшее значение даёт
  `REVISION_CONFLICT` и не меняет scope.
- Смена `kind` у существующего элемента — `ITEM_KIND_CONFLICT`.
- Транзакции идут через `BEGIN IMMEDIATE`; гонка двух `BEGIN IMMEDIATE` повторяется
  до 5 секунд, потому что `busy_timeout` покрывает ожидание блокировки, но не этот
  случай.
- Восемь параллельных писателей дают `scope.revision === 8` без потери записей.

## Операции

Чтение: `read`, `listContext`, `getSnapshot`, `diffSnapshots`, `health`.
Запись: `append`, `unlink`, `snapshot`.

`unlink` нужен, чтобы `diffSnapshots` мог честно показать `removedItemIds`: без
удаления из scope этот список был бы недостижим.

## Сервис и клиент

`startService({home})` поднимает loopback HTTP на `127.0.0.1` (порт 0 — свободный),
принимает только `POST /v1/context`, требует `Bearer`-токен, отклоняет запросы с
`Origin`, ограничивает тело 1 MiB и возвращает типизированные коды
(`UNAUTHORIZED`, `ORIGIN_FORBIDDEN`, `REQUEST_TOO_LARGE`, `UNKNOWN_OPERATION`).

`ContextClient` принимает только loopback-адрес, поддерживает `AbortController` с
таймаутом и переводит сетевые ошибки в `CLIENT_UNAVAILABLE` / `CLIENT_TIMEOUT`.

`ensureRuntime({home})` переиспользует запущенный сервис (`ATTACHED`), поднимает
новый (`STARTED`) либо возвращает типизированный отказ. Память не является
обязательной для QA: отказ памяти не блокирует сценарий, он фиксируется как
ограничение.

## Резервные копии

`backup({home, target})` делает согласованный снимок штатным `backup` из
`node:sqlite` (Node >=22.16) и пишет `context-backup.json` с `storeId`, версией
схемы, счётчиками и SHA-256 файла. Счётчики читаются из готовой копии, а не из
исходника до конкурентных записей. Существующий target отклоняется
(`BACKUP_TARGET_EXISTS`), ошибки SQLite не скрываются копированием main-файла
без WAL. Токен и `service.json` в копию не попадают.

`verify({target})` пересчитывает SHA-256, проверяет `PRAGMA integrity_check`,
`user_version`, `store_id` и счётчики; расхождения возвращаются списком
`problems`, а не исключением.

`restore({target, home})` создаёт **новый** каталог, отказывается писать в
существующий (`RESTORE_TARGET_EXISTS`) и отклоняет повреждённую копию до создания
каталога (`RESTORE_BACKUP_INVALID`). Токен после восстановления создаётся заново.

## Этапы, assessment и свежесть approval

`41dfe0d`

Память хранит не только элементы контекста, но и ход проверки:

- `startStage` открывает фазу (`context-review`, `product-testing`,
  `release-regression`, `publication-review`) на закреплённом снимке и только с
  явным списком обязательств; неизвестная фаза и чужой снимок отклоняются.
- `checkpointStage` требует `nextAction` и evidence в виде revision ID из этого
  же снимка — ссылка на незакреплённую ревизию даёт `STAGE_EVIDENCE_NOT_PINNED`.
- `completeStage` закрывает фазу только когда все обязательства отмечены в
  checkpoint. Результат содержит статус, фазу и обязательства, но не поле
  вердикта: завершённый этап не является продуктовым PASS.
- `stopStage` принимает только `BLOCKED` и `INTERRUPTED`, требует причину и
  точный trigger продолжения.
- `recordAssessment` пишет assessment как ревизию `assessment:<task>`; повтор с
  тем же `contentSha256` возвращает прежнюю ревизию без дубля.

Свежесть утверждения проверяет `verifyApprovalFreshness` в
`scripts/desktop-qa/state-v3.mjs`: `CURRENT`, `STALE` либо `UNVERIFIED`.
Недоступный сервис памяти, отсутствие approval или отсутствие
`assessmentRevisionId` дают `UNVERIFIED`, а не «актуально».

## Опциональная доставка ссылок в telemetry

Каждое изменение памяти уже записывает событие и durable outbox в одной
транзакции. `pendingTelemetry` возвращает только `storeId`/`eventId`;
`ackTelemetry` подтверждает доставку после commit отдельной telemetry-базы,
не создавая нового события. Потеря ACK допускает безопасный повтор.
`resolveTelemetryReference` различает `RESOLVED` и `UNKNOWN`; сетевые и auth
отказы клиентского resolver остаются типизированными, а не успешными.
Содержимое памяти не копируется. Команды, retention и границы — в
[руководстве telemetry](agent-telemetry.md).

## Проверки

```text
node --test scripts/tests/slider-context/*.test.mjs
node --test scripts/tests/desktop-qa/*.test.mjs
```

Покрыто: права и идентичность store, ревизии и чтение, идемпотентность, конфликты
ревизий и kind, snapshots и diff с удалением, параллельные писатели, loopback-сервис
и клиент, backup/verify/restore, runtime и типизированные отказы, этапы с
обязательствами и checkpoint, повторный assessment без дубля, свежесть approval.
