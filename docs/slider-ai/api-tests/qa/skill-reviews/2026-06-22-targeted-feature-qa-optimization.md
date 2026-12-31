# Skill Review: 2026-06-22 оптимизация targeted-feature-qa

## Scope

| Поле | Значение |
| --- | --- |
| Период review | 2026-06-22 |
| Рассмотренные задачи | Оптимизация ежедневного prompt `targeted-feature-qa` |
| Репозитории | `/home/qa/CodexCLI`, `/home/qa/slider/api-tests` |
| Reviewer | CodexCLI |

## Source Tasks

| Задача | Evidence | Outcome |
| --- | --- | --- |
| Оптимизировать ежедневный Targeted Feature QA prompt | Пользователь запросил подробный план оптимизации и затем approved выполнение с делегированием/контролем | accepted for implementation |
| Зафиксировать branch isolation для `api-tests` как исполнимый gate | `targeted-feature-qa.md` и `TARGETED_FEATURE_QA_FLOW.md` уже содержали branch isolation и approval gate | сохранить правило и сделать command-level |
| Усилить prompt regression | `scripts/check-agent-prompt-regression.js` проверял общий evidence contract, но не защищал новые targeted controls | добавить targeted-specific checks и negative tests |

## Observed Behavior

| Behavior | Evidence | Impact |
| --- | --- | --- |
| Prompt содержал нужные правила, но был упакован в один линейный список с `2a/5a` | Старый `Обязательный процесс` смешивал context, branch, impact, implementation, verification и reporting | Агент мог пропускать stop conditions или выполнять шаги не в том порядке |
| Branch isolation был описан, но без command-level pre-edit protocol | Branch fields были в отчёте, но минимальные команды перед первой правкой не были явными | Повторная проверка после доработок могла потерять diff basis |
| Docs/mapping/inventory sync был в AGENTS и unified gate, но не рядом с решением о правках `api-tests` | AGENTS требует обновить mapping/inventory/docs или записать `SKIP(reason)` после изменений `api-tests` | Агент мог изменить тесты и вспомнить об artifacts только на финальном gate |
| Финальный отчёт был списком тем, а не стабильным skeleton | Старый prompt перечислял поля без фиксированной структуры | Повторная проверка задачи после возврата на доработку могла стать несравнимой |

## Candidate Changes

```text
problem: Targeted Feature QA prompt слишком плотный и линейный.
evidence: Существующий prompt содержит нужные controls, но смешивает фазы и использует 2a/5a numbering.
current_instruction: Один mandatory process list.
proposed_change: Разбить процесс на phases: Context, Branch, Scope, Test basis, Implementation, Verification, Docs/index, Report.
validation_scenario: Агент запускает single-section QA и может назвать текущую фазу, required evidence и следующий gate.
risk: medium; широкий rewrite мог случайно удалить существующие gates.
decision: accept
```

```text
problem: Stop conditions разбросаны по prompt.
evidence: Branch approval, Context7, side effects, runtime evidence и secrets rules жили в разных местах.
current_instruction: Отдельные правила внутри process/readiness sections.
proposed_change: Добавить компактный блок Stop gates с ожидаемым действием.
validation_scenario: Агент видит dirty api-tests или отсутствие runtime evidence и возвращает BLOCKED/SKIP вместо silent continuation.
risk: low; это консолидация существующих правил.
decision: accept
```

```text
problem: Финальные отчёты недостаточно стабильны для повторной проверки после доработок.
evidence: Старый final report был bullet list.
current_instruction: "Сообщи кратко" и список полей.
proposed_change: Добавить stable report skeleton с branch_gate, context_intelligence, evidence, changes, verification и skill_review_observation.
validation_scenario: Возвращённая задача может быть перепроверена от api_tests_branch/rework_diff_basis без переписывания отчёта заново.
risk: low; evidence contract fields сохранены.
decision: accept
```

## Accepted Changes

| File | Change | Validation |
| --- | --- | --- |
| `agents/slider-ai-qa/codex/prompts/targeted-feature-qa.md` | Добавлены `Mode behavior`, executor split, command-level branch gate, `Stop gates`, phased process и stable final report skeleton | `node scripts/check-agent-prompt-regression.js`, `./scripts/check-agent-layer.sh` |
| `docs/slider-ai/api-tests/qa/TARGETED_FEATURE_QA_FLOW.md` | Canonical flow синхронизирован по mode behavior, stop gates, branch gate и docs/mapping/inventory sync | `git diff --check`, prompt regression |
| `docs/slider-ai/api-tests/qa/agent-prompt-regression-checklist.md` | Checklist теперь явно проверяет mode behavior, stop gates, branch gate и `skill_review_observation` | `node scripts/check-agent-prompt-regression.js` |
| `scripts/check-agent-prompt-regression.js` | Добавлены targeted-specific token checks для новых mandatory controls | `node scripts/check-agent-prompt-regression.js` |
| `scripts/tests/test_agent_prompt_regression.py` | Добавлены negative tests на удаление targeted controls | `python3 -m pytest scripts/tests/test_agent_prompt_regression.py -q` |
| `docs/slider-ai/api-tests/qa/skill-reviews/current-summary.md` | Зафиксирована implemented observation без дубля branch isolation observation | `git diff --check` |

## Rejected Or Deferred

| Proposal | Decision | Reason |
| --- | --- | --- |
| Создать новый большой workflow | rejected | Текущий workflow зрелый; evidence поддерживает incremental hardening |
| Скопировать полный evidence contract в prompt | rejected | Prompt должен ссылаться на contract и давать короткий report skeleton |
| Добавить доменные SVG/crop/Business account rules в prompt | deferred | Эти знания должны жить в skills/current-summary/backlog, а не в generic daily prompt |

## Verification

```bash
node scripts/check-agent-prompt-regression.js
node scripts/check-codex-skills.js
python3 -m pytest scripts/tests/test_agent_prompt_regression.py -q
git diff --check
./scripts/check-agent-layer.sh
python3 scripts/slider_ai_qa_memory.py context "skill review loop targeted feature qa" --limit 3
```

## Follow-Up

| Item | Owner | Trigger |
| --- | --- | --- |
| Добавить автоматическую проверку заполненности final report skeleton | CodexCLI | Если в реальных Targeted Feature QA задачах агенты снова пропускают branch/evidence fields |
