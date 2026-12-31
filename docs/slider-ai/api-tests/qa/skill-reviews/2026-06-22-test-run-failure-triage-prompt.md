# Skill Review: 2026-06-22 test-run-failure-triage prompt

## Scope

Добавить отдельный execution prompt для post-run repair loop после
`full-test-scenario-run`: ingest run report, failure clustering, role
assignment, root-cause taxonomy, allowed repairs, targeted verification и
docs/mapping/inventory sync.

## Source Tasks

| Source | Evidence |
| --- | --- |
| User request | После полного прогона могут быть падения по разным причинам; нужен prompt, который разбирает отчёт, назначает агентам роли и занимается исправлениями |
| Existing prompt | `full-test-scenario-run.md` создаёт `failed_or_blocked_scenarios` и `classification_summary`, но по умолчанию не меняет тесты |
| Existing policy | Branch isolation обязателен для prompts, которые могут менять `api-tests` |
| Existing skill | `qa-flaky-test-hunter` требует root cause до fix, запрещает sleep-based fixes и не позволяет заявлять product bug без evidence |

## Observed Behavior

Полный прогон создаёт качественный runtime report, но следующий шаг после
падений должен быть отделён от самого запуска. Иначе один prompt начинает
смешивать inventory, runtime execution, failure triage, repair, branch policy и
docs sync.

## Accepted Changes

| Change | Reason | Validation |
| --- | --- | --- |
| Создать `test-run-failure-triage.md` | Нужен отдельный repair-loop после full run | `node scripts/check-agent-prompt-regression.js` |
| Добавить role assignment matrix | Пользователь явно запросил назначение ролей агентам | prompt token coverage |
| Зафиксировать failure taxonomy | Падения имеют разные причины: product, test, framework, fixture/data, env, flaky, xfail/xpass | prompt token coverage |
| Зафиксировать branch isolation для repair | Исправления tests/fixtures/docs должны жить в отдельной ветке до user approval | shared branch gate checks |
| Обновить README и prompt regression checklist | Новый prompt должен быть discoverable и защищён от drift | README/checklist token coverage |

## Deferred

| Item | Reason | Revisit trigger |
| --- | --- | --- |
| Автоматический parser для full-run report -> failure clusters | Сейчас достаточно prompt-level workflow; скрипт стоит добавлять после 1-2 реальных прогонов | Повторяющийся ручной triage одинаковых JUnit/Allure логов |
| Автоматическое назначение sub-agents | Роли должны оставаться явными assignments, основной Codex-сеанс консолидирует результат | Если появится устойчивый multi-agent executor с audit trail |

## Verification Plan

```bash
node scripts/check-agent-prompt-regression.js
node scripts/check-codex-skills.js
python3 -m pytest scripts/tests/test_agent_prompt_regression.py -q
git diff --check
./scripts/check-agent-layer.sh
```

## Result

`test-run-failure-triage.md` добавлен как отдельный prompt после
`full-test-scenario-run`. `current-summary.md` обновлён.
