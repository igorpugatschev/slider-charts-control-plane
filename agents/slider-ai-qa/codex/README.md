# Codex CLI слой Slider AI QA

Этот каталог описывает активную модель работы OpenAI Codex CLI для Slider AI
QA/SDET: prompts, roles, skills, references и пример MCP-конфига.

## Как использовать

1. Начинайте задачу из `/home/qa/CodexCLI`.
2. Проверьте доступность графа нужного проекта и выполните `query_graph`.
   Сверьте определения и вызовы по исходникам. Если граф недоступен,
   запишите причину и используйте `git grep` в выбранном репозитории.
3. Для release/SDET цикла используйте prompt:
   `agents/slider-ai-qa/codex/prompts/qa-release-sdet.md`.
4. Для точечной проверки области или pre-release delta используйте prompt:
   `agents/slider-ai-qa/codex/prompts/targeted-feature-qa.md`.
5. Для проверки задачи после merge в `stage` и деплоя на `olddev`, включая
   сравнительный анализ фикса, live acceptance, баг-репорты и автотесты в
   `api-tests`, используйте prompt:
   `agents/slider-ai-qa/codex/prompts/stage-merged-task-qa.md`.
6. Для анализа текущих Flask-артефактов Редактора и составления QA-проверок
   используйте prompt:
   `agents/slider-ai-qa/codex/prompts/editor-assets-qa-scan.md`.
   Его execution guide:
   `agents/slider-ai-qa/codex/skills/editor-assets-sdet/SKILL.md`.
7. Для полного контролируемого прогона всех тестовых сценариев `api-tests`
   используйте prompt:
   `agents/slider-ai-qa/codex/prompts/full-test-scenario-run.md`.
   Это execution prompt: inventory, collect-only, группировка, runtime run,
   классификация и run evidence/gaps без изменения тестов по умолчанию.
8. Если после полного прогона есть падения, flaky, blocked/env или framework
   errors, используйте отдельный repair-loop prompt:
   `agents/slider-ai-qa/codex/prompts/test-run-failure-triage.md`.
   Он разбирает run report, группирует failures, назначает роли, выполняет
   разрешённые исправления в ветке `api-tests` и обновляет evidence/gaps.
9. Skill Review Loop работает постоянно как observation layer. В каждой
   значимой QA/SDET задаче отмечайте, был ли agent behavior issue, process
   friction или удачное правило, которое стоит сохранить. Для review 3-5 задач
   и evidence-based улучшения skills/prompts/roles используйте prompt:
   `agents/slider-ai-qa/codex/prompts/skill-review-loop.md`.
   Текущий summary обновляйте в
   `docs/slider-ai/api-tests/qa/skill-reviews/current-summary.md`.
   Он не применяет self-edits без review.
10. Роли из `roles/` - это профили работы Codex. Используйте их как режим
   текущего сеанса или как явное задание для sub-agent, если такая работа
   отдельно запрошена. Автоматической маршрутизации между ролями нет.
11. Доменные skills из `skills/` применяйте после общих Superpowers workflows.
12. При поиске по активному слою ограничивайте scope
   `agents/slider-ai-qa/codex/`.
13. Перед использованием MCP для `api-tests` проверьте
   `docs/slider-ai/api-tests/mcp-allowlist-policy.md`: MCP-находка не является
   покрытием без conversion в тест, evidence, manual-only или blocked запись.

## Official Codex Skills discovery

Canonical Slider AI QA/SDET skills остаются в
`agents/slider-ai-qa/codex/skills/`.

Official Codex discovery использует `.agents/skills/`, где каждый entry —
symlink на canonical skill directory. Не создавайте вторую копию `SKILL.md`.

Перед изменением skills запускайте:

```bash
node scripts/check-codex-skills.js
node scripts/check-agent-prompt-regression.js
git diff --check
```

Risky skills, включая adversarial audit, security headers и DevTools JS probes,
не должны использовать implicit invocation без отдельного Skill Review.

## Context Intelligence Gate

Для любой нетривиальной Slider AI QA/SDET задачи сначала используйте
`context-engineering`.

Обязательный порядок:

1. По `graphify-first` проверь определения, вызовы и тесты в затронутых репозиториях.
2. Context7 — актуальная документация библиотек/API/CLI:
   `pytest`, `pytest-playwright`, `Playwright`, `HTTPX`, `Pydantic v2`, Allure,
   MCP/Codex/OpenAI SDK.
3. Direct file reads, `rg`, `git diff`, `git log` — только fallback или
   exact-content/branch-specific verification.
4. Fallback фиксируется причиной:
   `missing`, `unavailable`, `stale`, `exact-content`, `branch-specific`.

