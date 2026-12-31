# Codex Skills official guidance для Slider AI QA

## Назначение

Документ фиксирует, как `CodexCLI` применяет официальную модель OpenAI Codex
Skills к Slider AI QA/SDET agent layer.

## Официальные источники

- `https://developers.openai.com/codex/skills` — Agent Skills.
- `https://developers.openai.com/codex/plugins/build` — Build plugins.

## Правила OpenAI Codex Skills

- Skill — директория с обязательным `SKILL.md`.
- `SKILL.md` должен иметь frontmatter `name` и `description`.
- Допустимые дополнительные директории: `scripts/`, `references/`, `assets/`,
  `agents/openai.yaml`.
- Codex использует progressive disclosure: в стартовый контекст попадают только
  name, description и path; полный `SKILL.md` читается только при выборе skill.
- Implicit invocation зависит от `description`; description должна быть
  короткой, конкретной и начинаться с trigger words.
- Repo skills должны быть доступны через `.agents/skills` от current working
  directory до repo root.
- `agents/openai.yaml` можно использовать для UI metadata, dependencies и
  `policy.allow_implicit_invocation`.
- Plugin нужен для распространения skills/apps/MCP/hook bundles; для локального
  repo-scoped workflow сначала используется local skill.

## Решение CodexCLI

Canonical skill content остаётся в:

```text
agents/slider-ai-qa/codex/skills/
```

Official discovery layer создаётся в:

```text
.agents/skills/
```

`.agents/skills/<skill-name>` содержит symlink на canonical skill directory.
Так мы сохраняем текущую структуру `agents/slider-ai-qa/codex/`, но даём Codex
официальную точку обнаружения repo skills.

## Policy

- Один skill — одна QA/SDET задача или один устойчивый workflow.
- Descriptions должны быть на русском, кроме технических имён, API и tool names.
- Critical always-on skills могут иметь implicit invocation.
- Risky/adversarial/security skills должны иметь
  `policy.allow_implicit_invocation: false`.
- Scripts используются только для deterministic checks или повторяемой
  диагностики.
- Plugin packaging не выполняется, пока skills не стабилизированы в repo layer.

## Проверка

```bash
node scripts/check-codex-skills.js
git diff --check
```
