---
name: qa-security-headers
description: Security headers QA Slider AI: проверять CSP, HSTS, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy.
---

# QA Security Headers Check

Проверка HTTP-заголовков безопасности на всех фронтендах и API Slider AI.

## Когда использовать

- Pre-release проверка security-заголовков
- Аудит CSP/HSTS на 5 фронтендах
- CI-gate перед деплоем
- Проверка, что заголовки не слетели после обновления

## Проверяемые заголовки

| Заголовок | Ожидание | Балл |
|-----------|----------|------|
| Content-Security-Policy | Присутствует, без `unsafe-inline`/`unsafe-eval` | 1 |
| Strict-Transport-Security | `max-age>=31536000; includeSubDomains` | 1 |
| X-Frame-Options | `DENY` или `SAMEORIGIN` | 1 |
| X-Content-Type-Options | `nosniff` | 1 |
| Referrer-Policy | `strict-origin-when-cross-origin` или строже | 1 |
| Permissions-Policy | Ограничены camera, microphone, geolocation | 1 |

**Оценка:** A (6/6), B (5/6), C (3-4/6), D (1-2/6), F (0/6)

## Рабочий процесс

### Быстрая проверка через HTTPX

```python
from httpx import Client

def check_security_headers(url: str) -> dict:
    required = {
        'content-security-policy': False,
        'strict-transport-security': False,
        'x-frame-options': False,
        'x-content-type-options': False,
        'referrer-policy': False,
        'permissions-policy': False,
    }
    with Client(timeout=10, follow_redirects=True) as client:
        resp = client.get(url)
        for header in required:
            if header in resp.headers:
                required[header] = True
    return required

# Проверка всех фронтендов
urls = [
    'https://slider-ai.ru',
    'https://staging.example.internal',
    'https://dev.example.internal',
]
for url in urls:
    result = check_security_headers(url)
    score = sum(result.values())
    print(f'{url}: {score}/6 — grade {["F","D","D","C","C","B","A"][score]}')
```

### CSP-анализ

```python
from httpx import Client

with Client() as client:
    r = client.get('https://slider-ai.ru')
    csp = r.headers.get('content-security-policy', '')

# Проблемные паттерны
issues = []
if "unsafe-inline" in csp and "nonce-" not in csp:
    issues.append("unsafe-inline без nonce")
if "unsafe-eval" in csp:
    issues.append("unsafe-eval разрешён")
if "*" in csp and "script-src" in csp:
    issues.append("wildcard в script-src")
```

### Использование скрипта

```bash
.venv/bin/python scripts/security_headers_check.py --url https://slider-ai.ru
.venv/bin/python scripts/security_headers_check.py --all  # все окружения
```

## Quick Reference

```bash
# Быстрая проверка одного URL
curl -sI https://slider-ai.ru | grep -iE '^(content-security-policy|strict-transport-security|x-frame-options|x-content-type-options|referrer-policy|permissions-policy):'
```

## Gotchas

- CSP может различаться на разных страницах одного сайта
- HSTS виден только при первом запросе (после редиректа HTTP→HTTPS)
- Некоторые заголовки могут быть только на production
- Permissions-Policy может называться Feature-Policy на старых серверах

## Anti-Rationalization Table

| Отговорка | Реальность |
|-----------|-----------|
| «Заголовки не менялись — не проверяю» | Заголовки слетают при деплое. Проверять каждый релиз. |
| «Только production важен» | Атаки могут быть на любом окружении. |
| «curl показал — тест не нужен» | curl — разовая проверка, тест — постоянная защита. |

## Red Flags

- CSP проверен только на одной странице (на разных — разный)
- HSTS не проверен после редиректа HTTP→HTTPS
- Permissions-Policy не проверен (слепая зона)
- Оценка не выставлена (A/B/C/D/F)

## Verification

- [ ] Все 6 заголовков проверены
- [ ] Оценка A/B/C/D/F выставлена
- [ ] Все окружения проверены (stage, dev, prod)
- [ ] CSP проанализирован на unsafe-inline/unsafe-eval
