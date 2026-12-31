---
name: context-engineering
description: Обязательный context gate для нетривиальных Slider AI QA/SDET задач: Graphify, Context7, AGENTS.md, QA memory, env/tests до правок или verdict.
---

# Context Engineering

## Overview

Правильная загрузка контекста критична для качества Codex-сеанса. Этот skill
является обязательным Context Intelligence Gate для нетривиальных Slider AI
QA/SDET задач: сначала постоянная проектная память через Graphify, затем
актуальная документация библиотек через Context7, затем точечные файлы и runtime
evidence.

## Когда использовать

- Любая нетривиальная QA/SDET задача по Slider AI.
- Начало новой сессии.
- Переключение между задачами.
- Перед добавлением или изменением автотестов в `api-tests`.
- Перед verdict `PASS`, `FAIL`, `APPROVE`, `REJECT`, `PASS WITH GAPS`.
- Когда задача затрагивает продуктовые исходники Slider AI как read-only source feed.
- Когда задача зависит от актуального API библиотек или инструментов:
  `pytest`, `pytest-playwright`, `Playwright`, `HTTPX`, `Pydantic v2`, Allure,
  MCP/Codex/OpenAI SDK.
- Когда качество ответов Codex-сеанса снизилось.
- Когда Codex-сеанс начал делать неверные предположения о проекте.

## Context Sources

### Source 0: QA process memory
```
python3 scripts/slider_ai_qa_memory.py context "{task keywords}" --limit 5
```
Содержит: reusable QA scenarios, decisions, known issues, project persona.
Не заменяет Graphify для code impact.

### Source 1: AGENTS.md (всегда)
```
cat AGENTS.md
```
Содержит: архитектуру, фикстуры, gotchas, команды, окружение.

### Source 2: Codex Slider AI QA структура
Проверить наличие:
```
ls agents/slider-ai-qa/codex/skills/ agents/slider-ai-qa/codex/roles/ agents/slider-ai-qa/codex/prompts/ 2>/dev/null
```
Содержит: доступные skills, roles, prompts и references.

### Source 3: Проверка исходников

Используй `graphify-first`. Сверь найденные определения и вызовы с текущим HEAD и тестами.

### Source 4: Context7 docs freshness gate

Context7 используется для актуальной документации библиотек, framework API, CLI
и SDK. Он не хранит project memory и не заменяет Graphify. Он обязателен,
когда агент проектирует или меняет код/тесты, зависящие от API библиотек или
инструментов, где устаревшее знание может привести к ложному тесту или
нерабочему helper.

Использовать Context7 перед реализацией или ревью кода, если задача касается:

- `pytest`, fixtures, marks, hooks, `pytest-playwright`;
- Playwright locator/assertion/network mocking/trace APIs;
- HTTPX clients, timeouts, retries, exceptions;
- Pydantic v2 models, validation, serialization;
- Allure attachments/steps/results;
- MCP/Codex/OpenAI SDK при задачах agent layer.

Не отправлять в Context7 секреты, приватные payloads, токены, email/password или
полные proprietary snippets. Запрос должен быть коротким и описывать API-вопрос,
например: `Playwright Python route mock fulfill JSON response`.

### Source 5: .env и окружение
```
cat .env 2>/dev/null | grep -v -i pass | grep -v -i secret | grep -v -i token
```
Основные переменные: TEST_ENV, BASE_URL, DB_HOST

### Source 6: QA-control и technical docs
```
ls docs/slider-ai/api-tests/qa/*.md 2>/dev/null
ls /home/qa/slider/api-tests/docs/ui/*.md 2>/dev/null
ls /home/qa/slider/api-tests/docs/dev_guide/*.md 2>/dev/null
```

Основные QA-control документы живут в `docs/slider-ai/api-tests/qa/`.
`/home/qa/slider/api-tests/docs/` используется только как technical
framework-facing слой: запуск тестов, fixtures/config, UI/MCP runner notes и
короткие ссылки на canonical docs.

### Source 7: Существующие тесты (для новых тестов)
Посмотреть существующий тест в той же категории как образец стиля.

## Context Packing

Для сложных задач формируй контекстный пакет:
1. Цель задачи (одна строка).
2. QA process memory relevant entries.
3. AGENTS.md relevant sections.
4. Branch, SHA, affected symbols and callers.
6. Context7 docs lookup results for touched libraries/API, or explicit `SKIP`
   reason if no external library/API knowledge is involved.
7. Пример существующего теста или helper в той же категории.
8. QA-control doc или technical framework doc, если нужен.
9. Fallback reads with reason: `missing`, `unavailable`, `stale`,
   `exact-content`, `branch-specific`.

## File Discovery Rules

| Нужно | Инструмент |
|-------|-----------|
| Найти файл по имени | glob **/name* |
| Найти определение или текст | `git grep` |
| Проверить связи | `graphify-first`, затем исходники и тесты |
| Содержимое файла | read только fallback, если данных нет в локальном коде или нужен exact content |

## When NOT to load context

- Простой вопрос (не требует полного контекста)
- Уже загружено в этой сессии
- Задача изолирована (один файл, ясный scope)

## Anti-Rationalization Table

| Отговорка | Реальность |
|-----------|-----------|
| «Я помню этот проект» | Память ненадёжна. Загрузи контекст. |
| «Это просто, не нужно» | Простые задачи страдают от неправильных предположений. |
| «Я уже загружал контекст» | Если переключился между задачами — контекст мог устареть. |

## Red Flags

- Агент использует несуществующие фикстуры/переменные
- Агент пишет тесты в стиле, отличном от существующих
- Агент не знает про auth_token / second_auth_token
- Агент предполагает URL, отличный от settings

## Verification

- [ ] AGENTS.md прочитан.
- [ ] QA process memory проверена или явно `SKIP`.
- [ ] Применимый prompt/role/skill определён.
- [ ] статус Graphify проверен для `CodexCLI`, `api-tests` и затронутых
      product source repos.
- [ ] Graphify использован как primary knowledge source для project/source
      intelligence.
- [ ] Context7 использован для актуальной документации библиотек/API/CLI или
      явно `SKIP: external docs not needed`.
- [ ] File/git fallback применён только с причиной
      `missing/unavailable/stale/exact-content/branch-specific`.
- [ ] Примеры существующего кода или тестов изучены перед изменениями.
- [ ] Product source repos использованы только как read-only source feed.
