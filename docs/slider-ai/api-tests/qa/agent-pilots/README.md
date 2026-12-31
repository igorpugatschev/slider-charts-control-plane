# Agent pilot reports

## Назначение

Каталог хранит отчёты pilot-запусков AI-agent QA/SDET workflows. Pilot report
нужен, чтобы оценить не только финальный verdict, но и качество работы агента:
контекст, evidence, conversion, автотесты, ложные находки и ручные gaps.

Не храните здесь raw browser traces, screenshots с приватными данными, токены,
cookies, пароли или сырые payloads. В git попадает только очищенный summary.

## Когда создавать отчёт

- Первый запуск нового уровня autonomy из `ai-agent-qa-sdet-roadmap.md`.
- Targeted/stage задача, где агент менял автотесты или делал repair-loop.
- Повторяемый process friction, который может повлиять на skills/prompts/roles.
- Проверка новой практики из open-source/официальных рекомендаций.

## Имя файла

```text
YYYY-MM-DD-<ticket-or-short-scope>.md
```

Примеры:

- `2026-06-19-targeted-editor-color-panel.md`
- `2026-06-19-stage-27890-error-modal.md`

## Шаблон отчёта

```markdown
# Agent pilot: <scope>

| Field | Value |
| --- | --- |
| Date | YYYY-MM-DD |
| Workflow | targeted-feature-qa / stage-merged-task-qa |
| Task | |
| Environment | olddev / stage / local |
| Result | PASS / PASS WITH GAPS / FAIL / BLOCKED BY ENV |

## Context Intelligence

```text
source_projects_queried:
context7_libraries_queried:
context7_skip_reason:
fallback_reason:
confidence:
```

## Agent Outputs

| Output | Path / node id | Status |
| --- | --- | --- |
| Docs updated | | |
| Tests added or updated | | |
| Findings | | |

## Evidence

```text
source_evidence:
runtime_evidence:
test_evidence:
conversion_statuses:
```

## Quality Metrics

| Metric | Value | Notes |
| --- | --- | --- |
| context_gate_compliance | | |
| executable_test_rate | | |
| conversion_rate | | |
| false_positive_count | | |
| repair_attempts | | |
| blocked_by_testability | | |

## Decision

- Verdict:
- Accepted risks:
- Follow-up:

## Skill Review Observation

```text
needed: yes|no
reason:
evidence:
candidate_owner:
```
```
