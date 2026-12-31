# Bitrix media intake Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Скачивать вложения задач Bitrix (task files, файлы чата, вложения связанных чатов) штатным CLI control-plane без Python и без ручной загрузки пользователем.

**Architecture:** Добавляются два модуля — `rest.mjs` (авторизованный read-only REST/AJAX + резолвинг URL) и `intake-media.mjs` (кандидаты, скачивание, статусы, manifest). CLI `bitrix-context.mjs` получает action `fetch-media`; `materialize --media` сопоставляет скачанные blobs с sources manifest v2. Текущие `fetch/get/validate/delta` не меняются.

**Tech Stack:** Node 22+, ESM `.mjs`, Playwright из `tools/bitrix-runtime`, `node:test`, `node:assert/strict`.

**Spec:** `docs/superpowers/specs/2026-11-17-bitrix-media-intake-design.md`

## Global Constraints

- Без Python, без внешнего репозитория, без установки зависимостей в этой итерации.
- Только read-only методы Bitrix; `disk.file.get` добавляется в allowlist `api.mjs`.
- Хост скачивания только `tracker.example.internal`; `https:`; redirect ≤ 3.
- Подписанные URL и session-параметры живут только в памяти, не пишутся в manifest/логи.
- Вывод только под `.reports/` через `reportPath` (иначе `BITRIX OUTPUT BLOCKED`).
- requirementsReadiness остаётся `NOT_ASSESSED`: скачано ≠ прочитано.
- Один profile на ПК, lock-каталог не обходится, credentials не выводятся.
- Имена файлов: `n?\d+` нормализуется к цифрам; `uf.php` получает только цифры.
- Manifest и blobs иммутабельны: новый run → новый каталог `<task>/<runId>/`.

## Review Focus

- Подписанный URL файла чата с `?ncc=1&...` — query сохраняется в памяти, но не в manifest; тест в Task 1.
- `[disk file id=n96092]` — префикс `n` нормализуется, иначе файл не скачается; тест в Task 1.
- HTML/JSON-ошибка с HTTP 200 — не «скачано», а typed `access_denied`; тест в Task 2.
- Файл связанного чата без messageId — не теряется молча, попадает в `UNMATCHED`; тест в Task 3.
- Несовпадение статусов `bitrix-media` и `MATERIALIZATION_STATUSES` — валидация v2 упадёт; тест в Task 3.

---

### Task 1: REST-доступ и резолвинг URL

**Files:**
- Modify: `scripts/bitrix/api.mjs` (allowlist + `downloadHref` в `readChat`)
- Create: `scripts/bitrix/rest.mjs`
- Test: `scripts/tests/bitrix/rest.test.mjs`

**Interfaces:**
- Consumes: `openBitrixBrowser()` из `browser.mjs`, `AjaxSession` из `api.mjs`.
- Produces: `openBitrixRest({taskId,profile,envPath,channel}) -> {session,close}`, `ufDownloadUrl(fileId) -> string`, `resolveAttachmentUrl(session,fileId) -> {href,resolveStatus}`, `linkedChatIds(task) -> number[]`, `markerFileIds(text) -> string[]`.

- [ ] **Step 1: Написать падающие тесты**

`scripts/tests/bitrix/rest.test.mjs`:

```js
test('ufDownloadUrl: только portal и цифровой ID', () => {
  assert.match(ufDownloadUrl('97064'), /^https:\/\/tracker\.example\.internal\/bitrix\/tools\/disk\/uf\.php\?attachedId=97064&action=download&ncc=1$/);
  assert.throws(() => ufDownloadUrl('../etc/passwd'), /INVALID_FILE_ID/);
});
test('markerFileIds: n-префикс нормализуется', () => {
  assert.deepEqual(markerFileIds('[disk file id=n96092 width=600]'), ['96092']);
});
test('linkedChatIds: IM_* из описания и сообщений', () => {
  assert.deepEqual(linkedChatIds('/online/?IM_TASK=chat39980', 'IM_DIALOG=chat123'), [123, 39980]);
});
test('resolveAttachmentUrl: disk.file.get -> DOWNLOAD_URL, отказ -> uf.php', async () => {
  const ok = {action: async (name) => { assert.equal(name, 'disk.file.get'); return {DOWNLOAD_URL: '/disk/download/1'}; }};
  assert.equal((await resolveAttachmentUrl(ok, '1')).resolveStatus, 'ok');
  const denied = {action: async () => { throw Error('BITRIX REST ACTION BLOCKED'); }};
  assert.equal((await resolveAttachmentUrl(denied, '2')).resolveStatus, 'uf_fallback');
});
```

