# Targeted-feature QA checklist

> Основано на содержании `docs/slider-ai/api-tests/qa/QA_Functional_Checklist.md`.
> Режим работы: `targeted-feature-qa`.
> Сначала проверьте граф проекта, затем сверьте выводы с исходниками.
> Контрольный протокол: `docs/slider-ai/api-tests/qa/TARGETED_FEATURE_QA_FLOW.md`.

Этот файл является release readiness ledger для targeted-feature QA. Верхняя
таблица хранит подробную историю прохождения разделов, нижняя таблица фиксирует
релизное состояние: когда раздел проверялся, какой runtime gate запускался,
насколько практическое покрытие строгое и можно ли выпускать релиз без
дополнительного решения.

| № | Раздел | Статус | Результат |
|---|--------|--------|-----------|
| 1 | Авторизация и регистрация | ✅ Пройдено | Исправлены pytest ids auth login cases, добавлен `empty_body`, проверка no-auth переведена на защищённый dashboard endpoint, docs/test basis синхронизированы, зафиксирован P0 gap по logout invalidation. Коммит: `36257fc test: align auth QA coverage`. |
| 2 | Профиль пользователя | ✅ Пройдено | Исправлен маппинг `TC-USER-007/008/009`, усилена проверка обновления имени, зафиксирован xfail: `PUT /api/v1/user` возвращает `200`, но имя в профиле не меняется. Добавлен gap/backlog по строгой валидации `PUT /api/v1/user`. Runtime: 8 passed, 1 xfailed. |
| 3 | Dashboard — Презентации | ✅ Пройдено | Добавлен автотест `test_dashboard_pagination_limit_one`, исправлены ссылки на реальные pytest node ids для создания из шаблонов, no-body create, empty-title rename, invalid title types, editor rename, delete nonexistent и preview nonexistent. Runtime: 38 passed, 6 skipped, 2 xfailed. |
| 4 | Шаблоны | ✅ Пройдено | Синхронизированы `TMPL-001..006/009/010` с реальными pytest node ids, усилены public/no-auth и pagination assertions, добавлен `test_templates_pagination_pages_do_not_overlap`, удалён ложноположительный `or True`. `TMPL-006` оставлен как `⚠️ частично`; `TMPL-007/008` вынесены в gaps/backlog. Runtime: 13 passed, 1 skipped. |
| 5 | PPTX конвертация | ✅ Пройдено | Исправлены реальные parameterized node ids `[small.pptx]`, `[medium.pptx]`, `[dummy.pptx]`; восстановлена трассировка `TC-PPTX-005..012`; добавлены `TC-PPTX-013/014` для уже существующих boundary-тестов empty file и repeated confirm-read. Зафиксированы gaps по no-auth status/confirm и polling budget. Runtime: 12 passed, 2 skipped, 1 xfailed. |
| 6 | Экспорт презентаций | ✅ Пройдено | Исправлен сдвиг `TC-EXP-002..010`, добавлены `TC-EXP-011/012`, `test_export_download` теперь проверяет размер тела `> 0`. `EXP-012` отмечен как `⚠️ частично`: есть API characterization, но нет UI redirect gate на `/plans`. Зафиксированы gaps по free-account UI gate и export polling. Runtime: 3 passed, 11 skipped. |
| 7 | Шеринг и совместный доступ | ✅ Flow пройден | Исправлены сдвинутые ссылки `TC-SHR-003..005`, добавлен `TC-SHR-011` для доступа по share-link, подключены cross-account node ids. Усилен `test_share_create_edit_link`, invalid-email больше не считает `404` валидной валидацией. Runtime: 2 passed, 18 skipped; практическое покрытие stage: 1 strict / 10 skip-prone partial. Gaps: UI-доступ, post-revoke, invite/read-back прав и trashed contract. |
| 8 | Управление слайдами | ✅ Flow пройден | Все 11 node ids собраны. Устранены silent-pass ветки в `test_slide_management.py`: неизвестные HTTP-статусы теперь fail, `SLD-003` требует `slide_id/id`, `SLD-011` не считается доказанным при 50 попытках без достижения лимита 201+. Runtime: 1 passed, 10 skipped; практическое покрытие stage: 1 strict / 10 skip-prone partial. Gaps: save/read-back элементов, reorder после reload, delete/duplicate fixtures, no-auth для всех операций, реальный лимит 201+. |
| 9 | Команды | ✅ Flow пройден | Исправлен рассинхрон `TC-TEAM-007/008`, добавлены `TC-TEAM-009..011`, `TEAM-005` отвязан от неверного `test_team_invite_nonexistent_email`. Усилены assertions для структуры списка, pagination limit, invalid-email status и response-time success. Business-license gate теперь даёт skip, а не ложный pass. Runtime: 3 passed, 11 skipped; практическое покрытие stage: 1 strict / 8 partial / 2 not automated. |
| 10 | Платежи и подписки | ✅ Flow пройден | Синхронизированы `TC-PAY-001..012` с функциональным чек-листом. Усилен price-list structure assert и добавлен no-auth gate для protected payment endpoints. Runtime: 17 passed; практическое покрытие stage: 2 strict / 4 partial / 6 not automated. Gaps: Tinkoff IPN, Tinkoff redirect artifact, valid/expired/used promocode fixtures, безопасная отмена подписки. |
| 11 | AI интеграции | ✅ Flow пройден | Синхронизированы реальные pytest node ids и сила покрытия для GigaChat, LLM, Yandex.Art, WebSearch и Editor AI wrappers. Убрано принятие `500` как pass в `test_ai_new_api.py` и `/api/slider_ai` empty-body check; 4 активных backend-дефекта переведены в `xfail strict`: `/api/slider_ai` empty body/XSS, deprecated `/api/gigachat`, `/api/gigachat_get_token`. Runtime: 34 passed, 12 skipped, 4 xfailed; практическое покрытие stage: 7 strict / 21 partial или skip-prone / 4 xfail / 10 not automated. Gaps: real AI generation artifacts, Yandex.Art polling, GigaChat file lifecycle, WebSearch auth/cost gate, нормализация дублей `AI-007..AI-012`. |
| 12 | Уведомления | ✅ Flow пройден | Синхронизированы `NOTIF-001..004` с реальными тестами. Усилены `success=true` assertions для page=2 и unread filter. Runtime: 12 passed, 1 skipped; практическое покрытие stage: 3 strict / 1 skip-prone partial. Gap: нет fixture с реальным unread notification id и read-back `seen=true`; POST mark-read сейчас skip на `405`, PUT boundary допускает `422`. |
| 13 | Роли и права | ✅ Flow пройден | Добавлен блок `TC-ROLE-001..006`, синхронизированы role tests и OpenAPI enum `admin/marceting/blog_editor/promo_editor`. `test_assign_role_non_admin` усилен валидным payload и переведён в `xfail strict`: stage возвращает `200` обычному пользователю. Runtime: 9 passed, 1 xfailed; практическое покрытие stage: 2 strict / 1 xfail / 1 partial / 2 not automated. Gaps: admin success, role_user.right=0/2 fixtures и cleanup. |
| 14 | Шрифты | ✅ Flow пройден | Синхронизированы `FONT-001..015` с `test_fonts.py` и task_26154 recent-fonts тестами. `FONT-002/003` xfail-prone из-за нестабильного raw-body upload и отсутствия artifact read-back; `FONT-004` skip-prone на `RemoteProtocolError`; `FONT-007/010` partial из-за отсутствия delete read-back и сравнения данных двух аккаунтов. Runtime: последний прогон 18 passed, 1 xfailed; соседний прогон 17 passed, 1 skipped, 1 xfailed. Практическое покрытие stage: 10 strict / 2 xfail-prone / 1 skip-prone / 2 partial. |
| 15 | История и аудит | ✅ Flow пройден | Синхронизированы реальные pytest node ids для History, Library, Cron, Admin, Utils, Roles и GigaChat. Устранены ложнозелёные проверки: `test_get_user_history_csv`, `test_create_history_nonexistent` и `test_library_list` переведены в `xfail strict`; Cron помечен как security characterization без service-secret; Utils/Library/Admin/GigaChat отмечены как partial там, где assertions допускают несколько несовместимых контрактов. Runtime: 54 passed, 3 skipped, 4 xfailed; практическое покрытие stage: mixed strict/partial/xfail. Gaps: history email/CSV contract, audit trail login/rename/delete, library add/delete fixtures, cron service-secret gate, admin happy-path fixtures, utils strict validation, GigaChat file lifecycle. |
| 16 | Аналитика просмотров | ✅ Flow пройден | Синхронизированы `ANLYT-001..006` с `tests/test_analytics.py`. Убраны weak assertions: period tests теперь требуют `success=true` и `data`, slide analytics требует `200 + success=true`, nonexistent presentation строго требует `404`, no-auth переведён в `xfail strict` из-за `404` вместо `401`. Runtime: 1 passed, 4 skipped, 1 xfailed; практическое покрытие stage: 1 strict / 4 skip-prone / 1 xfail. Gaps: positive analytics endpoints не реализованы на stage, no-auth gate не доказывает `401`, нет валидного slide analytics fixture/read-back. |
| 17 | Поддержка | ✅ Flow пройден | Синхронизированы `SUP-001..003` с реальными тестами: positive covered в `test_dashboard.py`/`test_email_sender.py`, no-auth strict `401` covered в `test_payments_basic.py`/`test_email_sender.py`. `test_support_empty_fields` переведён в `xfail strict`, потому что stage принимает пустые поля и возвращает `200` вместо `422`. Runtime: 4 passed, 1 xfailed; практическое покрытие stage: 2 strict / 1 xfail. Gap: validation contract для пустых support fields. |
| 18 | Безопасность | ✅ Flow пройден | Синхронизированы `SEC-001..014` с реальными pytest-наборами XSS, SQLi, IDOR, JWT, rate-limit и protected endpoints. Удалён dead branch в `test_idor_rename_other_presentation`; SQLi rename теперь проверяет не только `SQL`, но и `syntax/table/column/database` leakage. Runtime базового security gate: 704 passed, 4 skipped; практическое покрытие: 9 strict / 1 xfail / 3 partial / 1 not automated. Gaps: AI prompt XSS (`/api/slider_ai`) xfail на `500`, IDOR skip-prone endpoints, strict rate-limit `429 + Retry-After`, CSRF policy/test, валидно подписанный expired JWT fixture, расширение no-auth POST/DELETE до strict `401`. |
| 19 | Landing — UI | ✅ Flow пройден | Усилен public UI smoke: `LAND-001` теперь проверяет HTTP 200, title, CTA href/click → auth/dashboard; `LAND-008` проверяет email/password, submit, OAuth-кнопки и forgot-link; responsive gate переведён на desktop 1920×1080, проверяет HTTP 200, headings, no 5xx/console и отсутствие горизонтального overflow. Runtime: public gate 21 passed, auth flow 2 passed; практическое покрытие: 3 strict / 4 partial / 13 not automated. Gaps: templates/plans/payment/blog/gallery/B2B/404 strict, captcha/register submit, forgot submit, nav/burger/clickability и Web Vitals. |
| 20 | Dashboard — UI | ✅ Flow пройден | Усилен `tests/ui/test_editor_smoke.py::test_dashboard_lists_presentations[chromium]`: dashboard list теперь проверяет HTTP 200, наличие карточки `edit_pres`, `presentation_id`, отсутствие 5xx и critical console errors. Удалена мёртвая ссылка на `test_login_dashboard.py`, `TC-DASHUI-001..015` синхронизированы с functional checklist. Runtime: 3 passed; практическое покрытие: 0 strict / 1 partial / 14 not automated. Gaps: infinite scroll, разделы, создание, context menu rename/duplicate/delete, settings save, PPTX import/boundaries, theme, notifications UI, delete account, subscription cancel, analytics UI. |
| 21 | Редактор — UI | ✅ Flow пройден | Усилен baseline editor UI: прямое открытие, single-tab, cross-tab и HTML-table сценарии теперь проверяют HTTP 200; BUG-004 cross-tab baseline дополнительно фильтрует critical console errors. Удалены ложные `✅` по несуществующему `ui_task_25784_smoke.py` и external `SideEditMenu.test.tsx` из active coverage, исправлены ссылки на `docs/ui/*` и `docs/analysis/*`. Для Bitrix-задачи `27018` добавлен targeted gate форматирования по образцу: double-click edit text/shape-text, единственная leaf-кнопка format painter, scoped cursor на `#boardContainer`, one-shot deactivation. Для Bitrix-задачи `27796` пройден targeted gate crop/resize: proportional resize image crop scaling, скрытие global selection layer во время crop, crop rotation/mask center, shape image-fill animation, olddev editor/media smoke с DevTools proof. Для Bitrix-задачи `27852` пройден targeted gate SVG color editor: unit `svgColorEditorUtils` 6 passed, olddev live probe подтвердил upload SVG, смену цвета, сохранение по клику вне изображения и повторное открытие панели без возврата к исходному цвету; olddev editor smoke 7 passed, 1 skipped. Для Bitrix-задачи `24984` пройден targeted gate генерации презентации с источником изображений: olddev dashboard/create_ai на Free показывает paywall для `Библиотека`, после закрытия откатывает выбор на `Ai`, route-intercept probe подтвердил отсутствие обхода library-gate; после повышения `business_user@account.ru` до `Business` API подтвердил `license.name=Business`, `valid_until=31.07.2026`, а live UI подтвердил отсутствие paywall, режимы `Использовать все изображения` и `Использовать изображения из папки`, открытие folder picker, выбор папки `сток`, переключение `Нет`/`Ai` без regressions и без console errors; baseline editor/dashboard smoke 6 passed. Практическое покрытие: task-specific accepted with generation/data gaps, automation-hardening gaps сохранены; полный editor coverage всё ещё partial по историческим gaps вне этой задачи. |
| 22 | Health Check (Smoke) | ✅ Flow пройден | Исправлен маршрут checklist: фактический пункт 22 — Health, а не E2E. Синхронизированы реальные parameterized node ids `tests/test_health.py::test_health_check[...]` и `test_health_response_time[...]` в functional и TC docs. Runtime: 12 passed. Практическое покрытие: 7 strict / 0 partial / 0 not automated. |
| 23 | Blog API | ✅ Flow пройден | `BLOG-001..003` переведены из skip-prone в `xfail`: stage возвращает `404` для списка, типов и существующей статьи. `BLOG-004` ужесточён до strict `404`, прежний допуск `200 + success=false/data=null` удалён. Runtime: 1 passed, 3 xfailed. Практическое покрытие: 1 strict / 3 xfail. Gaps: восстановить positive Blog routes на stage, затем добавить schema/read-back проверки и убрать hard-coded `item/1`. |
| 24 | Новости (Monolith) | ⏳ Не начато | — |
| 25 | Опросы | ⏳ Не начато | — |
| 26 | Уроки | ⏳ Не начато | — |
| 27 | E2E сквозные сценарии | ⏳ Не начато | — |
| 28 | Версии презентаций | ⏳ Не начато | — |

