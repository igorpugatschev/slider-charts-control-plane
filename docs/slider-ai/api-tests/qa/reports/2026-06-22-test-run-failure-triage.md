# Test Run Failure Triage — 2026-06-22

## Итог

| Поле | Значение |
| --- | --- |
| Status | `PASS WITH GAPS` |
| Mode | `triage-and-repair`, auth UI repair patch applied in `api-tests` branch |
| Input report | `.reports/full-test-scenario-run/2026-06-22/executive-summary.md` |
| Raw results | `.reports/full-test-scenario-run/2026-06-22/raw-results.md` |
| Target env | `stage` / `https://staging.example.internal` |
| Primary workspace | `/home/qa/slider/api-tests` |
| Knowledge workspace | `/home/qa/CodexCLI` |
| Product repos | read-only |

Triage применил repair patch только для устаревшего UI auth oracle:
Google OAuth на olddev убран по текущему legal/product contract, поэтому тест
должен ожидать 2 российских OAuth provider button и отсутствие Google. Остальные
стабильные failures указывают на product/env/data-state проблемы, а не на
доказанный test/framework bug. Для flaky-кандидатов history-based triage пропущен:
`SKIP(.history-junit not found)`.

## Role Assignment

| Cluster | Owner role | Support roles | Deliverable |
| --- | --- | --- | --- |
| `admin-500` | `@tester` | `@analyst`, `@documentalist` | API evidence, product bug handoff |
| `support-email-500` | `@tester` | `@documentalist` | API evidence, owner follow-up |
| `debug-acl` | `@tester` | `@analyst` | Security/ACL bug report basis |
| `subscription-cancel-500` | `@tester` | `@documentalist` | Payment/subscription follow-up |
| `presentation-versions-db-pool` | `@tester` | `@analyst` | Product/env DB-pool diagnosis package |
| `team-invalid-email-validation` | `@tester` | `@documentalist` | Contract bug package, product decision |
| `public-login-ui-contract` | `@ui-tester` | `@ui-test-author`, `@documentalist` | Test oracle repair + verification evidence |
| `flaky-delete-and-ui` | `@ui-tester` | `@tester`, `@documentalist` | Flaky/data-state follow-up list |

## Failure Clusters

### admin-500

| Поле | Значение |
| --- | --- |
| Scenarios | `tests/test_admin_api.py::{test_admin_subscriptions_summary,test_admin_activate_account,test_admin_block_user,test_admin_unblock_user,test_admin_versions_search,test_admin_versions_list,test_admin_subscription_detail}` |
| Taxonomy | `product_bug` |
| Root cause hypothesis | Admin endpoints на olddev возвращают `500` там, где тест допускает `200/400/422`. |
| Evidence for | Full run, API/helper group и targeted rerun воспроизводят failure. |
| Evidence against test bug | Тесты уже допускают несколько contract statuses; `500` не является валидной contract-ошибкой. |
| Confidence | high |
| Action | Product bug handoff, product source не менять. |

### support-email-500

| Поле | Значение |
| --- | --- |
| Scenarios | `tests/test_dashboard.py::test_send_support_message`, `tests/test_email_sender.py::test_send_support_email` |
| Taxonomy | `product_bug` |
| Root cause hypothesis | Support/email endpoints возвращают `500` на валидный тестовый запрос. |
| Evidence for | Full run, API/helper group и targeted rerun воспроизводят `500`. |
| Confidence | high |
| Action | Product/backend follow-up; не ослаблять assert до `500`. |

### debug-acl

| Поле | Значение |
| --- | --- |
| Scenarios | `tests/test_db_debug_endpoints.py::test_debug_invalid_jwt[/debug/api_rest]`, `tests/test_db_debug_endpoints.py::test_debug_menu_create_protected` |
| Taxonomy | `product_bug` |
| Root cause hypothesis | Debug endpoints не соблюдают ACL/error contract: invalid JWT даёт `502`, обычный пользователь получает `200` на `/debug/menu/create`. |
| Evidence for | Full run, API/helper group и targeted rerun воспроизводят. Exact test read подтверждает ожидание `401/403`. |
| Confidence | high |
| Action | Security/ACL product bug; product repo read-only. |

