# Рабочие документы SliderDiagram

- [Запуск QA: четыре шага и готовые промпты](../../QA-LAUNCH.md).
- [Desktop workflow: контекст, код, поиск багов и постоянные автотесты](desktop-qa-workflow.md).
- [Сравнение QA-процессов Web и Charts, 04.12.2026](qa-web-charts-comparison-2026-12-04.md).

Этот навигатор связывает активные документы управляющего проекта. Текущие решения и следующий шаг — в [статусе проекта](../../PROJECT_STATUS.md); обязательные ограничения — в [правилах](../../AGENTS.md), маршруты агентов — в [слое агентов](../../agents/slider-diagram-autotests/README.md).

## Процесс и инструменты

- [План улучшения надёжности проверок](plans/test-reliability-plan.md): инварианты, ожидания и cleanup, сравнение сборок, сила oracles, мутационный пилот и доступность.
- [Полное воспроизведение Р7-проверок на всех целевых решениях](platform-parity-plan.md): этапы, ответственность Windows/Linux и критерии завершения.
- [Предварительный source/build анализ](platform-source-equivalence-2026-10-29.md), [Mac handoff](platform-parity-mac-handoff.md) и [исходный реестр переноса](platform-parity-baseline-2026-10-29.json).
- [Аудит полноты пяти платформ29.10](platform-test-completeness-2026-10-29.md).

- [06.11: ADR Intake, память и telemetry Slider Diagram](decisions/source-intake-memory-telemetry.md): владельцы состояния, форматы scope, границы MCP и выбор local SQLite store.
- [06.11: память проекта `slider-context`](slider-context.md): схема, ревизии, snapshots, loopback-сервис, backup/restore/verify и типизированные отказы.
- [06.11: минимальная agent telemetry](agent-telemetry.md): выключенный по умолчанию observer, явный bind, privacy, обслуживание SQLite и durable outbox без содержимого памяти.
- [05.11: план source-aware intake, памяти проекта и телеметрии](plans/source-intake-memory-telemetry-plan.md): 14 этапов от Bitrix-metadata до readiness-гейта, task-state v3, версии источников и минимальные наблюдения агента.
- [06.11: план унификации окружения Windows и Mac](plans/environment-unification-plan.md): снимок, bootstrap, lock-файлы, глобальные расширения и Graphify timeout — EU1–EU7.
- [EU1: снимок окружения и сравнение](environment-doctor.md), [исходный CLI doctor](../../scripts/env/doctor.mjs): read-only диагностика, неполнота и расхождения без продуктового вердикта.
- [Общий checkout: реестр, CAS, Git и provenance](../shared-checkout.md), [CLI](../../scripts/shared-checkout/cli.mjs): приняты SC1/SC2 на Windows; замена клиентских инструментов ещё не включена.
- [05.11: протокол пилота `agent-desktop` как исследовательского адаптера на macOS](agent-desktop-pilot-protocol-2026-11-05.md).
- [Контекст Bitrix для любого исполнителя: CLI/MCP и граф задач](bitrix-context.md).
- [Windows-проверки общего Bitrix intake29.10](bitrix-context-validation-2026-10-29.md).

- [Независимый от исполнителя framework, CLI/GUI и async plan29.10](portable-execution-2026-10-29.md).

- [Windows async batch: шесть CLI, locks и subprocess controls21.10](async-windows-batch-2026-10-21.md).

- [Async guards: второй CLI batch и Mac-квалификация21.10](async-guards-pilot-2026-10-21.md).

- [Async subprocess: реализация пилота и Mac-проверки21.10](async-subprocess-pilot-2026-10-21.md).

- [Асинхронный TypeScript-регресс: анализ и план21.10](async-typescript-refactoring-plan-2026-10-21.md).
- [Внедрение классификации, слоёв и Windows/macOS21.10](test-architecture-rollout-2026-10-21.md).
- [Завершение переноса 28 mixed-файлов и проверка совместимости21.10](test-architecture-mixed-2026-10-21.md).

