# slider-charts-control-plane

> **Публичная портфолио-версия.** Внутренние адреса, учётные данные, имена заказчиков и персональные данные обезличены или удалены. История Git не содержит рабочих коммитов.


Общие правила и инструменты QA Slider Diagram для Windows, Linux и macOS.
Автотесты находятся в `../charts-autotests`.

## Продуктовые исходники

**Индексируйте все пять репозиториев. Исследуйте только те, от которых зависит функция.**
Например, для расчёта шкалы начните с ядра. Если результат меняется при передаче
в Office на Mac, подключите граф Office.js. Сверьте ветку и SHA с проверяемой сборкой.

| Репозиторий GitLab в группе `diagram` | Когда обращаться |
| --- | --- |
| `slider-charts-core` | Ядро, редактор диаграмм, интеграция Р-7 |
| `slider-charts-ms-office` | Excel и PowerPoint на Windows, VSTO |
| `slider-charts-office-js` | Надстройка Office.js, в том числе на Mac |
| `slider-charts-server` | Серверные операции и обмен с клиентом |
| `slider-charts-installers` | Состав пакетов, установка и обновление |

На каждом ПК клонируйте недостающие репозитории рядом с control-plane.
Из корня control-plane для каждого отсутствующего каталога выполните
`git clone git@gitlab.example.internal:diagram/<имя>.git ../<имя>`, подставив имя
из таблицы. Исходники разрешено только читать и обновлять из GitLab.
После [настройки Graphify](docs/graphify-mcp.md) подготовьте рабочее место:

```text
node scripts/graphify-workspace.mjs --refresh-if-stale
node scripts/graphify-workspace.mjs --check
node scripts/tests/smoke-graphify-workspace-mcp.mjs
```

Ожидайте `READY` для пяти продуктовых графов, control-plane и автотестов,
затем `projects=7 failed=0`. На другой машине постройте индексы заново.
Если открытая сессия сообщает «project_path не зарегистрирован», переподключите
Graphify MCP, чтобы процесс перечитал список репозиториев.

В обычной задаче выполняйте `node scripts/graphify-workspace.mjs --ensure <имя>`
и [целевой запрос](agents/slider-diagram-autotests/graphify-first.md) отдельно
для каждого выбранного источника. Расширяйте выбор по мере обнаружения зависимостей.

## Активный контур

| Зона | Путь | Доступ | Назначение |
| --- | --- | --- | --- |
| slider-charts-control-plane | `C:\work\slider\slider-charts-control-plane` | read-write | Agent/operator layer, методология, prompts, docs, scripts и runbook-и |
| charts-autotests | `C:\work\slider\charts-autotests` | full access | Фреймворк автотестов SliderDiagram; ветка `main` |
| Продуктовые исходники | `../<имя>` | read-only/update-only | [Пять репозиториев](#продуктовые-исходники) |
| Codex user skills | `C:\Users\qa\.codex\skills` | local only | Установленные пользовательские skills |
| Local secret vault | `C:\Users\qa\.codex\local-secrets.env` | local only | Локальный vault без вывода значений |

## Быстрый старт

Для списка задач используйте [QA-LAUNCH.md](QA-LAUNCH.md): актуальные исходники
и контекст всех ID → распределение платформ и анализ билдов → согласование
очереди → последовательная проверка с отдельным вердиктом каждой задачи.
Входы и результаты — [маршрут desktop QA](docs/slider-diagram-autotests/desktop-qa-workflow.md).

1. Прочитать [текущий статус](PROJECT_STATUS.md) и [правила](AGENTS.md).
2. Открыть [слой агентов](agents/slider-diagram-autotests/README.md).
3. Открыть [навигатор рабочих документов](docs/slider-diagram-autotests/README.md).
4. Запустить `scripts/codex-hooks/Invoke-CodexHook.ps1 -Phase pre-task`.
5. Проверить `charts-autotests/main`.
6. Использовать product source только для чтения и безопасного обновления.
7. Не выводить и не передавать через Git локальные `.env` и секреты.

## QA-методология

Методология является неотъемлемой частью проекта и находится в
`qa-agent-methodology/`. Автономная установка skill вместе с базой знаний:

```powershell
node qa-agent-methodology/scripts/install.mjs --replace
```

Проверки:

```powershell
node qa-agent-methodology/scripts/validate.mjs
node qa-agent-methodology/scripts/test-retrieval.mjs
node qa-agent-methodology/scripts/test-install.mjs
```

## Локальные GitLab credentials

Для синхронизации локального `GITLAB_PERSONAL_TOKEN` из `.env` с Git Credential
Manager используется команда, не выводящая значение токена:

```powershell
pwsh -NoProfile -File scripts/sync-gitlab-credential.ps1
```

GitLab MCP получает авторизацию через локальную переменную
`GITLAB_MCP_TOKEN`. Секреты не записываются в tracked-конфиги.

## Активные артефакты

| Путь | Назначение |
| --- | --- |
| `agents/slider-diagram-autotests/` | Правила и циклические prompts SliderDiagram QA/SDET |
| `qa-agent-methodology/` | Каноническая методология и skill `qa-test-design` |
| `docs/slider-diagram-autotests/` | Workspace map, QA-process и Windows runbook-и |
| `scripts/codex-hooks/` | Обязательные gates рабочего процесса |
| `agents/subagent-orchestrator/` | Делегирование встроенным субагентам Codex |
| `docs/codemap/` | Курируемая карта control plane и протокол подтверждений |

## Обновление карт кода

Управляющий проект обновляет только свою карту командой
`.\.venv\Scripts\python.exe tools\codemap\generate.py --model slider-charts-control-plane`
и проверяет той же командой с `--check`. Модель и подтверждения находятся в
`tools/codemap/model/` и `docs/codemap/verification.md`. Фреймворк автотестов обновляет свою карту
командой `npm run docs:codemap` из `charts-autotests`. При работе с обоими
проектами основной агент запускает обе команды отдельно, проверяет результаты
и коммитит каждую карту в её репозиторий.

## Технологический контур автотестов

- Node.js 20+ и TypeScript;
- Playwright для editor/browser и WebView2-compatible сценариев;
- Windows desktop automation для Р-7 Офис;
- OOXML, runtime evidence и визуальные oracles;
- source-derived каталог алгоритмических правил.

## Исторические материалы

`agents/slider-ai-qa/`, `docs/slider-ai/` и связанные web-материалы остаются
reference-only. Старый проект `CodexCLI` и его ветка `main-charts` сохранены на
переходный период, но новые desktop control-plane изменения направляются только
в `slider-charts-control-plane/main`.