### subscription-cancel-500

| Поле | Значение |
| --- | --- |
| Scenarios | `tests/test_payments_extended.py::test_cancel_subscription`, `tests/test_team_pptx_health_new.py::test_subscription_cancel` |
| Taxonomy | `product_bug` |
| Root cause hypothesis | Subscription cancel endpoint отвечает `500`, хотя тесты допускают non-success business statuses `400/404/422`. |
| Evidence for | Full run, API/helper group и targeted rerun воспроизводят. |
| Confidence | high |
| Action | Product/payment follow-up; test repair не разрешён без product decision. |

### presentation-versions-db-pool

| Поле | Значение |
| --- | --- |
| Scenarios | `tests/test_presentation_versions.py::{test_versions_list_empty,test_versions_list_with_pagination,test_version_detail_not_found,test_version_restore_not_found}` |
| Taxonomy | `product_bug` / `env_blocked` |
| Root cause hypothesis | Backend возвращает `500` с `Attempted to check out a connection from closed connection pool`. |
| Evidence for | Full run, API/helper group и targeted rerun воспроизводят одинаковый DB-pool текст. |
| Evidence against test bug | Тесты проверяют documented `200/success=False` contract для not-found paths; ошибка ниже уровня oracle. |
| Confidence | high |
| Action | Product/env DB-pool diagnosis; без patch в `api-tests`. |

### team-invalid-email-validation

| Поле | Значение |
| --- | --- |
| Scenarios | `tests/test_team.py::test_team_invite_invalid_email[*]`, `tests/test_expectations.py::TestTeamExpectation::test_team_add_email_spaces_should_be_400` |
| Taxonomy | `product_bug` / `needs_human_oracle` для strict status decision |
| Root cause hypothesis | `/api/v1/team/add` не имеет единого validation contract: часть invalid email возвращает `200 success=false`, часть `500`. |
| Evidence for | Full run, API/helper group и targeted rerun воспроизводят. QA docs ожидают `400/422` для email с пробелами или >300 символов. |
| Evidence against immediate repair | В `test_team_pptx_health_new.py` есть исторический tolerant/xfail-smoke, но strict tests и QA checklist требуют исправления product contract; ослабление новых strict tests скрыло бы regression. |
| Confidence | medium-high |
| Action | Product decision: strict `400/422` или documented tolerant contract. До решения тесты не менять. |

### public-login-ui-contract

| Поле | Значение |
| --- | --- |
| Scenarios | `tests/ui/test_public_smoke.py::test_login_form_visible[chromium]`, `tests/ui/test_public_smoke.py::test_public_page_heading[chromium-/auth/login-\u0432\u0445\u043e\u0434]` |
| Taxonomy | `test_bug` |
| Root cause hypothesis | UI smoke oracle устарел после удаления Google OAuth: olddev корректно показывает 2 российских provider button. Заголовок `/auth/login` на olddev сейчас `Добро пожаловать`; прежний `Вход` оставлен допустимым вариантом. |
| Evidence for | User/product clarification: Google убран, сервисы не РФ нельзя использовать для авторизации. RED run: `test_login_form_visible` ожидал 3 OAuth buttons и получил 2; `test_public_page_heading[/auth/login]` ожидал `Вход` и получил `Добро пожаловать`. |
| Evidence against product bug | Runtime соответствует уточнённому legal/product contract; read-only source snapshot больше не является актуальным oracle для olddev auth providers. |
| Confidence | high |
| Action | Repair applied in `/home/qa/slider/api-tests` branch `qa/failure-triage-20260622-auth-ui-contract`: ожидать `Яндекс`/`ВКонтакте`, проверять отсутствие Google, принимать `Добро пожаловать` или `Вход` для login heading. |

