# Нативный desktop-канал для Р7 и MS Office

Порт `agent-desktop` 1.2.0 из `slider-web-control-plane` (GitLab 61) в наш
control-plane. Команды не требуют MCP, Python и прав администратора.

## Установка

```powershell
node scripts/desktop-agent/setup.mjs --apply
node scripts/desktop-agent/setup.mjs --permissions
node --test scripts/tests/desktop-agent.test.mjs
```

Runtime хранится в `~/.local/share/slider-agent-desktop/runtime`, state — в
`~/.local/share/slider-agent-desktop/state`. Глобальные PATH и системные
настройки не меняются. Справки:

```powershell
node scripts/desktop-agent/run.mjs skills get desktop
node scripts/desktop-agent/run.mjs skills get platform
node scripts/desktop-agent/run.mjs snapshot --help
```

## Цикл для Р7

1. Перед прогоном убить дерево `DesktopEditors/editors/editors_helper`, удалить
   task-owned `.~lock`/`~$` файлы из рабочей копии документа.
2. Запустить Р7: `DesktopEditors.exe --remote-debugging-port=9222` (для CDP-чтения
   DOM) и перевести окно в видимую область.
3. Создать task-owned session: `session start --no-trace`, передавать `--session` явно.
4. `snapshot --app "Р7-Офис" --skeleton -i --compact` → найти диалог/оверлей →
   `find`/`snapshot --root` → `click` по qualified ref → новая snapshot для проверки.
5. Для модалок, невидимых в AX (Chromium-оверлей), использовать `--surface sheet`
   и `--headed` только по явному разрешению физического ввода; без `--headed`
   действия fail closed.
6. Завершить собственную session, закрыть только своё окно, убрать lock-файлы.

`--headed` и физический ввод не включаются «для обхода» ошибки: это отдельное
решение с фиксацией в отчёте.

## Границы

AX/agent-desktop не заменяет DOM/CDP проверки редактора и не является product
oracle. Для Р7 модалок переиспользуем оба канала: CDP читает DOM, agent-desktop
подтверждает нативный слой. Каждый вердикт привязывается к payload, хосту и сборке.
