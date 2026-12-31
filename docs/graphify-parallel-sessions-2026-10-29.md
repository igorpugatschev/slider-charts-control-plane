# Graphify: параллельные сессии Windows, 29.10.2026

Результат: восстановлено проектное подключение Codex; реальные MCP-запросы
подтверждены и через native tools текущего клиента, и двумя независимыми
одновременными CLI/MCP-процессами. Это Windows-проверка инфраструктуры, не
продуктовый verdict Slider Diagram и не доказательство работы Mac.

## Причины и изменения

- В начале сессии Graphify отсутствовал в tool inventory. В control-plane не
  было `.codex/config.toml`; пользовательский конфиг не содержал Graphify.
  Штатный `node scripts/run-graphify-mcp.mjs --configure` создал только ignored
  проектные `.codex/config.toml` и `.codex/hooks.json`. Глобальный конфиг не менялся.
- Раньше refresh-lock сразу отклонял второго writer. Теперь `--ensure` ждёт до
  120 секунд и повторно проверяет receipt под lock, переиспользуя готовый граф.
  Явный `--refresh` также ожидает lock. Чужие locks не удаляются автоматически.
- Новый `scripts/graphify-query.mjs` выполняет настоящий initialize → tools/list
  → read-only tools/call через штатный freshness proxy. Это маршрут для уже
  открытых сессий без native tool inventory. `project_path` определяется repo;
  произвольный путь и инструменты записи запрещены. Receipt содержит PID клиента
  и proxy. Ошибки startup сохраняют фактическую диагностику stdout/stderr.

Применялись Graphify-first, Karpathy Guidelines и OpenAI Docs; основание для
project-local MCP: [официальная документация](https://learn.chatgpt.com/docs/extend/mcp).

## Проверки и evidence

Windows / Node22.22.0 / Graphify0.9.94, control-plane/main `1ef6bda`, dirty tree
с сохранёнными параллельными Bitrix-правками; charts-autotests/main `d45d89c`,
чистый source. Product feeds core`77b9dd9a`, MS`57fed5f` не менялись.

| Проверка | Результат |
| --- | --- |
| `node --test scripts/tests/graphify/*.test.mjs` | 23 PASS, 0 FAIL, 2 SKIP: symlink без Windows Developer Mode |
| Два competing writers, recheck и одна extraction | PASS в locks.test.mjs, отдельные процессы |
| Ошибка extractor, чужой/аварийный lock, bounded timeout | PASS; ложный READY и кража lock исключены |
| `smoke-graphify-workspace-mcp.mjs` | PASS всех4графов: stats/query/get_node/neighbors и обратное переключение default |
| `smoke-graphify-parallel.mjs` | PASS: два отдельных client/proxy PID одновременно выполнили query_graph |
| Foreign repo, project_path override, write-tool, missing backend | 4 ожидаемых отказа PASS |
| Native `graph_stats`, `query_graph` | PASS, charts-autotests6582узла/16785рёбер; найден runSubprocess в async-subprocess.ts:L20 |
| Собственный codemap generator / `--check` | PASS,421файл/14primary; использован PYTHONUTF8=1 |
| `node scripts/check-portable-paths.mjs` | FAIL=0; существующие150WARN документации |

Receipts локальны и ignored:

- `.reports/graphify/unit-parallel-20261029.tap`;
- `.reports/graphify/parallel-sessions-20261029.json` — одновременный запуск
  09:28:09–09:28:29UTC (16:28по времени пользователя), реальные ответы и PID;
- `.reports/graphify/native-mcp-20261029.json` — фактические ответы native tools.

`context_gate_v1`: fallback до direct чтения — `tool-unavailable` и
`refresh-failed` (sandbox Git dubious ownership). После адресной команды с
повышенным доступом ensure READY; native tools подключены и проверены реально.
Project paths — `.reports/graphify/workspace/<repo>/`; source roots берутся из
registry и не подменяются project_path. Source fingerprint charts-autotests
`0868fba02ef4f3e46d133c44091ccbc0f1557aa9a59a0fe8cf437fa3d0bb3e06`.
Изменения source/recipe позднее требуют нового ensure; receipts не обещают
бессрочную свежесть. Native query был TRUNCATED47/140 и доказывает найденный
символ, а не полный список зависимостей.

## Эксплуатационные границы

Нельзя гарантировать доступность при отсутствующем runtime, запрещённых правах,
смене source во время extraction или orphan lock. В ходе работы ранний refresh
корректно отказал при изменении snapshot; найденный orphan lock удалён вручную
только после проверки отсутствия ownerPID, дочернего extractor и неизменности
token. Это не автоматическое снятие lock по возрасту. При sandbox отказе нужен
адресный повышенный запуск; глобальный `safe.directory=*` не добавлялся.

Первый auto-review ошибочно классифицировал `--configure` как глобальную
настройку и отклонил действие. После read-only проверки ROOT/целевых путей
повторный review разрешил именно проектную конфигурацию. Блокировки не обойдены.

Пример для старой сессии без native tools:

```powershell
node scripts/graphify-query.mjs graph_stats charts-autotests
node scripts/graphify-query.mjs query_graph charts-autotests '{"question":"runSubprocess","depth":1,"token_budget":1500}'
```

После штатного переподключения MCP доступны native tools. Другие уже открытые
сессии используют тот же CLI; конфиги и кэш Windows не переносятся на Mac.
По поручению пользователя изменения включены в общий checkpoint main вместе
с Bitrix-блоком; обе стороны model/verification/codemap сохранены.
