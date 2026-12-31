---
name: sdet-reverse-engineering-docs
description: Docs-first SDET Slider AI: создавать/обновлять QA docs из исходников/source/runtime evidence до изменения автотестов.
---

# SDET Reverse Engineering Docs

## Назначение

Создаёт и актуализирует `docs/slider-ai/api-tests/qa/` как рабочую базу
QA-control слоя: сначала знания о поведении Slider AI, затем test design, test
data, автотесты и регресс.

Это не архитектурная документация ради документации. Каждый обновлённый раздел
должен помогать автоматизации: объяснять контракт, сценарий, риск, покрытие,
test data или manual gap.

## Источники

1. Graphify после индексации — первоисточник project knowledge.
2. Runtime evidence: API responses, UI/CDP observations, console/network logs,
   Allure/pytest/MCP results.
3. Fallback к файлам исходников, `rg`, `git diff`, точечному чтению — только если
   данных нет в локальном коде, он недоступен/устарел или нужен branch-specific
   точный контекст.

Продуктовые исходники не править и не ревьюить как разработчик. Defects
оформлять как QA evidence/repro/bug report.

## Когда использовать

- `full-release-sdet` result 1: docs-first перед обновлением автотестов.
- Нет актуальной документации по API/UI поведению, но нужно автоматизировать.
- Изменился API/UI contract, test data или пользовательский сценарий.
- Нужно связать docs -> TC -> autotest -> coverage/manual gap.

## Workflow

1. Проверить context bootstrap: AGENTS, QA memory, git status/env,
   статус Graphify без full update тяжёлых проектов.
2. Сформировать evidence map:
   - project/area;
   - endpoint/UI flow;
   - observed behavior;
   - risk/P-priority;
   - current tests/docs;
   - docs gaps and test gaps.
3. Обновить все затронутые документы из
   `docs/slider-ai/api-tests/qa/` inventory.
4. Для каждого обновления указать, как оно влияет на тесты:
   - new/updated API test;
   - new/updated UI test;
   - MCP smoke case;
   - manual-only gap with reason.
5. Передать `@tester`/`@ui-test-author` готовый test surface и test data.

`/home/qa/slider/api-tests/docs/` использовать только для технических
framework-facing инструкций: запуск тестов, fixtures/config, UI/MCP runner notes
и короткие ссылки на canonical QA-control слой. Не возвращать туда
release-readiness, targeted-feature-qa, local memory stores и agent-facing
инструкции.

## Обязательный QA-control inventory

- `docs/slider-ai/api-tests/README.md`
- `docs/slider-ai/api-tests/mcp-allowlist-policy.md`
- `docs/slider-ai/api-tests/qa/*.md`
- `docs/slider-ai/api-tests/qa/memory/*`
- `docs/slider-ai/api-tests/qa/traceability/*`

## Output Format

```markdown
## SDET Docs Update

### Evidence Sources
- Graphify: PASS/FAIL/SKIP(reason)
- Runtime/API/UI evidence: ...
- Fallback files: SKIP or reason

### Updated Docs
| File | Status | Reason | Test Impact |
|------|--------|--------|-------------|

### Test Surface
| Scenario | Priority | Automation Target | Test Data | Manual Gap Reason |
|----------|----------|-------------------|-----------|-------------------|
```

## Verification

- [ ] Graphify-first соблюдён или fallback явно обоснован.
- [ ] Проверен полный `docs/slider-ai/api-tests/qa/` inventory.
- [ ] Каждая правка docs связана с test design, coverage или manual gap.
- [ ] Нет предложений правок продуктового source.
- [ ] Перед переходом к автотестам закрыт docs gate: `UPDATED / CURRENT / SKIP(reason)`.
