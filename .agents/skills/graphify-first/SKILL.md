---
name: graphify-first
description: "Используй перед поиском реализации, символов, зависимостей, тестов и связей документов, правкой кода и разбором ошибок в Slider Diagram: slider-charts-control-plane, charts-autotests, slider-charts-core, slider-charts-ms-office, slider-charts-office-js, slider-charts-server, slider-charts-installers. Сначала локальный граф Graphify, затем проверка исходников."
---

# Graphify First — Slider Diagram

## Рабочий маршрут

Для передачи между ПК начните с `node scripts/graphrag.mjs task 29168`
(подставьте свой номер). При `context:UNAVAILABLE` прочитайте `reports` и
`facts` из Git. Сверьте хост и сборку с протоколом. Перед ретестом выполните
`node scripts/graphrag.mjs impact --task 29168`. При UNKNOWN_BUILD_SHA
проверьте происхождение сборки отдельно. Восстановление восьми индексов:
`docs/slider-diagram-autotests/graphrag.md`.

1. На Windows, Linux и macOS подготовь все пять продуктовых графов по README
   control-plane. Для задачи выбери только источники функции и её зависимостей.
   Для правил и тестов используй `slider-charts-control-plane` и `charts-autotests`
   (`qa-agent-methodology` индексируется в составе control-plane). Прочитай
   его запись в ignored `.reports/graphify/workspace/registry.json` относительно
   control-plane. `source_root` — исходники; `project_path` — каталог
   центрального графа. Не подменяй один другим. Для связанных репозиториев
   выполняй отдельные запросы.
2. Выполни `node scripts/graphify-workspace.mjs --ensure <имя-репозитория>`.
   Команда проверяет граф, receipt, HEAD и content fingerprint tracked/untracked
   Git-visible файлов; старый receipt без fingerprint требует refresh. Это
   check → один scoped refresh при stale/missing → повторный check; исправный
   граф не обновляется. Команда читает исходники и пишет кэш только в
   control-plane; checkout/deploy она не разрешает. При сбое сохраняй
   `FALLBACK_REQUIRED` и причину из receipt. Свежесть не равна полноте графа.
3. Найди Graphify в полном реестре tools клиента. Один раз за сессию выполни
   реальный `graph_stats(project_path=...)`, затем целевой
   `query_graph(question=..., depth=1, token_budget=1500, project_path=...)`.
   Конфиг MCP и зелёный `--check` не заменяют успешный ответ инструмента.
4. По возвращённому точному ID вызывай `get_node` или `get_neighbors`; для
   пути — `shortest_path`; `context_filter=["call"]` применяй только когда
   нужны именно call-рёбра. Полные параметры бери из схемы **доступного**
   инструмента, а не документации другой версии.
5. Читай найденные исходники и тесты, когда нужны условия, oracle, точный diff
   или проверка актуальности. Точечный `rg` по установленному scope допустим
   для exact identifier/error string и пробела графа. Нет лимита «три чтения»:
   объём определяется вопросом.
6. Перед изменением укажи callers/dependents и тесты по графу и исходникам.
   Раздели `EXTRACTED`, `INFERRED` и runtime evidence. Продуктовые репозитории
   группы `diagram` остаются read-only: граф и
   чтение не разрешают в них правки.

## Сбой или неполный контекст

При `graph.json not found` проверь выбранный `project_path` и окружение
`GRAPHIFY_OUT` запускающего процесса. Если ошибка содержит старый путь,
переподключи MCP штатно; изменение launcher не обновляет уже работающий
процесс. Копии графов под ошибочный путь не создавай.

Если tools недоступны либо граф отсутствует/устарел после одной попытки
`--ensure`, **до** прямого поиска запиши `fallback_reason`: `tool-unavailable`,
`transport-closed`, `index-missing`, `index-stale`, `refresh-failed`. Если
актуальный граф не содержит нужного символа — `result-missing` без повторной
индексации. Продолжай scoped `rg` и чтением; отдельное разрешение на такой
read-only fallback не требуется. `BLOCKED_CONTEXT_GATE` нужен только если и
fallback не даёт необходимых доказательств.

