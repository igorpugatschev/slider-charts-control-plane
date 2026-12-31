# Совместный checkout: ядро реестра и CAS

## Назначение и границы

Модуль `scripts/shared-checkout/` координирует несколько назначенных сессий в
одном physical checkout. SC1 реализует неблокирующий task registry, актуальное
чтение bytes, per-file CAS write/delete и короткий file lease. SC2 добавляет
exact-path Git commit и test-run provenance; оба блока приняты на Windows.
SC3A добавляет production factory guarded OpenCode V2 tools и content-free
context digest, но не подключает их к живому plugin. Live activation и проверка
installed server runtime относятся только к отдельному SC3B после review.

Техническая гарантия действует только для `workspace.mjs` и CLI. Shell,
внешний редактор, прямой filesystem API и старый tool snapshot могут обойти
CAS. Это не sandbox и не repo-wide lock.

Состояние по умолчанию находится в ignored
`<root>/.reports/shared-checkout/v1/` и не синхронизируется между ПК.

## CLI v1

Публичная точка входа:

```text
node scripts/shared-checkout/cli.mjs status --root <repo>
node scripts/shared-checkout/cli.mjs register --root <repo> --session <id> --task <id> --scope <path|path/**> [--scope ...] --report <relative-path> [--ttl-ms N] [--status ACTIVE]
node scripts/shared-checkout/cli.mjs read --root <repo> --session <id> --task <id> --path <relative-path>
node scripts/shared-checkout/cli.mjs write --root <repo> --session <id> --task <id> --path <relative-path> --expected <ABSENT|revision> --content-base64 <base64> [--wait-ms N] [--recovery-grace-ms N]
node scripts/shared-checkout/cli.mjs delete --root <repo> --session <id> --task <id> --path <relative-path> --expected <revision> [--wait-ms N] [--recovery-grace-ms N]
node scripts/shared-checkout/cli.mjs commit --root <repo> --session <id> --task <id> --head <sha> --inputs-base64 <base64-json> --message-base64 <base64> [--wait-ms N] [--recovery-grace-ms N]
node scripts/shared-checkout/cli.mjs test-run --root <repo> --session <id> --task <id> --inputs-base64 <base64-json> --command-base64 <base64-json>
```

`--scope` поддерживает exact path и directory prefix `/**`; произвольная glob
grammar намеренно не поддерживается. Повторный `register` той же session/task
обновляет heartbeat. Истёкший `ACTIVE`/`WAITING` отображается `STALE`, но не
держит file lease.

Все ответы имеют envelope:

```json
{"contract":"shared-checkout-v1","schemaVersion":1,"command":"read","status":"OK"}
```

Ошибки содержат только bounded code, без исходного значения:

```json
{"contract":"shared-checkout-v1","schemaVersion":1,"command":"write","status":"ERROR","code":"STALE_BASE"}
```

Exit codes:

- `0` — `OK`;
- `2` — retryable concurrency (`STALE_BASE`, `LEASE_BUSY`, `TASK_BUSY`,
  `HEAD_CHANGED`, `FOREIGN_STAGED`, `CANCELLED`);
- `3` — `test-run` завершён, но result не `PASS` (`FAIL`, `INVALIDATED` или
  `CANCELLED`);
- `1` — malformed input, policy/security block, unknown recovery или internal
  failure.

Если action не прошёл whitelist, error envelope содержит фиксированный
`command: "unknown"`, а не исходный аргумент.

`--inputs-base64` — canonical base64 от UTF-8 JSON-массива:

```json
[{"path":"scripts/example.mjs","revision":"sha256:<hex>:<bytes>"}]
```

`--command-base64` — base64 от UTF-8 JSON-объекта
`{"executable":"...","args":["..."],"cwd":"optional/relative"}`.
Аргументы команды записываются в локальный receipt; secrets в них передавать
нельзя. Ошибки CLI не отражают decoded content.

## Revision и CAS

Отсутствующий файл имеет revision `ABSENT`. Существующий файл:

```text
sha256:<64 lowercase hex>:<byte length>
```