## Release readiness ledger

Статус `✅ Flow пройден` означает завершённый процесс проверки раздела, но не
полное покрытие. Для release decision использовать колонку `Release status`.

| № | Раздел | Последняя проверка | Последний runtime | Практическое покрытие | Release status |
|---|--------|--------------------|-------------------|-----------------------|----------------|
| 1 | Авторизация и регистрация | 2026-06-04 | 27 passed, 3 skipped | strict + P0 logout gap | PASS WITH GAPS |
| 2 | Профиль пользователя | 2026-06-04 | 8 passed, 1 xfailed | partial: user update xfail | PASS WITH GAPS |
| 3 | Dashboard — Презентации | 2026-06-04 | 38 passed, 6 skipped, 2 xfailed | partial/skip-prone | PASS WITH GAPS |
| 4 | Шаблоны | 2026-06-04 | 13 passed, 1 skipped | partial: `TMPL-006`, gaps `TMPL-007/008` | PASS WITH GAPS |
| 5 | PPTX конвертация | 2026-06-04 | 12 passed, 2 skipped, 1 xfailed | partial: no-auth/polling gaps | PASS WITH GAPS |
| 6 | Экспорт презентаций | 2026-06-04 | 3 passed, 11 skipped | partial: free-account UI gate gap | PASS WITH GAPS |
| 7 | Шеринг и совместный доступ | 2026-06-04 | 2 passed, 18 skipped | 1 strict / 10 skip-prone partial | PASS WITH GAPS |
| 8 | Управление слайдами | 2026-06-04 | 1 passed, 10 skipped | 1 strict / 10 skip-prone partial | PASS WITH GAPS |
| 9 | Команды | 2026-06-04 | 3 passed, 11 skipped | 1 strict / 8 partial / 2 not automated | PASS WITH GAPS |
| 10 | Платежи и подписки | 2026-06-04 | 17 passed | 2 strict / 4 partial / 6 not automated | PASS WITH GAPS |
| 11 | AI интеграции | 2026-06-04 | 34 passed, 12 skipped, 4 xfailed | 7 strict / 21 partial or skip-prone / 4 xfail / 10 not automated | PASS WITH GAPS |
| 12 | Уведомления | 2026-06-04 | 12 passed, 1 skipped | 3 strict / 1 skip-prone partial | PASS WITH GAPS |
| 13 | Роли и права | 2026-06-04 | 9 passed, 1 xfailed | 2 strict / 1 xfail / 1 partial / 2 not automated | PASS WITH GAPS |
| 14 | Шрифты | 2026-06-04 | 18 passed, 1 xfailed | 10 strict / 2 xfail-prone / 1 skip-prone / 2 partial | PASS WITH GAPS |
| 15 | История и аудит | 2026-06-04 | 54 passed, 3 skipped, 4 xfailed | mixed strict/partial/xfail | PASS WITH GAPS |
| 16 | Аналитика просмотров | 2026-06-04 | 1 passed, 4 skipped, 1 xfailed | 1 strict / 4 skip-prone / 1 xfail | PRODUCT DECISION |
| 17 | Поддержка | 2026-06-04 | 4 passed, 1 xfailed | 2 strict / 1 xfail | PASS WITH GAPS |
| 18 | Безопасность | 2026-06-04 | 704 passed, 4 skipped | 9 strict / 1 xfail / 3 partial / 1 not automated | PASS WITH GAPS |
| 19 | Landing — UI | 2026-06-04 | public 21 passed; auth flow 2 passed | 3 strict / 4 partial / 13 not automated | PASS WITH GAPS |
| 20 | Dashboard — UI | 2026-06-04 | 3 passed | 0 strict / 1 partial / 14 not automated | PASS WITH GAPS |
| 21 | Редактор — UI | 2026-06-18 | task 24984: olddev Free/non-Business library paywall passed, close resets to `Ai`, intercepted submit sent ordinary free AI request, no 5xx; after account update `business_user@account.ru` API confirmed `Business` until `31.07.2026`; live Business UI shows library modes, folder picker, selected folder `сток`, `Нет`/`Ai` switch clean, console errors 0; `.venv/bin/python -m pytest tests/ui/test_editor_smoke.py --browser chromium -q` -> 6 passed. task 27852: `svgColorEditorUtils` 6 passed; olddev SVG live probe passed; editor UI smoke 7 passed, 1 skipped. task 27796: product unit 73 passed; olddev UI 5 passed, 1 skipped; manual crop/fill passed; task 27018: 2 passed + M01-M16 manual passed | task 24984 PASS WITH GAPS: Business UI happy-path passed; full generation/content oracle and permanent library generation pytest still need stable library fixtures, cleanup and accepted AI-cost side effects; section-level editor gaps remain | PASS WITH GAPS |
| 22 | Health Check (Smoke) | 2026-06-04 | 12 passed | 7 strict / 0 partial / 0 not automated | PASS |
| 23 | Blog API | 2026-06-04 | 1 passed, 3 xfailed | 1 strict / 3 xfail | PRODUCT DECISION |
| 24 | Новости (Monolith) | — | — | not assessed | FAIL |
| 25 | Опросы | — | — | not assessed | FAIL |
| 26 | Уроки | — | — | not assessed | FAIL |
| 27 | E2E сквозные сценарии | — | — | not assessed | FAIL |
| 28 | Версии презентаций | — | — | not assessed | FAIL |

## Release status semantics

- `PASS` — область может входить в релиз без известных targeted-feature блокеров.
- `PASS WITH GAPS` — релиз возможен только если gaps явно приняты как known risks.
- `BLOCKED BY ENV` — проверка не доказывает продуктовый дефект из-за окружения.
- `PRODUCT DECISION` — нужен явный контракт или решение product/security/dev.
- `FAIL` — область не готова для release decision: flow не пройден или gate упал.

## Правила обновления

- После каждого раздела фиксировать: что проверено, что исправлено, какие gaps найдены, какие команды прошли.
- Для каждого найденного node id проверять силу assertion: `✅` только для заявленного контракта, `⚠️ частично` для слабых/characterization-тестов.
- Если раздел требует product decision, не ужесточать тест до согласованного контракта.
- Устаревшие generated docs не обновлять, если текущий владелец информации уже находится в `docs/slider-ai/api-tests/qa/`.
- После pre-release прогона обновлять `Release readiness ledger`: дату, runtime,
  практическое покрытие и `Release status`.
