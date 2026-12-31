# Slider AI Codex Layer Review Checklist

## Терминология

- [ ] Роли описаны как Codex profiles, а не OpenCode subagents.
- [ ] Нет устаревших ссылок на `.opencode`, `.claude`, `.promts` в active layer.
- [ ] Active layer не ссылается на удалённые архивные директории.

## Workflow

- [ ] Для задачи выбран один режим: `full-release-sdet`, `targeted-feature-qa`,
  `bugfix-verification` или `docs-test-sync`.
- [ ] Graphify использован первым источником.
- [ ] Fallback к файлам явно объяснен.
- [ ] Product repos не редактируются.
- [ ] Skill Review observation заполнен для нетривиальной QA/SDET задачи:
  `needed`, `reason`, `evidence`, `candidate_owner`.
- [ ] Если `needed=yes`, обновлён
  `docs/slider-ai/api-tests/qa/skill-reviews/current-summary.md`.
- [ ] Если накопилось 3-5 задач или повторяемый agent behavior issue, создан
  review record в `docs/slider-ai/api-tests/qa/skill-reviews/`.
- [ ] Проверить prompt/skill regression по
  `docs/slider-ai/api-tests/qa/agent-prompt-regression-checklist.md`.

## QA/SDET артефакты

- [ ] Docs ownership проверен перед созданием новых документов.
- [ ] Test basis связан с test cases/test data/traceability.
- [ ] Autotests обновляются только после docs/test-surface evidence.
- [ ] Manual-only gaps имеют причину отсутствия автоматизации.

## Verification

- [ ] `rg` не находит устаревшие active-layer ссылки.
- [ ] `git diff --check` чистый.
- [ ] Для `CodexCLI` и `api-tests` записаны результаты запросов Graphify или причины прямой проверки исходников.
- [ ] Если изменялись инструкции `api-tests`, strict secrets scan прошел.