`read` возвращает revision именно прочитанных bytes и `contentBase64`. Размер
read/write ограничен 1 MiB. Создание требует `--expected ABSENT`; write
существующего файла и delete требуют актуальный revision. При несовпадении
возвращается `STALE_BASE`, target не меняется и требуется новый `read`.

Write выполняется под lease конкретного canonical path: reread, compare, temp
в том же каталоге, flush, atomic rename, post-read verification. Разные paths
не используют общий lock. Delete аналогично перечитывает revision под lease.
После успешного CAS-check и до изменения bytes `write/delete` повышают
monotonic generation canonical path в `mutations/files`. Если процесс падает
после повышения generation, но до изменения bytes, provenance получает
консервативную invalidation, а не ложный PASS.
Финальный content-free event создаётся отдельно только после post-read
фактических bytes. Поэтому недоступный generation journal останавливает
mutation до bytes; ошибка или crash после reservation не оставляют cooperative
mutation невидимой provenance, а digest не получает неподтверждённый intended
revision. Пропуск event generation допустим и означает отсутствие подтверждённого
final event, а не разрешение переиспользовать generation.

## Registry и lease recovery

Task record хранит task/session/PID/host, scope, status, report, heartbeat и
expiry. Registry нужен для наблюдаемости и scope; task record не является
file lock. Read/owner-check/write одной task-записи сериализованы коротким
per-task coordinator: при одновременной первичной регистрации принимается
ровно один owner, другой получает `TASK_OWNER_MISMATCH`. Повторная регистрация
того же owner обновляет heartbeat. Разные task ID не используют общий lock.

Lease owner содержит session/task/PID/host/random token/start time. Release
удаляет только побайтно совпадающий собственный owner record. Recovery:

1. malformed, другой host или непроверяемый PID →
   `LEASE_RECOVERY_UNKNOWN`, lock не удаляется;
2. живой PID не вытесняется по возрасту;
3. подтверждённо мёртвый PID после grace перемещается в уникальный tombstone,
   сверяется побайтно и только затем удаляется;
4. normal success/error освобождает lease в `finally`.

Inspect/recovery/create одного lease дополнительно сериализованы коротким
per-file coordinator. Поэтому новый cooperative owner не может занять lease
path между rename старого owner и проверкой tombstone. Coordinator не живёт
всю файловую операцию: после создания lease он сразу освобождается.

Coordinator намеренно не восстанавливается автоматически. Если процесс
hard-crash произошёл внутри короткой coordinator-секции, следующие операции
fail-closed с `LEASE_BUSY` или `TASK_BUSY`; автоматическое удаление такого
непроверенного coordinator могло бы повторить ту же гонку вытеснения живого
owner. Нужны диагностика и ручное решение владельца checkout.

Default wait — 250 ms, recovery grace — 30 s. CLI limits bounded. Значение
grace `0` предназначено для квалифицированных fixture/recovery flows; оно не
разрешает вытеснять живого или UNKNOWN owner.

Resource lease использует тот же coordinator/recovery contract и отдельный
каталог `leases/resources`. `git-mutate` scoped локальному root/stateRoot;
неизвестный coordinator не удаляется автоматически.

## Exact-path Git commit

Reusable entry: `commitExact(workspace, options)` из
`scripts/shared-checkout/git.mjs`:

```text
options = {expectedHead, inputs: [{path, revision}], message,
           waitMs?, recoveryGraceMs?, signal?}
```

Порядок:

1. paths канонизируются и сортируются; file leases берутся в этом порядке;
2. берётся короткий per-repo resource lease `git-mutate`;
3. проверяются Git root, expected HEAD и отсутствие любого pre-existing staged;
4. сохраняются bytes исходного index, повторно проверяются working revisions;
5. выполняется только `git add -- <exact paths>`, staged set обязан в точности
   совпасть с выбранными paths, а revision каждого index blob — с ожидаемыми
   working bytes;
6. HEAD и working revisions проверяются ещё раз, затем выполняется commit с
   принудительным уникальным несуществующим `core.hooksPath`;
7. проверяются parent commit, exact committed paths и пустой staged set.

