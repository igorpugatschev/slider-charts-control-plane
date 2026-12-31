# Быстрый старт: API-тесты Slider AI

## Архитектура проекта

```
clients/       # HTTPX-клиенты (api_client) + PyMySQL (db_client, read-only)
models/        # Pydantic v2 модели ответов API
utils/         # load_json, load_payload, wait_for_pptx_status
tests/         # 61 файл API-тестов
conftest.py    # session-scoped фикстуры
```

## Фикстуры (conftest.py)

| Фикстура | Назначение |
|----------|------------|
| `api_client` | HTTPX-клиент с базовым URL |
| `auth_token` | Основная сессия (логин/пароль из .env) |
| `second_auth_token` | Вторая сессия для IDOR/sharing-тестов |
| `admin_auth_token` | Админская сессия |
| `db_client` | PyMySQL-клиент (read-only, пропускается если DB_HOST не задан) |

## Шаблон API-теста

```python
import allure
from utils.payloads import load_json
from models.auth import AuthSuccessResponse

DATA_DIR = Path("data/auth")

@allure.feature("Auth")
@allure.story("Login")
def test_auth_login_success(api_client, auth_token):
    with allure.step("Отправить запрос логина"):
        payload = load_json(DATA_DIR / "auth_login_valid.json")
        response = api_client.post("/api/auth/login", json=payload)

    with allure.step("Проверить статус 200"):
        assert response.status_code == 200

    with allure.step("Проверить структуру ответа через Pydantic"):
        model = AuthSuccessResponse(**response.json())
        assert model.token is not None
```

## Именование

- Файлы: `test_<feature>.py` (например `test_auth.py`, `test_pptx.py`)
- Функции: `test_<what>_<scenario>` (например `test_auth_login_success`, `test_auth_login_invalid_email`)
- Allure-метки: `@allure.feature("<Функциональность>")`, `@allure.story("<Сценарий>")`

## Allure-отчёт

```bash
.venv/bin/python -m pytest tests/ -v --alluredir=./allure-results
allure serve ./allure-results
```
