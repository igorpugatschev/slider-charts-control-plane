# Чек-лист тестирования безопасности

> Обновлено: 2026-05-25. Структура основана на OWASP WSTG и адаптирована под Slider AI.

## Текущие доказательства

| Проверка | Статус | Доказательство |
|----------|--------|----------------|
| Заголовки безопасности на olddev | Пробел | `scripts/security_headers_check.py https://staging.example.internal` -> оценка B, отсутствуют CSP/HSTS/XFO/XCTO/Referrer-Policy/Permissions-Policy |
| Покрытие auth/session API | Покрыто | `test_auth*.py`, `test_session.py`, `test_stage_actualization_flow.py` |
| IDOR/access control | Частично | `test_idor.py`, `test_db_privilege_escalation.py`, sharing tests |
| Наборы XSS/SQLi payload’ов | Покрыто | `test_security_xss.py`, `test_security_sql_injection.py`, `test_alert_error.py` |
| Admin force browsing | Частично | `test_db_admin_bypass.py`, `test_admin_api.py` |
| Граница auth в web_search | Частично | Socraticode evidence показывает, что в v2 endpoint JWT dependency закомментирована; текущие тесты покрывают невалидные тела/health |

## Чек-лист

| Область | Тестовые условия | Текущее покрытие | Пробел |
|---------|------------------|------------------|--------|
| Аутентификация | login, refresh, logout, expired/corrupted JWT, отсутствие token | API tests + stage smoke | Положительный сценарий OAuth provider callback |
| Авторизация | горизонтальный/вертикальный доступ, admin-only routes, team/member permissions | IDOR/admin tests | UI-матрица ролей на olddev |
| Обработка session/token | localStorage tokens в UI, Redis/JWT interoperability, logout invalidation | API/UI login tests | Нужны правила token reuse/rotation от product |
| Валидация входных данных | malformed JSON, XSS, SQLi, oversized payloads | Security payload suites | Матрица MIME/content validation для file upload |
| Upload/download | PPTX upload/convert/export, large files, invalid files | PPTX and export tests | Проверка успешного артефакта на валидном PPTX |
| XSS/CSRF/SSRF/injection | rename/profile/search inputs, external URL fetches | XSS/SQLi suites | CSRF policy не документирована |
| Secrets/config | В QA repo нет секретов, риски product secret фиксируются только как QA evidence | `scripts/check_secrets.py --strict` | Исправление product repo принадлежит dev/security |
| Dependency/SCA | Есть supply-chain скрипт | `scripts/supply_chain_scan.py` | Не входил в текущий release run |
| Браузерные заголовки | CSP, HSTS, XFO, XCTO, Referrer-Policy, Permissions-Policy | Script evidence | Отсутствуют на olddev |
| Error disclosure/logging | 500 UUID/error handling, debug endpoints | debug/admin/security tests | Требуется подтверждение production logging policy |

## Ручные security-сценарии

| Сценарий | Почему автоматизация заблокирована |
|----------|------------------------------------|
| OAuth callback через реальные Google/VK/Yandex providers | Нужны стабильные тестовые OAuth apps или моки |
| Tinkoff IPN/callback end-to-end | Нужны sandbox credentials и callback receiver |
| Повышение лицензии через реальную оплату | Внешний платёжный flow и движение денег |
| Release exception для заголовков безопасности | Это решение product/security policy, а не проблема реализации теста |
