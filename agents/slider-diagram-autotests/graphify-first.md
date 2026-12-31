# Graphify-first для Slider Diagram

Для поиска по номеру, функции, дефекту и межрепозиторным контрактам
используйте [локальный GraphRAG](../../docs/slider-diagram-autotests/graphrag.md).
При отказе MCP отдельно фиксируйте результат CLI и причину отказа MCP.

Основной маршрут для Windows, Linux и macOS, Codex и явно назначенного OpenCode.
Применяется при поиске реализации, callers/dependents, затронутых тестов и
документных связей. Не нужен для простого редактирования предоставленного текста.

1. При подготовке ПК [индексируйте все пять продуктовых репозиториев](../../README.md#продуктовые-исходники).
   В задаче выберите только источники функции и её зависимостей. Для каждого
   пройдите шаги ниже отдельно. Для правил и тестов используйте соответственно
   `slider-charts-control-plane` и `charts-autotests`. Методология
   `qa-agent-methodology` входит в control-plane.
2. Выполните `node scripts/graphify-workspace.mjs --ensure <репозиторий>`.
   Это check → один scoped refresh при stale/missing → повторный check.
   Обычная проверка не обновляет все репозитории и не меняет исходники.
3. Прочитайте соответствующую запись ignored
   `.reports/graphify/workspace/registry.json`. `source_root` — исходники;
   `project_path` — центральный каталог индекса. Не подменяйте один другим.
4. Найдите инструменты Graphify в полном tools inventory. Один раз за сеанс
   проверьте реальный `graph_stats(project_path=...)`, затем выполните целевой
   `query_graph` с небольшой глубиной/бюджетом. Уточняйте точный ID через
   `get_node`/`get_neighbors`, путь — через `shortest_path`; параметры берите
   из фактической схемы MCP. Конфиг и зелёный CLI сами по себе не являются query.
5. Прочитайте найденные исходники и тесты для точных условий, diff, oracle и
   проверки связей. Exact identifier/error string допустимо искать scoped `rg`.
   До правки укажите callers/dependents и существующие тесты, а не только имя узла.
6. В `context_gate_v1` сохраните root/SHA, dirty-state/fingerprint, выбранный
   `project_path`, реальные receipts и пробелы. Не используйте поле
   `source_calls` для Graphify. Разделяйте `EXTRACTED`, `INFERRED`,
   неподтверждённые связи и фактическое runtime evidence.

## Свежесть через hook и MCP

`pre-task`/`post-task` hook вызывает
`scripts/graphify-freshness-hook.mjs` для графа текущего control-plane.
Launcher `scripts/run-graphify-mcp.mjs` запускает локальный freshness proxy:
до source tool-call proxy выполняет scoped `--ensure` выбранного репозитория
в отдельном процессе; upstream Graphify вызывается после успешной проверки.
Перед стартом backend проверяется default-граф control-plane.

Если обновление не удалось, MCP возвращает ошибку `FALLBACK_REQUIRED`, а не
результат устаревшего графа. Храните receipt ошибки. Новый MCP-конфиг становится
активным только после штатного переподключения клиента; уже открытая сессия
может продолжать использовать старые tools.

## Fallback и границы доказательства

До прямого discovery без графа запишите `fallback_reason`: `tool-unavailable`,
`transport-closed`, `index-missing`, `index-stale`, `refresh-failed` либо
`result-missing`. Затем разрешены scoped `rg`/read без отдельного запроса.
Пустой результат в свежем графе — повод уточнить имя и прочитать source,
не повторять полную индексацию. `BLOCKED_CONTEXT_GATE` нужен лишь если и
fallback не даёт необходимых доказательств. Не оформляйте причину задним числом.

- Совпадение fingerprint означает свежесть входов, не полноту извлечения.
- Markdown содержит структуру/ссылки, а не полный семантический смысл документа.
- Независимые графы не создают доказанных межрепозиторных рёбер автоматически.
- C#/VSTO, события, IPC, файловые протоколы, динамические импорты и host lifecycle
  требуют source/runtime подтверждения. Отсутствие ребра не доказывает N/A.
- Graphify не заменяет product oracle, installed payload identity, GitLab diff,
  native GUI-проверку или независимый Mac/Windows-вердикт.
- Не запускайте upstream `graphify install` поверх настроенного проекта и не
  запускайте устаревшие инструменты из архивных инструкций.

Настройка путей, symlink и восстановление — [runbook](../../docs/graphify-mcp.md).
