# Async guards и второй CLI batch —21.10.2026

База FWeb0f26e/CP206dfdb; fetch без новых commits. Health OK,
FW4389chunks/495files1164edges, watcheractive, indexedSHA UNKNOWN.
SocratiCode search нашёл helper, unit и прежний async-dependencies audit;
impact helper7callers. Карта связывает runner/config/unit; exact-content
пяти CLI подтверждает literal spawnSync, прежние spec/env и exit semantics.

Следующий batch: percent-external-legend, annotation-lines, annotation-edit,
annotation-delete, gap-connector. Только transport migration; GUI NOT_RUN.

Guards: typed no-floating-promises(ignoreVoid:false), no-misused-promises,
await-thenable в src/config, strict tests и мигрированных CLI. Вне typed pilot
полный типовой аудит пока не заявляется. Blocking rule во всех src/scripts TS:
известные FS/process/ZIP Sync imports/aliases/member calls и Atomics.wait.
Legacy baseline фиксирует hash AST-call и multiplicity, а не blanket file exclude;
новый вызов/новое содержимое отвергается. Dynamic require/computed import и
передача sync-функции стороннему коду не дают доказанного полного call graph.

Oracle guards: deliberate bad snippets lintText должны дать конкретные rule IDs,
await/Promise.all/catch должны пройти. Alias/namespace/quoted member и duplicate
legacy calls проверяются отдельными negative controls. Во время unit не исполнять
эти snippets. CLI проверять только node stub (включая фактическое имя
percent-annotation-delete-history.spec.ts), отдельно exit0/nonzero/stdout/stderr.
Все данные/evidence owned temporary; установка/Office/Р7 не запускаются.

## Реализация и проверка

Добавлены ESLint local AST rule в scripts/eslint, декларации типов и baseline
configs/async-blocking-baseline.json (111идентичностей/115вызовов). Rule учитывает
binding scope и известные import aliases; ключ хеширует точный текст вызова,
поэтому новые аргументы или duplicate превышают baseline. Автообновления нет.
Полный typed аудит остальных сценарных зон пока не заявляется.

Mac:963/963unit PASS22.0s;37focused×2=74PASS12.9s; полный lint/typecheck PASS.
14новых guard cases: реальный ESLint API, включая void Promise и забытый await
Playwright assertion. CLI stub проверяет все10wrapper с exit0/7 и stdout/stderr.
Логи FW artifacts/async-guards-review/{unit,repeat,lint}.log, ignored.
GUI и installation NOT_RUN; product release verdict не меняется.