- [Файл проверки конвертера: 53 слайда](converter-verification-kit.md).
- [Процесс QA](qa-process.md), [проверка функций](feature-audit-process.md), [запуск задачи](desktop-task-runner.md).
- [Карта рабочих репозиториев](workspace-map.md), [настройка Windows](windows-local-setup.md).
- SocratiCode, сопоставление с upstream, диагностический режим без watcher — исторические документы: инструмент отключён 27.10.2026, текущий source-маршрут — [Graphify-first](../../agents/slider-diagram-autotests/skills/graphify-first/SKILL.md).
- [Субагенты и ограничения OpenCode](opencode-router.md), [отчёты аудита](reports/README.md).

## Исследования и результаты

- [29.10: ретест lifecycle Windows/Linux, updater и LastSaved (28554)](lifecycle-windows-linux-retest-2026-10-29.md).
- [27.10: тест-окружение Р-7 Office на Linux — поддерживаемые ОС и дизайн среды (28554)](release-28554-linux-test-env-design-2026-10-27.md).
- [22.10: граф конвейера обработки данных диаграмм — узлы, рёбра, входы и выходы](chart-data-pipeline-graph-2026-10-22.md).
- [22.10: функциональное тестирование 12.0.0-rc.3 на macOS — регресс по ранее найденным багам, вердикт](macos-rc3-functional-report-2026-10-22.md).

- [15.10: независимый MS аудит — реестр и фактические проверки](ms-office-independent-execution-2026-10-15.md), [host/source research](ms-office-independent-research-2026-10-15.md), [live/file/clipboard маршруты](ms-office-input-routes-research-2026-10-15.md).

- [15.10: MS Office — REFRESH PASS, TEXT FAIL, формулы и сравнение с Р‑7](release-28554-ms-office-retest-2026-10-15.md).

- [15.10: source delta REFRESH-SAVE/TEXT и ретест уведомления о формулах](release-28554-retest-preparation-2026-10-15.md).

- [TEXT-HEIGHT-001: ручное подтверждение переносов и межстрочной высоты](BUG-TEXT-HEIGHT-001-multiline-label-editor-height.md).

- [TEXT-HEIGHT-001: многострочные метки, исследование и подготовленные проверки](multiline-label-editor-height-research-2026-10-14.md).

- [Обновление релиза и ответы разработчиков 14.10.2026](task-28554-update-2026-10-14.md).
- [Текущий ретест пакета12.0.0-rc.1: результаты и ограничения](release-28554-retest-2026-10-14.md).
- Исследования ретеста14.10: [условное форматирование](retest-cf-research-2026-10-14.md), [числа, формулы и даты](retest-numeric-research-2026-10-14.md), [refresh, отмена выбора файла, линии и вехи](retest-refresh-ui-research-2026-10-14.md), [конвертер и внедрённые шрифты](retest-converter-fonts-research-2026-10-14.md).
- [REFRESH-SAVE-001: обновление из ленты не включает сохранение](BUG-R7-REFRESH-SAVE-001-ribbon-update-not-dirty.md): ручной refresh-only FAIL и отдельный native Save positive control.
- [Независимый аудит сохранения после refresh](retest-refresh-save-research-2026-10-14.md): source route и ручное подтверждение узкого slide дефекта; DEV‑03 semantic no-op отдельно.

- [Финальный ретест девяти неисправностей](release-28554-final-check-2026-10-09.md).
- [Семь сценариев замечаний разработчиков](developer-comments-test-scenarios-2026-10-09.md).
- [Фактическое выполнение замечаний разработчиков](developer-comments-execution-2026-10-09.md).
- Исследования: [фокус и формулы](developer-focus-formula-runtime-research-2026-10-09.md), [обновление и толщина](developer-refresh-runtime-research-2026-10-09.md), [условия и листы XLSX](developer-cf-runtime-research-2026-10-09.md), [native CF ретест](final-cf-native-target-research-2026-10-09.md).

