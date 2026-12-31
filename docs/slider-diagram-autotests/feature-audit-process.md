# Feature audit process Slider Diagram autotests

## Назначение

Feature audit process поддерживает регулярную связь между фичами Slider
Diagram, user stories, автотестами, дефектами и ретестами. Он помогает
выявлять расхождения между ожидаемым поведением, текущими тестами,
регрессиями, flaky-сценариями и фактическим состоянием продукта.

Процесс является частью slider-charts-control-plane и не является частью
передаваемого команде фреймворка автотестов.

## Артефакты

Feature audit loop использует следующие control-plane артефакты. Часть из них
создается в рамках внедрения процесса и следующих задач, поэтому наличие пути в
таблице фиксирует целевое расположение, а не обязательно факт существования
файла на момент описания Task 3.

| Артефакт | Путь | Статус внедрения |
| --- | --- | --- |
| Agent runbook | `agents/slider-diagram-autotests/feature-audit-loop.md` | Agent-facing runbook процесса |
| Manual prompt | `agents/slider-diagram-autotests/prompts/feature-audit-loop.md` | Prompt для ручного запуска |
| Status tracker | `docs/slider-diagram-autotests/feature-audit-status.csv` | Целевой tracker для следующей задачи |
| Reports | `docs/slider-diagram-autotests/reports/` | Целевая папка отчетов для следующих запусков |

## Режимы

### Ручной

Ручной режим используется для полного обзора связки feature -> user story ->
autotest -> defect -> retest. Он подходит для плановой ревизии покрытия,
проверки статусов, поиска пробелов и подготовки следующих задач для
`charts-autotests`.

### Событийный

Событийный режим запускается при появлении качественного сигнала: failed test,
flaky scenario, drift контрактов, UX/logical mismatch, новый дефект, изменение
поведения фичи или появление новой user story. Такой audit выполняется
немедленно и ограничивается затронутой областью.

## Где могут появляться изменения

- `slider-charts-control-plane`: agent-facing prompts, runbook-и, control-plane tracker и отчеты.
- `charts-autotests`: team-facing изменения тестового фреймворка, тесты,
  fixtures, helpers, docs и CI.
- `slider-charts-*`: source feed для анализа изменений продукта; изменения в
  этих репозиториях не выполняются в рамках feature audit loop.

## Регулярность

Полный ручной audit запускается регулярно перед крупными итерациями
автотестов, после заметных изменений в продуктовых фичах, перед расширением
покрытия и перед передачей результатов команде.

Событийный audit запускается немедленно при появлении качественного сигнала,
который может изменить приоритеты покрытия, потребовать нового теста,
ретеста, уточнения user story или фиксации дефекта.

## Проверка tracker

Из корня `slider-charts-control-plane`:

```powershell
node scripts/charts-autotests/validate-feature-audit-status.js
```

Команда проверяет структуру `feature-audit-status.csv`, допустимые статусы и
уникальность `id`. Она не читает секреты и не изменяет product repos.