Wrapper не использует `add -A`, `reset`, `clean`, autostash или force. Любой
pre-existing staged считается foreign, включая выбранный path: owner metadata
для index отсутствует, поэтому wrapper возвращает `FOREIGN_STAGED` и не меняет
index. При ошибке до созданного commit исходные index bytes восстанавливаются
под `git-mutate`; failure восстановления даёт `INDEX_RESTORE_FAILED`, а не
ложный success. После уже созданного commit post-verification failure даёт
`COMMIT_UNVERIFIED` и не скрывается как success.

На Windows atomic replacement index может временно вернуть подтверждённый
`EPERM` от syscall `rename`. Только для этой пары platform/code/syscall wrapper
делает bounded retry с delays 50/100/200/400/800/1600/3200 ms. Другие errno и
исчерпание 6.35 s дают `INDEX_RESTORE_FAILED`; программный error дополнительно
содержит bounded `operation=replace-index`, `causeCode`, `causeSyscall` без
paths/bytes. Не используются reset/restore или неатомарная перезапись index.

Если `.gitattributes` или clean/EOL filter меняет bytes при `git add`, wrapper
возвращает `INDEX_BYTES_MISMATCH` и восстанавливает index. Он не выдаёт
нормализованный blob за commit фактически прочитанной working revision.

`--no-verify` сам по себе не отключает `prepare-commit-msg` и `post-commit`.
Поэтому все Git subprocess commit-path получают CLI-level override
`core.hooksPath` на уникальный несуществующий path и `core.fsmonitor=false`.
Repo hooks не исполняются wrapper и не считаются trusted verification: они
могут произвольно менять index, working tree и HEAD. Обязательные проектные
gates caller должен запустить отдельно как явно выбранные trusted commands до
`commitExact`; wrapper не объявляет repo hook успешным gate и не подменяет его.

`AbortSignal` действует до irreversible commit boundary. Каждый pre-commit Git
child проверяет signal до запуска и после события `close`: при abort wrapper
дожидается именно своего child, восстанавливает index, освобождает leases и
возвращает `CANCELLED`; child не продолжает commit в фоне. Последняя проверка
signal выполняется непосредственно перед spawn commit. После этого commit и
post-verification завершаются как irreversible фаза: поздний abort не выдаётся
за успешный rollback уже созданного commit.

File leases удерживаются до завершения commit, поэтому cooperative write
выбранного path не проходит между revision check и stage/commit. Независимые
working paths не получают file lease и остаются доступными. Два wrappers
разных paths сериализуются только на короткой Git mutation; wrapper со старым
HEAD получает `HEAD_CHANGED`.

Shell, внешний Git и редакторы остаются вне cooperative guarantee. Wrapper
проверяет HEAD/revisions/index перед commit, но не заявляет sandbox против
процесса, который напрямую меняет `.git` в обход resource lease.

## Test-run provenance

Reusable entry: `runWithProvenance(workspace, options)` из
`scripts/shared-checkout/provenance.mjs`:

```text
options = {inputs: [{path, revision}], executable, args, cwd?, signal?}
```

Каждый запуск создаёт уникальный каталог
`<stateRoot>/runs/<timestamp>-<uuid>/` с `stdout.log`, `stderr.log` и
`receipt.json`. Контракт receipt — `shared-checkout-test-run-v1`, schema 1.
Он содержит exact command, actual exit/signal/cancel, время, output SHA-256,
явный input list, revisions и cooperative generations до/после.

`inputScope` всегда `EXPLICIT_INPUTS_ONLY`: receipt не утверждает, что список
является полным fingerprint транзитивных dependencies. Перед запуском stale
input даёт `INPUT_STALE`. Начальный и конечный snapshots берутся под короткими
file leases; lease не удерживается во время команды. После завершения все
inputs перечитываются:

- exit 0 + unchanged inputs → `PASS`;
- changed input при любом exit → `INVALIDATED` (кроме явной отмены);
- nonzero/spawn/output-limit → `FAIL`;
- AbortSignal → `CANCELLED`.

Provenance не блокирует inputs на время команды: изменение должно быть отражено
как invalidation. Проверяются revision начальных/конечных bytes и monotonic
generation. Поэтому cooperative `workspace.write/delete` A→B→A обнаруживается,
даже когда final revision снова совпадает. Shell/external writer не повышает
generation: transient external изменение с возвратом к тем же bytes по-прежнему
не обнаруживается и остаётся вне cooperative guarantee.

