# Bitrix read-only intake

Канонический независимый маршрут карточки, полного чата и графа задач:
[Bitrix context CLI/MCP](../../docs/slider-diagram-autotests/bitrix-context.md).
Он доступен человеку, Codex и OpenCode. Скрипт ниже сохранён только для
узкого legacy-чтения указанных сообщений; его exit0 не доказывает полноту
карточки, истории чата, вложений или связанных задач.

Скрипт читает сообщения чата задачи Bitrix24 и скачивает только вложения
указанных сообщений. Результаты складываются в `.reports/bitrix-context/`;
этот каталог уже исключён из Git.

## Установка

Из корня `slider-charts-control-plane`:

```powershell
.\.venv\Scripts\python.exe -m pip install -r scripts\bitrix\requirements.txt
```

Используется установленный Microsoft Edge (`channel="msedge"`), отдельный
Chromium не требуется.

## Первый вход

```powershell
.\.venv\Scripts\python.exe scripts\bitrix\read-task-chat.py --login --task 28554 --dialog chat39184 --messages 1045488,1045490
```

Откроется отдельное окно Edge с профилем `.reports/bitrix-session`. Войдите в
Bitrix вручную. Скрипт ждёт авторизацию, затем читает сообщения и скачивает их
вложения. Профиль и cookie остаются локально и не коммитятся.

## Повторное чтение

```powershell
.\.venv\Scripts\python.exe scripts\bitrix\read-task-chat.py --task 28554 --dialog chat39184 --messages 1045488,1045490 --headless
```

Результат: `.reports/bitrix-context/28554/messages-28554-<last_id>.json` и
`attachments/<message_id>/...`. Для каждого файла записываются размер, SHA-256 и
статус скачивания.

## Ограничения

- Скрипт не пишет в Bitrix и не меняет карточку задачи.
- Значения cookie и session не выводятся в консоль и не сохраняются в отчёт.
- Если сессия истекла, повторите запуск с `--login`.
- Для другого чата укажите `--dialog`; для другого портала — `--portal`.
