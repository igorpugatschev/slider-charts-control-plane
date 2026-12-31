---
name: skill-review-loop
description: Skill Review Loop Slider AI: после 3-5 QA/SDET задач или повторного agent issue улучшать prompts/roles/skills по evidence без self-editing.
---

# Skill Review Loop

## Purpose

Improve CodexCLI agent instructions from real task evidence while preserving
human review and validation gates.

## When To Use

- After 3-5 completed QA/SDET tasks.
- When agent behavior repeats a known failure.
- Before changing shared prompts, roles, or skills.
- After a release QA cycle reveals process friction.

## Required Context

1. `docs/slider-ai/api-tests/skill-review-loop.md`
2. `docs/slider-ai/api-tests/qa/skill-reviews/template.md`
3. `agents/slider-ai-qa/codex/prompts/skill-review-loop.md`
4. `docs/slider-ai/api-tests/qa/skill-reviews/current-summary.md`
5. Recent git log/diff for `CodexCLI` and `api-tests`
6. QA process memory:

```bash
python3 scripts/slider_ai_qa_memory.py context "skill review loop agent behavior" --limit 5
```

## Review Rules

- Propose changes; do not apply them without user approval.
- Every proposed change must cite evidence.
- Prefer one-line or one-section instruction fixes over broad rewrites.
- Reject changes that only make the skill sound more impressive.
- Defer if there is not enough evidence.
- Keep `current-summary.md` up to date. It is the user-facing live state for
  optimization requests.

## Validation Scenarios

Use at least one scenario per accepted change:

- targeted-feature QA keeps process docs in `CodexCLI`;
- MCP finding converts to automated/manual/blocked/rejected state;
- Graphify is used first without unnecessary heavy reindex;
- release QA follows context bootstrap -> source audit -> qa-test -> qa-regress
  -> manual checks -> approve/reject -> snapshot;
- Bitrix24 write actions require explicit human confirmation.

## Output

Return a `Skill Review Proposal` and, after approval, create a review record in
`docs/slider-ai/api-tests/qa/skill-reviews/`. Always mention whether
`current-summary.md` was updated.
