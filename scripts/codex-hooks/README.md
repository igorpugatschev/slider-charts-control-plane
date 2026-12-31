# Codex Hook Layer

Этот каталог содержит локальные проверки Codex control-plane workspace.

## Команды

```powershell
node --test scripts/tests/codex-hooks/*.test.js
pwsh -NoProfile -File scripts/codex-hooks/Invoke-CodexHook.ps1 -Phase pre-task
pwsh -NoProfile -File scripts/codex-hooks/Invoke-CodexHook.ps1 -Phase pre-commit
```

## Границы

- Не читать активные `.env`, `.env.local`, `auth.json`, token/key/secret files.
- Не менять product source repos `slider-charts-*`.
- Не менять глобальный Windows `ExecutionPolicy`, PATH, registry или службы.
- Все agent-facing изменения хранить в `slider-charts-control-plane`.

## Graphify27.10

Pre-task/post-task вызывают async freshness hook default control-plane;
MCP proxy проверяет выбранный repo перед tools/call. Ошибка — FAIL с
FALLBACK_REQUIRED, upstream не вызывается. Для проверки исходников
хуки используют только Graphify.
Настройка: `node scripts/run-graphify-mcp.mjs --configure`.
Unit: `node --test scripts/tests/graphify/*.test.mjs scripts/tests/codex-hooks/*.test.js`.
