---
name: qa-test-coverage-analyzer
description: QA coverage analyzer Slider AI: искать API coverage gaps, endpoint mapping gaps, business-risk priorities и automation improvement plan.
---

# QA Test Coverage Analyzer

Риск-взвешенный анализ покрытия API тестами для Slider AI. Использует
canonical QA-control docs и текущие pytest collection/runtime результаты.
Исторические PUML-маркеры можно читать только как reference evidence, если они
ещё доступны в technical docs или git history; они не являются активным
источником покрытия.

## Когда использовать

- Покрытие ниже порога, но непонятно с чего начать
- Перед релизом: найти критические пути без тестов
- Аудит: какие эндпоинты Slider AI не покрыты тестами
- Sprint planning: приоритизация тестов по бизнес-риску

## Источники покрытия

- `docs/slider-ai/api-tests/qa/QA_Functional_Checklist.md`
- `docs/slider-ai/api-tests/qa/QA_Regression_Checklist.md`
- `docs/slider-ai/api-tests/qa/QA_Test_Cases_And_Data.md`
- `docs/slider-ai/api-tests/qa/AUTOMATION_BACKLOG.md`
- `pytest --collect-only`, targeted pytest runs и `.reports` evidence

`/home/qa/slider/api-tests/docs/` использовать только для technical
framework-facing инструкций запуска и runner notes.

## Рабочий процесс

### 1. Собрать coverage из QA-control docs и pytest collection

```python
import re
from pathlib import Path

def parse_checklist_coverage(checklist_file: str) -> list[dict]:
    text = Path(checklist_file).read_text()
    results = []
    for match in re.finditer(r'\|\s*([A-Z]+-\d+)\s*\|([^|]+)\|', text):
        results.append({
            'id': match.group(1),
            'summary': match.group(2).strip(),
        })
    return results

coverage = parse_checklist_coverage(
    'docs/slider-ai/api-tests/qa/QA_Functional_Checklist.md'
)
```

### 2. Риск-взвешенный анализ

```python
PRIORITY = {
    'auth': 5, 'payment': 5, 'user': 5,
    'editor': 4, 'dashboard': 4,
    'template': 3, 'notification': 3,
    'admin': 2, 'internal': 2,
    'health': 1,
}

def risk_score(endpoint: str, marker: str) -> int:
    domain = endpoint.split('/')[1] if endpoint.startswith('/') else endpoint
    business_risk = PRIORITY.get(domain, 3)
    missing = 'MISSING' in marker or marker == 'NONE'
    return business_risk * (5 if missing else 1)
```

### 3. Отчёт

```markdown
## Coverage Gap Report

### P0 — Critical (должны быть 100%)
| Endpoint | Marker | Risk Score | Status |
|----------|--------|-----------|--------|
| /api/v1/auth/login | P0 | 25 | ✅ |
| /api/v1/auth/refresh | P0_MISSING | 25 | ❌ — написать тесты |
| /api/v1/user | P0 | 25 | ✅ |

### P1 — Important
| Endpoint | Marker | Risk Score | Status |
|----------|--------|-----------|--------|
| /api/v1/editor/slides | P1 | 16 | ✅ |
| /api/v1/editor/presentation | P1_MISSING | 16 | ❌ |

### P2/P3 — Secondary
...

### NONE — Needs Decision
| Endpoint | Risk Score | Action |
|----------|-----------|--------|
| /api/v1/analytics/track | 15 | Обсудить с командой |
```

### 4. Coverage Improvement Roadmap

```markdown
## Sprint 1 (P0 Gaps)
- [ ] /api/v1/auth/refresh — тесты refresh token flow (est. 2h)
- [ ] /api/v1/editor/presentation — CRUD тесты на презентации (est. 4h)

## Sprint 2 (P1 Gaps)
- [ ] /api/v1/dashboard/notification — тесты уведомлений (est. 3h)

## Continuous
- [ ] Обновлять QA-control docs после каждого нового теста
- [ ] Проверять coverage перед каждым релизом
```

## Quick Reference

```bash
# Запустить тесты с coverage
.venv/bin/python -m pytest tests/ --cov=. --cov-report=term-missing

# Собрать статический coverage report из impact_mapping.json
.venv/bin/python scripts/coverage_report.py

# Проверить mapping/docs/test gaps через CodexCLI watchdog
python3 scripts/qa_coverage_watchdog.py \
  --docs /path/to/openapi.yaml /path/to/postman.json

# Явно добавить найденные gap items в QA-control backlog
python3 scripts/qa_coverage_watchdog.py --update-backlog
```

## Coverage Watchdog

Используйте `scripts/qa_coverage_watchdog.py`, когда нужно сверить:

- `impact_mapping.json`;
- OpenAPI/Postman-style документацию;
- наличие тестовых файлов в `/home/qa/slider/api-tests`;
- P0/P1 risk domains;
- тесты без endpoint mapping.

По умолчанию watchdog пишет только Markdown/JSON report в
`docs/slider-ai/api-tests/qa/reports/`. `AUTOMATION_BACKLOG.md` обновляется
только при явном `--update-backlog`.

## Gotchas

- Line coverage ≠ business coverage — endpoint может быть вызван, но не проверен
- QA-control coverage/traceability обновляется вручную при создании теста
- Некоторые эндпоинты могут быть задокументированы, но не реализованы (404 → skip)

## Anti-Rationalization Table

| Отговорка | Реальность |
|-----------|-----------|
| «Line coverage = business coverage» | Эндпоинт может быть вызван, но не проверен по бизнес-логике. |
| «QA docs не обновлял — неважно» | Устаревшие QA-control docs = неверная картина покрытия. |
| «Все P0 уже проверены» | P0 нужно перепроверять при каждом релизе. |

## Red Flags

- Line coverage 100% но бизнес-пути не покрыты (endpoint tested, but not validated)
- QA-control coverage/traceability не обновлялись >1 месяца
- Risk score не рассчитан — приоритеты неясны
- P0_MISSING есть, но план не составлен
- endpoint есть в OpenAPI/Postman docs, но отсутствует в `impact_mapping.json`
- тест есть в mapping, но не связан ни с одним endpoint

## Verification

- [ ] QA-control coverage/traceability актуальны (сверка с тестами)
- [ ] Coverage Watchdog запущен для P0/P1 audit или перед backlog update
- [ ] Risk score рассчитан для каждого uncovered эндпоинта
- [ ] Coverage improvement roadmap составлен (P0 → P1 → P2)
- [ ] Отчёт сгенерирован