- [Переаудит багов основной28554](release-28554-bug-revalidation.md): актуальная классификация, исключённые сценарии и данные.
- [Числа/формулы/даты](audit-revalidation-numeric.md), [LINE/GANTT/TEXT](audit-revalidation-ui.md), [OLE/миграция/шрифты](audit-revalidation-storage.md).
- [28428: геометрический предел радиуса](task-28428-rounding-revalidation.md), [28904: отрицательные CF и сброс](task-28904-r7-research.md).
- [Ручная перепроверка: текущий и архивный объём](release-28554-manual-fail-checklist.md).
- [28428: native3models/restart PASS](task-28428-r7-verdict.md), [28904: negative import/reset FAIL](task-28904-r7-verdict.md).
- [BAR015: выражение теряется при восстановлении](BUG-R7-BAR-015-unknown-expression-restoration.md), [CF002](BUG-R7-CF-002-negative-rules-missing.md), [CF003](BUG-R7-CF-003-background-does-not-reset.md).

- [Контекст релиза 28554](task-28554-context.md), [цикл и матрица Р‑7](release-28554-qa-flow.md).
- [Вердикты каждой связанной задачи релиза](release-28554-task-verdicts.md).
- [Применимость задачи 28770 к Р‑7](task-28770-r7-applicability.md).
- [Применимость задачи 28122 к Р‑7](task-28122-r7-applicability.md).
- [Применимость 28506: нативный шрифт PowerPoint](task-28506-r7-applicability.md).
- [Применимость 28440: голубые рамки Excel](task-28440-r7-applicability.md).
- [28812: историческое исследование внедрённых шрифтов](task-28812-release-research.md).
- [28304: вехи и видимость даты](task-28304-release-research.md).
- [28662: исследование выравнивания таблицы](task-28662-release-research.md).
- [28556: ресайз таблицы — PASS для Р‑7](task-28556-r7-verdict.md).
- [28302: исследование форматов дат](task-28302-release-research.md).
- [26926/28074/28434: сегменты линии и цвета легенды](task-line-colors-release-research.md).
- [BUG-R7-FONT-001: внедрённое семейство недоступно в Р‑7](BUG-R7-FONT-001-embedded-family-missing.md).
- [BUG-R7-OLE-001: несколько диаграмм сохраняются с моделью первой](BUG-R7-OLE-001-multiple-charts-share-saved-model.md).
- [Исследование копирования стиля 28180](task-28180-release-research.md).
- [28420: иконка копирования стиля — PASS в Р‑7](task-28420-r7-verdict.md).
- [Ретест форматов 28142](task-28142-release-research.md).
- [Условные форматы и приоритет 28132](task-28132-release-research.md).
- [Дефект обновления установки Р‑7](BUG-R7-INSTALL-001-upgrade-removes-plugin.md).
- [28528: обновление Р‑7 — FAIL](task-28528-r7-verdict.md).
- [Одна категория линии: неконечная координата точки](BUG-R7-LINE-001-single-category-nan-point.md).
- [28434: ошибка изменения цвета пятой линии](BUG-R7-LINE-002-fifth-legend-color-error.md).

- [Копирование из Excel](microsoft-excel-copy-paste.md), [задача по сохранению форматов](task-28142.md).
- [Границы числовых форматов](number-format-boundaries-2026-09-22.md), [форматы оси дат](date-axis-format-regression-2026-09-22.md).
- [Путь привязки](BUG-R7-BAR-035-data-link-path-not-persisted.md), [начальные пустые значения](BUG-R7-BAR-036-leading-empty-range-values.md), [пользовательский формат даты](BUG-R7-BAR-037-custom-date-format-normalized.md).

Каноническая [методология тест-дизайна](../../qa-agent-methodology/README.md) и её [навык](../../qa-agent-methodology/skills/qa-test-design/SKILL.md) применяются до изменения тестов.

- [26926: окрашивание линии — PASS в Р‑7](task-26926-r7-verdict.md).
- [28802: недоступные привязки при открытии](task-28802-release-research.md).

