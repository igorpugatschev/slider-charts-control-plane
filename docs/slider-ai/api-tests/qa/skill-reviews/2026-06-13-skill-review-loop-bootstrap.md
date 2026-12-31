# Skill Review: Skill Review Loop Bootstrap

## Scope

| Field | Value |
| --- | --- |
| Review period | bootstrap |
| Tasks reviewed | MCP allowlist policy alignment, CodexCLI/api-tests boundary cleanup |
| Repositories | `/home/qa/CodexCLI`, `/home/qa/slider/api-tests` |
| Reviewer | CodexCLI |

## Source Tasks

| Task | Evidence | Outcome |
| --- | --- | --- |
| MCP allowlist policy | `docs/slider-ai/api-tests/mcp-allowlist-policy.md` | Canonical policy moved to CodexCLI |
| Path boundary cleanup | CodexCLI commit `b587ec4`, api-tests commit `194ded3` | Agent/control docs separated from framework docs |

## Observed Behavior

| Behavior | Evidence | Impact |
| --- | --- | --- |
| Old prompts/skills can drift back to `api-tests/docs` | Previous audit found stale `docs/qa` and `docs/analysis` references | Risk of process docs returning to framework repo |
| Skill Review Loop was available only as an explicit mode | Root `AGENTS.md`, `README.md`, release prompt and targeted prompt did not require per-task observations | Risk that agents forget to run the loop until the user asks |
| Skill Review observations had no single current view | Observations could live in final replies or dated records only | User cannot quickly inspect optimization backlog at any moment |

## Candidate Changes

```text
problem: Skills can drift without periodic review.
evidence: Boundary cleanup required updates across prompts, roles and skills.
current_instruction: No recurring review loop exists.
proposed_change: Add Skill Review Loop policy, prompt, skill and templates.
validation_scenario: Run rg for stale docs paths and verify git diff/checks after implementation.
risk: Review process becomes busywork if every one-off issue creates a skill change.
decision: accept
```

```text
problem: Skill Review Loop should continuously observe agent work inside CodexCLI.
evidence: User requested always-on analysis of agent behavior after bootstrap implementation.
current_instruction: Loop starts after 3-5 tasks or repeated issue, but core prompts do not require per-task observation.
proposed_change: Add always-on observation guardrails to AGENTS, README, Codex README, release prompt, targeted prompt and review checklist.
validation_scenario: Run rg for Skill Review observation across root rules and active prompts.
risk: Too much ceremony in small tasks.
decision: accept with lightweight observation format.
```

```text
problem: User needs a live summary that can be reviewed at any time.
evidence: User requested constant summary writing/updating for optimization follow-ups.
current_instruction: Observations can be written in final summaries or dated review records, but there is no single current view.
proposed_change: Add current-summary.md and require updates when skill_review_observation.needed=yes.
validation_scenario: Run rg for current-summary across policy, prompts, skill and checklist.
risk: Summary can become stale if agents only mention observations in chat.
decision: accept with mandatory current-summary update rule.
```

## Accepted Changes

| File | Change | Validation |
| --- | --- | --- |
| `docs/slider-ai/api-tests/skill-review-loop.md` | Add canonical policy | `git diff --check` |
| `agents/slider-ai-qa/codex/prompts/skill-review-loop.md` | Add review prompt | `rg skill-review-loop` |
| `agents/slider-ai-qa/codex/skills/skill-review-loop/SKILL.md` | Add review skill | `rg skill-review-loop` |
| `AGENTS.md`, `README.md`, active QA prompts | Add always-on Skill Review observation | `rg "Skill Review observation"` |
| `docs/slider-ai/api-tests/qa/skill-reviews/current-summary.md` | Add user-facing live optimization summary | `rg "current-summary"` |

## Rejected Or Deferred

| Proposal | Decision | Reason |
| --- | --- | --- |
| Automatic skill self-editing | reject | Needs human review and validation gates |
| External memory plugin dependency | reject | Existing CodexCLI + SocratiCode + QA memory are enough |

## Verification

```bash
git diff --check
python3 scripts/slider_ai_qa_memory.py context "skill review loop" --limit 3
```

## Follow-Up

| Item | Owner | Trigger |
| --- | --- | --- |
| First real review | CodexCLI | After next 3-5 QA/SDET tasks |
