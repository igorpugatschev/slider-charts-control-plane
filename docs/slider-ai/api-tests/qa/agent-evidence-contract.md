# Agent evidence contract

## Назначение

Единый contract для evidence, который агент должен оставлять после
нетривиальных QA/SDET задач. Contract нужен, чтобы вывод агента можно было
проверить, повторить и конвертировать в тест, manual-only сценарий, backlog или
release verdict.

## Минимальный блок Context Intelligence

```text
context_intelligence:
  source_projects_queried:
    - /home/qa/CodexCLI
    - /home/qa/slider/api-tests
  context7_libraries_queried:
    - pytest
    - Playwright
  context7_skip_reason:
  fallback_reason:
  confidence: high|medium|low
```

`context7_skip_reason` заполняется только если Context7 не нужен или недоступен:

- `external docs not needed`
- `unavailable`
- `no library/API/CLI change`

`fallback_reason` заполняется для direct file reads, `rg`, `git diff`, `git log`:

- `missing`
- `unavailable`
- `stale`
- `exact-content`
- `branch-specific`

## Source evidence

```text
source_evidence:
  project_path:
  branch_or_commit:
  files_or_symbols:
  routes_or_components:
  tests_found:
  inferred: yes|no
  confidence: high|medium|low
```

## Runtime evidence

```text
runtime_evidence:
  target_url:
  environment:
  browser:
  account_type:
  actions:
  console_errors:
  network_5xx:
  screenshot_or_trace:
  status: PASS|FAIL|SKIP|BLOCKED BY ENV
```

## Test evidence

```text
test_evidence:
  collect_command:
  collect_result:
  run_command:
  run_result:
  added_or_updated_nodeids:
  skipped_or_xfailed:
  artifacts:
```

## Conversion status

Каждая находка получает один статус:

| Status | Meaning |
| --- | --- |
| `automated` | Есть deterministic pytest/pytest-playwright coverage |
| `manual-only` | Есть ручной сценарий и причина отсутствия automation |
| `blocked-by-testability` | Нужны test ids, fixtures, debug hook, stable API contract или test data |
| `blocked-by-env` | Проверка упёрлась в sandbox/browser/network/env limitation |
| `rejected-noise` | Наблюдение признано шумом или неподтверждённой гипотезой |

## Verdict rule

Финальный `PASS`, `APPROVE` или `ACCEPTED` допустим только если важные
утверждения имеют source/runtime/test evidence или явно помечены как
manual-only/follow-up risk.

Если evidence неполный:

- targeted/release workflow использует `PASS WITH GAPS`, `BLOCKED BY ENV`,
  `PRODUCT DECISION` или `FAIL`;
- stage acceptance workflow использует `ACCEPTED WITH FOLLOW-UP`,
  `BLOCKED BY ENV` или `REJECTED`;
- missing evidence фиксируется в `conversion_statuses`.

## Security rules

- Не включать JWT, cookies, passwords, SSH keys, API keys, Authorization headers.
- Email допустим только если это явно тестовый аккаунт и он уже используется в
  QA-control docs.
- Raw browser traces и screenshots с приватными данными остаются локально.
- В git попадать должны только очищенные summaries.