### flaky-delete-and-ui

| Поле | Значение |
| --- | --- |
| Scenarios | delete-to-trash, editor popover obscured, privacy responsive timeouts, task 27018 UI, editor menu items, templates toolbar |
| Taxonomy | `flaky_infra` / `fixture_or_data` |
| Root cause hypothesis | Статус меняется между full/group/rerun; часть UI ошибок исчезает в targeted rerun, delete-to-trash зависит от mutable dashboard/trash state. |
| Evidence for | Full run failed/error, grouped/targeted rerun частично passed. `.history-junit` отсутствует. |
| Confidence | medium |
| Action | Не чинить через `sleep`/skip. Нужны повторные targeted runs и/или isolated data fixtures/history. |

## Repair Plan

| Категория | Решение |
| --- | --- |
| Applied | `public-login-ui-contract`: aligned `tests/ui/test_public_smoke.py` with RF-only OAuth provider contract |
| Deferred | remaining product/env/flaky clusters |
| Rejected | ослабление strict assertions до `500` или broad `200` без product decision |

## Verification

| Gate | Evidence |
| --- | --- |
| Full run | `29 failed, 1269 passed, 116 skipped, 25 xfailed, 4 errors` |
| API/helper group | `23 failed, 1161 passed, 105 skipped, 23 xfailed` |
| UI group | `3 failed, 96 passed, 9 skipped, 3 xfailed` |
| UI MCP | `6 passed` |
| Security | `700 passed, 4 skipped` |
| Targeted rerun | `26 failed, 8 passed` |
| Auth UI repair RED | `3 failed, 1 passed`: 2 relevant auth UI oracle failures + unrelated `/auth/register` navigation timeout |
| Auth UI repair GREEN | `2 passed in 6.59s`: `test_login_form_visible`, login heading node id |
| Public smoke after repair | `1 failed, 14 passed, 2 skipped`: only `/auth/forgot_password` navigation timeout |
| Public smoke timeout rerun | `1 passed in 8.08s`: `/auth/forgot_password` heading targeted rerun |
| Flaky history | `SKIP(.history-junit not found)` |

## Unresolved Failures

| Cluster | Reason | Next action | Owner |
| --- | --- | --- | --- |
| `admin-500` | stable 500 | backend/admin bug triage | Product/Admin |
| `support-email-500` | stable 500 | support/email endpoint triage | Product/Support |
| `debug-acl` | stable ACL/security contract failure | security bug triage | Product/Security |
| `subscription-cancel-500` | stable 500 | payment/subscription triage | Product/Payment |
| `presentation-versions-db-pool` | stable DB pool 500 | backend/env DB pool investigation | Product/Backend + DevOps |
| `team-invalid-email-validation` | unstable validation contract | product decision for invalid email statuses | Product/Team |
| `flaky-delete-and-ui` | non-deterministic status | collect JUnit history or run repeated targeted triage | QA/SDET |

## Root Cause Investigation

### `admin-500`

Read-only live probe on olddev confirmed that multiple admin endpoints do not
just return a generic `500`; the JSON body wraps a Flask/Werkzeug `404 Not Found`
as server error:

```text
/api/v1/admin/subscriptions/summary -> 500, error="404 Not Found..."
/api/v1/admin/presentation-versions/search -> 500, error="404 Not Found..."
/api/v1/admin/presentation-versions/list -> 500, error="404 Not Found..."
/api/v1/admin/subscription/detail -> 500, error="404 Not Found..."
```

Probable root cause: deployed olddev backend has missing/misrouted admin routes
or an internal proxy/blueprint call to absent routes, and the exception handler
serializes `404 Not Found` as HTTP 500. Mutating admin endpoints from the failed
set (`activation-account`, `blocked_users`) were not re-probed live to avoid
changing shared olddev state; pytest evidence still shows stable `500` there.

