# MCP в control-plane: запуск на Windows и Mac

Документ описывает подготовку двух MCP, которые OpenCode подключает в проекте
`slider-charts-control-plane`: `gitlab` (удалённый корпоративный GitLab) и
`playwright` (локальный Playwright MCP). Конфигурация — `opencode.json`,
`mcp.servers`.

Общие предпосылки: Node 20+, выполненный `git fetch` в репозитории
control-plane, доступ к `gitlab.example.internal` (для токена) и к сети npm
(для runtime Playwright MCP).

## 1. gitlab-mcp: файл доступа

`opencode.json` подставляет `Authorization: Bearer {file:.opencode/gitlab-token}`.
Файл игнорируется git (`.gitignore`), поэтому на каждом ПК создаётся отдельно.

```bash
node scripts/setup-gitlab-mcp.mjs --check    # диагностика: источник и цель
node scripts/setup-gitlab-mcp.mjs            # запись файла доступа
```

Источник значения (по убыванию приоритета):

1. переменная окружения `GITLAB_TOKEN`;
2. файл vault `~/.codex/local-secrets.env` (путь можно переопределить
   `--env-path` или `CODEXCLI_SECRETS_ENV`), запись `GITLAB_TOKEN=...` либо
   `GITLAB_TOKEN_B64=...`.

Скрипт не печатает значение, не пишет его в git и ставит права `0600` там, где
это применимо. На Windows права POSIX не действуют — безопасность обеспечивается
профилем пользователя и тем, что путь не отслеживается git.

`opencode mcp auth gitlab` неприменим: OAuth-обнаружение сервера возвращает 404.

## 2. Playwright MCP: runtime и браузер

Runtime закреплён в `tools/playwright-mcp-runtime` (`package.json` +
`package-lock.json` в git, `node_modules` — нет). На свежем чекауте:

```bash
node scripts/setup-playwright-mcp.mjs            # диагностика
node scripts/setup-playwright-mcp.mjs --apply    # установка runtime по lockfile
node scripts/setup-playwright-mcp.mjs --browsers # установка chromium
```

`--browsers` кладёт chromium в repo-local каталог
`tools/playwright-mcp-runtime/.browsers` (игнорируется git) и launcher
`scripts/run-playwright-mcp.mjs` передаёт этот путь в `PLAYWRIGHT_BROWSERS_PATH`.
Так браузер не зависит от системного кэша и переносится между ПК проекта.
Без установленного браузера MCP стартует, но `browser_navigate` падает с
«Executable doesn't exist».

## 3. Проверка после подготовки

```bash
opencode mcp list           # статус MCP: connected / failed
```

Ожидается `gitlab` и `playwright` в состоянии connected. Диагностика без
OpenCode:

```bash
node scripts/setup-gitlab-mcp.mjs --check
node scripts/setup-playwright-mcp.mjs
```

## 4. Симптомы и причины

| Симптом | Причина | Что делать |
| --- | --- | --- |
| `401`, `gitlab SSE error: Non-200 status code (401)` | нет или пуст `.opencode/gitlab-token` | `node scripts/setup-gitlab-mcp.mjs` |
| `PLAYWRIGHT RUNTIME BLOCKED: ...` | не установлен runtime в `tools/playwright-mcp-runtime/node_modules` | `node scripts/setup-playwright-mcp.mjs --apply` |
| `Executable doesn't exist` при `browser_navigate` | не установлен chromium | `node scripts/setup-playwright-mcp.mjs --browsers` |
| `spawn UNKNOWN` при запуске chromium, `side-by-side configuration is incorrect` | кэш браузеров в case-sensitive каталоге | `node scripts/setup-playwright-mcp.mjs --browsers` (снимает флаг) либо вручную `fsutil file setCaseSensitiveInfo tools/playwright-mcp-runtime/.browsers disable` |
| MCP стартует и сразу падает | повреждён `node_modules` (обрыв `npm ci`) | удалить `tools/playwright-mcp-runtime/node_modules` и повторить `--apply` |

## 5. Особенности Windows

- `npm ci` внутри setup выполняется как `npm.cmd` с `shell: true`; отдельный
  WSL не требуется.
- **Каталог кэша браузеров должен быть обычным, не case-sensitive.** Chromium
  в Windows не стартует из каталога с включённой case sensitivity: SxS-загрузчик
  не находит зависимости и процесс падает с «side-by-side configuration is
  incorrect» (в Playwright это выглядит как `spawn UNKNOWN`). Если репозиторий
  лежит в case-sensitive каталоге, атрибут наследуется и на
  `tools/playwright-mcp-runtime/.browsers`. `setup-playwright-mcp.mjs --browsers`
  и launcher снимают флаг сами (`fsutil file setCaseSensitiveInfo <каталог>
  disable`); если не хватает прав, нужен запуск от администратора. Проверка:
  `fsutil file queryCaseSensitiveInfo tools/playwright-mcp-runtime/.browsers`
  должен ответить `is disabled`.
- Путь репозитория Windows должен быть доступен для записи в
  `tools/playwright-mcp-runtime` (установка runtime) и в `.opencode`
  (файл доступа gitlab-mcp).
- Антивирус и контроль приложений могут блокировать запуск локального Node
  процесса MCP: симптом — MCP не стартует, а в логах клиента нет сообщения
  об ошибке. Проверять `opencode mcp list`.
- Файл `.opencode/gitlab-token` не должен попадать в архив/бэкап репозитория;
  в `.gitignore` он уже есть.

## 6. Границы

Документ описывает только подготовку MCP. Он не относится к продуктовым
сборкам Diagram, установке надстроек MS Office/Р‑7 и не заменяет проверку
`opencode mcp list` фактическим вызовом инструмента.
