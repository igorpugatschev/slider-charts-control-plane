# Дизайн: перенос скачивания вложений Bitrix в control-plane

- Дата: 17.11.2026
- Статус: **проект доработки, ожидает одобрения**
- Репозиторий: `slider-charts-control-plane`, ветка `main`
- Источник приёма: `slider-web-control-plane` (GitLab project 61, `main`),
  `scripts/bitrix_rest_read.py`, `scripts/bitrix-media-fetch.py`,
  `scripts/bitrix-task-read.py`, `docs/slider-ai/bitrix-readonly-intake.md`

## 1. Зачем

Текущий читатель карточки получает title/description/чат/inventory, но для вложений
записывает только `fileId`. `materialize` возвращает
`UNSUPPORTED / reason=NO_URL`, поэтому полный контекст задачи объективно
неполон: repro-файлы (видео, PNG, примеры документов) приходится просить пользователя.

Цель — сделать скачивание вложений обычной частью инструментария control-plane,
без Python, без внешнего репозитория и без ручной загрузки пользователем.

## 2. Что уже есть в web-control-plane (из прочитанных исходников)

1. `bitrix_rest_read.py`: `BitrixRestSession` на `APIRequestContext` с
   `Referer` и `X-Bitrix-Csrf-Token`, один read-only allowlist AJAX-методов,
   автоматический refresh CSRF (`x-bitrix-new-csrf`), ровно один retry.
   Чат читается `im.v2.Chat.Message.list` + `tail` с cursor по минимальному ID;
   файлы чата приходят в `files[].urlDownload/urlShow`.
2. `bitrix-media-fetch.py`: `disk.file.get` пробуется первый; на портале он
   закрыт, поэтому task-файлы и `[disk file id=NNN]` резолвятся через
   `/bitrix/tools/disk/uf.php?attachedId=<id>&action=download&ncc=1`.
   Байты скачиваются авторизованным `session.request.get` с `Referer`; имя —
   из `Content-Disposition` (`filename*` в UTF-8), MIME — из `Content-Type`.
   Есть typed-статусы (`downloaded`, `access_denied`, `blocked_html_response`,
   `skipped_oversize`, `failed_network` и др.), SHA-256 и manifest.
3. Контекст карточки и файлы чата связываются через `params.FILE_ID`
   в сообщениях; связанные чаты находятся по `IM_DIALOG/IM_TASK/IM_HISTORY`.
4. Важная деталь: `urlDownload/urlShow` — подписанные URL с query-параметрами
   сессии. Текущий `safeUrl()` в `api.mjs` срезает query, поэтому в `readChat`
   добавляется отдельный `downloadHref`, который живёт **только в памяти**
   `fetch-media` и никогда не попадает в task-объект или манифест. В стабильные
   source ID и provenance пишется только канонический URL без query.

### Уточнения после проверки дизайна

- Файлы чата скачиваются по исходному `urlDownload/urlShow` через авторизованный
  `session.context.request.get` с `Referer`. Числовой ID и `uf.php` нужны только
  для task-файлов и `[disk file id=NNN]`. Оба пути сосуществуют.
- LINKED_CHAT ищутся regex `IM_DIALOG|IM_TASK|IM_HISTORY=chat(\d+)` по уже
  собранным `contextLinks(task)`; новые AJAX-методы не нужны — переиспользуем
  разрешённый `im.v2.Chat.Message.list/tail` через `readChat(session, chatId)`.
- `disk.file.get` — тот же AJAX `ajax.php?action=...` через `AjaxSession.action`;
  добавляем метод в read-only allowlist `api.mjs`, не используем `BX.rest`.
- Маркер в описании 29056 имеет вид `[disk file id=n96092 ...]` — не только
  цифры. Парсер принимает `n?\d+`, нормализует к цифрам и передаёт в
  `uf.php?attachedId=96092`; если портал отдаст 404, статус будет typed-отказом,
  а не молчаливым пропуском.

## 3. Подходы

| Подход | Суть | Оценка |
| --- | --- | --- |
| A. Встроить в `context.mjs` / `materialize.mjs` | Один канал, но меняется логика, от которой зависят `fetch/get/validate/delta` и immutable-манифесты | Отвергнут: слишком широкий радиус изменений |
| **B. Дополнительные модули + новый action CLI** | `rest.mjs`, `intake-media.mjs`, action `fetch-media`; текущий `fetch/get/validate/delta` не меняется | **Выбран пользователем** |
| C. Вынести в `charts-autotests` | Там готовая инфраструктура тестов | Отвергнут: control-plane станет зависеть от framework как runtime, нарушается независимый исполнитель |

## 4. Что делаем

### 4.1 Новые модули

- `scripts/bitrix/rest.mjs`
  - `openBitrixRest({taskId, profile, envPath, channel})` — обёртка над уже
    существующим `openBitrixBrowser`, возвращает `AjaxSession` и `close()`.
    Авторизованный `GET` идёт через `session.context.request.get` с
    `Referer`, тем же profile и-lock, без копирования cookies между ПК.
  - `resolveAttachmentUrl(session, fileId)` — сначала `disk.file.get`
    (добавляем метод в read-only allowlist `api.mjs`), при отсутствии
    `DOWNLOAD_URL` или отказе — `uf.php` fallback.
  - `ufDownloadUrl(fileId)` — только portal host, numeric ID, `ncc=1`.
  - `taskFileIds(task, messages)` — `task.fileIds`, bb-code
    `[disk file id=NNN]`, `params.FILE_ID` из сообщений, связанные chat-ID.