Required next evidence: backend route table/deploy config and server logs for
admin blueprint. Test repair is not appropriate: the tests already tolerate
`200/400/404/422` where business outcomes are expected, but not hidden `500`.

### `support-email-500`

Both positive support-send paths failed stably:

```text
tests/test_dashboard.py::test_send_support_message -> 500
tests/test_email_sender.py::test_send_support_email -> 500
```

The endpoint is mutating and can send real support/email events, so it was not
replayed in the live diagnostic probe. Existing SocratiCode/test evidence shows
the positive contract expects `200 success=true`; separate negative coverage
already tracks validation drift for empty fields.

Probable root cause: support/email backend handler or mail transport integration
raises during normal authenticated send. Required next evidence: backend logs for
`POST /api/v1/dashboard/send_support` with request id/time window from test run.

### `debug-acl`

Live probe reproduced the invalid JWT failure as an nginx upstream error, not a
test assertion mismatch:

```text
/debug/api_rest with invalid JWT -> 502 Bad Gateway (nginx/1.14.0)
```

The second failure from pytest is an authorization bypass:

```text
/debug/menu/create with regular user JWT -> 200
```

Probable root cause: debug routes do not consistently apply the same JWT/role
guard as normal `/api/v1/*` routes. For `/debug/api_rest`, invalid auth appears
to crash or break the upstream path and nginx returns `502`; for
`/debug/menu/create`, a regular user reaches a DB-modifying debug action.

Required next evidence: product route decorators/middleware for `/debug/*` and
olddev nginx/backend logs. This remains a security/product issue.

### `subscription-cancel-500`

Two tests fail on the same operation:

```text
DELETE /api/v1/subscription -> 500
```

The endpoint is mutating and may alter subscription state, so it was not replayed
in the live diagnostic probe. The tests allow normal business outcomes
(`200/404/422` or `200/400/404` depending on historical layer) and fail only on
unhandled server error.

Probable root cause: cancel handler does not handle the current test account
state, missing subscription/provider record, or payment-provider cancellation
branch. Required next evidence: backend logs and current subscription row/state
for the second/team test account.

### `presentation-versions-db-pool`

Live read-only probe reproduced the same backend error as the full run:

```text
/api/v1/presentation/versions -> 500
/api/v1/presentation/version/detail -> 500
error="Attempted to check out a connection from closed connection pool"
```

The failed pytest nodes for list, pagination, detail and restore all share the
same root cause: the presentation versions handler tries to use a closed DB pool.
This is below the API contract layer and is not caused by the test oracle.

Required next evidence: backend DB/session lifecycle around presentation version
repository and olddev worker lifecycle. Likely fix belongs to backend/env:
pool initialization, disposal, worker reload, or request-scoped session handling.

### `team-invalid-email-validation`

The failures split into two backend behaviors:

```text
empty, not-an-email, @no-local.com -> 200 success=false
spaces in@email.com -> 500, error="substring not found"
300-char local part -> 500, error="ubyte format requires 0 <= number <= 255"
```

Probable root cause: validation happens after business invite/dedup logic or is
incomplete. Some syntactically invalid emails are treated as invite candidates
and return the business message "invitation already sent"; malformed spacing and
overlong data reach parser/storage/encoding code paths that throw exceptions.

Required product decision: strict invalid email contract should be `400/422`
before invite lookup/send side effects. Until that decision changes, relaxing the
strict tests would hide a real validation bug.

### `flaky-delete-and-ui`

This bucket is not one cause; it contains changing status between full/group/rerun:

- `delete_presentation_moves_to_trash`: API delete returns success, but the id is
  absent from the first trash page after deletion. The test uses mutable shared
  dashboard data and first-page `limit=12`, so cause can be async trash update,
  pagination/order, or data-state collision. Needs isolated disposable
  presentation plus condition polling before product verdict.
