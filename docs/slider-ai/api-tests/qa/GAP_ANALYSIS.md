# Анализ пробелов

> Обновлено: 2026-06-22.

## Закрыто или переклассифицировано 2026-06-11

| Было | Стало | Доказательство |
|------|-------|----------------|
| Editor UI покрыт только базовыми проверками «нет белого экрана» | Переклассифицировано: базовый health Редактора всё ещё частичный, но добавлены проверки создания контента и gate стабильных CSS/XPath контрактов | `tests/ui/test_editor_content_creation.py`, `tests/ui/test_editor_stable_contracts.py`, `tests/ui/test_ai_contracts.py`; Figma-derived targeted layer: `test_editor_stable_contracts.py` = 11 passed / 1 skipped, `test_ai_contracts.py` = 14 passed |
| AI positive flows покрыты в основном smoke/partial проверками | Переклассифицировано: транспортный smoke для дашборда/Редактора выполняет реальные AI-запросы; семантическое качество остаётся отдельным gap | `tests/ui/test_editor_dashboard_ai_layer.py` = 2 passed / 1 skipped; `tests/ui/test_ai_contracts.py` = 14 passed |
| Нет sourcemap/runtime gate для Flask Editor assets | Закрыто для текущей базовой версии | `scripts/editor_assets_audit.py`, `tests/test_editor_assets_audit.py` = 6 passed |
| Нет контракта трассируемости prompt для AI quality layer | Частично закрыто | `tests/test_ai_prompt_decode_contract.py` = 2 passed; остаётся capture envelope для реальных AI flows |

## Закрыто или переклассифицировано 2026-06-17

| Было | Стало | Доказательство |
|------|-------|----------------|
| Task 27018 не был отражён в Targeted Feature QA как отдельный editor UI test basis | Частично закрыто: добавлена трассировка, task-specific автотесты и полный список ручных кейсов | `tests/ui/test_task_27018_format_painter.py` = 2 passed; `api-tests/docs/ui/task-27018-format-painter-test-cases.md`; `TB-EDITOR-005` |
| Task 27018: visual style transfer оставался manual-only acceptance gap | Закрыто для acceptance задачи: ручная матрица M01-M16 пройдена, задача принята; strict visual/read-back automation оставлена как future-hardening | `api-tests/docs/ui/task-27018-format-painter-test-cases.md`; `AUTO-088` |
| Task 27796: resize/crop images после первого прогона имел визуальный артефакт старого выделения в crop mode | Закрыто для acceptance: unit-тестом подтверждено скрытие global selection layer во время crop, crop/rotation math и proportional crop scaling; olddev editor/media smoke прошёл; ручная проверка подтвердила исправление багов кропа и заливки фигуры изображением. Полный live drag/crop oracle остаётся automation-hardening gap из-за отсутствия стабильных `selected-object`/`resize-handle`/`crop-handle` контрактов | `Selection.formatPainter.test.tsx`, `CropComponent.test.tsx`, `helpers.test.ts`, `useAnimation.test.tsx` = 73 passed; olddev UI bundle = 5 passed, 1 skipped; manual crop/fill passed; `AUTO-089` |
| Task 27852: SVG после смены цвета отображал placeholder или возвращался к исходным цветам при повторном взаимодействии | Закрыто для acceptance: unit-тесты покрывают normalizing/analyze/apply SVG colors, olddev live probe подтвердил загрузку SVG, смену цвета, preview, сохранение по клику вне изображения и повторное открытие панели без rollback. Постоянный UI pytest оставлен как automation-hardening gap до появления стабильных test id/debug read-back для SVG color panel | `src/lib/Utils/svgColorEditorUtils.test.js` = 6 passed; `/private/tmp/qa_27852_svg_live.py` = passed; olddev editor smoke = 7 passed, 1 skipped; `AUTO-090` |
| Full-test-scenario-run 2026-06-22: auth UI ожидал Google OAuth и старый heading | Закрыто как test repair: Google OAuth intentionally disabled, текущий olddev contract допускает только российские OAuth providers; login heading принимает `Добро пожаловать` или прежний `Вход` | `api-tests` branch `qa/failure-triage-20260622-auth-ui-contract`; targeted repair run = 2 passed; public smoke rerun = 14 passed / 2 skipped / 1 unrelated timeout, targeted timeout rerun = 1 passed |

## Подтверждённые пробелы

