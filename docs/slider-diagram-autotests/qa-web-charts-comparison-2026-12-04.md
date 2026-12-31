# Сравнение QA-процессов Slider Web и Charts

Дата: 04.12.2026. Цель — связать desktop-процесс понятными этапами и промптами
и сравнить получение контекста, исследование кода, поиск багов и автотесты.
Это анализ контрактов и адресное чтение инструментов, не аудит всех тестов
и не новый runtime-прогон продукта.

## Основания

Web прочитан непосредственно из GitLab, проект 61,
`pugachevigor/slider-web-control-plane`, main на
[`e36616615012a96435762f3d9ba9db05a42394e4`](https://gitlab.example.internal/pugachevigor/slider-web-control-plane/-/commit/e36616615012a96435762f3d9ba9db05a42394e4).
Основные источники на этом SHA:

- [QA-LAUNCH.md](https://gitlab.example.internal/pugachevigor/slider-web-control-plane/-/blob/e36616615012a96435762f3d9ba9db05a42394e4/QA-LAUNCH.md), AGENTS.md и PROJECT_STATUS.md.
- [slider-qa-loop](https://gitlab.example.internal/pugachevigor/slider-web-control-plane/-/blob/e36616615012a96435762f3d9ba9db05a42394e4/agents/slider-ai-qa/skills/slider-qa-loop/SKILL.md).
- [context-engineering](https://gitlab.example.internal/pugachevigor/slider-web-control-plane/-/blob/e36616615012a96435762f3d9ba9db05a42394e4/agents/slider-ai-qa/skills/context-engineering/SKILL.md), [slider-test-design](https://gitlab.example.internal/pugachevigor/slider-web-control-plane/-/blob/e36616615012a96435762f3d9ba9db05a42394e4/agents/slider-ai-qa/skills/slider-test-design/SKILL.md).
- [qa-bug-hunt](https://gitlab.example.internal/pugachevigor/slider-web-control-plane/-/blob/e36616615012a96435762f3d9ba9db05a42394e4/agents/slider-ai-qa/skills/qa-bug-hunt/SKILL.md), [slider-ui-testing](https://gitlab.example.internal/pugachevigor/slider-web-control-plane/-/blob/e36616615012a96435762f3d9ba9db05a42394e4/agents/slider-ai-qa/skills/slider-ui-testing/SKILL.md).
- [white-box-testing-practice](https://gitlab.example.internal/pugachevigor/slider-web-control-plane/-/blob/e36616615012a96435762f3d9ba9db05a42394e4/agents/slider-ai-qa/references/white-box-testing-practice.md), [bug-report-contract](https://gitlab.example.internal/pugachevigor/slider-web-control-plane/-/blob/e36616615012a96435762f3d9ba9db05a42394e4/agents/slider-ai-qa/references/bug-report-contract.md), diff коммитов 851fa74a, 5e4adda1, 0f7b45e8 и e3661661.

Charts: remote control-plane `32a4e95`, затем безопасный rebase чистого main
с 11 локальными коммитами до базы `f9e3fee`; прочитаны новые Mac handoff и
приёмка MS Office 12.0.3. Framework: прочитан remote `65bbd3c` и список
изменений `0b2fa6e`, `7c2f971`, `65bbd3c`; локальный checkout содержит отдельный
неопубликованный коммит, его код не менялся и не синхронизировался этой задачей.

Charts-источники: [цикл задачи](../../agents/slider-diagram-autotests/prompts/desktop-qa-task-loop.md),
[QA-процесс](qa-process.md), [runner/state](desktop-task-runner.md),
[память](slider-context.md), [Bitrix context](bitrix-context.md),
[Graphify-first](../../agents/slider-diagram-autotests/skills/graphify-first/SKILL.md),
`scripts/desktop-qa/{check-workflow,state-v3,validate-state}.mjs` и package.json framework.

Graphify charts до правок: ensure READY/CURRENT/PARTIAL, source `f9e3fee`,
6257 узлов; реальные MCP graph_stats/query_graph вернули граф и узел
desktop-qa-task-loop. Query были обрезаны по бюджету: содержание проверено
точным чтением Markdown/кода и Git diff; полнота графа не заявлена.
Web — удалённый документный reference через GitLab; локального графа этого
checkout нет (`index-missing`), изменение веб-кода и его callers не исследовались.
Web runtime и фактическая готовность его инструментов — NOT_RUN.

## Сравнение по направлениям

| Направление | Slider Web: действующий контракт | Charts до этого изменения | Вывод для Charts |
| --- | --- | --- | --- |
| Вход и этапы | QA-LAUNCH, context-review/testing/stage-regression; отдельный deploy exact candidate | Desktop loop, research gate, v3-фазы уже есть; нет корневого короткого маршрута получения и установки пакета | Четыре шага пользователя поверх существующих фаз |
| Получение контекста | slider-context объединяет task/Wiki/Figma и этапы; skills читают snapshot/permissions и сохраняют результат с ACK | Общий Bitrix CLI/MCP, полный чат/связанные задачи, media intake, readiness; Node SQLite slider-context с ревизиями/snapshots/checkpoints | Использовать имеющиеся reader и память; отделять inventory от прочитанных требований и oracle |
| Продолжение | Сохранённый state, list/get stages, delta-review и переиспользование контекста | Basis и source hashes уже инвалидируют зависимые результаты; инструкции распределены по loop, reader, memory и runner | Связать в одном маршруте, не создавать второй реестр контекста |
| Версия под проверкой | Монолит Editor+Flask, FE/BE SHA, deploy receipt и runtime identity | Installer SHA, extracted/installed/loaded files, GUID/path, host/server PID; source↔package может быть UNKNOWN | Свежий source не доказывает installed build; сохранять обе связи source↔package и package↔loaded |
| Анализ кода | Graphify всех связанных repo, exact candidate diff; white-box, ветви/условия/ошибки/persistence | Graphify-first и research gate: алгоритмы, data flow, состояния, зависимости; dynamic COM/IPC/host edges требуют runtime | Основа сопоставима. Явно связать ветви и impact с тестами/исключениями, не выдавать план за измеренный coverage |
| Oracle | Требования/Wiki/макет/подтверждённый контракт; код объясняет actual; БД/read-back и runtime logs | Требования первичны; при дефиците — source-derived literal expected/инварианты; документ, OOXML и reference по применимости | Маркировать source-derived, подтверждать применимость, не вычислять единственный expected продуктовой функцией |
| Поиск багов | hypothesis_ledger, явный qa-bug-hunt внутри testing; проверка event/commit/async/save цепочки | Уже есть требование → гипотеза → эксперимент → классификация → постоянный тест; feature audit, проверка альтернатив | Уточнить применение в одном маршруте; минимальный ledger в существующем evidence, без нового обязательного сервиса |
| Подтверждение дефекта | FAIL guard: failure_revision_id, две попытки exact candidate, blobs и связь с этапом | Loop требует независимого воспроизведения, готовности UI/данных; legacy validator требует FAIL requirement/evidence; v3 не реализует аналогичный двухпопыточный guard | Не объявлять валидаторы равными. Независимый повтор в desktop-процессе; машинное усиление — отдельная задача |
| Подготовка данных | Реестр fixtures, исторические объекты olddev/dev, штатное копирование в свой аккаунт, признак до первого открытия | Подлинные legacy-презентации, собственные рабочие копии, version/hash, артефакты по типу/сценарию | Перенести проверку свойства данных до действия. БД и /admin/presentation-copy — web-specific |
| Написание автотестов | Модель → automation_fit → pytest probe → runtime characterization → постоянный тест; reuse/extend/new | qa-test-design, research, общие функциональные тесты, ub-mode, CLI/GUI; TS/Playwright, native adapters, Python как технический слой | Сначала существующее покрытие и достаточный слой; затем диагностичный тест, без развития framework вместо scope |
| Runtime | Основной Editor UI/E2E headless, браузерные профили, изоляция независимых параллельных сценариев | Native hosts, один GUI worker/владелец; headless/unit асинхронно; отдельные platform×host verdict | Не переносить browser-параллелизм на desktop-ввод и не засчитывать headless за GUI |
| Ретест | Тот же набор candidate + интеграционная delta после merge/build stage | Новый пакет/runtime basis, targeted release-regression, прежний verdict сохраняется | Явно сохранять test IDs, inputs/oracle/команды и terminal evidence до ретеста |
| Доставка и публикация | Task-ветки autotests, пользовательский stage merge; Bitrix публикует пользователь | Control-plane/main и charts-autotests/main, два писателя; Bitrix после ревью и одобрения, два вложения при ошибках | Сохранить desktop-правила, не переносить task-ветки и publishing policy web |

## Вывод и выполненная адаптация

Уточнение владельца: аналог browser runners в web — runners target profiles
в charts. Тест-кейсы и исполняемые сценарии должны быть общими, а не просто
похожими для каждой OS. MS Office/Р-7 имеют разные стратегии только там, где
действительно различается workflow. Различия native API, запуска и hosts
изолируются в adapters. [Общий контракт и текущие ограничения](platform-parity-plan.md)
распространяют прежний Р-7 план на оба продукта; полная миграция ещё не выполнена.

Charts уже содержит методологию, source research и независимые oracles,
платформенные результаты, loaded payload и save/read-back/reopen, защиту
процессов и лицензий. Web white-box прямо называет короткий цикл адаптацией
опыта Charts. Вывод «в web есть исследование и поиск багов, в charts их нет» неверен.

Главный пробел — единый запуск, связывающий источники, пакет, установку и
воспроизводимое покрытие. Второй — дрейф инструкций: loop требовал «индексы
Сократа» после перехода на Graphify, смешивал legacy v2/v3 и общее продолжение
цикла с отдельными командами фаз. Windows setup всё ещё называл framework
стартовым шаблоном. Исправлены эти вводные описания; исторические runbooks сохранены.

Добавлены [QA-LAUNCH.md](../../QA-LAUNCH.md) и [desktop workflow](desktop-qa-workflow.md):
отдельные промпты шагов, полный проход/продолжение, исправленный пакет,
публикация после ревью и цикл контекст → source/diff → гипотезы → эксперименты →
постоянные тесты → verdict. Основной loop и навигаторы направляют в этот маршрут.
Изменения ограничены управляющими документами и его собственной картой.

## Ограничения и следующий шаг

Документная согласованность не доказывает успешный проход реального пакета.
Следующий пилот — назначенная пользователем desktop-задача с точным пакетом:
проверить сохранность basis/identity/evidence между шагами и повторяемость набора.
Эта работа не устанавливает продукт и не выносит новый product PASS/FAIL.

Машинный guard воспроизведений, объединение legacy/v3 CLI и расширение runner
на другие native CLI не реализованы. Наличие новых промптов не доказывает этих
возможностей. Старые валидаторы сами не доказывают полноту согласованного scope.

Методологическая опора: K-KANER-ORACLE-INDEPENDENT,
K-KANER-REPRODUCIBLE-DEFECT, K-KULIKOV-REGRESSION-RISK,
K-TANG-ASYNC-CONVERGENCE, K-GOOGLE-AUTOMATION-PYRAMID из локальной базы.
Карточки прочитаны, критерии сверены с taxonomy/conflicts (конфликтов нет).
Использованы независимость expected, воспроизводимость симптома, адресный
регресс, наблюдаемое async completion и достаточный слой.
