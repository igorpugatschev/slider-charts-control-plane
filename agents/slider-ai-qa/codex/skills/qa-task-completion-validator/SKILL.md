---
name: qa-task-completion-validator
description: QA completion validator Slider AI: проверять docs, test cases, automation, run evidence, manual gaps и human gate перед release approval.
---

# QA Task Completion Validator

SDET-gate для проверки, что QA-задача завершена доказуемо: документация
актуализирована, test surface покрыт автотестами где возможно, результаты
прогонов зафиксированы, а manual-only gaps объяснены.

## Когда использовать

- Перед пользовательским `APPROVE/REJECT`
- После обновления docs/test cases/autotests
- После полного регресса API/UI/MCP
- Перед snapshot/memory capture внутри `full-release-sdet`

## 6 областей проверки

### 1. Knowledge Source

- [ ] Graphify использован первым источником знаний
- [ ] Fallback к исходникам/`rg`/`git diff` явно объяснён, если был
- [ ] Продуктовые исходники не изменялись

### 2. Docs First

- [ ] Просканированы релевантные разделы `docs/slider-ai/api-tests/qa/`
- [ ] Обновлены QA-control docs/contracts/test basis
- [ ] Документация указывает на test surface, а не живёт отдельно

### 3. Test Design

- [ ] Обновлены test cases
- [ ] Обновлены test data
- [ ] Traceability связывает docs -> API/UI/MCP сценарии -> тесты
- [ ] Manual-only сценарии имеют причину отсутствия автоматизации

### 4. Automation

- [ ] API/UI/MCP автотесты добавлены или обновлены там, где это возможно
- [ ] Новые тесты проверяют бизнес-результат, а не только HTTP 200/видимость
- [ ] Тесты не используют hardcoded credentials/URLs/secrets

### 5. Run Evidence

- [ ] Existing tests и new tests запущены и зафиксированы раздельно
- [ ] Полный регресс API/UI/MCP запущен для релизного gate
- [ ] FAIL/SKIP имеют причину, ссылку на баг/evidence или manual gap

### 6. Release Gate

- [ ] Подготовлен пакет ручной проверки для пользователя
- [ ] User decision gate `APPROVE/REJECT` явно зафиксирован
- [ ] После APPROVE готов snapshot и memory capture

## Validation Output

```markdown
## VALIDATION STATUS: APPROVED / REJECTED

### Critical Issues
- [ ] [HIGH] [scenario] — нет автотеста и нет manual-only причины

### Evidence
- Docs updated: yes/no
- Test cases/test data updated: yes/no
- Autotests run: existing/new/regression
- Manual gaps package: yes/no

### Recommendation
REJECT — critical issue: release gate не имеет достаточного QA evidence
```

## Gotchas

- Документация без привязки к тестам не закрывает SDET-задачу
- Нельзя подменять автопокрытие ручным сценарием без причины
- Локальная сборка/Docker/env не являются gate, если задача тестируется на olddev

## Anti-Rationalization Table

| Отговорка | Реальность |
|-----------|-----------|
| «Документация потом» | В этом процессе docs — первый результат анализа. |
| «Ручной кейс достаточно» | Нужна причина, почему сценарий нельзя автоматизировать сейчас. |
| «Graphify не нужен, я прочитал файл» | Graphify-first обязателен после индексации. |

## Red Flags

- Нет evidence map
- Нет обновления `docs/`
- Нет test data для новых сценариев
- Нет разделения existing/new/regression run results
- Product source изменён из QA repo/process

## Verification

- [ ] Docs актуализированы до тестов
- [ ] Автотесты обновлены после docs/test surface
- [ ] Все автотесты запущены или невозможность запуска объяснена
- [ ] Manual package готов для неавтоматизированных сценариев
- [ ] APPROVE/REJECT gate подготовлен
