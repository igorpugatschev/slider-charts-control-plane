# Mac handoff: воспроизведение полного набора Р7-проверок

**С 22.12.2026:** сначала прочитайте [issue #2](https://gitlab.example.internal/autotests/charts-autotests/-/work_items/2)
и комментарии. Применяйте [регламент двух писателей](../../AGENTS.md#координация-в-gitlab).
От роли `macOS` публикуйте служебные комментарии без отдельного подтверждения.
После `HANDOFF` проверьте опубликованный SHA на Mac и ответьте `VERIFIED`
либо `BLOCKED`. Исторические числа ниже относятся к октябрю.

Дата подготовки: 29.10.2026. Получатель: Mac-писатель, работающий на своём ПК. Общая задача — [функциональный паритет](platform-parity-plan.md). Это подготовленные данные, не команда запускать чужое окружение и не новый Mac PASS.

## Что уже готово

1. [Source-анализ](platform-source-equivalence-2026-10-29.md): общий core, разные R7/MS/OfficeJS host/build routes, значимые compile-time ветви и ограничения source binding.
2. [Baseline JSON](platform-parity-baseline-2026-10-29.json): все340 исходных product cases Р7 Windows, aliases/title/file/SHA,3framework prerequisites,139физических файлов,81CLI entry с selectors/env-name signals. Target applicability NOT_ASSESSED; не принимать planning JSON за executable contract.
3. [Предыдущий аудит](platform-test-completeness-2026-10-29.md): свежая Windows collection Mac candidate route343/343.343=340product+3framework, а не343 новых native Mac PASS.
4. Текущая общая база: CP `a6b3c477`, FW `d45d89c7`; перед стартом fetch и чтение новых commits обязательны. План/аудит подготовлены поверх этой базы; использовать опубликованный commit документации, а не предполагать, что эти файлы уже входили в a6b3c477.

## Ожидаемый результат Mac-части

Для каждого исходного scenario/variant — executable mapping на Р7 Mac и MS Office Mac в применимых hosts, тот же подтверждённый пользовательский expected, соответствующий primary layer и отдельные native/runtime evidence. Р7 Таблицы Mac имеют DISCOVERY_REQUIRED: подтвердить support/host discovery, не объявлять отсутствующее покрытие N/A. Дополнительные собственные42Mac проверки сохранить и сопоставить с общим manifest без двойного счёта.

Все неизвестные, продуктовые различия, неподдерживаемые операции, fixtures и adapter gaps остаются явными. Отсутствие exact source Mac-пакета не разрешает назначить latest Windows expected единственным oracle. Новое поручение разрешает работу по переносу и native qualification в этом scope; прежняя пауза старых Mac notes не является текущей остановкой задачи. Установки/изменения системных разрешений, требующие отдельного согласования, оформляются отдельно.

## Что переиспользовать

- `src/r7/macos/windows-candidate-source.ts`, `windows-candidate-bundle.ts`, `windows-candidate-application.ts`, `candidate-process-backend.ts`, readers/audit/resume и `scripts/run-r7-macos-windows-candidates.ts`.
- `MacR7Application`, Mac SliderDiagramDriver, selection modifiers, native-text-select-all и Save write barrier.
- `src/macos/` GUI lane/evidence/workspace и Mac native helpers.
- `src/scenarios/ms-macos-save-restart.ts`: два scenario definitions и evidence audit; это ещё не автономный полный MS E2E runner.
- Существующие source/static/component общие oracles после проверки build branch; не переписывать все340specs в Mac копии.

AST route допустим как compatibility bridge. Итоговая идентичность case — canonical scenarioId+variant, не generated Playwright ID и не source line. Любое преобразование действий проверяется controls; assertions и meaningful ожидания не ослабляются.

## Сначала установить идентичность Mac решений

Собрать без переноса секретов: OS/build/arch, Р7 и Office host versions, engine, pkg identifier/version/SHA/signature, installed file manifests, core/editor/vendor bundles SHA, service binary hash/arch и соответствие original package. Diagnostic/ad-hoc и vendor release различать.

Получить source/build identity по Р7 и Office отдельно. Известный snapshot15.10 не достаточен: Р7 2026.1.2/plugin11.0.1, MS pkg10.1.0, общий server мог совпадать с MS-пакетом и отличаться от R7; payload→source UNKNOWN. Не переносить эти старые факты на текущее установленное состояние.

В каждом доступном product repo выполнить локальный Graphify ensure/query для своего exact source pin, читать entry/build flags. Не копировать Windows graph/cache. Если source/packaging OfficeJS отсутствует, записать SOURCE_FEED_MISSING и собрать доступный payload/contract evidence; не объявлять два C#/TS feeds полной кодовой базой native Mac host.

## Приоритетные seams и уже известные ограничения

| Seam | Что проверить/доработать | Критерий |
|---|---|---|
| Crash/recovery | WindowsTargetDiscovery в Mac candidate adapter бросает MAC_DISCOVERY_ADAPTER_REQUIRED | Own PID/port/document discovery + controlled crash/recovery; Windows backend не исполняется |
| Табличный host | Исторически часть workbook specs запускала Windows backend/второй процесс | Mac-specific owned XLSX, exact host-kind/identity, штатный quit и restart |
| Selection/input | Ctrl+A/Meta, shift/control selection, right-click order | Реальное native selection/input и видимый результат, не DOM value/focus подмена |
| Save | SDK dirty/readiness, write barrier, new PID и object/model read-back | Доказана запись и смысл содержимого до/после restart, не только mtime |
| CF | cell.bg не доказывает вычисленный rendered fill | Literal fg+bg reference + cell-specific/rendered pixels; missing oracle не product FAIL |
| Visual | Missing darwin baselines и font differences | Утверждённый Mac baseline/геометрические инварианты, не автопринятый screenshot |
| Fixtures | Authentic legacy original и role-specific данные | Exact fixture SHA и доступность; synthetic не заменяет authentic migration |
| MS host | OfficeJS/WKWebView/shape/document bridge отличается от C# Windows | Собственный transport и native adapter; Chromium CDP не считается универсальным API |
| Licensing | FREE/DEMO/ENTERPRISE и expiry | Общие права/ожидания, отдельный activation flow; только SharedKeyLedger reservation |

Исторический audit336:34RAW_PASSED/64RAW_FAILED/5SKIPPED/1TIMED_OUT/232NOT_RUN. Этот denominator устарел относительно нынешних343; сначала сопоставить aliases/source hashes. Не возобновлять старую сессию вслепую.43дополнительных case-variant в18конфигурациях — historical collection, не текущая полнота всех81CLI.

## Порядок Mac работы

1. Fetch CP/FW, прочитать PROJECT_STATUS и этот handoff, проверить main/dirty и новые общие contracts.
2. Зафиксировать current identity, source/build/payload gaps и соответствие историческим тестам.
3. Проверить общий manifest v1 Windows-писателя; до его публикации можно независимо собирать identity и квалифицировать существующие Mac seams. Новую несовместимую schema параллельно не вводить.
4. Квалифицировать оба Р7 hosts и оба Office hosts: lifecycle success/body-error, own input, Save/disk, normal close/new PID/reopen/cleanup.
5. Исполнить pilot bar edit/save/restart и installed-bundle algorithm, затем link/refresh. Подтвердить semantic parity и корректную классификацию слоя.
6. Переносить все волны раздела7 общего плана, сохраняя variants/roles/oracles. Если одна seam блокирует группу, продолжать независимые группы и явно учитывать хвост.
7. Финальный frozen-manifest run и отчёт exact sets/variants, gaps, product defects и Mac verdict по каждой версии/host.

## Владение файлами и интеграция

Mac изначально владеет `src/r7/macos/`, `src/macos/`, `scripts/macos/`, Mac-specific tests и Mac evidence/docs. Windows ведёт shared contracts/manifest/oracles, Windows/Linux. Общий driver/fixtures/configs/codemap менять только после fetch и сверки фактического файла; пересечения объединять с сохранением обеих сторон. Это распределение первой волны, не запрет исправить найденную общую ошибку: согласовать конкретный shared файл через Git/status, не оставлять дефект скрытым.

Малые проверенные commits в main. Before push fetch; clean fast-forward или rebase собственных неопубликованных commits после проверки. Никаких force/reset/автоstash. Каждый проект использует свой codemap generator и локальный Graphify. Auth/config/secrets/plugins/cache другого ПК не переносить.

## Формат передаваемого результата

Для каждого scenario/variant/host: canonical ID и legacy aliases, payload/source identity, primary layer/criterion, applicability с основанием, actual execution status, фактическое наблюдение и oracle, evidence paths/hashes, process/target/document proof, cleanup, first-attempt/retry history и ограничения.

В handoff checkpoint: опубликованные CP/FW commits, изменённые модули, соответствие manifest revision, count expected/attempted/pass/fail/skip/not-run/gap, новые source/build differences, незакрытые defects и следующий независимый блок. Generated Windows IDs и один общий count не заменяют эту связь.

Mac runtime подтверждается только Mac-писателем. Windows/Linux текущего исполнителя не ожидают удалённого управления Mac и не присваивают себе его PASS. Публикация отчёта в Bitrix — только после пользовательского ревью.
