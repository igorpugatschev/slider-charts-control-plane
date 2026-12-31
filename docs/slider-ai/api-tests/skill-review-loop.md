# Skill Review Loop для Slider AI QA

## Назначение

Skill Review Loop улучшает Codex skills, prompts и roles на основе реальных
QA/SDET задач. Это ручной review-процесс, а не самоизменение агента.

Loop работает постоянно внутри `/home/qa/CodexCLI`: каждая значимая
QA/SDET задача может добавить наблюдение о работе агента, но полное изменение
skills/prompts/roles выполняется только через review record и явное решение.

Текущая витрина наблюдений и backlog оптимизаций хранится в
`docs/slider-ai/api-tests/qa/skill-reviews/current-summary.md`. Пользователь
может открыть её в любой момент и запросить правки/доработки agent layer на
основе накопленного summary.

## Когда запускать

Постоянно наблюдать в каждой значимой QA/SDET задаче:

- где агенту не хватило контекста;
- где инструкция сработала хорошо;
- где возник drift между prompt, role, skill и policy;
- где были лишние tool calls, reindex, чтение файлов или повторы;
- где verification/evidence были неполными.

Полный Skill Review запускать после каждых 3-5 значимых QA задач или раньше,
если повторилась одна из проблем:

- агент записал артефакт не в тот workspace;
- пропустил проверку графа или сбор контекста;
- назвал MCP-находку покрытием без conversion;
- запустил тяжёлый reindex без причины;
- не отделил product defect от environment limitation;
- дал итог без evidence или verification commands.

## Постоянный режим наблюдения

В финале каждой нетривиальной QA/SDET задачи агент должен коротко оценить,
нужно ли добавлять наблюдение в будущий Skill Review:

```text
skill_review_observation:
  needed: yes | no
  reason:
  evidence:
  candidate_owner: prompt | role | skill | policy | memory | none
```

Если `needed: yes`, наблюдение фиксируется в текущем QA summary, release summary
и в `docs/slider-ai/api-tests/qa/skill-reviews/current-summary.md`. Dated review
record `docs/slider-ai/api-tests/qa/skill-reviews/<date>-<topic>.md` создавать
при ближайшем пакетном review. Не создавать отдельный review record для каждого
одиночного шума.

## Источники evidence

- git commits и diffs в `/home/qa/CodexCLI`;
- git commits и diffs в `/home/qa/slider/api-tests`;
- QA summaries, `.reports`, release summaries;
- `docs/slider-ai/api-tests/qa/memory/entries.jsonl`;
- статус графа и результаты поиска;
- финальные ответы Codex, если они содержат команды и результаты.
- `docs/slider-ai/api-tests/qa/skill-reviews/current-summary.md`.
- Перед изменением prompts/skills/roles прогонять
  `docs/slider-ai/api-tests/qa/agent-prompt-regression-checklist.md`.

## Обязательный формат решения

```text
problem:
evidence:
current_instruction:
proposed_change:
validation_scenario:
risk:
decision: accept | reject | defer
```

## Правила принятия изменений

- `accept` только если есть evidence и validation scenario.
- `reject` если проблема единичная, не воспроизводится или правка сделает skill
  слишком общим.
- `defer` если нужен ещё один реальный кейс.
- Один accepted change должен менять минимальный набор файлов.
- Наблюдения без повторяемости или высокого риска копить до batch review, а не
  превращать сразу в правки.
- `current-summary.md` обновлять маленьким patch: новая observation/backlog row,
  изменение status или ссылка на dated review record.

## Запрещено

- Автоматически переписывать skills без review.
- Хранить review loop в `api-tests`.
- Использовать review как замену QA evidence.
- Менять product source repos.
- Сохранять секреты, JWT, cookies, raw traces или персональные данные.

## Verification

Перед коммитом изменений skills/prompts:

```bash
git diff --check
python3 scripts/slider_ai_qa_memory.py context "skill review loop" --limit 3
```

Если изменялись `api-tests` docs/tests, дополнительно:

```bash
.venv/bin/python -m pytest tests/ui_mcp tests/test_check_secrets.py --collect-only -q
```

После коммита проверить актуальность графа `CodexCLI`, если он настроен.