- [ ] **Step 2: Запустить тесты и увидеть падение**

Run: `node --test scripts/tests/bitrix/rest.test.mjs`
Expected: FAIL, модуль `rest.mjs` не найден.

- [ ] **Step 3: Реализовать модули**

В `api.mjs`: добавить `'disk.file.get'` в `allowed`; в `readChat` для каждого файла помимоsafe `url` положить `downloadHref` из `urlDownload ?? urlShow` (сырой, с query) — он не должен попадать в `task`, возвращаемый `readTaskContext`.

В `rest.mjs`: `openBitrixRest` оборачивает `openBitrixBrowser`; `ufDownloadUrl` проверяет `/^\d+$/`; `resolveAttachmentUrl` вызывает `session.action('disk.file.get',{id})`, при отказе/отсутствии `DOWNLOAD_URL` возвращает `uf.php`; regex-парсеры как в тестах.

- [ ] **Step 4: Тесты проходят**

Run: `node --test scripts/tests/bitrix/rest.test.mjs`
Expected: PASS, 4 теста.

- [ ] **Step 5: Commit**

`git add scripts/bitrix/api.mjs scripts/bitrix/rest.mjs scripts/tests/bitrix/rest.test.mjs && git commit -m "feat(bitrix): add read-only REST attachment URL resolver"`

---

### Task 2: Скачивание вложений и bitrix-media manifest

**Files:**
- Create: `scripts/bitrix/intake-media.mjs`
- Test: `scripts/tests/bitrix/intake-media.test.mjs`

**Interfaces:**
- Consumes: `openBitrixRest`, `ufDownloadUrl`, `resolveAttachmentUrl`, `linkedChatIds`, `markerFileIds`, `readChat`, `mediaKind/sniffMime` из `media.mjs`.
- Produces: `classifyResponse({status,contentType,body,maxBytes}) -> {status,...}`, `parseContentDisposition(header) -> string|null`, `fetchTaskMedia(taskId,{open,profile,outputDir,maxBytes}) -> manifest`.

- [ ] **Step 1: Падающие тесты**

```js
test('parseContentDisposition: filename* UTF-8 приоритетнее filename', () => {
  assert.equal(parseContentDisposition("attachment; filename*=UTF-8''%D0%B2%D0%B8%D0%B4%D0%B5%D0%BE.mp4; filename=fallback.mp4"), 'видео.mp4');
});
test('classifyResponse: 200 + JSON error -> access_denied', () => {
  assert.equal(classifyResponse({status:200,contentType:'application/json',body:Buffer.from('{"status":"error","errors":[{"message":"denied"}]}')}).status,'access_denied');
});
test('classifyResponse: HTML -> blocked_html_response, oversize -> skipped_oversize', () => {
  assert.equal(classifyResponse({status:200,contentType:'text/html',body:Buffer.from('<html>')}).status,'blocked_html_response');
  assert.equal(classifyResponse({status:200,contentType:'video/mp4',body:Buffer.alloc(11),maxBytes:10}).status,'skipped_oversize');
});
```

- [ ] **Step 2: Запустить, увидеть FAIL**

Run: `node --test scripts/tests/bitrix/intake-media.test.mjs`

- [ ] **Step 3: Реализовать `intake-media.mjs`**

Кандидаты: CHAT_FILE (`downloadHref` из Task 1), TASK_FILE (`fileIds`, маркеры), LINKED_CHAT (`linkedChatIds` → `readChat`). Скачивание через `session.context.request.get(href,{headers:{Referer:...},timeout:180000,maxRedirects:3})`, проверка `new URL(href).origin === PORTAL`. Имя из `parseContentDisposition`, MIME из `Content-Type`, SHA-256 из байт. manifest: `{schemaVersion:1,taskId,runId,fetchedAt,files:[...]}` с каноническим URL без query. Blobs — `<outputDir>/<runId>/blobs/<sha256>.bin`, дедупликация внутри run.

