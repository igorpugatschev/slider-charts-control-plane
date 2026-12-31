# Skill Review: 2026-06-22 branch isolation во всех active prompts

## Scope

| Поле | Значение |
| --- | --- |
| Период review | 2026-06-22 |
| Рассмотренные задачи | Распространить branch isolation и merge-after-approval на все prompt-режимы, которые могут менять `api-tests` |
| Репозитории | `/home/qa/CodexCLI`, `/home/qa/slider/api-tests` |
| Reviewer | CodexCLI |

## Source Tasks

| Задача | Evidence | Outcome |
| --- | --- | --- |
| Не ограничивать branch isolation только `targeted-feature-qa` | User follow-up: сначала внедрить правило создания новых веток и merge после принятия пользователем во все prompts | accepted for implementation |
| Сохранить текущую workflow architecture | Предыдущий анализ и Skill Review Loop поддерживают incremental hardening вместо нового большого workflow | implemented |
| Защитить правило regression gate | `scripts/check-agent-prompt-regression.js` проверял targeted branch gate, но не все active prompts | implemented |

## Observed Behavior

| Behavior | Evidence | Impact |
| --- | --- | --- |
| `targeted-feature-qa` уже имел полный branch gate | Prompt содержит command-level status/branch checks и final `branch_gate` skeleton | Это правило можно использовать как canonical pattern |
| `stage-merged-task-qa`, `qa-release-sdet` и `editor-assets-qa-scan` могли менять `api-tests`, но не требовали отдельную branch/worktree одинаково явно | В prompt-ах были user gate и `APPROVE/REJECT`, но не единый pre-edit branch protocol | Риск попадания непринятых тестов/docs в основную ветку `api-tests` |
| Короткие launch/review prompts могли обходить подробный workflow | `qa-release-sdet-command.md` и `skill-review-loop.md` были компактными и не содержали branch isolation hard rule | Агент мог стартовать задачу из шаблона без branch guardrail |

## Accepted Changes

| File | Change | Validation |
| --- | --- | --- |
| `agents/slider-ai-qa/codex/prompts/stage-merged-task-qa.md` | Добавлен `Branch isolation для api-tests`, pre-edit git команды, final `branch_gate` skeleton | `node scripts/check-agent-prompt-regression.js` |
| `agents/slider-ai-qa/codex/prompts/qa-release-sdet.md` | Добавлен release-level branch gate и merge-after-approval rule | `node scripts/check-agent-prompt-regression.js` |
| `agents/slider-ai-qa/codex/prompts/editor-assets-qa-scan.md` | Для `automation-update`/`full-editor-assets-sdet` добавлен branch gate; scan/design modes оставлены без правок `api-tests` | `node scripts/check-agent-prompt-regression.js` |
| `agents/slider-ai-qa/codex/prompts/qa-release-sdet-command.md` | Добавлен короткий hard rule для отдельной branch/worktree и merge только после `APPROVE` | `node scripts/check-agent-prompt-regression.js` |
| `agents/slider-ai-qa/codex/prompts/skill-review-loop.md` | Добавлен boundary для framework-facing правок в `api-tests` | `node scripts/check-agent-prompt-regression.js` |
| `scripts/check-agent-prompt-regression.js` | Добавлена проверка branch isolation во всех prompt-ах, которые могут менять `api-tests` | `node scripts/check-agent-prompt-regression.js` |
| `scripts/tests/test_agent_prompt_regression.py` | Добавлены negative tests на удаление branch isolation из active prompts | `python3 -m pytest scripts/tests/test_agent_prompt_regression.py -q` |
| `docs/slider-ai/api-tests/qa/agent-prompt-regression-checklist.md` | Checklist теперь проверяет branch gate как общий active-prompts contract | `git diff --check` |
| `docs/slider-ai/api-tests/qa/skill-reviews/current-summary.md` | Зафиксирована implemented observation и новый review record | `git diff --check` |

## Rejected Or Deferred

| Proposal | Decision | Reason |
| --- | --- | --- |
| Создать новый общий workflow вместо patch всех prompt-ов | rejected | Достаточно общего guardrail в существующих режимах; workflow architecture уже работает |
| Требовать branch gate для prompt-ов, которые не меняют `api-tests` | rejected | Это добавило бы шум и ложные блокировки |

## Verification

```bash
node scripts/check-agent-prompt-regression.js
node scripts/check-codex-skills.js
python3 -m pytest scripts/tests/test_agent_prompt_regression.py -q
git diff --check
./scripts/check-agent-layer.sh
```
