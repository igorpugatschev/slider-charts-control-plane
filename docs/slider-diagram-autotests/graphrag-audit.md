# GraphRAG: исходная точка Windows x64, 21.12.2026

Node 24.24.0, Python 3.12.14, pin Graphify 0.9.102. Семь чистых источников
READY/CURRENT, все PARTIAL. SHA и начало sha256-git-visible-v1 из registry:
control-plane 361e5578/40870faaa76d, charts-autotests d3701a40/cd2af4391e98,
Core c1b92271/42ed0366052d, VSTO 90a73c2c/cb108007ce8f,
Office.js 73402d20/879a4ec182f4, Server 99546750/9124cc448a30,
Installers e86f68b3/25d70c490f38. Вики e997d77 пока без графа.

Повтор [пяти запросов](graphrag-plan.md#контрольные-запросы-29168)
через MCP (depth 1, budget 1500), параллельно по проектам, мс с проверкой свежести:
Core 4564 NO_MATCH и 4534 conditionalFormattingParser.ts;
автотесты 2069 NO_MATCH, 5046 и 2284 docs/bugs/29168-cf.md.
Пики работающих python и node на машине 303280128 и 226168832 байт
соответственно (счётчики процессов, без изоляции запроса).
Точный запрос числа не находит отдельный узел; поиск по словам находит
имя файла. Русскому запросу нужен английский термин. Класс
R7ConditionalFormattingParser и заголовки R7-CF-01/02 проверены в исходниках.

По extraction-health ошибки Core относятся к chartSpreadsheetAdapterBase.ts,
chartJSChartDataBase.ts, env.d.ts, validators/table.ts и validators/theme.ts.
В тестах это два больших JSON (platform-parity-manifest, test-architecture-baseline)
и copy-style-incompatible-release.spec.ts. Отчёты и парсер не входят в эти
списки. По графу нельзя исключать влияние на адаптеры или судить о паритете.

`qa-knowledge.mjs bundle --feature conditional-formatting --task 29168`:
8 записей, docs/tests CURRENT. В странице нет 29168. В lookup.mjs taskId
фильтрует только stages; existingClient вернул null, service.json отсутствует.
История этапов недоступна независимо от выдачи вики. Bitrix fetch 29168:
PARTIAL, 99 задач, READ_TASK_FAILED, MAX_TASKS_REACHED, 189 пробелов содержания.
Требования целиком не подтверждены.

Порядок по [ТЗ](graphrag-windows.md): проверка входов → поиск → привязка
фактов Git → проверка контрактов → анализ diff → инструкции → сравнение.
Используем существующую блокировку и проверку снимка graphify-workspace,
прокси и smoke-graphify-workspace-mcp; поиск работает без сервера MCP.