Ответы о реализации подтверждай исходниками, о внешних API — актуальной документацией.

## AI-agent QA/SDET maturity

Улучшения agent layer ведутся через QA-control документы:

- `docs/slider-ai/api-tests/qa/ai-agent-qa-sdet-research.md`;
- `docs/slider-ai/api-tests/qa/ai-agent-qa-sdet-roadmap.md`;
- `docs/slider-ai/api-tests/qa/agent-evidence-contract.md`;
- `docs/slider-ai/api-tests/qa/agent-prompt-regression-checklist.md`;
- `docs/slider-ai/api-tests/qa/agent-pilot-playbook.md`.
- `docs/slider-ai/api-tests/qa/agent-pilots/`;
- `docs/slider-ai/api-tests/qa/agent-layer-bootstrap.md`.

Перед расширением автономности агента проверь roadmap и pilot playbook. Новый
уровень автономности не включается без evidence, prompt regression и human gate.

## Режимы работы

| Режим | Когда использовать | Основной артефакт | Обязательный результат |
|-------|--------------------|-------------------|------------------------|
| `full-release-sdet` | После обновления `stage` или перед релизным gate | `prompts/qa-release-sdet.md` | docs/test cases/autotests/run evidence/manual gaps |
| `full-test-scenario-run` | Нужно выполнить полный контролируемый прогон всех pytest scenarios | `prompts/full-test-scenario-run.md` | inventory, collect-only, grouped runtime, classification, run evidence/gaps |
| `test-run-failure-triage` | После полного прогона есть падения, flaky, blocked/env или framework errors | `prompts/test-run-failure-triage.md` | failure clusters, role assignment, targeted repairs, verification, docs/gaps |
| `targeted-feature-qa` | Одна фича, ветка или область риска | `prompts/targeted-feature-qa.md` | точечный impact, тесты, ledger и QA-документация |
| `stage-merged-task-qa` | Ветка задачи уже вмержена в `stage` и доступна на `olddev` | `prompts/stage-merged-task-qa.md` | acceptance verdict, diff/runtime анализ, баг-репорты, автотесты |
| `editor-assets-qa-scan` | После сборки Редактора в Flask `BUILD_OUT_DIR` | `prompts/editor-assets-qa-scan.md` + `skills/editor-assets-sdet/SKILL.md` | assets/source-map/runtime/unit-oracle/docs/tests/report цикл |
| `skill-review-loop` | После 3-5 QA задач или повторяемого agent behavior issue | `prompts/skill-review-loop.md` + `skills/skill-review-loop/SKILL.md` | review record, accepted/rejected/deferred skill changes |
| `bugfix-verification` | Проверка исправленного бага | `tester` или `ui-tester` | repro, expected/actual, existing/new tests |
| `docs-test-sync` | Нужно синхронизировать документацию и test basis без runtime gate | `documentalist` + `sdet-reverse-engineering-docs` | обновленные docs/test cases/traceability |

## Исторический контекст

- Активный слой использует prompt templates и Codex roles/skills.
- MCP-настройки представлены как пример для Codex в `config/codex-mcp.example.toml`.
- Allowlist и режимы MCP для `api-tests` описаны в
  `docs/slider-ai/api-tests/mcp-allowlist-policy.md`.
- Все пути к skills/references указывают на `agents/slider-ai-qa/codex/`.
- Прежние Claude/OpenCode настройки удалены из рабочего дерева; исторический
  контекст доступен через git history.

## Минимальный context bootstrap

```text
Прочитай AGENTS.md в /home/qa/CodexCLI.
Затем открой agents/slider-ai-qa/codex/README.md.
Для нетривиальных Slider AI QA/SDET задач используй context-engineering.
Сначала Graphify по CodexCLI, api-tests и затронутым product source repos.
Для API библиотек и инструментов сначала Context7.
Для api-tests можно менять только QA/SDET artifacts.
Продуктовые исходники Slider AI только читать как read-only source feed.
Direct file reads/git fallback только с причиной.
```

## Проверка после изменений

```bash
git -C /home/qa/CodexCLI status -sb
git -C /home/qa/CodexCLI diff --check
node /home/qa/CodexCLI/scripts/check-codex-skills.js
node /home/qa/CodexCLI/scripts/check-agent-prompt-regression.js
node /home/qa/CodexCLI/scripts/sync-secrets-to-env.js
```

Команда пишет в `~/.codex/local-secrets.env`, вне репозитория. Для другого
локального vault задайте `CODEXCLI_SECRETS_ENV` или `--env-path`.

## Ревью слоя

Перед изменением ролей, prompts или skills используйте:
`agents/slider-ai-qa/codex/references/review-checklist.md`.
