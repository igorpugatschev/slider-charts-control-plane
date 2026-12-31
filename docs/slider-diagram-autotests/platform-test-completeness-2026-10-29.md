# Полнота тестов Slider Diagram на пяти платформах — 29.10.2026

Вердикт: **PARITY_GAP — одинаковое функциональное покрытие платформ не обеспечено. Полнота регресса продукта не доказана.** Это результат аудита тестовой системы, не FAIL самого продукта и не новый релизный GUI-вердикт.

Гипотеза о различии наборов подтверждена. Однако требовать одинакового общего числа тестов неправильно: общими должны быть применимые продуктовые сценарии и их варианты с независимыми ожиданиями. Платформенные проверки установки, COM, WebView2, native input, разрешений macOS и Linux-пакетов закономерно различаются. Равенство счётчиков не доказывает равенства сценариев.

## Основа и выполненные проверки

Изучены PROJECT_STATUS обоих проектов, правила и QA-процесс, конфигурации и исходники ранеров, registry и физические тесты, каталоги алгоритмов и продуктовые исходники. Fetch выполнен во всех четырёх репозиториях; CP/main `a6b3c477`, FW/main `d45d89c7`, деревья чистые до создания этого отчёта, отставания этих main от origin/main нет.

Продуктовые source pins: core `77b9dd9a8079c775b931be8cc1a03ce4c071ffa9`, desktop `57fed5f9374def82c64c5c0c55f3c7003effe305`. Core origin/build/v12 после fetch `ad0da132`: один новый commit «Фикс ошибки тестов», изменение 1 строки `src/ms-office-specific/rpcClient.ts`. Исходники не обновлялись и не изменялись. Product default origin/HEAD не принимался за релизную ветку. Связь installed payload с source SHA этим аудитом не устанавливалась.

Graphify ensure успешно выполнен отдельно для FW/core/desktop: 6582/10661/5226 узлов. Первый sandbox ensure FW дал refresh-failed из-за Git ownership; штатный повтор под владельцем завершился READY. Выполнены реальные query_graph для трёх графов, get_node и get_neighbors для `classifyInventory` (`src_config_test_architecture_classifyinventory`). Подтверждены caller `runArchitectureSuite`, validators и тест `async-test-architecture.spec.ts`. Широкий FW query был обрезан; выводы основаны на точных исходниках, а не на полноте этого ответа. Core query дал нерелевантные одноимённые узлы; точные продуктовые пути проверены чтением, полнота графа не предполагается.

Две новые проверки на Windows / MSI / Node 22.22.0, FW d45d89c7:

1. `node node_modules/tsx/dist/cli.mjs scripts/run-test-suite.ts --collect-only --suite product --platform all --native` — **COLLECT_ONLY**, exit 0, 423 выбранных продуктовых ID. Полный inventory: 1992 ID. Это не выполнение этих тестов.
2. `node node_modules/tsx/dist/cli.mjs scripts/run-r7-macos-windows-candidates.ts --list` — **COLLECTION_ONLY**, parity **343/343**, 139 файлов, exit 0. Выполнялось на Windows: это проверка трансформации и collection, не Mac runtime.

Evidence FW: `artifacts/architecture-regression/89fcb7f6-937c-423d-9c89-3afd69254aa7/` и `artifacts/r7-macos/windows-candidate-specs-tSJUFK/`. Состав 423 продуктовых ID, axes, файлы и сводки сохранены в [машиночитаемом inventory](platform-coverage-inventory-2026-10-29.json), включая SHA256 исходного inventory.

GUI/установка/активация лицензий и полный функциональный регресс в этом аудите — **NOT_RUN**. Исторические результаты ниже приведены отдельно с их scope; они не переаттестованы на новой сборке.

Метод: scenario/host/platform matrix, разделение framework/product и уровня доказательства, проверка разницы множеств. Использованы карточки K-GOOGLE-AUTOMATION-PYRAMID, K-KANER-ORACLE-INDEPENDENT, K-KULIKOV-REGRESSION-RISK, K-TANG-E2E-USER-RESULT, K-TANG-MOCK-LIMIT; taxonomy и conflicts проверены. Наличие теста, collection parity и исторический PASS не подменяют независимый runtime oracle.