Устаревший или недоступный граф — не блокер задачи: выполни одну штатную
refresh-команду (`node scripts/graphify-workspace.mjs --ensure <репозиторий>`)
и продолжай; если граф недоступен — читай исходники напрямую. Блокером
становится только отсутствие доказательств после refresh и fallback.

Нельзя оформлять fallback задним числом. В `context_gate_v1` укажи repository
и SHA, dirty-state/fingerprint, выбранный `project_path`, фактические tool
receipts, точные исходники и ограничения свежести. Не записывай Graphify-запросы
как `source_calls` в старых схемах.

## Границы доказательства (desktop-специфика)

- Структурный граф не доказывает: COM/VSTO-события и IPC в
  `slider-charts-ms-office`, lifecycle WebView2/WKWebView и Office/Р-7 хостов,
  файловые протоколы и dynamic imports. Такие связи маркируй `DYNAMIC_RUNTIME`
  и подтверждай runtime-evidence.
- Граф не заменяет product oracle, installed payload identity, GitLab diff,
  независимый Mac/Windows вердикт и native GUI-проверку.
- C#/VSTO и host lifecycle: пустой результат или отсутствие ребра не доказывает
  N/A — проверяй source/runtime.
- Центральный registry не является единым cross-repository графом: межрепозиторное
  поведение подтверждай отдельными запросами и исходниками.

## Типичные ошибки (gotchas)

- У разных версий MCP отличаются имена и возможности. Не выдумывай
  `graphify_impact` или hosted memory API. Используй доступные инструменты Graphify.
- Обрезанный `query_graph` — неполный ответ. Сузь вопрос/глубину или запроси
  конкретный узел; не увеличивай бюджет всего графа без причины.
- Найденное похожее имя не обязательно нужный символ: проверь source path и ID.
  Неоднозначное имя уточни как `path::symbol` или полным ID. `query_graph`
  разбивает вопрос на слова и может вернуть соседнюю тему для несуществующего
  имени; непустой ответ не доказывает exact match — проверь `get_node`.
- Структурный Markdown-граф содержит заголовки и ссылки, а не полный semantic
  context. Для принятой QA-базы читай выбранные документы и stable IDs.
- Windows + case-sensitive каталог репозитория: upstream `graphify.cache._normalize_path`
  применяет `normcase` (нижний регистр) и этим же путём обращается к файловой
  системе, поэтому `file_hash` не находит реальные файлы → `refresh-failed` /
  `FALLBACK_REQUIRED`. Это дефект инструмента (27.10.2026, receipt в
  PROJECT_STATUS Windows-секции). На этом ПК патч применён в `.venv`
  (`scripts/graphify/apply-case-sensitive-path-patch.py`); если после
  `pip install` патч пропал, вернуть его той же командой. Пока патч не
  применён, фиксируй `fallback_reason=refresh-failed` и работай scoped
  rg/read; снятие case-sensitivity с каталогов репозитория меняет семантику
  `core.ignoreCase=false` и требует отдельного решения пользователя.
- PR-tools ориентированы на GitHub. Корпоративный GitLab проверяй отдельным
  gitlab-mcp; Graphify не заменяет exact diff или product oracle.
- Не запускай upstream `graphify install` поверх настроенного проекта и не
  используй системный Python/pip. При сбое зафиксируй причину и границы резервного поиска.

## Дополнительные материалы

- Маршрут и политика свежести в инструкциях сессии:
  `agents/slider-diagram-autotests/graphify-first.md` и раздел AGENTS.md
  «Graphify — основной source-маршрут».
- Хранение, настройка и восстановление: runbook `docs/graphify-mcp.md` от
  корня control-plane.
- Discovery-зеркало этого канона: `.agents/skills/graphify-first/SKILL.md`
  (проектный compatibility-source OpenCode; у Codex — через канон).
