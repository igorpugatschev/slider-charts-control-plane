# Testing Patterns Reference

Адаптация под стек Slider AI QA: pytest, HTTPX, Pydantic v2, Allure.

## Test Structure (Arrange-Act-Assert)

```python
def test_presentation_created():
    # Arrange
    payload = {"title": "Test", "template_id": 1}
    headers = {"Authorization": f"Bearer {auth_token}"}

    # Act
    r = api_client.post("/api/v1/editor/presentation", json=payload, headers=headers)

    # Assert
    assert r.status_code == 200
    data = r.json()
    assert data["title"] == "Test"
    assert "id" in data
```

## Test Naming

```python
def test_auth_login_success():           # [module]_[action]_[outcome]
def test_auth_login_invalid_email():     # error case
def test_auth_refresh_expired_token():   # edge case
```

## HTTPX Patterns

```python
# Фикстура уже есть в conftest.py
r = api_client.get("/api/v1/health", headers=headers)
r = api_client.post("/api/v1/auth/login", json=payload)
r = api_client.put("/api/v1/user", json=data, headers=headers)
r = api_client.delete("/api/v1/editor/presentation/1", headers=headers)
```

## Pydantic v2 Assertions

```python
from models.presentation import PresentationResponse

data = r.json()
model = PresentationResponse(**data)
assert model.title == "Test"
assert model.id > 0
```

## Allure Reporting

```python
import allure

@allure.story("AUTH-001: Login with valid credentials")
@allure.feature("Authentication")
def test_auth_login_success():
    ...
```

## Fixture Scoping

```python
# session-scoped (conftest.py)
auth_token           # основной пользователь
second_auth_token    # для IDOR-тестов
admin_auth_token     # для admin-эндпоинтов
db_client            # БД (read-only)

# module-scoped
first_presentation_id       # для SEC-тестов
presentation_json_template  # для SEC-тестов

# function-scoped
api_client  # HTTPX-клиент
```

## Mock Boundaries

```
Mock this:              Don't mock:
├── External APIs       ├── Internal business logic
├── Database (read)     ├── Data transformations
├── File system         ├── Validation
└── Time/Date           └── Pure functions
```

## Test Anti-Patterns

| Anti-Pattern | Problem | Fix |
|---|---|---|
| Тест без assert | Всегда проходит | Добавить assert |
| Shared mutable state | Тесты влияют друг на друга | Setup/teardown per test |
| Skip навсегда | Мёртвый код | Удалить или починить |
| Хардкод URL | Ломается при смене окружения | Использовать settings |
| Тест эндпоинта без auth | Пропускает auth-баги | Всегда с auth |