## Guards

- CLI root должен находиться внутри существующей writable workspace из
  `configs/codex-hooks.slider-diagram.json`; product read-only roots отклоняются.
- API требует явный `allowedRoots`; будущий SC3 обязан передавать project
  policy, а не доверять model input.
- Target обязан быть относительным, после realpath существующего ancestor
  оставаться внутри root и входить в task scope.
- Symlink/junction проверяется по target, поэтому alias не расширяет scope/root.
- Secret paths блокируются и при read, и при write/delete.
- Только basename с суффиксом `.example` исключён из token/secret name rule;
  `.sample` не является каноническим исключением и остаётся заблокированным.
- Canonical path сохраняет реальный регистр. Разные файлы case-sensitive
  каталога получают разные revision и lease key; слепого lower-case нет.

## Reusable API

`scripts/shared-checkout/workspace.mjs` экспортирует production-контракт:

- `createWorkspace({root, stateRoot?, sessionID, taskID, allowedRoots, maxBytes?})`;
- workspace methods: `register`, `status`, `resolve`, `read`, `readTracked`,
  `write`, `delete`, `changes`, `acquireFileLease`, `acquireResourceLease`;
- `WorkspaceError` с bounded `code`;
- `CONTRACT`, `SCHEMA_VERSION`, `ABSENT_REVISION` и default limits.

Методы асинхронны. `write/delete/readTracked/acquireFileLease/
acquireResourceLease` принимают `waitMs`, `recoveryGraceMs` и `AbortSignal`.
`readTracked` возвращает обычные `path/revision/bytes` плюс integer
`generation`; его короткий lease даёт согласованный cooperative snapshot.
Формы `read/write/delete` и CLI v1 не меняются. Lease methods нужны production
callers для составной операции; returned `release()` owner-checked и
idempotent.

SC2 modules экспортируют `commitExact` и `runWithProvenance`. Они потребляют
тот же workspace и не создают альтернативную реализацию path/CAS/lease guards.

## SC3A: guarded OpenCode V2 factory

Production entry `installGuardedTools(ctx, {policy})` находится в
`scripts/shared-checkout/opencode-v2.mjs`. Он использует документированный V2
`ctx.tool.transform` с синхронным editor callback. Trusted `policy` задаёт
`root`, `allowedRoots`, optional `stateRoot` и `taskForSession(sessionID)`.
Session ID берётся только из executor context; task ID, scope, report и writable
roots не принимаются из model input.

Transform заменяет effective builtin IDs `read`, `write`, `edit` и
`apply_patch`. Guarded `edit`/`apply_patch` выполняют text replacement через
реальные `workspace.read` + `workspace.write(expectedRevision)`, а не через
preflight hook. Namespace `shared.checkout` нормализуется V2 runtime в
`shared_checkout`; дополнительные effective IDs:

- `shared_checkout_register` — регистрирует trusted task policy;
- `shared_checkout_status` — читает cooperative task registry;
- `shared_checkout_delete` — удаляет только по current CAS revision;
- `shared_checkout_digest` — возвращает bounded content-free change page.

Каждый file executor сначала применяет workspace path/scope/secret/read-only
guards, затем вызывает `ctx.permission.assert` для фактического canonical
resource. Permission denial/feedback и `WorkspaceError` не превращаются в
успешный tool output. `STALE_BASE` дополнительно сообщает path и требование
reread; чужие bytes не меняются. `context.signal` передаётся CAS operations.

Registration dispose idempotent. `tool.reload()` переигрывает один active
transform без дублирования definitions. Уже захваченный executable snapshot
остаётся неизменным по V2 contract; dispose влияет только на будущие snapshots.
Shell, внешний редактор, прямой filesystem и старый snapshot по-прежнему обходят
factory. Это не sandbox и не revoke уже выданного executor.

## Content digest и cursor

Успешный cooperative write/delete создаёт immutable content-free event
`<path-sha256>-<generation>.json`. Event содержит exact owner session/task,
relative path, revision, generation и timestamp, но не file contents или secret
values. Per-file lease обеспечивает уникальную generation. Общего journal
coordinator нет: разные files не получают repo-wide mutex.