- `scripts/bitrix/intake-media.mjs`
  - Собирает кандидатов: CHAT_FILE, TASK_FILE, LINKED_CHAT.
  - Скачивает с проверкой `https` + точного host portal, лимита байт и
    редиректов; отклоняет HTML/JSON-ошибки как `access_denied`;
    сохраняет байты в `.reports/bitrix-media/<task-id>/<runId>/blobs/` под
    безопасным именем с префиксом ID; считает SHA-256; пишет immutable
    `<runId>/manifest.json`. Повторный запуск создаёт новый `runId`, не
    перезаписывает прежний manifest; blobs дедуплицируются по SHA-256 внутри
    run. Так проваленный ранее файл может быть перескачан новым run без
    нарушения иммутабельности старого.
  - Имя/MIME: `Content-Disposition` (`filename*`, fallback `filename`) и
    `Content-Type`; сигнатура проверятся уже существующим `media.mjs`.
  - В manifest сохраняются только канонические URL (.origin + .pathname),
   а signed query-параметры никогда не попадают на диск.

- CLI: `node scripts/bitrix-context.mjs fetch-media <taskId|URL> [--profile ...] [--max-bytes N]`
  — новый action в `bitrix-context.mjs`. Существующие actions не меняются.

### 4.2 Связь с manifest v2 и `materialize`

`fetch-media` создаёт отдельный `bitrix-media` manifest и blobs. Чтобы не
записывать signed URL в immutable context manifest, добавляется опция
`materialize --media <manifest>`: для source с совпавшим набором
`(taskId, fileId, messageId)` она берёт уже скачанный blob из каталога этого же
run и выставляет `contentSha256` + `materialization.status=MATERIALIZED`, не
делая сетевого запроса. Записи, для которых нет source в v2 (например, файлы
связанного чата), попадают в результат как `UNMATCHED` и перечисляются явно —
не игнорируются молча. Сетевой `materialize` без `--media` остаётся как есть
и по-прежнему честно возвращает `NO_URL`, если URL в provenance отсутствует.

Явное соответствие статусов `bitrix-media` → `MATERIALIZATION_STATUSES` v2:

| bitrix-media | manifest v2 |
| --- | --- |
| `downloaded` | `MATERIALIZED` |
| `access_denied`, `failed_http` 403 | `ACCESS_DENIED` |
| `failed_http` 401 | `AUTH_REQUIRED` |
| `failed_http` 404/410 | `NOT_FOUND` |
| `skipped_oversize` | `TOO_LARGE` |
| `blocked_html_response`, `failed_unexpected_json` | `UNSUPPORTED` с reason |
| `skipped_no_download_url` | `UNSUPPORTED` с reason `NO_URL` |
| `failed_network`, `failed_write`, `failed_empty` | `DOWNLOAD_FAILED` |

`requirementsReadiness` остаётся `NOT_ASSESSED`: скачанный файл не является
прочитанным требованием.

### 4.3 Ограничения и безопасность

- Allowlist host: только `tracker.example.internal`; `auth2.bitrix24.net`
  используется только как auth-redirect и не считается источником файла.
- Вывод только под `.reports/` через existing `reportPath` — проверка
  `BITRIX OUTPUT BLOCKED` сохраняется.
- Один profile на ПК, lock-каталог не обходится.
- Никаких credentials, cookies, signed URL, токенов в логах, отчётах и manifest.
- Никаких внешних API, ffmpeg/faster-whisper и Python-зависимостей в первой
  итерации. Кадры видео/транскрипты — отдельная задача.
- Windows: NTFS ACL вместо chmod; файлы blobs пишутся с mode 0o600 где применимо.

## 5. Тесты

Юнит-тесты на clean-функции (без сети и без реального профиля):

1. `ufDownloadUrl` — числовой ID, точный host, `ncc=1`, отказ чужого/не-num ID.
2. `parseContentDisposition` — `filename`, `filename*` RFC5987, кириллица,
   кавычки, отсутствие заголовка.
3. Выбор URL: `disk.file.get` OK → `DOWNLOAD_URL`; отказ/отсутствие → `uf.php`.
4. Классификация статусов: 401/403 → `access_denied`, HTML/JSON error →
   `access_denied`, oversize → `skipped_oversize`, пусто → `failed_empty`.
5. Дедупликация кандидатов по `fileId` и привязка `messageId`.
6. Manifest v2 не содержит signed query; blob filename не выходит за каталог.

Интеграционный smoke (по явному запросу, с реальным профилем), две карточки:

- `fetch-media 29190` — 26 вложений получают typed-статус, blobs и manifest в
  `.reports/bitrix-media/29190/<runId>/` (основной критерий полноты).
- `fetch-media 29056` — маркер `n96092`, PNG `96942`/`96944` и MSI `97154`;
  проверяется нормализация `n`-префикса и то, что видео/изображения доступны
  для просмотра (реpro-документ для 29056).

## 6. Критерии готовности

- `fetch-media` получает task-файлы, файлы чата (по подписанному URL в памяти)
  и вложения связанных чатов.
- Все 26 вложений карточки 29190 получают typed-статус, а не `NO_URL`;
  карточка 29056 даёт видео и PNG для repro-сценария rich-text.
- Повторный запуск дедуплицирует blobs по SHA-256 и не перезаписывает manifest.
- Ни один signed URL или session-параметр не сохраняется.
- `node --test` unit-набор проходит; post-task hook PASS или WARN объяснён.
- Отчёт для пользователя подготовлен до любой публикации в Bitrix.

## 7. Явно не делаем в этой итерации

- Извлечение кадров видео и локальную транскрипцию (нужны ffmpeg/whisper).
- Semantic analysis содержимого медиа и автоматический product verdict.
- Изменение схемы `bitrix-source-intake-v2` и переписывание истории манифестов.
- Публикацию в Bitrix и комментарии разработчикам.