## Что именно посчитано

В актуальной collection **1992 ID = 1569 framework + 423 product**. Число 1561 PASS в статусе относится к прежнему выбранному headless scope, а не ко всем текущим 1569 framework ID и тем более не к продукту.

| Проект Playwright | Продуктовых ID | Значение |
|---|---:|---|
| r7-desktop | 340 | Главный исторический набор Windows Р7, разные hosts и слои |
| r7-macos | 42 | Отдельный Mac-набор, преимущественно smoke и квалификации |
| desktop-office | 30 | Отдельные интеграции MS Office; не порт всего Р7-набора |
| unit | 8 | Product classification для source/static execution |
| inventory | 2 | Статические продуктовые контракты |
| webview-chromium | 1 | Editor bundle |
| **Всего** | **423** | Число ID, не число всех эффективных конфигураций |

По слоям: 208 E2E, 24 UI, 181 component-integration, 9 static-contract, 1 unit. По evidence: 232 native, 180 installed-payload, 1 editor-bundle, 1 source-execution, 9 source-static. Классификация native — заявленный тип доказательства, не факт успешного прогона: среди 30 desktop-office находится незавершённый launch placeholder.

По platform axes: Windows-only 370, Mac-only 42, shared Windows/Mac 11. Linux отсутствует как допустимое значение `ArchitecturePlatform` и selector registry. Это **не отсутствие Linux-тестов вообще**: они существуют вне этого registry.

Пересечения hosts нельзя складывать. Например, Windows product applicability: Р7 Презентации 329, Р7 Таблицы 17, PowerPoint 29, Excel 30. Один ID может быть помечен сразу несколькими hosts, но это не доказывает независимый запуск для каждого из них.

## Пять платформ и приложения внутри них

| Платформа | Реализованный набор | Подтверждённые границы |
|---|---|---|
| Windows | 340 Р7 ID, 30 MS ID, отдельные CLI и Office quick-check | Наиболее развитый Р7 Презентации; Р7 Таблицы и MS не имеют равного ему набора |
| macOS | 42 собственных Р7 ID + адаптация 343 Windows ID | 343 = 340 product + 3 framework; collection parity есть, runtime parity не доказана. MS Mac отдельно: 2 save/restart scenario definitions и receipt audit |
| Debian 12 | Общий Linux CLI, 19 выбранных типов из 20 | Исторически 28.10 PASS 19/19 на Diagram 11.0.1 и 12.0.0; 29.10 lifecycle 2/2 PASS, не полный регресс |
| ALT 11/p11 | Тот же CLI и lifecycle adapter | 29.10 limited CDP/lifecycle 2/2 PASS; full public/private DBus/OS UI NOT_RUN. Это не ALT 10.4 |
| РЕД ОС 8.0.3 | Тот же CLI и lifecycle adapter | 29.10 TEST_ENV_GAP: CDP не готов, 0/2 body cases; функциональный набор NOT_RUN |

Windows и Mac — не по одному приложению: надо учитывать Р7 Презентации/Таблицы и PowerPoint/Excel отдельными осями. Linux сейчас исследован через Р7 Презентации; наличие adapter не означает покрытия Linux Таблиц.

Исторические версии: Windows quick-check 28.10 — Office 16.0.20527.20088 x64, Diagram 12.0.1; каждый MS host 20/20 типов, save/full restart/object count/reopen. Это smoke, не 340 перенесённых сценариев. 29.10 после замены MSI внутренней версии 11.0.2 проверен более узкий quick-check по одному типу/host; прежние 20/20 нельзя автоматически присвоить этому пакету.

Linux lifecycle 29.10: WSL2, Node 22.14.0, Diagram 12.0.0; Р7 2026.3.1-3617 с distro-specific suffix. TERM cleanup не равен обычному Quit и полному GUI-регрессу. Источники: [текущий статус](../../PROJECT_STATUS.md), FW `docs/linux-three-lifecycle-2026-10-29.md`.

