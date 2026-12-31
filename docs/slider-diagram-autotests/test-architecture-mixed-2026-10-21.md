# Завершение mixed-переноса по слоям и Windows/macOS

## context_gate_v1

База: FW `2131661`, CP `72b73ad`, main; реализация FW `1a6ff1e`. Fetch обоих
проектов перед работой не выявил новых commits Mac; прочитаны
PROJECT_STATUS/AGENTS и предыдущий handoff. Product feeds не обновлялись и
не менялись: задача о фреймворке.
Карты сверены с lock: они описывали предыдущий migration commit, новую
one-to-many границу проверили по SocratiCode и exact source до обновления карты.

Health OK; исходный FW GREEN 3280 chunks / 745 files / 1457 edges,
CP GREEN 786 chunks / 92 files / 81 edges, watchers active. Индексированный
SHA инструмент не сообщает: UNKNOWN. Context search CP нашёл rollout и
требование сохранить ID; linked search — registry/map/deferred list.
Symbols и flow `classifyInventory` → validateRules → validateAxes → visit
подтвердили место строгой проверки физического пути. Первый flow без file
оказался ambiguous из-за slash/backslash; уточнён file и получен граф.
Graph scenario-source показал 16 callers, impact depth2 — source readers,
Mac candidates, codemap и bar inventory. Для 28 specs выполнены graph/exact
проверки imports, mutable state и порядка, уточнён native denominator 38.
Во время edits incremental индекс отмечался INDEX_STALE; новые authored
modules подтверждались точным чтением и runtime controls.

Playwright registration/loader, source AST extraction, dynamic UserInfo import
и передача callbacks — DYNAMIC_RUNTIME; проверены collection и безопасными
unit/subprocess controls. Markdown AST graph — NOT_APPLICABLE, в карту входят
явные ссылки. Исходные guards/fixtures остаются test basis, не доказательством
нового product PASS.

Применены codebase-exploration, karpathy-guidelines, qa-test-design и встроенные
субагенты по инструкции subagent-orchestrator. У QA карточек fastest-sufficient-
layer, test-data-isolation, state-integration, async-convergence и mock-limit
нет конфликтующих требований в этом scope. Oracle — прежняя коллекция,
literal imports/markers, исходные callback bodies, annotations и порядок.
Новые controls покрывают single/multiple/absent parts, платформы, слои,
unsafe/duplicate paths, подмену wrapper и потерю coverage. Только Node и
синтетический Playwright --list, native hosts/GUI не запускались.

## Реализация и проверенные зависимости

28 entrypoints разделены на 56 spec и 19 support-модулей. Все 261 исходных
TSspec теперь имеют физический адрес по слоям/платформам; legacy CLI сохранены.
Новые selfchecks остаются отдельными от immutable baseline.

`physicalFile` title override направляет узел в свою часть; multi-source
resolver читает весь объявленный набор и не допускает wrapper вместо тела.
Codemap и inventory используют реальные части. Mac candidate preparation
перепривязывает composition/parts/support в один отдельный output; проверяется
тот же порядок, line offset и resume selector без запуска Mac.

Подтверждённые exact связи:

- `run-r7-macos-windows-candidates` → `prepareWindowsCandidateSources` →
  `resolveScenarioSources` и `transformWindowsCandidate`.
- `readCodemapSource` → `resolveScenarioSources`, import origins каждой части.
- `evaluateClaim` → `readScenarioSource`, исходные criteria/markers сохранены.
- CF registrar parts → один support с cleanupBroken.
- Rounding parts → один support с defaultGeometryReference.
- r7-application legacy → прежний serial configure и прежний порядок register.

Locks/ownership/lifecycle не изменены. Физическое разделение не разрешает
параллельный общий GUI, mutation одного документа или обход license ledger.

## Windows-квалификация и handoff

Windows 10.0.26220, Node v22.22.0, Playwright 1.61.0; product build/payload
не менялись. Collection: 1627 тестов / 297 файлов, exit 0. Identity audit:
original1513, previous1604, current1627, moves28; существующие
ID/project/title/axes и порядок регистрации не изменились.

- final unit: 1189 PASS, 5 SKIP, 0 FAIL/flaky, 121.8 s, exit 0.
- focused repeat: 172 PASS, 43.0 s, exit 0.
- framework: 1197 PASS, 511.9 s, exit 0.
- полный typecheck и lint: exit 0 (повтор 22.10).
- native audit: 38 узлов / 7 файлов / 15 callbacks byte-identical, PASS;
  native runtime NOT_RUN.

Подробный переносимый отчёт: FW `docs/test-architecture-mixed-migration.md`;
локальное evidence: FW `artifacts/mixed-migration-20261021/`.

SKIP не считается PASS. Ускорение по этим прогонам не заявляется. Mac runtime,
native Windows GUI, installation и remote CI — NOT_RUN. После публикации
Реализация зафиксирована в FW `1a6ff1e`; Mac-писателю нужно fetch и
собственная квалификация. Ordered percent CLI остаются отдельным backlog.
В Bitrix ничего не публиковалось.
