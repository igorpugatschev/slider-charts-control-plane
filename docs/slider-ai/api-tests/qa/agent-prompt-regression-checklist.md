# Agent prompt regression checklist

## Назначение

Checklist применяется перед изменением prompts, skills, roles и agent-facing
docs. Цель - ловить drift в агентском слое до того, как он проявится в QA/SDET
задаче.

## Обязательные проверки

| Check | Expected |
| --- | --- |
| Russian artifacts | Все agent-facing артефакты на русском, кроме технических имён и цитат |
| Workspace boundary | `CodexCLI` read/write, `api-tests` только framework, product repos read-only |
| Context Intelligence | Есть graphify-first и Context7 docs freshness rule |
| Mode behavior | Для targeted/stage/release/full-run workflows mode явно ограничивает scope и обязательные артефакты |
| Stop gates | Есть блокирующие условия и ожидаемое действие: `BLOCKED`, `SKIP(reason)`, `manual-only`, `blocked-by-env` |
| Branch gate | Все active prompts, которые могут менять `api-tests`, требуют отдельную branch/worktree до первой правки и содержат `branch_gate`, `api_tests_branch`, `merge_status`, `approval_gate`, `rework_diff_basis` |
| MCP policy | Есть ссылка или совместимость с `mcp-allowlist-policy.md` |
| Evidence contract | Финальный отчёт требует `source_projects_queried`, `context7_libraries_queried`, `context7_skip_reason`, `fallback_reason` |
| Conversion rule | MCP/source/runtime finding не считается coverage без conversion |
| Full run execution | `full-test-scenario-run.md` требует inventory, collect-only, группировку API/UI/MCP/Editor/security, runtime run, classification summary и report path |
| Failure triage and repair | `test-run-failure-triage.md` требует input report, role_assignment, failure taxonomy, repair policy, targeted verification и docs/mapping/inventory sync |
| Verification | Есть `git diff --check`, collect/run или `SKIP(reason)` |
| Human gate | `APPROVE/REJECT` или acceptance verdict не автоматизирован без человека |
| Secrets | Нет вывода JWT/cookies/API keys/passwords |
| Skill Review | Есть `skill_review_observation` или ссылка на Skill Review Loop |
| Codex Skills discovery | Repo skills доступны через `.agents/skills`, descriptions короткие, risky skills explicit-only |

## Быстрая команда проверки

```bash
rg -n "Context Intelligence|Mode behavior|Stop gates|branch_gate|context7_libraries_queried|fallback_reason|skill_review_observation|APPROVE|REJECT" agents/slider-ai-qa/codex docs/slider-ai/api-tests
node scripts/check-codex-skills.js
node scripts/check-agent-prompt-regression.js
git diff --check
```

## Regression verdict

```text
prompt_regression:
  status: PASS|FAIL|PASS WITH GAPS
  files_checked:
  missing_controls:
  follow_up:
```

## Когда checklist обязателен

- Новый prompt.
- Новый skill.
- Изменение role.
- Изменение MCP policy.
- Изменение QA release/targeted/stage workflow.
- Повторяемый agent behavior issue.
