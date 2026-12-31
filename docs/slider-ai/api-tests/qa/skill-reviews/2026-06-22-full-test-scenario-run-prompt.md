# Skill Review: 2026-06-22 full-test-scenario-run prompt

## Scope

| Поле | Значение |
| --- | --- |
| Период review | 2026-06-22 |
| Рассмотренные задачи | Создать отдельный execution prompt для полного прогона каждого тестового сценария |
| Репозитории | `/home/qa/CodexCLI`, `/home/qa/slider/api-tests` |
| Reviewer | CodexCLI |

## Source Tasks

| Задача | Evidence | Outcome |
| --- | --- | --- |
| Проверить, есть ли prompt для полного прогона | SocratiCode и exact reads показали только `full-release-sdet` и `QA_MASTER_PLAN` Full regression, без отдельного execution prompt | gap confirmed |
| Создать `full-test-scenario-run.md` | User request: inventory -> collect-only -> grouping -> full runtime run -> classification -> report per scenario -> evidence/gaps без изменения тестов по умолчанию | accepted for implementation |
| Закрепить prompt в discovery и regression checks | Новый prompt должен быть discoverable и защищён от drift | implemented |

## Observed Behavior

| Behavior | Evidence | Impact |
| --- | --- | --- |
| `full-release-sdet` шире, чем полный runtime run | Он делает docs/test basis/autotests/manual gaps/release verdict | Для простого полного прогона это слишком тяжёлый workflow |
| `QA_MASTER_PLAN` описывал Full regression как `pytest tests/`, но без agent-facing process | Gate существовал как политика, не как prompt | Агент мог запускать полный suite без единой классификации и report contract |
| `api-tests` уже имеет inventory, markers и слои API/UI/UI MCP/Editor/AI/security | `README.md`, `pyproject.toml`, `scripts/test_inventory.py` | Новый prompt может опереться на существующий framework без новых runner scripts |

## Accepted Changes

| File | Change | Validation |
| --- | --- | --- |
| `agents/slider-ai-qa/codex/prompts/full-test-scenario-run.md` | Добавлен отдельный execution prompt полного прогона | `node scripts/check-agent-prompt-regression.js` |
| `agents/slider-ai-qa/codex/README.md` | Режим зарегистрирован в usage и mode table | `node scripts/check-agent-prompt-regression.js` |
| `docs/slider-ai/api-tests/qa/QA_MASTER_PLAN.md` | Full regression теперь указывает на prompt | `git diff --check` |
| `docs/slider-ai/api-tests/qa/agent-prompt-regression-checklist.md` | Добавлен full-run execution check | `node scripts/check-agent-prompt-regression.js` |
| `scripts/check-agent-prompt-regression.js` | Добавлены required file/tokens для нового prompt | `node scripts/check-agent-prompt-regression.js` |
| `scripts/tests/test_agent_prompt_regression.py` | Добавлены negative tests на удаление ключевых full-run controls | `python3 -m pytest scripts/tests/test_agent_prompt_regression.py -q` |
| `docs/slider-ai/api-tests/qa/skill-reviews/current-summary.md` | Зафиксирована implemented observation | `git diff --check` |

## Rejected Or Deferred

| Proposal | Decision | Reason |
| --- | --- | --- |
| Встроить full-run в `qa-release-sdet.md` | rejected | Release prompt docs-first; full-run нужен как отдельный execution prompt |
| Создать новый runner script | deferred | В `api-tests` уже есть pytest, Allure, inventory и markers; сначала достаточно prompt |
| Менять `api-tests` technical docs | deferred | Пользователь просил prompt; framework-facing docs можно обновить после первого реального pilot run |

## Verification

```bash
node scripts/check-agent-prompt-regression.js
node scripts/check-codex-skills.js
python3 -m pytest scripts/tests/test_agent_prompt_regression.py -q
git diff --check
./scripts/check-agent-layer.sh
```
