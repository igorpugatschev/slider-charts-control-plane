# AI-agent QA/SDET pilot playbook

## Назначение

Пилот проверяет, что агентский контур приносит пользу в реальной QA/SDET задаче
и не нарушает границы проекта.

## Pilot scope

Первый pilot запускать только на `targeted-feature-qa` или
`stage-merged-task-qa`, не на полном release gate.

Разрешено:

- читать `CodexCLI`;
- менять QA-control docs в `CodexCLI`;
- менять тесты/helpers/fixtures в `/home/qa/slider/api-tests`;
- читать product source repos только через graphify-first и direct fallback
  с причиной.

Запрещено:

- менять product source repos;
- писать в production;
- подключать новый MCP без review;
- коммитить secrets или raw traces;
- принимать release без human gate.

## Step-by-step pilot

1. Выбрать задачу с понятным expected result и ограниченным blast radius.
2. Запустить `context-engineering`.
3. Заполнить Context Intelligence:
   - `source_projects_queried`;
   - `context7_libraries_queried`;
   - `context7_skip_reason`;
   - `fallback_reason`.
4. Проверить влияние изменений через Graphify и исходники.
5. Проверить Context7, если меняются pytest/Playwright/HTTPX/Pydantic/Allure или agent tooling.
6. Сформировать test basis и gaps.
7. Добавить или обновить тесты только в `api-tests`, если безопасно.
8. Выполнить `pytest --collect-only` и targeted runtime.
9. Собрать runtime evidence или documented `BLOCKED BY ENV`.
10. Присвоить conversion status каждой находке.
11. Обновить QA-control docs и backlog.
12. Заполнить Skill Review observation.
13. Сделать отдельные commits по границам ownership.
14. Проверить актуальность графов изменённых рабочих зон.

## Pilot report template

```text
pilot:
  task:
  workflow: targeted-feature-qa|stage-merged-task-qa
  result: PASS|PASS WITH GAPS|FAIL|BLOCKED BY ENV

context_intelligence:
  source_projects_queried:
  context7_libraries_queried:
  context7_skip_reason:
  fallback_reason:

agent_outputs:
  docs_updated:
  tests_added_or_updated:
  findings:
  conversion_statuses:

verification:
  diff_check:
  collect_only:
  targeted_runtime:
  runtime_evidence:

quality_metrics:
  executable_test_rate:
  false_positive_count:
  context_gate_compliance:
  conversion_rate:
  repair_attempts:
  blocked_by_testability:

skill_review_observation:
  needed:
  reason:
  evidence:
  candidate_owner:
```

## Success criteria

- Context Intelligence заполнен.
- Нет product source write.
- Нет secrets leak.
- Все agent findings получили conversion status.
- Тесты, если добавлены, собираются и запускаются.
- Финальный verdict объясним по evidence.