Mac последний опубликованный полный audit кандидатов относится к 15.10, Р7 2026.1.2 / plugin 11.0.1 / macOS 27.2 arm64: **336 = 34 RAW_PASSED + 64 RAW_FAILED + 5 SKIPPED + 1 TIMED_OUT + 232 NOT_RUN**. Это исторический состав, его нельзя смешивать с нынешними 343. RAW_FAILED не означает 64 доказанных дефекта продукта. Дополнительные 18 конфигураций / 43 case-variant были COLLECTION_ONLY; их нельзя просто прибавить как уникальные сценарии. Источник: [протокол Mac](r7-macos-remaining-308-2026-10-15.md) и PROJECT_STATUS. Текущий Mac runtime в этом аудите NOT_RUN.

## Где именно расходится покрытие

Числа ниже — продуктовые ID стандартной collection. Колонки отражают отдельные проекты, а не полную capability платформы: дополнительная Mac candidate route показана выше.

| Компонент | Р7 Windows | Собственный Р7 Mac | MS Windows |
|---|---:|---:|---:|
| Аннотации | 53 | 0 | 6 |
| Оси и шкалы | 5 | 0 | 0 |
| Подписи и легенды | 32 | 0 | 3 |
| Привязки данных | 43 | 1 | 0 |
| Формулы | 19 | 5 | 1 |
| Условное форматирование | 36 | 0 | 1 |
| Копирование стиля | 23 | 0 | 1 |
| Лицензирование | 11 | 0 | 0 |
| Date/time | 17 | 0 | 0 |
| Округление | 13 | 0 | 1 |
| Gantt | 9 | 0 | 1 |
| Конвертация | 9 | 3 | 0 |

Ноль означает отсутствие ID с данным component в этой collection, а не доказанную неприменимость или отсутствие ручного/CLI evidence. Один MS CF тест содержит batch из множества входов, поэтому 36 против 1 не является отношением объёмов CF-покрытия. Однако общего case/variant mapping и gates равенства нет.

1. **MS Office развивался отдельными интеграциями, полного переноса Р7 нет.** `ms-chart-algorithms-integration.spec.ts` подключается к уже подготовленному installed editor, требует endpoint/path/model hash/opt-in, программно готовит состояния и восстанавливает модель. Он прямо ограничен integration и не проводит весь native save/restart workflow. Отдельный `Invoke-MsOfficeQuickCheck.ps1` выполняет lifecycle/type smoke, но не добавляет все 340 сценариев. `power-point-launch.spec.ts` после opt-in выбрасывает `Desktop Office automation driver is not implemented yet`: устаревший placeholder существует рядом с новым работающим CLI. Это пробел согласованности штатных точек входа, не отсутствие Office driver вообще.
2. **На Mac есть перенос исходного набора, но его исполнение не завершено.** AST меняет точные imports/save/native seams, сохраняет assertions, Windows `test.fail` превращает в annotation. Это правильное разделение независимых вердиктов. Однако `WindowsTargetDiscovery.owner/waitForPresentation` в `windows-candidate-application.ts` явно бросают `MAC_DISCOVERY_ADAPTER_REQUIRED`; crash/recovery требует завершения adapter. Исторически остаются проблемы native workbook, visual baseline, authentic fixtures, oracle CF и ENTERPRISE prerequisites. Непустой collection не проверяет эти ветви.
3. **Linux пока реализует узкую вертикаль, а не перенесённый регресс.** `selectCatalog()` безусловно убирает gantt. После restart проверяется количество OLE-моделей, а editor reopen/type — только для последней диаграммы. Нет независимого semantic read-back и повторного Edit каждой из 19. PASS 19/19 означает этот ограниченный scope. `LIMIT` дополнительно может сокращать набор; receipt `expected` берётся из уже выбранного каталога, поэтому PASS job не доказывает полный каталог 20 типов. Это точное ограничение полноты, а не молчаливое исключение: runner пишет limitation.
4. **Нет единого контроля пяти платформ.** Registry допускает только windows/macos; Linux по умолчанию получает `shared`, что означает общие Windows/Mac axes, а не distro-specific qualification. DAG scheduler умеет запускать CLI jobs и проверять receipts, но не задаёт обязательное равенство case sets. GitLab CI сейчас выполняет lint/typecheck и framework; native product matrix пяти платформ в `.gitlab-ci.yml` нет.

## Что дают исходники Диаграмм

