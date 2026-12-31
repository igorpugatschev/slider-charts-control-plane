---
name: slider-ui-testing
description: UI automation Slider AI: pytest-playwright, Playwright locators, public/auth flows, Allure, olddev/stage smoke и debug evidence.
---

## Methodology Boundary

Generic methodology comes from Superpowers. Use relevant Superpowers skills
before this domain skill:

- `using-superpowers` for skill selection;
- `systematic-debugging` for UI failures/flaky/unknown runtime behavior;
- `test-driven-development` when changing or adding UI test behavior;
- `verification-before-completion` before reporting PASS/done.

This skill only defines Slider AI UI automation specifics.

## Стек

- pytest-playwright, chromium (основной), firefox/webkit (cross-browser)
- Allure для отчётов

## Фазы тестирования

| Фаза | Описание | Маркер |
|------|----------|--------|
| Phase 0 | Публичные страницы (landing, privacy policy) | `@pytest.mark.ui` |
| Phase 1 | Авторизованный дашборд/редактор | `authed_page` фикстура |
| Phase 2 | Responsive (desktop 1440×900, tablet 768, mobile 375) | Параметризация viewport |
| Phase 3 | Clipboard cross-tab copy/paste | `pytest.skip` (BUG-004) |

## SDET Docs-First Flow

1. Получить test surface из `docs/slider-ai/api-tests/qa/`,
   `sdet-reverse-engineering-docs` и Graphify. Product source читать
   только как read-only fallback evidence.
2. Обновить `docs/slider-ai/api-tests/qa/QA_Test_Cases_And_Data.md` и manual
   gaps/traceability в canonical QA-control слое.
3. Написать/обновить `tests/ui/test_*.py` или `tests/ui_mcp/smoke_cases.json`.
4. Запустить UI tests и отдельно зафиксировать existing/new/regression results.
5. Невозможность автоматизации оформить как manual-only gap с причиной.

`/home/qa/slider/api-tests/docs/` использовать только для технических
framework-facing инструкций: запуск UI/MCP тестов, fixtures, runner notes,
локаторы/стабильность и короткие ссылки на canonical QA-control docs.

## Авторизация

- `auth_storage_state` — логин через форму, сохранение storage state
- `authed_context` — browser context с загруженным storage state
- `authed_page` — готовая страница с авторизацией

## Запуск

```bash
# UI-тесты
.venv/bin/python -m pytest tests/ -m ui -v

# С браузером
.venv/bin/python -m pytest tests/ -m ui --headed

# С трассировкой
.venv/bin/python -m pytest tests/ -m ui --tracing=retain-on-failure

# Cross-browser
.venv/bin/python -m pytest tests/ -m ui --browser chromium --browser firefox
```

## Отладка

playwright show-trace trace.zip

## Gotchas

- **BUG-004** (cross-tab clipboard) — не работает на сервере, pytest.skip
- **Playwright в CI** — chromium устанавливается через `playwright install chromium` в before_script
- **Нет data-testid** — пока используем role/text/CSS локаторы
- **Product source** — только read-only evidence; UI-тесты не правят frontend/backend

## Подробнее

Смотри `UI_REFERENCE.md` — настройка, фикстуры, шаблон теста, локаторы.

## Anti-Rationalization Table

| Отговорка | Реальность |
|-----------|-----------|
| «UI тест — просто скриншот» | Скриншот не проверяет интерактивность и состояние. |
| «Playwright всё сам найдёт» | Playwright ищет по role/label/text. XPath — хрупкий. |
| «wait_for_timeout — норм» | timeout — костыль. web-first assertions — правильно. |

## Red Flags

- Web-first assertions не использованы (to_be_visible, to_be_enabled)
- Locator по XPath вместо role/label/text
- Тест без wait_until="networkidle" или аналогичного
- Console errors не проверены после действий
- UI-тест добавлен без docs/test surface и traceability
- Manual gap не объясняет, почему сценарий не автоматизирован

## Verification

- [ ] Docs/test surface проверены до написания теста
- [ ] `docs/slider-ai/api-tests/qa/QA_Test_Cases_And_Data.md` или manual gaps обновлены
- [ ] Тест проходит headless
- [ ] Locator по role/label/text (не XPath)
- [ ] Web-first assertions использованы
- [ ] Console errors проверены (expect(page).to_have_console_errors(0))