| Пробел | Доказательство | Риск | Владелец |
|--------|----------------|------|----------|
| Security headers отсутствуют на olddev | `scripts/security_headers_check.py https://staging.example.internal` -> оценка B, обязательные заголовки отсутствуют | P1 | DevOps/Security |
| Полный регресс 2026-06-22 имеет стабильные product/env failures и flaky/env-кандидаты | `full-test-scenario-run`: `pytest tests/ -v --tb=short` -> 29 failed, 1269 passed, 116 skipped, 25 xfailed, 4 errors; grouped/rerun evidence -> 23 unresolved стабильных product/env failure после исключения auth UI test repair и 9 flaky/env-кандидатов | P0 | Dev/QA разбор |
| OAuth callback success не автоматизирован | В QA checklist есть OAuth init API tests, callback остаётся UI/manual | P1 | QA + Dev |
| Строгая инвалидация access token после logout не зафиксирована как gate | `test_auth_verify_logout.py::test_auth_logout` допускает несколько ответов logout и не падает, если `token/verify` после logout всё ещё возвращает валидный токен | P0 | Product/Auth + QA |
| `PUT /api/v1/user` возвращает `200`, но имя в профиле не меняется | После ужесточения `test_update_user_name` runtime показал: запрос обновления имени успешен по статусу, но повторный `GET /api/v1/user` возвращает прежнее имя; тест переведён в xfail | P1 | Product/User Profile |
| Строгая валидация `PUT /api/v1/user` не оформлена как product gate | `test_update_user_empty_name`, `test_update_user_invalid_email`, `test_update_user_avatar` сейчас проверяют отсутствие `500` и допустимые статусы `200/400/422`, но не требуют единого validation contract | P1 | Product/User Profile + QA |
| Успешное переименование шаблона не доказано строгим gate | `test_templates_extended.py::test_rename_template_with_data` допускает `200/403/422` и не проверяет последующее чтение нового имени | P1 | Product/Templates + QA |
| Мутирующие сценарии шаблонов без cleanup strategy не автоматизированы | `TMPL-007` удаление шаблона и `TMPL-008` отправка шаблона в команду остаются без автотестов из-за риска изменения данных | P1/P2 | Product/Templates + QA |
| No-auth контракт PPTX status/confirm не выделен отдельными strict gates | `test_pptx_convert_no_auth` покрывает convert, но для `GET /pptx_to_web/api/status` и `POST /pptx_to_web/api/confirm-read` нет отдельных canonical no-auth тестов | P1 | Product/PPTX + QA |
| Асинхронный PPTX polling может быть флейковым | `wait_for_conversion_complete` ждёт ограниченное число попыток, поэтому медленная конвертация уходит в skip, а не всегда даёт стабильный product signal | P1 | Product/PPTX + QA |
| Free-account export не покрыт точным UI redirect gate | Есть API baseline/characterization для free export, но нет UI-проверки блокировки/редиректа на `/plans`, заявленной в `EXP-012` | P0 | Product/Export + QA |
| Async export использует фиксированные ожидания вместо устойчивого polling | `test_export_pptx_status`, `test_export_pdf_large`, `test_export_download` зависят от `sleep(2/5/10)`, поэтому completed/download signal может быть флейковым | P1 | Product/Export + QA |
| Payment callbacks не автоматизированы | Payment-тесты покрывают price/pay-link/promocode, но не IPN/callback sandbox | P0 | QA + Payment owner |
| `/api/slider_ai` возвращает `500` на пустое тело и XSS-like payload | Targeted AI runtime 2026-06-04: `test_slider_ai_empty_body_with_auth` и `test_slider_ai_xss_payload` переведены в `xfail strict` | P0 | Product/Editor AI |
| Deprecated `/api/gigachat*` возвращают `500` вместо управляемого ответа | Targeted AI runtime 2026-06-04: `test_deprecated_gigachat_returns_403` и `test_deprecated_gigachat_get_token_stub` переведены в `xfail strict` | P1 | Product/Backend |
| AI semantic quality layer ещё не реализован | Транспортный smoke теперь отправляет реальные AI-запросы дашборда/Редактора, но качество структуры, текста, изображения, перевода и презентационного артефакта пока не оценивается evaluator/manual oracle | P0/P1 | Product/AI + QA |
| Обычный пользователь может получить `200` на `/api/v1/roles/user` с валидной ролью | Targeted ROLE runtime 2026-06-04: `test_roles_api.py::test_assign_role_non_admin` переведён в `xfail strict`; payload `{"email":"test@example.com","role":"marceting"}` возвращает `200` | P0 | Product/Security |
| Позитивные и read-only проверки ролей не имеют безопасных fixtures | `ROLE-001/003/004` требуют изолированных admin/right=0/right=2 аккаунтов и cleanup, иначе тесты могут мутировать реальные права | P1 | QA env owner + Product/Roles |
| Raw-body загрузка пользовательских шрифтов обрывает соединение | Targeted FONT runtime 2026-06-04: `test_fonts_upload_ttf` и `test_fonts_upload_otf` дают `xfail`; нужен согласованный multipart/raw-body contract | P1 | Product/Fonts |
| Удаление и изоляция шрифтов покрыты только частично | `FONT-007` не делает read-back после удаления, `FONT-010` не сравнивает данные двух аккаунтов | P1/P2 | Product/Fonts + QA |
| `GET /api/v1/history/user` не возвращает историю текущего пользователя по JWT | Targeted HIST runtime 2026-06-04: `test_get_user_history_csv` переведён в `xfail strict`; stage возвращает `422` вместо CSV/JSON `200` | P1 | Product/History |
| Audit trail действий пользователя не доказан end-to-end | `HIST-003` остаётся без login/rename/delete read-back; `test_create_history_open/save` проверяют только endpoint smoke и допускают validation contract | P1 | Product/History + QA |
| Library add/delete happy-path не автоматизирован | `LIB-001/003` в checklist были связаны с несуществующими node ids; реальные тесты покрывают только empty-body/no-body validation-smoke | P1 | Product/Library + QA |
| `POST /library` с пустым body возвращает `500` | Targeted LIB runtime 2026-06-04: `test_library_list` переведён в `xfail strict`, BUG-007 больше не считается pass | P2 | Product/Library |
| Cron endpoints доступны без service-secret | Targeted CRON runtime 2026-06-04: `test_cron_*_no_auth` фиксируют `200` без авторизации/service-secret; это characterization уязвимости, не позитивное покрытие | P0 | Product/Security + DevOps |
| Admin positives и Utils validation покрыты частично | Admin tests допускают validation statuses/skips вместо строгого success, Utils negative checks местами допускают `200`; нужны product contracts и fixtures | P1/P2 | Product/Admin + Product/Utils |
| GigaChat file lifecycle не покрыт end-to-end | `GIGA-004/006` не имеют upload `file_id`, read-back и delete cleanup; текущие file tests mostly smoke/validation | P1 | Product/AI + QA |
| Analytics endpoints не реализованы/не маршрутизируются на stage | Targeted ANLYT runtime 2026-06-04: `ANLYT-001..004` skipped на `404`, `ANLYT-006` xfail strict из-за `404` вместо no-auth `401` | P1 | Product/Analytics |
| Support form принимает пустые обязательные поля | Targeted SUP runtime 2026-06-04: `test_support_empty_fields` переведён в `xfail strict`; stage возвращает `200` вместо `422` | P1 | Product/Support |
| Security coverage не является полным 14/14 strict | Targeted SEC runtime 2026-06-04: базовый gate 704 passed, 4 skipped; `SEC-004` xfail в AI gate, `SEC-012` weak characterization, `SEC-013` без policy/test, `SEC-009/014` partial | P0/P1 | Product/Security + QA |
| Rate-limit не доказан строгим gate | `test_rate_limit_*` проходят без `429` и не проверяют `Retry-After`; checklist ожидает 50 запросов за 10 секунд | P1 | Product/Security + DevOps |
| Expired JWT тест не отделяет `exp` от invalid signature | `test_expired_jwt` использует токен с прошлым `exp`, но невалидной подписью, поэтому это скорее invalid-token gate | P1 | Product/Auth + QA |
| Landing UI покрыт смешанно, не как полный strict gate | Targeted LAND runtime 2026-06-04: 21 passed; strict только `LAND-001/008/010`, partial `LAND-009/014/015/016`, остальные 13 сценариев без автотеста | P0/P1 | Frontend/Landing + QA |
| Public responsive gate не доказывает nav/burger/clickability полностью | `tests/ui/test_responsive_public.py` проверяет HTTP 200, headings, no 5xx/console и no horizontal overflow, но не все CTA/навигацию на каждом viewport | P1 | Frontend/Landing |
| Landing templates/plans/payment/blog/gallery/B2B/404 остаются manual | `LAND-003..007`, `LAND-011..013`, `LAND-017..020` не имеют pytest node ids; нужны локаторы, fixtures и sandbox-данные | P0/P2 | Product/Frontend + QA |
| Registration/forgot LAND gates частичные | `test_register_form_visible` не проверяет captcha/submit validation; `test_forgot_password_form_visible` не отправляет письмо и не проверяет confirmation state | P1 | Frontend/Auth + QA |
| Dashboard UI покрыт только baseline smoke | Targeted DASHUI runtime 2026-06-04: `tests/ui/test_editor_smoke.py` -> 3 passed; `DASHUI-001` partial, остальные 14 dashboard UI scenarios не автоматизированы | P0/P1 | Frontend/Dashboard + QA |
| Dashboard UI docs раньше ссылались на несуществующий `test_login_dashboard.py` | Targeted DASHUI audit: актуальный node id для списка — `tests/ui/test_editor_smoke.py::test_dashboard_lists_presentations[chromium]`; старая ссылка удалена из active DASHUI mapping | P1 | QA |
| Dashboard опасные UI-действия требуют sandbox/cleanup | `DASHUI-003..008/013/014` могут создавать, переименовывать, удалять презентации/аккаунт/подписку; без изолированных данных их нельзя безопасно автоматизировать | P0/P1 | QA env owner + Product |
| Figma-derived планы Редактора не должны жить в `api-tests` | CodexCLI стал summary-owner: `docs/slider-ai/api-tests/qa/FIGMA_EDITOR_SUMMARY.md`; `api-tests/docs/ui/Figma_Editor_Test_Cases.md` оставлен как current-state technical pytest source; AI transport/quality остаются слоями автотестов Slider AI | P1 | QA docs owner |
| Editor strict read-back и визуальная корректность всё ещё не закрыты | 2026-06-11 добавлены создание контента, стабильные CSS/XPath контракты, AI-контракты и реальный AI transport smoke; остаются gaps по read-back созданных элементов, drag/resize/rotate, save/autosave/export, positive-сценариям видео/3D и визуальному oracle | P0/P1 | Frontend/Editor + QA |
| Editor crop/resize live oracle не автоматизирован для задач типа 27796 | Targeted QA 2026-06-17 смог строго проверить логику через unit-тесты и olddev health через smoke, но не смог стабильно выполнить браузерный сценарий `выбрать объект → crop/resize handle → geometry/crop before-after` без координатного угадывания | P1 | Frontend/Editor + QA |
| Editor SVG color panel не имеет стабильных test id/read-back oracle для постоянного UI gate | Targeted QA 27852 прошёл через временный Playwright probe с DOM/computed-style oracle; для долгоживущего pytest нужны стабильные селекторы кнопки `Цвета`, color bubble/swatch и debug read-back selected item colors/media after save | P1 | Frontend/Editor + QA |
| Editor UI docs смешивали active pytest, historical UI smoke и external unit references | `ui_task_25784_smoke.py` и `SideEditMenu.test.tsx` не являются active `api-tests` coverage; ссылки оставлены только как исторический/external контекст, не как закрытые `✅` | P1 | QA |
| `TC-EDIT-*` не синхронизирован one-to-one с `EDIT-001..061` | `QA_Test_Cases_And_Data.md` содержит исторический набор `TC-EDIT-001..035`, тогда как functional checklist содержит `EDIT-001..061`; canonical статус покрытия временно хранится в functional checklist | P1 | QA docs owner |
| Blog API positive endpoints недоступны на stage | Targeted BLOG runtime 2026-06-04: `BLOG-001..003` возвращают `404` и переведены в `xfail`; strict проходит только `BLOG-004` на несуществующую статью | P1 | Product/Blog + DevOps |
| Blog API schema/read-back contract не доказан | Даже после восстановления `200` нужны проверки формы списка, типов и статьи; текущий `BLOG-003` завязан на hard-coded `item/1` | P2 | Product/Blog + QA data |
| Авторизованный CDP smoke dashboard/editor ещё не выполнен в этом аудите | Chrome CDP был запущен после bootstrap; landing smoke выполнен | P0/P1 | QA |
| В product repo есть local/untracked файлы | `slider-web-editor`, backend, web_search показывают local changes/untracked files | P2 | Владельцы dev repo |
| Требование auth для Web Search v2 неясно | Socraticode: в `app/api/endpoints_v2.py` JWT dependency закомментирована | P1 | Product/Security |
| Проверка успешного артефакта валидного PPTX неполная | Текущие тесты в основном проверяют невалидные/слишком большие/граничные случаи | P1 | QA |