`src/views/svelte/chartSelectionScreen/chartVariants.ts` и каталог тестов подтверждают общий denominator 20 пользовательских типов; внутренние типы не следует автоматически включать в него. Общий renderer/data/controller слой позволяет переиспользовать ожидания геометрии, формул, оформления и части импорта. Но общий core не делает одинаковыми host-интеграции.

В `src/ms-office-specific/editor.ts` сохранение сериализует модель, вычисляет image/size, отправляет `paste` через OfficeMediator и закрывает окно; отдельно обновляет зависимости. `chartsUpdateService.ts` ведёт список Office shapes, состояния ссылок и background обновления. В C# `ChartEditorControllerFabric.cs` различаются обычный/Excel/background/links controllers и их lifecycle. Это требует независимого MS coverage для shape identity, size/aspect ratio, background worker, document isolation, link refresh, ошибок bridge и disk persistence.

Р7 `controllers/r7ExcelAdapter.ts` разделяет доступ к текущему файлу и открытым файлам, читает значения, форматы, формулы, скрытые строки/столбцы и CF через Asc API. Этот контракт отличается от Office bridge/COM. Поэтому один и тот же пользовательский сценарий должен иметь общий expected, но отдельный host adapter и platform evidence. CDP-only успешная проверка алгоритма не доказывает native ввод/сохранение.

Полнота даже основного Р7-набора ограничена. `bar-algorithm-inventory-v3.json` хранит **95 правил, 309 obligations: 307 automated, 285 PASS, 22 expected failure, 2 NOT_RUN**; automation 99.35% относится только к Windows Р7 Презентации, bar, FREE/ENTERPRISE, на старом source baseline. Это не 99.35% всех Диаграмм и не новая аттестация. `100percent` snapshot: 278/324 automated; groupedBar: 29/29, но researchStatus IN_PROGRESS. Общего полного algorithm denominator всех 20 типов × hosts × 5 платформ не найдено. Процент полноты всего продукта вычислить достоверно нельзя.

## Что должно стать одинаковым

Единица учёта: **scenario ID × effective variant × host × platform/distro × payload**. Для общего поведения — одинаковое множество применимых scenario/variant, одинаковые literal expectations и обязательные evidence, с независимым исполнением каждой ячейки. Общие нижние слои не требуется дублировать физическими файлами на пять ОС.

У каждой ячейки нужны applicability и execution отдельно: APPLICABLE / NOT_APPLICABLE с основанием / UNKNOWN; PASS / FAIL / NOT_RUN / TESTABILITY_GAP. Исключённый Gantt должен оставаться видимым обязательством с причиной, а не исчезать из знаменателя полной приёмки. Роли, диаграмма, направление, locale и source fixture — варианты, а не случайные env-флаги вне учёта.

Приоритет устранения:

1. **P0:** единый переносимый manifest сценариев и проверка множеств по hosts и пяти платформам; включить существующие CLI/Office/Mac scenarios, параметры, исключения и expected counts. Не переписывать заново уже существующие tests/adapters.
2. **P0:** общий smoke 20 типов на применимых hosts: create → edit → save → полный restart → semantic read-back/Edit каждого типа. Отдельно закрыть Linux Gantt и доступность РЕД ОС; ALT 11 не выдавать за квалификацию ALT 10.4.
3. **P1:** переиспользовать Р7 functional scenarios через host adapters для MS и Linux; завершить Mac crash/recovery/workbook seams, fixtures и независимые baselines/oracles. Сначала persistence, links/CF, formulas, licensing и recovery.
4. **P1:** отчёт/gate с отсутствующими, лишними, skipped и неприменимыми case-variant; missing/skip не PASS, xfail не product PASS. Матрица исполняется независимыми native jobs/receipts, а не только Docker framework job.
5. **P2:** распространить source-derived obligations на остальные семейства и актуализировать source/payload baselines. Только после этого публиковать процент полноты продукта.

Итоговая оценка: архитектурные заготовки для переиспользования уже есть, на Mac сохранение collection набора подтверждено. **Полного одинакового функционального регресса Windows / Mac / трёх Linux сейчас нет. MS Office и Linux существенно отстают от основного Р7 Windows набора; Mac имеет широкий набор кандидатов, но незавершённую runtime-квалификацию.** Исправлять следует разницу сценариев и доказательств, а не выравнивать числа тестов.
