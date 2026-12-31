# Agent layer bootstrap

## Назначение

Этот runbook описывает, как перенести или восстановить CodexCLI agent layer для
Slider AI QA/SDET так, чтобы поиск по исходникам, Codex Skills discovery, prompts,
roles, MCP policy и проверки работали одинаково в новом checkout.

Runbook не переносит секреты. Секреты остаются в локальном vault
`~/.codex/local-secrets.env` и не попадают в git.

## Минимальный состав

| Layer | Artifact | Назначение |
| --- | --- | --- |
| Repo rules | `AGENTS.md` | Русский язык, границы workspace, secrets policy, graphify-first |
| Skills discovery | `.agents/skills/` | Official Codex repo skills discovery через symlink на canonical skills |
| Canonical skills | `agents/slider-ai-qa/codex/skills/` | Основные Slider AI QA/SDET workflows |
| Prompts/roles | `agents/slider-ai-qa/codex/prompts/`, `roles/` | Режимы release, targeted, stage, skill-review |
| QA-control docs | `docs/slider-ai/api-tests/` | Roadmap, evidence contract, MCP policy, pilot playbook, reports |
| Материалы проекта | `.context-artifacts.json` | Перечень документов и исходников для проверки |
| Validation scripts | `scripts/check-codex-skills.js`, `scripts/check-agent-prompt-regression.js`, `scripts/check-agent-layer.sh`, `scripts/check-slider-api-tests.sh` | Локальные unified regression gates |

## Материалы проекта

Состав `.context-artifacts.json` зависит от проекта. После изменения
перечня проверьте пути командой `node scripts/check-agent-prompt-regression.js`
из корня репозитория. Доступ к графу проверяйте отдельно.

Для `/home/qa/slider/api-tests` context artifacts должны оставаться
framework-facing. Не переносите туда prompts, Skill Review summary, local memory
или agent process docs. Допустимые artifact-и для отдельного файла
`/home/qa/slider/api-tests/.context-artifacts.json`:

```json
{
  "artifacts": [
    {
      "name": "api-tests-readme",
      "path": "./README.md",
      "description": "Framework-facing описание запуска и структуры api-tests."
    },
    {
      "name": "api-tests-impact-mapping",
      "path": "./impact_mapping.json",
      "description": "Связь endpoint/domain с тестовыми файлами и risk impact."
    },
    {
      "name": "api-tests-test-inventory",
      "path": "./docs/analysis/test_inventory.md",
      "description": "Автоотчёт pytest inventory: collected nodes, test files, functions и subset counts."
    },
    {
      "name": "api-tests-dev-guide",
      "path": "./docs/dev_guide",
      "description": "Технические инструкции framework: fixtures, запуск, окружения, tooling."
    },
    {
      "name": "api-tests-ui-docs",
      "path": "./docs/ui",
      "description": "Технические UI/Playwright runner notes и framework-facing UI docs."
    }
  ]
}
```

## Bootstrap check

Dry-run проверка agent layer:

```bash
./scripts/check-agent-layer-bootstrap.sh --dry-run
```

Полный локальный gate:

```bash
./scripts/check-agent-layer.sh
```

`check-agent-layer.sh` вызывает `scripts/check-slider-api-tests.sh`, поэтому
единый gate проверяет и CodexCLI agent layer, и framework-состояние
`/home/qa/slider/api-tests`.

## Acceptance criteria

- `.context-artifacts.json` существует и все пути в нём доступны.
- `.agents/skills` содержит discovery entries для canonical skills.
- `node scripts/check-codex-skills.js` проходит без ошибок.
- `node scripts/check-agent-prompt-regression.js` проходит без ошибок.
- `/home/qa/slider/api-tests/.context-artifacts.json`
  существует и содержит только framework-facing artifacts.
- `.venv/bin/python scripts/build_impact_mapping.py --check` проходит в
  `api-tests`.
- `.venv/bin/python scripts/test_inventory.py --check-docs --codexcli-root
  /home/qa/CodexCLI` проходит в `api-tests`.
- `.venv/bin/python -m pytest tests/ --collect-only -q` проходит в `api-tests`
  с временным `--alluredir` вне репозитория.
- `git diff --check` не выводит ошибок.
- Product source repos остаются read-only.
- Human gate для `APPROVE/REJECT` и release verdict сохранён.
