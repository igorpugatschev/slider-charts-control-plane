# AI-agent QA/SDET roadmap

## Цель

Постепенно внедрить ИИ-агентов в QA/SDET процесс Slider AI так, чтобы они
ускоряли анализ, тест-дизайн, автоматизацию и evidence collection, но не
заменяли release gate, ручную приёмку и инженерную ответственность.

## Принципы

1. Сначала context quality, потом autonomy.
2. Сначала read-only intelligence, потом controlled write в `api-tests`.
3. Сначала targeted workflows, потом release-wide workflows.
4. Сначала executable tests и evidence, потом метрики скорости.
5. Каждый agent finding конвертируется в `automated`, `manual-only`,
   `blocked-by-testability`, `blocked-by-env` или `rejected-noise`.

## Maturity levels

| Level | Название | Что умеет агент | Gate |
| --- | --- | --- | --- |
| L0 | Assistant | Объясняет, ищет, помогает писать docs | Human checks every artifact |
| L1 | Context-aware QA assistant | Использует SocratiCode, Context7, existing tests и QA-control docs | Context Intelligence evidence required |
| L2 | Test design agent | Делает test basis, gaps, traceability, manual-only packages | Docs review + no duplicate owners |
| L3 | Test author agent | Меняет `api-tests`, добавляет pytest/Playwright/helpers | `collect-only`, targeted runtime, diff review |
| L4 | Feedback-loop agent | Генерирует, запускает, анализирует failure, чинит тест в рамках `api-tests` | Human approval before commit/release verdict |
| L5 | Release QA coordinator | Координирует source audit, runtime evidence, regression и summary | APPROVE/REJECT остаётся human gate |

## Phase 1: Foundation hardening

Scope:

- Research record.
- Evidence contract.
- Prompt/skill regression checklist.
- Pilot playbook.
- README registration.

Exit criteria:

- New docs linked from `docs/slider-ai/api-tests/README.md`.
- `agents/slider-ai-qa/codex/README.md` shows maturity map.
- `git diff --check` clean.

## Phase 2: Prompt/skill regression

Scope:

- Checklist covers Context Intelligence, MCP allowlist, final report fields,
  product source read-only boundary and conversion states.
- Every future prompt/skill change must run checklist.

Exit criteria:

- `agent-prompt-regression-checklist.md` exists.
- Skill Review Loop references the checklist.
- At least one existing prompt is reviewed against checklist.

## Phase 3: Evidence and metrics

Scope:

- Unified evidence fields in final reports.
- Metrics for agent output quality.

Metrics:

| Metric | Meaning | Target |
| --- | --- | --- |
| executable_test_rate | Added/updated tests that collect and run | >= 90% for agent-authored tests |
| false_positive_rate | Findings later rejected as noise | trending down |
| context_gate_compliance | Tasks with SocratiCode/Context7 fields filled | >= 95% for non-trivial tasks |
| conversion_rate | MCP/source findings converted to test/manual/blocked/rejected state | 100% |
| prompt_regression_defects | Prompt/skill issues caught before task execution | tracked, then reduced |

Exit criteria:

- Evidence contract adopted in main prompts.
- Current summary tracks at least one metric-oriented observation.

## Phase 4: Pilot rollout

Scope:

- Run one targeted-feature QA task through full agent loop.
- Use read-only product source via SocratiCode.
- Use Context7 if pytest/Playwright/HTTPX/Pydantic/Allure APIs are touched.
- Add or update tests only in `api-tests`.

Exit criteria:

- Pilot report created.
- Verification commands pass.
- Skill Review observation captured.

## Phase 5: Controlled scaling

Scope:

- Extend pilot from one targeted feature to editor/stage acceptance workflows.
- Add lightweight automation for prompt regression if manual checklist misses recur.

Exit criteria:

- Two different workflow types complete with Context Intelligence evidence.
- No product source write.
- No secrets leak.
- Human gate preserved.

## Non-goals

- No autonomous product code fixes.
- No production write actions.
- No MCP outside allowlist without review.
- No replacement of human APPROVE/REJECT.
- No raw trace/secrets in committed docs.
