# Ручные контрольные проверки упавшего регресса

> Дата: 2026-05-25
> Окружение: `stage` / `https://staging.example.internal`
> Источник: полный регресс `pytest tests/ -q`
> Результат: `9 failed, 1200 passed, 114 skipped, 13 xfailed`

## Подготовка

1. Использовать обычного тестового пользователя без admin-прав.
2. Получить Bearer token:

```bash
curl -sS -X POST 'https://staging.example.internal/api/v1/auth/login' \
  -H 'Content-Type: application/json' \
  -d '{"email":"<VALID_EMAIL>","password":"<VALID_PASSWORD>"}' # nosecrets: placeholders only
```

3. Сохранить полученный access token как `<TOKEN>`.
4. Для проверок версий презентаций получить presentation id, принадлежащий этому пользователю:

```bash
curl -sS 'https://staging.example.internal/api/v1/dashboard/presentation?page=1&limit=12&title=my' \
  -H 'Authorization: Bearer <TOKEN>'
```

Использовать первый валидный presentation id как `<PRESENTATION_ID>`.

## Упавшие тест-кейсы

### MCTRL-001: `/api/slider_ai` не должен возвращать 500 на XSS-like input

| Поле | Значение |
|------|----------|
| Автотест | `tests/test_critical14_audit.py::test_slider_ai_xss_payload` |
| Приоритет | P0 |
| Предусловия | Валидный Bearer token обычного пользователя |
| Шаги | Отправить POST `/api/slider_ai` с XSS-like значениями `text` и `title` |
| Ожидаемый результат | Ответ не `500`; сервер безопасно обрабатывает вредоносный ввод |
| Фактический результат 2026-05-25 | `500 INTERNAL SERVER ERROR` |

```bash
curl -i -X POST 'https://staging.example.internal/api/slider_ai' \
  -H 'Authorization: Bearer <TOKEN>' \
  -H 'Content-Type: application/json' \
  -d '{"text":"<script>alert(1)</script>","title":"<img src=x onerror=alert(1)>"}'
```

### MCTRL-002: Устаревший `/api/gigachat` должен возвращать управляемый ответ

| Поле | Значение |
|------|----------|
| Автотест | `tests/test_critical14_audit.py::test_deprecated_gigachat_returns_403` |
| Приоритет | P1 |
| Предусловия | Валидный Bearer token обычного пользователя |
| Шаги | Отправить POST `/api/gigachat` с минимальным prompt |
| Ожидаемый результат | `403` с управляемым поведением "API outdated" или документированное удаление |
| Фактический результат 2026-05-25 | `500 INTERNAL SERVER ERROR` |

```bash
curl -i -X POST 'https://staging.example.internal/api/gigachat' \
  -H 'Authorization: Bearer <TOKEN>' \
  -H 'Content-Type: application/json' \
  -d '{"prompt":"test"}'
```

### MCTRL-003: Устаревший `/api/gigachat_get_token` не должен возвращать 500

| Поле | Значение |
|------|----------|
| Автотест | `tests/test_critical14_audit.py::test_deprecated_gigachat_get_token_stub` |
| Приоритет | P1 |
| Предусловия | Валидный Bearer token обычного пользователя |
| Шаги | Отправить POST `/api/gigachat_get_token` с пустым JSON |
| Ожидаемый результат | Управляемый `200` stub-ответ, управляемый `403` или документированный `404`, если endpoint удалён |
| Фактический результат 2026-05-25 | `500 INTERNAL SERVER ERROR` |

```bash
curl -i -X POST 'https://staging.example.internal/api/gigachat_get_token' \
  -H 'Authorization: Bearer <TOKEN>' \
  -H 'Content-Type: application/json' \
  -d '{}'
```

### MCTRL-004: `/debug/api_rest` должен корректно отклонять невалидный JWT

| Поле | Значение |
|------|----------|
| Автотест | `tests/test_db_debug_endpoints.py::test_debug_invalid_jwt[/debug/api_rest]` |
| Приоритет | P0 |
| Предусловия | Нет |
| Шаги | Отправить GET `/debug/api_rest` с невалидным Bearer token |
| Ожидаемый результат | `401` или `403` |
| Фактический результат 2026-05-25 | `502 Bad Gateway` |

```bash
curl -i 'https://staging.example.internal/debug/api_rest' \
  -H 'Authorization: Bearer invalid_token_12345'
```

