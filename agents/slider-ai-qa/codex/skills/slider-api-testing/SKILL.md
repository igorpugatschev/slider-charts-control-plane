---
name: slider-api-testing
description: API automation Slider AI: pytest, HTTPX, Pydantic v2, Allure, auth fixtures, endpoint assertions, collect/run/debug в api-tests.
---

## Methodology Boundary

Generic methodology comes from Superpowers. Use relevant Superpowers skills
before this domain skill:

- `using-superpowers` for skill selection;
- `systematic-debugging` for failures/flaky/unknown behavior;
- `test-driven-development` when changing or adding test behavior;
- `verification-before-completion` before reporting PASS/done.

This skill only defines Slider AI API automation specifics.

## Стек

- Python 3.12+, pytest, HTTPX, Pydantic v2, Allure
- Окружение: `stage` (staging.example.internal), `dev` (dev.example.internal), `prod` (slider-ai.ru)
- Переменные: `TEST_ENV`, `BASE_URL` из `.env`

## Рабочий процесс

1. Проверь docs/test surface: `docs/`, `sdet-reverse-engineering-docs`,
   Graphify. Исходники продукта читать только как read-only fallback.
2. Обнови test cases/test data/traceability до изменения автотестов.
3. Выбери окружение: `TEST_ENV=stage` (по умолчанию olddev), `TEST_ENV=dev`,
   `TEST_ENV=prod` только read-only.
4. Авторизуйся: фикстуры `auth_token`, `second_auth_token`, `admin_auth_token`.
5. Используй в headers: `headers={"Authorization": f"Bearer {auth_token}"}`.
6. Напиши/обнови Pydantic модели и pytest tests только в `api-tests`.
7. Запусти тесты: `.venv/bin/python -m pytest tests/ -v`.
8. Фильтруй: `.venv/bin/python -m pytest tests/ -k "auth"`.
9. Allure: `--alluredir=./allure-results`, затем `allure serve ./allure-results`.
10. Зафиксируй results: existing/new/regression отдельно.

## Gotchas

- **Rate limit (429)** → `pytest.skip()`, не FAIL
- **PPTX conversion** — 3-step polling (upload → poll → confirm) через `utils/wait_for_status.py`
- **Не реализованные эндпоинты (404)** → `pytest.skip("Эндпоинт не реализован")`
- **PPTX oversized** — непредсказуемый ответ сервера (502/413/400/200)
- **Нет параллельного запуска** — session-scoped auth tokens несовместимы с pytest-xdist
- **DB тесты** — пропускаются автоматически, если `DB_HOST` не задан
- **Product source** — только read-only evidence; QA не чинит продуктовый код

## Подробнее

Смотри `QUICK_START.md` — архитектура, фикстуры, шаблон теста, именование.

## Anti-Rationalization Table

| Отговорка | Реальность |
|-----------|-----------|
| «Пропущу conftest — он большой» | В conftest — фикстуры, без которых тест не заработает. |
| «Фикстуры я знаю» | Всегда проверь: какие auth token, какой scope, какой api_client. |
| «Тест один — скопирую стиль соседнего» | Хорошо, но проверь что соседний тест — правильный пример. |

## Red Flags

- Тест без auth header где endpoint требует авторизацию
- Хардкод BASE_URL вместо использования settings
- Прямой httpx.request() вместо api_client фикстуры
- Нет обработки 429 / timeout → pytest.skip()
- Тест добавлен без обновлённых docs/test cases/test data
- Product source изменён из SDET-задачи

## Verification

- [ ] Graphify/docs-first выполнен
- [ ] Test cases/test data/traceability обновлены
- [ ] Тест следует Arrange-Act-Assert
- [ ] Pydantic модель создана/обновлена (если новый endpoint)
- [ ] Тест проходит на stage и dev окружениях
- [ ] Rate limit (429) обработан через pytest.skip()
