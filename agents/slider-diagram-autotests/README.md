# Slider Diagram autotests agent layer

Этот каталог является активным agent/operator layer для проекта автотестов
Slider Diagram.

## Координация двух писателей

В начале работы, при возобновлении, перед push и передачей применяйте
[регламент GitLab](../../AGENTS.md#координация-в-gitlab). Для паритета
откройте [issue #2](https://gitlab.example.internal/autotests/charts-autotests/-/work_items/2)
и прочитайте комментарии. Оба писателя публикуют служебные сообщения
без отдельного подтверждения пользователя.

- **Windows/Linux:** обозначьте файлы через `CLAIM`. Изменения общего
  контракта оформите как `PROPOSAL` и дождитесь `ACK` от macOS. После
  push передайте SHA и команды в `HANDOFF`. Проверьте полученные от Mac
  изменения на своей стороне и ответьте `VERIFIED` либо `BLOCKED`.
- **macOS:** обозначьте свою зону через `CLAIM`. Сверьте предложение с
  Mac-адаптерами. Подтвердите конкретную версию через `ACK` либо укажите
  препятствие в `BLOCKED`. Проверьте `HANDOFF` на своём ПК и ответьте
  `VERIFIED` либо `BLOCKED`. Собственные изменения передавайте тем же порядком.

Оба следуют одинаковым правилам независимо от инициатора. Владелец
фиксирует `DONE` для проверенного блока. Решение о закрытии issue остаётся
за пользователем после подтверждения обоих писателей.

Единый пользовательский вход — [QA-LAUNCH.md](../../QA-LAUNCH.md): исходники,
сборка, установка и тестирование. [Маршрут desktop QA](../../docs/slider-diagram-autotests/desktop-qa-workflow.md)
связывает эти шаги с research gate, гипотезами дефектов, автотестами и task-state.

Начните с [рабочих документов](../../docs/slider-diagram-autotests/README.md) и [методологии](../../qa-agent-methodology/README.md). Для поэтапного анализа функций служит [цикл аудита](prompts/feature-audit-loop.md).

## Регулярный промт полного покрытия

- [Общий Bitrix context CLI/MCP](../../docs/slider-diagram-autotests/bitrix-context.md)
  — карточка, полный чат, вложенные/связанные задачи и явные gaps; одинаковый
  маршрут для человека, Codex и OpenCode.

- [Цикл проверки задачи и установочного пакета](prompts/desktop-qa-task-loop.md)
  — основной маршрут получения обновления, исследования, проверки и ретеста.
  Он дополняет цель общего покрытия постоянными тестами проверенной задачи.

- [Короткий промт масштабирования всех диаграмм](prompts/run-all-charts-scaling-goal.md)
  — непрерывно реализует roadmap 20 пользовательских типов Р-7 до общего
  `READY_100`, начиная с общего runtime/editor слоя и pilot `100percent`.

- [Полный рабочий промт](prompts/stacked-bar-source-derived-coverage.md) —
  канонический непрерывный source-derived loop покрытия «Гистограммы с
  накоплением» с параметризуемым режимом исполнения.
- [Короткий промт запуска](prompts/run-stacked-bar-coverage-goal.md) — команда,
  которая запускает последовательный loop до полного покрытия либо доказанной
  terminal blocking condition, с checkpoint commit/push после каждого цикла.

Основной клиент — Codex или OpenCode по выбору пользователя; для OpenCode
см. [QA/SDET маршрут](opencode-qa-sdet.md). По умолчанию SINGLE_WRITER.
Для делегирования из Codex используйте только встроенных субагентов Codex. Правила —
[skill subagent-orchestrator](../subagent-orchestrator/SKILL.md). OpenCode не
является автоматическим backend: требуется прямой запрос пользователя и
указанная им ранее использованная отдельная сессия; модель настраивает он сам.

Скилл [ub-mode](skills/ub-mode/SKILL.md) (сниженные правила Боба Мартина) —
при изменении кода автотестов; в OpenCode доступен как команда `/ub-mode`.
`crapper` и `dryer` устанавливаются bootstrap-командой самого framework
`npm run qa:tools:setup -- --apply`; `mutator` пока не интегрирован.

Штатные исследование, тестирование и регресс доступны любому исполнителю через
модули `charts-autotests`, его CLI и собственный GUI. Агентские plugins/skills
помогают разработке, но не являются runtime-зависимостями прогона. Новый
маршрут и границы — в [отчёте29.10](../../docs/slider-diagram-autotests/portable-execution-2026-10-29.md).

## Цель

Создать и развивать проект автотестов:

```text
C:\work\slider\charts-autotests
```

## Рабочие зоны

- `C:\work\slider\charts-autotests` - полный доступ: тесты, fixtures,
  scripts, docs, CI, коммиты и push.
- На Windows, Linux и macOS подготовьте [все пять продуктовых графов](../../README.md#продуктовые-исходники):
  `slider-charts-core`, `slider-charts-ms-office`, `slider-charts-office-js`,
  `slider-charts-server`, `slider-charts-installers`. Исходники разрешено только
  читать и обновлять. Запрашивайте только графы функции и её зависимостей.
- `C:\work\slider\slider-charts-control-plane` - agent/control docs и prompts.

## Правило старта задачи

1. Запустить
   `pwsh -NoProfile -File scripts/codex-hooks/Invoke-CodexHook.ps1 -Phase pre-task`
   из `C:\work\slider\slider-charts-control-plane`.
2. Проверить `git status --short --branch` в `charts-autotests`, если hook
   сообщил `WARN` или нужен полный вывод.
3. Если нужен свежий product context, проверить status source repo и обновить
   его только через remote sync (`fetch`/`pull`) без локальных product правок.
4. Определить тестируемый слой: Office/VSTO desktop, WebView2 integration или
   TypeScript/Svelte chart core.
5. Создавать тестовые артефакты только в `charts-autotests`.
6. Не читать активные `.env` и `.env.local`; использовать только example-файлы.

## Feature audit loop

Для регулярного аудита фич, user stories, failed tests, flaky scenarios,
contract drift и UX/logical mismatch используется
[`feature-audit-loop.md`](feature-audit-loop.md).

Loop запускается вручную по запросу пользователя или событийно, если во время
любой задачи обнаружены баги, падения тестов, drift контрактов или неясное
expected behavior. Все agent-facing prompts, статусы и отчеты хранятся в
`slider-charts-control-plane`; в `charts-autotests` попадают только обычные артефакты проекта
автотестов.

## Research-first test design

По мере завершения проверки каждой задачи отправляйте пользователю краткий
отчёт: ID и точное название, чек-лист реально выполненных проверок и статус
каждой (`PASS / FAIL / BLOCKED / NOT_RUN`). Отчёт о завершённой задаче не
подменяйте общим процентом прогресса релиза. Отдельно указывайте незакрытые
дефекты и пробелы; предварительный family smoke не означает закрытие задачи.

Для каждого функционала обязательны пять техник: классы эквивалентности,
доменное тестирование, граничные значения, позитивные и негативные проверки.
Фиксируйте зависимые входы, узлы/рёбра Graphify и влияние на соседние алгоритмы;
существенные связи подтверждайте по исходникам и runtime.
Независимый oracle обязателен; текущая реализация сама по себе его не задаёт.
Рабочий цикл релиза Р‑7 описан в [процессе 28554](../../docs/slider-diagram-autotests/release-28554-qa-flow.md).

Каждая функциональность проходит обязательный research gate до написания или
изменения тестов. Агент сначала восстанавливает алгоритм и зависимости по
актуальным product sources, установленному payload, runtime и подтверждённым
требованиям, а затем строит risk/state/domain model, независимые oracles и
traceable test cases.

Внутри этого gate применяй [принцип глубины исследования](../../docs/slider-diagram-autotests/qa-process.md#research-depth)
без добавления этапов и расширения согласованного объёма задачи.

Минимальный результат исследования:

- идентичность версии и перечень источников test basis;
- схема `input -> transformation -> state -> output`;
- decision rules, границы, состояния, переходы, роли и варианты диаграмм;
- список внешних и внутренних зависимостей;
- разделение `CONFIRMED / APPLICABLE / NOT_APPLICABLE / UNKNOWN`;
- независимый oracle, evidence и residual risk для каждой строки покрытия.

Если исследование не позволяет получить эти данные, тест не объявляется
доказательством полного покрытия: фиксируется `ORACLE_REQUIRED` или
`TESTABILITY_GAP`.

Project/source context извлекается через [Graphify-first](graphify-first.md):
проверка freshness → реальный MCP query → точные исходники/тесты. Hook и MCP
проверяют выбранный граф; отсутствие Docker/Ollama или Graphify не блокирует
обычное исследование. До scoped fallback фиксируйте typed `fallback_reason`.
Для каждого исследования сохраняйте source SHA/fingerprint, `project_path`,
реальные receipts, зависимости, связанные тесты и unresolved связи.
[Настройка и ограничения](../../docs/graphify-mcp.md).

### Наблюдение UI: research-адаптер agent-desktop (macOS)

Когда исследование требует посмотреть, что интерфейс реально предлагает
пользователю (состав меню, вкладки, доступность команд, состояния и переходы
диалогов), используйте опциональный адаптер `charts-autotests`:

```text
cd charts-autotests
npx tsx scripts/research-desktop.ts inventory --app "<имя приложения>"
```

Код — `src/research/agent-desktop/` (CLI `agent-desktop`, envelope 2.6, evidence
в `.reports/research-agent-desktop/`), руководство — его `README.md`, отчёт
пилота — [протокол](../../docs/slider-diagram-autotests/agent-desktop-pilot-protocol-2026-11-05.md).
Проверено на macOS через плагин Р‑7 12.0.0-rc.3: лента, вкладки, диалоги,
панель `SliderAI` и кнопка «Создать» читаются семантически; плитки типов
диаграмм, значения ячеек и canvas-содержимое — нет.

Наблюдение инструмента — `RUNTIME OBSERVATION`, не product contract. Оно
порождает гипотезы и строки state/transition model, но expected result всё равно
берётся из требования, документа или независимого oracle. Адаптер не входит в
обязательные зависимости и штатный запуск регресса; сохранение и повторное
открытие документа остаются задачей документного oracle.

## Стек продукта

- Desktop: C#/.NET Framework 4.8/VSTO, PowerPoint/Excel add-ins,
  WinForms/WebView2.
- Chart core: TypeScript/Svelte/Sass/Chart.js, Node.js >=20, npm,
  Rsbuild/Rollup.

Стек автотестов выбирается под задачу и фиксируется в
`docs/slider-diagram-autotests/qa-process.md`.