### MCTRL-005: `/debug/menu/create` должен отклонять обычного пользователя

| Поле | Значение |
|------|----------|
| Автотест | `tests/test_db_debug_endpoints.py::test_debug_menu_create_protected` |
| Приоритет | P0 |
| Предусловия | Валидный Bearer token обычного пользователя без admin-прав |
| Шаги | Отправить GET `/debug/menu/create` от имени обычного пользователя |
| Ожидаемый результат | `401` или `403` |
| Фактический результат 2026-05-25 | `200 OK` |

```bash
curl -i 'https://staging.example.internal/debug/menu/create' \
  -H 'Authorization: Bearer <TOKEN>'
```

### MCTRL-006: Список версий презентации не должен падать из-за закрытого DB pool

| Поле | Значение |
|------|----------|
| Автотест | `tests/test_presentation_versions.py::test_versions_list_empty` |
| Приоритет | P0 |
| Предусловия | Валидный Bearer token и принадлежащий пользователю `<PRESENTATION_ID>` |
| Шаги | Отправить GET `/api/v1/presentation/versions?presentation_id=<PRESENTATION_ID>` |
| Ожидаемый результат | `200`, `success=true`, список версий может быть пустым |
| Фактический результат 2026-05-25 | `500`, ошибка `Attempted to check out a connection from closed connection pool` |

```bash
curl -i 'https://staging.example.internal/api/v1/presentation/versions?presentation_id=<PRESENTATION_ID>' \
  -H 'Authorization: Bearer <TOKEN>'
```

### MCTRL-007: Пагинация списка версий не должна падать из-за закрытого DB pool

| Поле | Значение |
|------|----------|
| Автотест | `tests/test_presentation_versions.py::test_versions_list_with_pagination` |
| Приоритет | P0 |
| Предусловия | Валидный Bearer token и принадлежащий пользователю `<PRESENTATION_ID>` |
| Шаги | Отправить GET `/api/v1/presentation/versions` с `presentation_id`, `limit=5`, `offset=0` |
| Ожидаемый результат | `200`, параметры пагинации приняты |
| Фактический результат 2026-05-25 | `500`, ошибка `Attempted to check out a connection from closed connection pool` |

```bash
curl -i 'https://staging.example.internal/api/v1/presentation/versions?presentation_id=<PRESENTATION_ID>&limit=5&offset=0' \
  -H 'Authorization: Bearer <TOKEN>'
```

### MCTRL-008: Детали несуществующей версии должны возвращать управляемую ошибку

| Поле | Значение |
|------|----------|
| Автотест | `tests/test_presentation_versions.py::test_version_detail_not_found` |
| Приоритет | P0 |
| Предусловия | Валидный Bearer token и принадлежащий пользователю `<PRESENTATION_ID>` |
| Шаги | Отправить GET `/api/v1/presentation/version/detail` с несуществующей `version=999999` |
| Ожидаемый результат | `200`, `success=false`, управляемое сообщение об ошибке |
| Фактический результат 2026-05-25 | `500`, ошибка `Attempted to check out a connection from closed connection pool` |

```bash
curl -i 'https://staging.example.internal/api/v1/presentation/version/detail?presentation_id=<PRESENTATION_ID>&version=999999' \
  -H 'Authorization: Bearer <TOKEN>'
```

### MCTRL-009: Восстановление несуществующей версии должно возвращать управляемую ошибку

| Поле | Значение |
|------|----------|
| Автотест | `tests/test_presentation_versions.py::test_version_restore_not_found` |
| Приоритет | P0 |
| Предусловия | Валидный Bearer token и принадлежащий пользователю `<PRESENTATION_ID>` |
| Шаги | Отправить POST `/api/v1/presentation/version/restore` с несуществующей `version=999999` |
| Ожидаемый результат | `200`, `success=false`, управляемое сообщение об ошибке |
| Фактический результат 2026-05-25 | `500`, ошибка `Attempted to check out a connection from closed connection pool` |

```bash
curl -i -X POST 'https://staging.example.internal/api/v1/presentation/version/restore' \
  -H 'Authorization: Bearer <TOKEN>' \
  -H 'Content-Type: application/json' \
  -d '{"presentation_id":<PRESENTATION_ID>,"version":999999}'
```

## Контрольное решение

Если любой сценарий воспроизводит указанный фактический результат, release gate
должен быть `REJECT`, пока команда-владелец не примет риск или не исправит
поведение backend.