`readContextDigest(workspace, {cursor?, limit?, taskLimit?})` из `digest.mjs`
возвращает максимум 100 changes/tasks за страницу. Opaque cursor содержит только
root identity и UUID server-side snapshot; snapshot дополнительно связан с
trusted session/task, а acknowledged event IDs хранятся в ignored state с TTL
24 часа. Это не timestamp watermark: event, опубликованный параллельно после
scan, остаётся unseen и попадает в следующую страницу. Повтор того же cursor в
той же session/task воспроизводит точку чтения; expired, cross-session,
cross-task, foreign или malformed cursor отклоняется. Ограничение 100 000
acknowledged events даёт
`CURSOR_TOO_LARGE`, а не unbounded output.

Каждая change row имеет `rereadRequired: true`: digest не считается чтением
bytes и не обновляет file revision knowledge модели. Managed event получает
только записанного owner; пересекающийся task scope не используется для догадки.
External/shell writes event не создают и остаются явным bypass, а не ложно
атрибутируются как cooperative owner.

`createDigestPublisher` сериализует concurrent hooks отдельно для каждого
sessionID и обновляет cursor только после успешного
`session.instructions.entry.put`. Поэтому failed update не проглатывает changes;
dispose переводит publisher в закрытое состояние, все concurrent callers ждут
один cleanup promise, затем после завершения pending `put` удаляются все
фактически опубликованные instruction entries. Чужие session chats и synthetic
messages не создаются.

## SC3A offline prototype и admission

Самодостаточный tracked prototype находится в
`scripts/shared-checkout/opencode-candidate/`. Он не зависит от ignored
`.reports`, не экспортирует default plugin entry и требует явной передачи
trusted policy, required gate и refresh gate. Это unit/integration prototype,
а не relocation-ready exact candidate для `.opencode/plugins/charts-qa.js`.
Старые ignored candidate-копии являются историческим evidence и не считаются
публикуемым deliverable.

Live `.opencode/plugins/charts-qa.js`, `scripts/opencode/plugin-compat.mjs`,
`opencode.json`, model/provider/auth/permissions не менялись.

Prototype ждёт required context/secret gate и не проглатывает его FAIL. Если
dispose завершается во время required gate, admit получает
`ADMISSION_DISPOSED`, а новый refresh не запускается. Уже созданные background
operations получают AbortSignal, а concurrent dispose callers ждут один cleanup.
Graphify freshness моделируется после admission как owned background operation.
В fixture
зафиксированы nested budgets: owner `187000 ms`, outer `190000 ms`; outer budget
больше internal deadline + cleanup grace + 5 s и не должен hard-kill owner до
его cleanup. Dispose посылает AbortSignal и ждёт owned operation. Конкретный
public Graphify gate wiring, trusted session→task source и target-relative plugin
entry не доставлены и должны быть выполнены в SC3B. SC3A не запускал refresh и
не утверждает live activation или relocation PASS.

Installed CLI `2.2.5` известен, но actual `ctx.tool.list()` inventory и bundled
SDK types в разрешённом path scope не прочитаны. IDs `read`, `write`, `edit`,
`apply_patch` проверены только offline fixture; aliases вроде
`patch`/`functions_patch` не подтверждены и не добавляются наугад. Prompt hook
доказывает публикацию digest при новом prompt, но не доставку изменений в уже
идущий autonomous tool continuation/context step. Documented mechanism и real
runtime receipts для этого остаются обязательными blockers SC3B.

## Проверка SC1–SC3A owner boundaries

```text
node --test scripts/tests/shared-checkout/*.test.mjs
node --test scripts/tests/opencode/shared-checkout-v2-candidate.test.mjs
```

Race-tests запускают реальные child processes и создают fixtures только внутри
`.reports/environment-unification-orchestration/shared-checkout-sc1/` и
`.reports/environment-unification-orchestration/shared-checkout-sc2/`; SC3A
fixtures/logs/candidate находятся только под одноимённым orchestration-каталогом.
Git init/commit выполняются только внутри SC2 fixtures.