## Кластеры упавшего регресса

| Кластер | Упавшие тесты | Ручной контроль |
|---------|---------------|-----------------|
| XSS / deprecated AI endpoint’ы возвращают 500 | `test_slider_ai_empty_body_with_auth`, `test_slider_ai_xss_payload`, `test_deprecated_gigachat_returns_403`, `test_deprecated_gigachat_get_token_stub` (`xfail strict`) | `docs/slider-ai/api-tests/qa/MANUAL_CONTROL_CHECKS_2026-05-25.md` MCTRL-001..003 + targeted AI runtime 2026-06-04 |
| Auth/ACL debug endpoint’ов | `test_debug_invalid_jwt[/debug/api_rest]`, `test_debug_menu_create_protected` | MCTRL-004..005 |
| DB pool в версиях презентаций | 4 теста в `tests/test_presentation_versions.py` | MCTRL-006..009 |
| Full-test-scenario-run 2026-06-22: admin/support/payment/team failures | 23 unresolved стабильных product/env failure после grouped run и targeted rerun; auth UI Google/heading oracle переклассифицирован и repaired; triage report: `docs/slider-ai/api-tests/qa/reports/2026-06-22-test-run-failure-triage.md` | Product/env follow-up по оставшимся кластерам; auth UI repair в `api-tests` branch `qa/failure-triage-20260622-auth-ui-contract` |
| Full-test-scenario-run 2026-06-22: flaky UI/delete candidates | 9 сценариев сменили статус между full/group/rerun, включая delete-to-trash, privacy responsive timeouts, task 27018 UI и editor menu/templates contracts; `.history-junit` отсутствует | Требуется повторный flaky triage/history, product verdict не ставить |

