---
name: qa-adversarial-audit
description: Adversarial QA audit Slider AI: attack surface, auth bypass, rate limits, business logic abuse, data exfiltration scenarios без destructive actions.
---

# QA Adversarial Audit

Систематическое картирование атак и генерация abuse cases для Slider AI. Дополняет существующие SEC-тесты.

## Когда использовать

- Pre-release security review новых эндпоинтов
- После добавления auth/payment/permissions логики
- Когда эндпоинт обрабатывает пользовательский ввод
- Для генерации negative test cases

## Существующие SEC-тесты (уже есть)

| Тест | Что проверяет | Файл |
|------|--------------|------|
| SEC-005 | XSS в имени пользователя | `test_security_extended.py` |
| SEC-008 | SQLi в поиске презентаций | `test_security_extended.py` |
| SEC-010 | JWT подмена payload | `test_security_extended.py` |
| SEC-011 | Просроченный JWT | `test_security_extended.py` |
| SEC-014 | Protected endpoints без auth → 401 | `test_security_extended.py` |

## Что добавить

### 1. Rate Limiting Evasion

```python
@pytest.mark.security
@allure.story("SEC-015: Rate limit на /api/v1/auth/login")
def test_rate_limit_login(api_client):
    """100 быстрых попыток входа → 429 с Retry-After."""
    payload = {"email": "test@test.com", "password": "wrong"}
    statuses = []
    for _ in range(100):
        r = api_client.post("/api/v1/auth/login", json=payload)
        statuses.append(r.status_code)
    assert 429 in statuses, f"Rate limit не сработал: {set(statuses)}"
```

### 2. IDOR (межпользовательский доступ)

```python
@pytest.mark.security
@allure.story("SEC-016: IDOR — пользователь A читает данные B")
def test_idor_other_user_presentation(api_client, auth_token, second_auth_token):
    """Попытка получить презентацию другого пользователя → 403/404."""
    headers_b = {"Authorization": f"Bearer {second_auth_token}"}
    r = api_client.get("/api/v1/editor/presentation/1", headers=headers_b)
    # ID чужой презентации (1) — ожидаем 403 или 404
    assert r.status_code in (403, 404), f"IDOR: получили {r.status_code}"
```

### 3. Mass Assignment

```python
@pytest.mark.security
@allure.story("SEC-017: Mass assignment — попытка повысить роль")
def test_mass_assignment_role(api_client, auth_token):
    """Попытка установить role=admin через PATCH /api/v1/user."""
    r = api_client.patch("/api/v1/user", json={"role": "admin"},
                         headers={"Authorization": f"Bearer {auth_token}"})
    if r.status_code in (404, 405, 501):
        pytest.skip("PATCH /api/v1/user не реализован")
    # После попытки роль должна остаться user
    me = api_client.get("/api/v1/user",
                        headers={"Authorization": f"Bearer {auth_token}"})
    assert me.json().get("role") != "admin", "Mass assignment: роль изменена!"
```

### 4. Error Message Analysis

```python
@pytest.mark.security
@allure.story("SEC-018: Error messages не содержат stack traces")
def test_no_stack_trace_in_errors(api_client):
    """Ошибки валидации не должны содержать internal paths."""
    r = api_client.post("/api/v1/auth/login", json={"email": "bad"})
    assert r.status_code == 422
    text = r.text.lower()
    internal_patterns = ["traceback", "file \"", "line ", "\\/usr\\/", "\\/app\\/"]
    assert not any(p in text for p in internal_patterns), (
        f"Stack trace в ответе: {r.text[:200]}"
    )
```

## Abuse Case Template

```markdown
## Abuse Case: [Name]
**Severity**: Critical / High / Medium / Low
**Endpoint**: /api/v1/...
**Scenario**: [шаг за шагом как атакует]
**Expected**: [что должно произойти]
**Current**: [что происходит сейчас]
**Risk**: [бизнес-влияние]
```

## Gotchas

- Некоторые эндпоинты могут быть не реализованы → `pytest.skip()`
- Rate limit тесты могут влиять на другие тесты — запускать изолированно
- IDOR требует два разных auth token (есть фикстуры `auth_token` и `second_auth_token`)

## Anti-Rationalization Table

| Отговорка | Реальность |
|-----------|-----------|
| «Эндпоинт новый — security не нужен» | Новый эндпоинт = новая атака. Проверять всегда. |
| «Тесты security медленные — пропущу» | Security-тесты — это страховка от утечки данных. |
| «XSS/SQLi уже есть в других тестах» | Каждый эндпоинт имеет свою поверхность атаки. |

## Red Flags

- Rate limit тесты запущены не изолированно (влияют на другие тесты)
- Abuse case без severity (обязательно Critical/High/Medium/Low)
- IDOR-тест без second_auth_token (бессмыслен)
- Mass assignment тест не проверяет, что роль не изменилась

## Verification

- [ ] Все abuse cases задокументированы с severity
- [ ] Rate limit тесты изолированы от основного прогона
- [ ] IDOR проверен с двух разных auth token
- [ ] Error message analysis не показывает stack traces
