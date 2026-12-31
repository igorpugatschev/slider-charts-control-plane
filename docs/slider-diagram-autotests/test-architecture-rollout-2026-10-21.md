# Внедрение слоёв и Windows/macOS

## context_gate_v1

База CP9d6537e/FWa50d378, main. Fetch обоих репозиториев в начале и повторно
во время работы не обнаружил новых origin commits. PROJECT_STATUS и AGENTS
обоих проектов прочитаны. Сравнение с slider-autotests остаётся в FW
`docs/test-architecture-plan.md`; реализация и результаты — в
`docs/test-architecture-migration.md` того же проекта.

SocratiCode health OK, исходный FW GREEN2575chunks/498files/1193edges,
watchers active, indexed commit UNKNOWN. Linked search/flow/graph подтвердили
runner→subprocess и Mac source/candidate readers. Exact-content verification
уточнила import targets и side effects. При массовом переносе индекс обновлялся:
INDEX_STALE отмечен для поиска evaluateClaim, алгоритм проверен точным чтением.
Playwright loader и injected spawn — DYNAMIC_RUNTIME, проверены настоящей
коллекцией и Node/stub controls; Markdown AST graph — NOT_APPLICABLE.

## Реализованный объём

В FW классифицированы все1513исходных Playwright nodes/261TSspec:
1091framework/422product. Независимые оси: suite, primary layer, platforms,
host, component, lifecycle, evidence. Immutable baseline хранит ID/project/
titlePath; source-static/mock PASS не повышается до installed/native.
Legacy Python unittest и producer учтены отдельно, не прибавлены к Playwright.

233файла перенесены в framework-tests/product-tests → layer →
shared/windows/macos. Старые CLI entrypoints сохранены тонкими импортами.
28mixed/dynamic файлов остаются по прежним путям с точными причинами в
`configs/test-migration-deferred.json`; они классифицированы и не исключены
из выполнения. Следующая физическая фаза должна разделить их без потери ID.

Строгий default `npm test` выполняет framework. Прежний общий Playwright вход
доступен как test:legacy, именованные product/native CLI сохранены. Native
требует opt-in, workers1; locks, license ownership, GUI порядок не изменены.
Framework child очищает product/credential env, блокирует Node env/network
seams до imports; synthetic browser offline. Это не системная песочница:
произвольные descendants, открытые fd и альтернативные DNS APIs вне гарантии.

Source-readers, Mac candidate и own codemap generator читают настоящее тело
через resolver. Первая попытка выявила15ошибок чтения wrappers: исправлены
policy readers/evaluateClaim без изменения product expectations/coverageJSON.
Вариант preload с дополнительным tsx loader дал Playwright loadWithHooks
error; заменён компиляцией единственного TS source в памяти без второго loader.

## Границы и продолжение

Native GUI/установка/новая сборка и Mac runtime этим поручением NOT_RUN.
Windows framework PASS не означает Mac или product PASS. CI definition
обновлён на framework/headless; удалённый CI не объявлять выполненным.
Следующее: физически разделять mixed bodies небольшими batches, сохраняя
один source/oracle, IDs/CLI/locks, negative guards и parity полной collection.
Результаты Windows и commits фиксируются в PROJECT_STATUS после gates.

Заключительная попытка выявила отдельную Windows FS race существующего
lock helper: release получил mkdir EPERM при конкурентном rmdir guard.
Узкая правка повторяет только release+win32+EPERM в прежнем budget;
успешный atomic mkdir остаётся единственным входом, owner/token/stale не
изменены. Persistent EPERM и другие permission errors не скрываются.
18lock controls PASS, реальная temp-гонка100/100PASS; это framework fix,
не новый продуктовый FAIL. Подробности/исходный FAIL receipt сохранены в FW.
