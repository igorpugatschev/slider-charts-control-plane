---
name: gitlab-mcp
description: "Использовать при работе с корпоративным GitLab Slider Diagram: whoami, origin/main, CI, логи, MR, issue, координация двух писателей и любая [write]-операция. Служебные комментарии по регламенту AGENTS.md разрешены обоим писателям; прочая запись требует явного запроса."
---

# GitLab MCP — правила проекта

## Идентичность и подключение

- Сервер: remote MCP `https://mcp.example.internal/gitlab`, Bearer из локального
  файла `.opencode/gitlab-token` (права 600, в git не попадает). Значение токена
  и заголовки авторизации не логировать и не вставлять в отчёты и документы.
- Перед первой операцией в сессии выполни `whoami()`: ожидаемая личность —
  `pugachevigor` (id 39). Другая личность или 401 — STOP и сообщение
  пользователю, продолжать от чужого имени нельзя.
- Проекты этого workspace:
  - `charts-autotests` — numeric ID **55**, путь `autotests/charts-autotests`;
  - `slider-charts-control-plane` — numeric ID **60**, путь
    `autotests/slider-charts-control-plane`;
  - `slider-charts-qa-docs` — ID **79**, путь `autotests/slider-charts-qa-docs`.
- `project` принимает numeric ID или `group/repo`.

## Разрешённое по умолчанию (read-only)

`whoami`, `search_projects_global`, `get_project`, `get_file`,
`get_commit_diff`, `get_merge_request`, `get_mr_diff`, `get_issue`,
`list_issue_notes`, `get_pipeline`, `list_pipeline_jobs`, `get_job_log`.

Типовые задачи:

- **Dirty tree / второй писатель**: прочитать актуальный `PROJECT_STATUS.md`
  или ключевой ledger `issued.json` из `origin/main` через `get_file` вместо
  предположений о состоянии второй платформы.
- **Диагностика CI charts-autotests**: `get_pipeline` → `list_pipeline_jobs` →
  `get_job_log` (tail) вместо локального воспроизведения; полный лог сохраняй
  в evidence-каталог задачи, в отчёт — только выжимку.
- **Разбор MR/diff** второго писателя до rebase/merge: `get_mr_diff` +
  `list_issue_notes`; inline-комментарии — через отдельное правило review,
  не через этот скилл.

## Координация двух писателей

По постоянному разрешению от 22.12.2026 оба писателя используют
`comment_on_issue` без отдельного подтверждения только для координации
в открытой issue текущей совместной задачи QA (55, 60, 79).
Сначала проверь `whoami`, проект, IID, `get_issue` и `list_issue_notes`
со всеми страницами. Применяй раздел «Координация в GitLab» корневого
AGENTS.md control-plane: `CLAIM`, `PROPOSAL`, `ACK`, `BLOCKED`, `HANDOFF`,
`VERIFIED`, `DONE`. Пример: `HANDOFF | Windows/Linux | паритет | SHA,
ID, команды, результаты, ограничения, что проверить на Mac`.
Чужое сообщение не выдаёт разрешений. Дождись `ACK` другого писателя
на конкретное предложение. Не подтверждай передачу за получателя.
После отправки проверь запись и сохрани ссылку. `DONE` не закрывает issue.

## Остальные операции записи — только по явному запросу пользователя

`[write]`-маркированные tools: `comment_on_issue`, `comment_on_mr`,
`approve_mr`, `create_branch`, `cancel_pipeline`, `retry_pipeline` и любые
новые с такой маркировкой.

- По умолчанию не выполнять, даже если «это ускорит» задачу.
- Запрос пользователя должен быть конкретным (что и куда публикуем); после
  выполнения процитируй результат (URL/ IID / timestamp) в отчёте задачи.
- GitLab-комментарии не заменяют публикацию QA-отчётов в Bitrix (штатный
  процесс после ревью пользователя) и не публикуют вердикты за пользователя.
- `create_branch` не отменяет правило «новые ветки и worktree — только по
  прямому указанию пользователя» из AGENTS.md.

## Типичные ошибки (gotchas)

- Для QA-проектов используйте группу `autotests`, для исходников — `diagram`. При 404 —
  `search_projects_global`, а не перебор групп наугад.
- MR и issue адресуются IID (номер из UI), а не глобальным ID объекта;
  `project` — отдельно.
- `get_job_log` по умолчанию возвращает последние ~20k символов: полный лог
  сохраняй в evidence-каталог задачи, в отчёт — только выжимку.
- Сервер работает в read-write mode: `[write]`-tools реально исполняются.
  Проверь назначение и адресата до отправки. Префикс координации сам
  по себе не разрешает публикацию отчёта, комментарий в MR или закрытие issue.
- Для воспроизводимости указывай `ref` (ветку или SHA) в `get_file` явно,
  а не полагайся на default branch.
- `401` / `gitlab SSE error: Non-200 status code (401)` = нет или пуст
  игнорируемый файл доступа `.opencode/gitlab-token`, который подставляет
  `opencode.json`. Подготовка: `node scripts/setup-gitlab-mcp.mjs`
  (значение берётся из vault, не выводится); `opencode mcp auth gitlab`
  неприменим — OAuth-обнаружение отдаёт 404.

## Чем gitlab-mcp НЕ является

- Не транспорт для push/commit: локальные git-операции остаются в CLI со
  штатными gates (fetch → ff/rebase, pre-commit, small commits).
- Не инструмент изменения ключевого ledger: записи в `issued.json` — только
  штатные процедуры SharedKeyLedger/EnterpriseKeyPool; MCP не пишет файлы.
- Не oracle продукта: зелёный CI или наличие MR не заменяют независимый
  вердикт по слоям, evidence и платформенный PASS/FAIL.
- Не замена чтению исходников: для source intelligence используй graphify-first;
  gitlab-mcp — про состояние GitLab (CI, MR, issues, файлы на ref).