- [28802: недоступные привязки — PASS в Р‑7](task-28802-r7-verdict.md).
- [28486: массовые даты Ганта](task-28486-release-research.md).
- [28486: массовые даты Ганта — PASS в Р‑7](task-28486-r7-verdict.md).
- [28074: отдельные сегменты — PASS в Р‑7](task-28074-r7-verdict.md).
- [27740/28306: исследование стрелок разницы](task-line-arrows-release-research.md).
- [27740: пустые ряды, создание/cancel, hide/restore и disk/restart PASS](task-27740-r7-verdict.md).
- [28200/28604: исследование формул и привязок](task-formulas-release-research.md).
- [28200: формулы — FAIL в Р‑7](task-28200-r7-verdict.md).
- [FORMULA-001 снят: формулы100%= не поддерживаются](BUG-R7-FORMULA-001-total-row-expression-lost.md).

- [28142: вердикт сохранения формата Excel](task-28142-r7-verdict.md).
- [28302: вердикт форматов дат](task-28302-r7-verdict.md).
- [28580: вердикт обязательной конвертации Mac-файла](task-28580-r7-verdict.md).
- [28484: клиентский сценарий заблокирован отсутствием test basis](task-28484-r7-verdict.md).
- [28132: цвет priority1 не переносится в диаграмму](task-28132-r7-verdict.md).
- [28604: формулы, native перенос/отмена и сохранение](task-28604-r7-verdict.md).
- [28304: вердикт вех Ганта](task-28304-r7-verdict.md).

- [28234: пипетка, raster/DOM и сохранение](task-28234-r7-verdict.md).
- [28536: частичное оформление PASS; GUI freeze не доказан](task-28536-r7-verdict.md).
- [28686: размеры таблицы PASS в памяти, сохранение конвертации FAIL](task-28686-r7-verdict.md).
- [28684: конвертация synthetic XLSX, сохранение/restart и негативные сценарии PASS](task-28684-r7-verdict.md).

- [28552: обновление независимых категорий, 19 типов и disk/restart PASS](task-28552-r7-verdict.md).
- [28622: фактический old2 и native перепривязка ширины — research](task-28622-rebind-research.md).
- [28622: old2→1/2/3, отмена/ошибка и full-model disk/restart PASS](task-28622-r7-verdict.md).
- [28180: копирование стиля, 12 native сценариев и disk/restart PASS](task-28180-r7-verdict.md).
- [Обнаружение владельца CDP при TCP State0](r7-port-owner-state-research.md).
- [28306: source contract стрелок,19 семейных сценариев и итоговый PASS](task-28306-r7-verdict.md).

Повторное определение багов28554: [числа](second-audit-numeric-28554.md),
[UI](second-audit-ui-28554.md), [storage](second-audit-storage-28554.md).
BAR015 ORACLE_REQUIRED; [28066 ручной контроль и рабочий домен](task-28066-manual-countercheck-research.md).

[Ответы разработчиков09.10 после1041592](task-28554-developer-replies-2026-10-09.md):
два прямых ответа и семь новых сценариев, без автоматического закрытия багов.

[Пересмотр всехFAILпослеответов09.10](release-28554-fail-reassessment-2026-10-09.md):
[числа](reply-delta-numeric-2026-10-09.md), [UI](reply-delta-ui-2026-10-09.md),
[хранение](reply-delta-storage-2026-10-09.md).

- [Самостоятельное исследование Mac](macos-independent-research.md) и [отдельный Mac verdict](macos-verdict-2026-10-15.md).

- [28132: inclusive average, Excel/PowerPoint rc.3](conditional-inclusive-retest-2026-10-20.md).
- [28132: приоритет правил и top/bottom percent, rc.3](conditional-priority-and-percent-retest-2026-10-20.md).

- [Обязательные слои и headless-регресс: исследование](headless-regression-research-2026-10-20.md).
- [Четыре Windows-хоста: квалификация Р-7 Таблиц и ограничения параллельности](four-host-r7-spreadsheet-research-2026-10-20.md).