- Editor setup errors in full run returned
  `Access is denied` / `Anonymous False` while creating a presentation, then
  passed in targeted rerun. This points to transient auth/session/API setup state,
  not stable editor UI regression.
- Privacy-policy responsive failures were `Page.goto` load timeouts and passed
  in group/rerun. Treat as olddev/network/load flakiness unless repeated runs show
  a stable route issue.
- `editor_templates_toolbar_action_contract` failed only in UI group and passed
  in full/rerun. Likely menu state/race or backend/editor readiness timing; needs
  trace/screenshot evidence and repeated targeted runs, not `sleep` or skip.

Required QA next step: run repeated targeted flaky suite with traces and, if
possible, JUnit history. Current `.history-junit` was missing, so long-term
flaky trend could not be computed.

## Branch Gate

```yaml
branch_gate:
  base_branch: develop
  api_tests_branch: qa/failure-triage-20260622-auth-ui-contract
  branch_status: auth UI test repair committed as 6201f12, pending approval/merge
  merge_status: not merged
  approval_gate: no merge without user APPROVE/ACCEPTED
  rework_diff_basis: test oracle repair in api-tests + CodexCLI triage docs
```

## Context Intelligence

```yaml
context_intelligence:
  socraticode_projects_queried:
    - /home/qa/CodexCLI
    - /home/qa/slider/api-tests
    - /Volumes/SliderCS/slider/slider-ai-frontend-landing
    - /Volumes/SliderCS/slider/slider-ai-dashboard-frontend
    - /Volumes/SliderCS/slider/slider-web-editor
  context7_libraries_queried: []
  context7_skip_reason: no library/API/CLI change
  fallback_reason:
    - exact-content: run reports, JUnit/log summaries, targeted test snippets, read-only auth source snippets
    - branch-specific: git status/branch
  confidence: medium-high
```

## Evidence

```yaml
source_evidence:
  project_path: /home/qa/slider/api-tests
  branch_or_commit: qa/failure-triage-20260622-auth-ui-contract / 6201f12
  files_or_symbols:
    - tests/test_admin_api.py
    - tests/test_dashboard.py
    - tests/test_db_debug_endpoints.py
    - tests/test_delete_presentation.py
    - tests/test_email_sender.py
    - tests/test_expectations.py
    - tests/test_payments_extended.py
    - tests/test_presentation_versions.py
    - tests/test_team.py
    - tests/test_team_pptx_health_new.py
    - tests/ui/test_public_smoke.py
    - tests/ui/test_editor_stable_contracts.py
  inferred: yes
  confidence: medium-high

runtime_evidence:
  target_url: https://staging.example.internal
  environment: stage
  browser: Chromium
  status: FAIL/PASS WITH GAPS

test_evidence:
  collect_command: .venv/bin/python -m pytest tests/ --collect-only -q
  collect_result: 1443 collected
  run_command: full-test-scenario-run matrix
  run_result: see input report and raw-results
  added_or_updated_nodeids:
    - tests/ui/test_public_smoke.py::test_login_form_visible
    - tests/ui/test_public_smoke.py::test_public_page_heading[chromium-/auth/login-\u0434\u043e\u0431\u0440\u043e \u043f\u043e\u0436\u0430\u043b\u043e\u0432|\u0432\u0445\u043e\u0434]
  skipped_or_xfailed: existing suite only
  artifacts:
    - .reports/full-test-scenario-run/2026-06-22/

conversion_statuses:
  automated: full/group/targeted pytest evidence exists
  manual-only: none for repaired auth UI oracle
  blocked-by-env: .history-junit missing for history-based flaky triage
  blocked-by-testability: stable isolated fixtures needed for delete-to-trash flakiness
  rejected-noise: none
```

## Skill Review Observation

```yaml
needed: no
reason: prompt handled triage; missing .history-junit remains an env limitation, auth UI oracle was repaired after product clarification.
evidence: report updated, scoped auth UI repair applied and verified
candidate_owner: none
```
