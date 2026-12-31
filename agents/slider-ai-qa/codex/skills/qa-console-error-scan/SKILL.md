---
name: qa-console-error-scan
description: Console error scan Slider AI: искать JavaScript errors, failed network requests и deprecation warnings на frontend pages для UI regression/pre-release.
---

# QA Console Error Scan

Обнаружение JS-ошибок, failed requests и deprecation warnings в браузере. Формализует существующую фикстуру `console_errors` из `tests/ui/conftest.py`.

## Когда использовать

- Pre-release smoke всех 5 фронтендов Slider AI
- Проверка, что новый релиз не добавил JS-ошибок
- CI gate перед деплоем
- Регресс UI после обновления зависимостей

## Существующая фикстура (conftest.py)

```python
@pytest.fixture
def console_errors(page):
    errors: list[str] = []
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    return errors
```

Фильтр шума (CDN, метрики, favicon):

```python
def _filter_critical(errors: list[str]) -> list[str]:
    noise_patterns = (
        "Failed to load resource",
        "favicon",
        "metrika", "yandex_metrika",
        "google-analytics", "gtag",
        "vk.com/rtrg",
        "ERR_BLOCKED_BY_CLIENT",
    )
    return [e for e in errors if not any(p in e for p in noise_patterns)]
```

## Рабочий процесс

### 1. Smoke-тест публичных страниц

```python
@pytest.mark.ui
def test_homepage_clean(page, console_errors, server_5xx):
    page.goto("/")
    assert not server_5xx, f"5xx: {server_5xx}"
    assert not _filter_critical(console_errors), (
        f"Console errors: {_filter_critical(console_errors)}"
    )
```

### 2. Полный скан всех страниц

```python
PAGES = ["/", "/auth/login", "/auth/register",
         "/auth/forgot_password", "/privacy-policy"]

@pytest.mark.ui
@pytest.mark.parametrize("path", PAGES)
def test_all_pages_clean(page, console_errors, server_5xx, path):
    page.goto(path)
    page.wait_for_load_state("networkidle")
    assert not server_5xx, f"5xx on {path}: {server_5xx}"
    assert not _filter_critical(console_errors), (
        f"Console errors on {path}: {_filter_critical(console_errors)}"
    )
```

### 3. Скан через скрипт (без pytest)

```bash
# В active layer готового скрипта нет: используй pytest UI fixtures или
# добавь проектный скрипт в /home/qa/slider/api-tests/scripts/.
```

### Категории ошибок

| Тип | Пример | Критичность |
|-----|--------|-------------|
| JS Error | `TypeError: Cannot read property 'map' of undefined` | CRITICAL |
| Failed Request | `GET /api/user — 500` | CRITICAL |
| Deprecation | `document.domain setter is deprecated` | WARNING |
| Mixed Content | `Loading HTTP image on HTTPS page` | WARNING |
| CSP Violation | `Refused to load script` | CRITICAL |

## Gotchas

- Шум от CDN/метрик/браузерных расширений — фильтровать через `_filter_critical`
- React devtools в headless-режиме могут не подгружаться
- Некоторые ошибки возникают только при взаимодействии (click → error)
- `networkidle` может не дождаться всех ленивых загрузок

## Anti-Rationalization Table

| Отговорка | Реальность |
|-----------|-----------|
| «JS ошибок не будет — страница статическая» | Даже статические страницы имеют ошибки CDN/шрифтов/аналитики. |
| «Ошибки сторонних скриптов — не наши» | Они ломают UX на нашей странице. |

## Red Flags

- Проверены не все страницы сайта
- Ошибки сторонних скриптов пропущены без классификации
- Deprecation warnings не залогированы (готовятся стать ошибками)
- Network errors (404 ресурсы) не проверены

## Verification

- [ ] Все URL проверены
- [ ] Ошибки классифицированы (наши / сторонние)
- [ ] Deprecation warnings залогированы
- [ ] Failed network requests задокументированы
