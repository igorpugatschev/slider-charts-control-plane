# Slider AI QA Agents

Этот каталог хранит agent/operator layer для QA и SDET работы по Slider AI.
Он вынесен из `/home/qa/slider/api-tests`, чтобы сам проект автотестов
оставался проектом тестового фреймворка, а настройки нейросетей жили в общем
workspace `/home/qa/CodexCLI`.

## Активный слой

Используйте `codex/` как текущую рабочую модель для OpenAI Codex CLI:

- `codex/README.md` - как запускать workflow в Codex CLI;
- `codex/prompts/qa-release-sdet.md` - основной prompt для release/SDET цикла;
- `codex/roles/` - роли аналитика, тестировщика, документалиста, UI и архивариуса;
- `codex/skills/` - доменные Slider AI QA/SDET skills;
- `codex/references/` - правила документации, Graphify QA mode, security/runtime справочники;
- `codex/config/codex-mcp.example.toml` - пример MCP-настроек для Codex.

## Рабочая модель

`codex/` - активный слой инструкций для OpenAI Codex CLI. Это не автономная
система маршрутизации и не OpenCode-конфиг. Роли и skills используются как
читаемые профили/инструкции для текущего Codex-сеанса или для явно запрошенных
sub-agent задач.

Устаревшие Claude/OpenCode/.promts файлы не хранятся в рабочем дереве. Если
нужно восстановить исторический контекст миграции, используйте git history.

## Главные правила

- Все вопросы по Slider AI сначала идут в Graphify.
- MCP для `api-tests` используется только по allowlist:
  `docs/slider-ai/api-tests/mcp-allowlist-policy.md`.
- Skill Review Loop работает постоянно внутри `CodexCLI`:
  `docs/slider-ai/api-tests/skill-review-loop.md`. После каждой значимой
  QA/SDET задачи фиксируйте process observations; полный review запускайте
  после 3-5 задач или при повторяемом agent behavior issue.
  Текущий summary обновляйте в
  `docs/slider-ai/api-tests/qa/skill-reviews/current-summary.md`.
- `/home/qa/slider/api-tests` - read/write только для QA/SDET docs,
  тестов, fixtures, reports и automation.
- Продуктовые исходники Slider AI - read-only source feed.
- Секреты не хранить в этих файлах; значения ключей не выводить в отчеты.
