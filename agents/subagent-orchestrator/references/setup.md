# Установка

Источник skill — `agents/subagent-orchestrator/` в каноническом desktop
control-plane. Установка не запускает OpenCode и не меняет его настройки.

```powershell
node scripts/install-subagent-orchestrator.mjs
node scripts/install-subagent-orchestrator.mjs --check
node --test scripts/tests/agent-delegation/*.test.mjs
```

После установки перезапустите Codex, чтобы обновить каталог skills. Старый
`multi-model-orchestrator` удаляется установщиком только по трём известным
файлам прежней установки. Неизвестные файлы не удаляются автоматически.