- [ ] **Step 4: Тесты проходят**

Run: `node --test scripts/tests/bitrix/intake-media.test.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

`git add scripts/bitrix/intake-media.mjs scripts/tests/bitrix/intake-media.test.mjs && git commit -m "feat(bitrix): download task attachments into typed media manifest"`

---

### Task 3: CLI `fetch-media` и `materialize --media`

**Files:**
- Modify: `scripts/bitrix-context.mjs` (actions + parseArgs), `scripts/bitrix/materialize.mjs` (опция `--media`)
- Test: `scripts/tests/bitrix/fetch-media.test.mjs`

**Interfaces:**
- Consumes: `fetchTaskMedia` из Task 2.
- Produces: `fetch-media <taskId|URL> [--profile ...] [--max-bytes N]`, `materialize <manifest> --media <media-manifest>`.

- [ ] **Step 1: Падающие тесты**

```js
test('parseArgs: fetch-media принимает только profile/max-bytes', () => {
  assert.equal(parseArgs(['fetch-media','29190','--profile','.reports/x']).action,'fetch-media');
  assert.throws(() => parseArgs(['fetch-media','29190','--max-depth','2']), /INVALID_ARGS/);
});
test('статусы bitrix-media переводятся в MATERIALIZATION_STATUSES', () => {
  assert.equal(toMaterializationStatus('downloaded'), 'MATERIALIZED');
  assert.equal(toMaterializationStatus('skipped_oversize'), 'TOO_LARGE');
  assert.equal(toMaterializationStatus('blocked_html_response'), 'UNSUPPORTED');
});
```

- [ ] **Step 2: Запустить, FAIL**

Run: `node --test scripts/tests/bitrix/fetch-media.test.mjs`

- [ ] **Step 3: Реализовать**

В `parseArgs` добавить `fetch-media`; в `main` — ветка, которая открывает сессию, вызывает `fetchTaskMedia` и пишет `manifest.json` в `.reports/bitrix-media/<task>/<runId>/`. В `materialize.mjs` добавить `applyMediaManifest({manifest,mediaManifest,blobRoot})`: сопоставление по `(taskId,fileId,messageId)`, статусы по таблице из §4.2 spec, `UNMATCHED` в результате.

- [ ] **Step 4: Тесты проходят**

Run: `node --test scripts/tests/bitrix/fetch-media.test.mjs`

- [ ] **Step 5: Commit**

`git add scripts/bitrix-context.mjs scripts/bitrix/materialize.mjs scripts/tests/bitrix/fetch-media.test.mjs && git commit -m "feat(bitrix): add fetch-media CLI and materialize --media"`

---

### Task 4: Реальный прогон и разбор контекста 29056

**Files:**
- Modify: `.reports/desktop-qa/29056-29114-29196/test-basis-2026-11-16.md` (ignored evidence-отчёт)

**Interfaces:**
- Consumes: `fetch-media` из Task 3.

- [ ] **Step 1: Прогнать 29056**

Run: `node scripts/bitrix-context.mjs fetch-media 29056 --profile .reports/bitrix-session`
Expected: `status=...`, `downloaded>=3` (видео `96092`, PNG `96942`, `96944`, MSI `97064`), manifest в `.reports/bitrix-media/29056/<runId>/`.

- [ ] **Step 2: Проверить байты**

Проверить `contentSha256`, MIME и что `.crt`/HTML-ошибки не выданы за файлы. Прочитать PNG через `read`, видео — через `(ffmpeg -i ... -vf fps=...)`.

- [ ] **Step 3: Составить test cases**

По содержимому скринов/видео записать в отчёт: базовый сценарий из карточки (создать диаграмму → сохранить → изменить размер → открыть редактор метки) + 6 сопутствующих дефектов из `1053984`, каждый с oracle из скрина/видео и expected result.

- [ ] **Step 4: Прогнать 29190**

Run: `node scripts/bitrix-context.mjs fetch-media 29190 --profile .reports/bitrix-session`
Expected: 26 вложений с typed-статусами, `NO_URL` больше нет.

- [ ] **Step 5: Отчёт и проверки**

`node scripts/codex-hooks/run-codex-hook.js --phase post-task`, `git status --short --branch`, `git diff --check`.
