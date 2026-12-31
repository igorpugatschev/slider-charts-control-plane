---
name: qa-broken-link-scan
description: Broken link scan Slider AI: искать 404, redirect chains и dead links на frontend pages для pre-release, content audit или CI gate.
---

# QA Broken Link Scan

Поиск битых ссылок (404, 500, редиректы, таймауты) на всех фронтендах Slider AI.

## Когда использовать

- Pre-release проверка landing/dashboard на битые ссылки
- Content audit после обновления страниц
- CI gate — убедиться, что новый контент не сломал ссылки
- Регресс после миграции/редизайна

## Рабочий процесс

### 1. Сбор всех ссылок через Playwright

```python
from playwright.sync_api import sync_playwright

def collect_links(url: str) -> list[dict]:
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()
        page.goto(url, wait_until="networkidle")

        links = page.evaluate("""() => {
            return Array.from(document.querySelectorAll('a[href]')).map(a => ({
                text: a.textContent.trim().substring(0, 50),
                href: a.href,
                isExternal: a.host !== location.host
            }));
        }""")
        browser.close()
    return links
```

### 2. Проверка статуса каждого URL

```python
from httpx import Client

def check_links(links: list[dict]) -> list[dict]:
    results = []
    with Client(timeout=10, follow_redirects=True) as client:
        for link in links:
            try:
                r = client.head(link['href'])
                results.append({
                    **link,
                    'status': r.status_code,
                    'ok': r.is_success or r.status_code == 401,
                })
            except Exception as e:
                results.append({**link, 'status': 'ERROR', 'ok': False, 'error': str(e)})
    return results
```

### 3. Использование

```bash
# В active layer готового скрипта нет: используй кодовые примеры выше или
# добавь проектный скрипт в /home/qa/slider/api-tests/scripts/.
```

### Формат отчёта

```
## Broken Link Report: https://slider-ai.ru
Scanned: 45 links (38 internal, 7 external)

### Broken (3)
- "About Us" → /about-us — 404
- "Old Blog" → /blog/2023 — 301 → 404
- "Download" → https://cdn.example.com/file.zip — 500

### Redirects (2)
- "Login" → /login — 301 → /auth/login
- "Docs" → /docs — 302 → /docs/v2

### External (not checked)
- https://github.com/slider-ai
- https://t.me/slider_ai

### Passed (40)
Все внутренние ссылки отвечают 200/401.
```

## Интеграция с CI

```yaml
broken-links:
  stage: test
  script:
    - .venv/bin/python scripts/broken_link_scan.py --url $CI_ENVIRONMENT_URL --fail-on-error
```

## Gotchas

- Не проверять внешние ссылки — риск rate limit/бан
- HEAD-запросы быстрее GET для проверки статуса
- Некоторые серверы не отвечают на HEAD → fallback на GET
- SPA-роуты с hash router (`/#/page`) требуют JS-рендера
- auth-защищённые ссылки (401) — не ошибка, а ожидаемое поведение

## Anti-Rationalization Table

| Отговорка | Реальность |
|-----------|-----------|
| «HEAD достаточно для проверки» | Некоторые серверы не отвечают на HEAD — нужен fallback на GET. |
| «Внешние ссылки тоже проверить надо» | Внешние ссылки → rate limit / бан. Только внутренние. |

## Red Flags

- Проверка внешних ссылок (риск rate limit)
- SPA с hash router (`/#/page`) без JS-рендера (все ссылки 200)
- auth-защищённые ссылки помечены как ошибка (401 — ожидаемо)

## Verification

- [ ] Все внутренние ссылки проверены
- [ ] 404 = ошибка, 401 = ожидаемо (auth), 500 = ошибка
- [ ] Внешние ссылки исключены из проверки
- [ ] Отчёт сгенерирован (broken + redirects + passed)
