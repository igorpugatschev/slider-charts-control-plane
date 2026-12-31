---
name: qa-agent-memory
description: QA process memory Slider AI: читать/сохранять reusable QA lessons, known issues и post-APPROVE learning без замены Graphify source intelligence.
---

# QA Process Memory

`qa-agent-memory` — историческое имя skill. По смыслу это QA process memory:
короткие записи о правилах, сценариях, решениях и known issues.

## Overview

Lightweight memory layer for Slider AI QA process. It complements Graphify:

- Graphify: code search, symbols, impact, dependency graph.
- QA process memory: process knowledge, scenarios, decisions, known issues, user
  preferences, and reusable QA observations.

The local store lives in
`docs/slider-ai/api-tests/qa/memory/entries.jsonl` and is queried through
`scripts/slider_ai_qa_memory.py`. It uses no Docker and no external database.

## Когда использовать

- Начало QA-сессии или `full-release-sdet`.
- Codex-сеанс повторяет уже решённый процесс.
- Нужно вспомнить known issue, flaky pattern, project decision или SOP.
- Graphify завис/недоступен, но нужен process context.
- После APPROVE/REJECT нужно сохранить reusable learning.
- После Skill Review Loop сохранить sanitized reusable learning, если accepted
  change меняет устойчивое правило поведения агента.

## Рабочий процесс

1. Перед задачей найти релевантную память:

```bash
python3 scripts/slider_ai_qa_memory.py context "{task_or_keywords}"
```

2. Использовать найденное как hints, а не как единственный источник истины.
3. Для кода всё ещё использовать Graphify или точечный read.
4. После важной задачи сохранить sanitized learning:

```bash
python3 scripts/slider_ai_qa_memory.py add \
  --type scenario \
  --title "<short reusable title>" \
  --tags "qa,area,tool" \
  --source "<task/command/report>" \
  --body "<short sanitized reusable fact>"
```

## Memory Types

| Type | Meaning |
|------|---------|
| `atom` | атомарный факт |
| `scenario` | повторяемый QA-сценарий |
| `workflow` | процесс или gate |
| `decision` | решение и обоснование |
| `known_issue` | подтверждённая проблема/flaky/quirk |
| `persona` | устойчивое правило пользователя или проекта |

## Safety

- Не сохранять JWT, cookies, passwords, raw Authorization, персональные email.
- Не сохранять raw browser traces, screenshots с данными, полные логи.
- Скрипт редактирует очевидные secrets, но review обязателен.
- Memory entry не заменяет проверку командой или source-of-truth документом.

## Verification Checklist

- [ ] Перед задачей выполнен memory context/search или указан `SKIP` с причиной.
- [ ] Для code impact использован Graphify/точечное чтение, а не только memory.
- [ ] Новые memory entries sanitized.
- [ ] Запись короткая, reusable и содержит source.