## Конфликты кода и документации

| Конфликт | Доказательство | Действие |
|----------|----------------|----------|
| Документы coverage указывали 0 mapped files для P0 payment | `scripts/coverage_report.py` до исправления; impact mapper пропускал `test_payments_*` | Mapper исправлен и `impact_mapping.json` перегенерирован: payment теперь 2 файла / 6 endpoint’ов |
| Документы coverage указывали 0 mapped endpoints для PPTX | Regex mapper игнорировал `/pptx_to_web/api/*` | Mapper исправлен: PPTX теперь 3 endpoint’а |
| `docs/analysis/*` содержит историческую старую модель команд | Файлы являются историческим анализом, а не активной маршрутизацией; `docs/README.md` больше не ссылается на них как на текущий процесс | Оставить как историю, если пользователь не попросит удалить |

## Вопросы к команде

1. Должны ли заголовки безопасности быть обязательными на olddev до release, или их нужно только отслеживать как prod hardening?
2. Какой стабильный тестовый аккаунт/данные QA может изменять для editor save/open checks?
3. Должен ли `/api/v2/responses_api` требовать Slider JWT в web_search?
4. Доступны ли Tinkoff sandbox credentials для автоматизации payment callback tests?
5. Какой стабильный lower-env способ нужен для callback-проверок российских OAuth providers без подключения неразрешённых provider apps?
6. Должен ли logout инвалидировать access_token немедленно, или access_token остаётся валидным до `exp`, а logout влияет только на refresh/session storage?
7. Какой статус и структура ошибки должны быть обязательными для пустого `name`, невалидного `email` и неподдерживаемого `avatar` в `PUT /api/v1/user`?
8. Должен ли `PUT /api/v1/user` обновлять поле `name` синхронно так, чтобы следующий `GET /api/v1/user` сразу возвращал новое значение?
9. Какой контракт должен быть обязательным для `POST /api/v1/template/rename`: строго `200` при личном шаблоне или допустимы `403/422` для текущих тестовых данных?
10. Какие шаблоны QA может безопасно удалять/отправлять в команду, и какая cleanup strategy должна использоваться?
11. Должны ли `/pptx_to_web/api/status` и `/pptx_to_web/api/confirm-read` без Authorization всегда возвращать `401/403`?
12. Какой timeout/polling budget считать обязательным для PPTX conversion gate на olddev/stage?
13. Какой UI-селектор/маршрут должен считаться подтверждением free-account export блокировки: `/plans`, модальное окно или API error?
14. Какой polling budget и набор статусов считать обязательным для export gate?
