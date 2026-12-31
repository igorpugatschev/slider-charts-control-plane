# Полное воспроизведение Р7-проверок на целевых платформах

Дата: 29.10.2026. Статус: **план и исходный baseline подготовлены; реализация паритета не завершена**.

## Уточнение владельца 04.12.2026: единые сценарии и специфичные runners

Целевой контракт распространяется на весь `charts-autotests`, включая MS Office
и Р-7. Аналогия с browser profiles `slider-autotests`: тест-кейс и логика
проверки общие, runner выбирает среду исполнения. Язык реализации не определяет
архитектуру. Исторический Р-7 baseline ниже остаётся исходным объёмом переноса,
а не ограничением общего контракта.

Независимые оси запуска:

| Ось | Значения и назначение |
| --- | --- |
| Сценарий | Один canonical case ID, данные, действия, oracle, критерии и primary layer |
| Продукт | MS Office или Р-7; общее поведение Slider Diagram использует одну реализацию сценария |
| Тип документа / host | Презентация: PowerPoint или Р-7 Презентации; таблица: Excel или Р-7 Таблицы |
| Платформа | Windows, macOS, Linux; дистрибутив, архитектура, engine, локаль и DPI — параметры среды |
| Сборка | Точные source/package/loaded identity, версия host и revision адаптера |

Runner разрешает target profile, проверяет применимость и readiness, создаёт
сеанс и внедряет нужные adapters, исполняет общий сценарий, собирает evidence
и гарантирует cleanup. Семантические действия (`создать диаграмму`, `изменить
значение`, `сохранить`, `повторно открыть`) принадлежат сценарию; launch, native
ввод, поиск editor, чтение документа и завершение процесса — адаптерам.
Общие вычисления oracle не должны зависеть от способа ввода или OS.

Правила реализации:

1. По умолчанию один исполняемый сценарий для всех применимых targets, а не
   только одинаковые тексты тест-кейсов с разными платформенными копиями кода.
2. Отличающийся MS Office/Р-7 workflow допускается по доказанному продуктовому
   различию. Выделяется минимальная стратегия; общий setup, шаги, данные и
   assertions не копируются. Если отличается лишь transport, меняется adapter.
3. Ветвление по OS, локальные пути, хоткеи, selectors host и управление PID
   находятся в runner/adapters. Они не размножают body сценария. Разные
   presentation/spreadsheet пути задаются capabilities и document adapter.
4. Нормативный expected общий, пока контракт продукта одинаков. Различие
   продукта требует источника и явного variant ID, а не ослабления assertion.
   OS-зависимые visual baselines допустимы для fonts/DPI/engine; смысловые
   значения и сохранность модели от этого не меняются.
5. Один case ID имеет отдельные run results для каждого target/build.
   Дедупликация case IDs не объединяет результаты Windows/Mac/Linux и hosts.
   Capability gap или неготовый adapter — TESTABILITY_GAP/NOT_RUN, не PASS
   и не автоматическое N/A. Поддерживаемость targets подтверждается отдельно;
   декартово произведение всех продуктов и ОС не подразумевается.
6. Тонкие legacy entrypoints сохраняют совместимость. AST-переписывание
   Windows bodies для Mac — переходный механизм, не целевая архитектура.
   Новый сценарий сразу использует общий seam; миграция старого сохраняет
   canonical IDs, variants, негативные проверки, oracle и evidence criteria.

Критерий завершения переноса конкретного сценария: один источник исполняемой
логики и oracle, явные минимальные product variants при необходимости,
подключённые adapters всех применимых targets, проверка selection/collection
без потерь и повторов и реальные независимые результаты каждого target.
Контрактные тесты runner не подменяют native qualification или product PASS.

### Фактическое состояние на 04.12.2026

Адресно проверен локальный framework `f9eb350` (отдельный локальный commit,
remote `65bbd3c`; checkout не менялся). Graphify ensure CURRENT/PARTIAL,
7792 узла; graph_stats/query_graph и get_node `selectArchitectureNodes`
успешны, обрезанный query дополнен точным чтением источников.

- `src/config/test-architecture.ts` выбирает уже классифицированные nodes
  по платформе/host/layer; фильтрация не внедряет универсальный host adapter.
- `scripts/run-test-suite.ts` вызывает architecture runner, а
  `scripts/run-regression-plan.ts` — scheduler jobs. Планировщик команд сам
  не делает тела сценариев общими.
- `src/r7/macos/windows-candidate-source.ts` преобразует существующий source
  для Mac; это переиспользование, но ещё не общая runner/adapter-модель.
- В `src/scenarios/bar/bar-scenario.ts` есть общая модель действий, однако
  тип создания импортирован из `r7/slider/slider-diagram-driver` и задан
  slide-only режим. Product-neutral перенос требует проверки этих seams.
- `src/config/scenario-source.ts` разрешает реальные тела за compat imports;
  его mapping следует сохранять при миграции. Общие семейства и oracles уже
  существуют, новый параллельный framework не требуется.

Это ограниченный source-аудит, не полный перечень дублей. Все платформенные
прогоны и миграция исполняемых bodies в этом документном уточнении — NOT_RUN.
Следующая реализация развивается по пилотам раздела 5: выделить общий body
на существующем простом сценарии, подключить targets через adapters, затем
переносить остальной каталог волнами с сохранением покрытия. Минимальный seam
проектируется по реально нужным действиям, не как большой универсальный interface.

## 1. Задача и граница результата

Цель пользователя: **каждая уже разработанная продуктовая проверка Р7 должна воспроизводиться на каждой целевой платформе и в каждом применимом приложении с тем же проверяемым пользовательским результатом**. Перенос включает входные данные, значимые варианты, негативные проверки, независимые ожидания, сохранение/восстановление, роли и доказательства. Совпадение списка названий или количества тестов недостаточно.

Рабочее название: «Полный функциональный паритет автотестов». Переносим весь существующий Р7-набор; это не обещание полного покрытия ещё не исследованных функций продукта. Расширение алгоритмического покрытия всех диаграмм остаётся отдельной осью прежнего scaling roadmap.

Новый запрос расширяет прежнюю область Windows/R7 и снимает прежнюю остановку для работ, необходимых этому переносу. Правила безопасности процессов, секретов, установки пакетов и независимых платформенных вердиктов сохраняются. Этот документ задаёт исполнение задачи; старые промпты Windows-only не сужают новый scope.

## 2. Подготовленная основа

- [Предыдущий аудит полноты](platform-test-completeness-2026-10-29.md): реальные наборы и ограничения.
- [Исследование различий исходников и версий](platform-source-equivalence-2026-10-29.md): Graphify, exact source и границы идентичности payload.
- [Исходный реестр переноса](platform-parity-baseline-2026-10-29.json): **340 product cases, 3 framework prerequisites, 139 физических файлов, 81 CLI entry**, хэши и исходные aliases.
- [Mac handoff](platform-parity-mac-handoff.md): данные, порядок работы, seams, владение файлами и формат результата.

Реестр — planning baseline, а не уже работающий runner/manifest. Его сигналы imports/env получены лексически и не считаются семантической применимостью. Для всех новых target mappings пока NOT_ASSESSED; runtime NOT_RUN. Никакой UNKNOWN не превращён в N/A.

340 — стартовый набор product ID проекта r7-desktop при FW `d45d89c7`. Он не исчерпывает эффективные варианты: **все 81 CLI entry должны быть разобраны**, включая ordered flows, role/expiry sessions, повторное использование specs для 100percent/groupedBar, argv/grep и visual policy. Mac-конфигурации из `windows-candidate-configurations.ts` — существующий частичный mapping, не замена этому разбору. Дополнительные специализированные Р7 Mac cases сохраняются, дедуплицируются по behavior и расширяют общий manifest, если проверяют общее поведение.

## 3. Целевая матрица и ответственность

| ОС / среда | Приложения | Исполнитель |
|---|---|---|
| Windows | Р7 Презентации, Р7 Таблицы, PowerPoint, Excel | Windows-писатель, текущий исполнитель |
| macOS | Р7 Презентации, Р7 Таблицы, PowerPoint, Excel | Mac-писатель на своём ПК |
| Debian 12 | Р7 Презентации; discovery Р7 Таблиц | Windows-писатель |
| ALT 11/p11 | Р7 Презентации; discovery Р7 Таблиц | Windows-писатель |
| РЕД ОС 8.0.3 | Р7 Презентации; discovery Р7 Таблиц | Windows-писатель |

Пять платформ означают пять независимых verdict scopes, а не пять одинаковых процессов. В baseline предусмотрены 14 host profiles. Р7 Таблицы на Mac/Linux пока DISCOVERY_REQUIRED: это кандидаты целевой матрицы, не подтверждение готовности стендов или наличия каждого workflow. Их нельзя молча исключить; установить поддержку/доступность первым этапом. MS Office для Linux не входит: такого проверяемого решения здесь нет. ALT 11 не заменяет ALT 10.4, если последняя потребуется релизу.

Mac-писатель ведёт локальное окружение, установленные пакеты, native adapter, runtime и evidence Mac. Windows-писатель ведёт общие contracts/manifests/oracles, Windows и все три Linux, интеграцию результатов и итоговый parity gate. Mac не должен ждать завершения всех Windows волн: после публикации contract v1 он может независимо квалифицировать адаптер.

## 4. Инварианты переноса

1. Ни один исходный product case/variant не теряется. Удаление duplicate допустимо только с явным alias и доказательством сохранения assertions.
2. `scenarioId` устойчив к файлу, строке и Playwright project. Legacy ID/title/path сохраняются как aliases; generated Mac ID не становится каноном.
3. Единица покрытия: `scenarioId × effectiveVariant × targetProfile × payloadIdentity × criterion`. История попыток сохраняется, retries не стирают первый сбой.
4. Чистая core-проверка сохраняет свой primary layer. Общие headless assertions выполняются на фактическом целевом bundle; им не требуется превращение в полный native GUI. UI/E2E не понижается до component ради portability. Save/restart остаётся отдельным обязательством там, где он уже был.
5. Общие semantic oracles не зависят от продуктового formatter/parser. Native Excel reference, literal data, OOXML, инварианты и metamorphic relations квалифицируются отдельно.
6. Программная подготовка fixture помечена. Недопустимо записать готовый expected в модель вместо проверяемого действия и назвать это E2E.
7. FREE Р7 и DEMO Office не переименовываются механически: сопоставляются права/водяной знак/expiry. Product differences получают отдельный ожидаемый профиль, а не ослабленный assert.
8. Отсутствие adapter, ключей, fixture, baseline или runtime — GAP/NOT_RUN. Это не N/A. Неприменимость требует source/contract evidence, владельца и явного решения; спорное исключение согласуется с пользователем и остаётся в реестре.
9. Визуальные эталоны разделены по OS/engine/fonts/DPI. Semantic ожидания общие; новый screenshot текущей версии сам себя не утверждает как эталон.
10. Известный продуктовый дефект можно стабильно воспроизвести и автоматизировать; это доказывает перенос проверки, но не product PASS. Windows xfail не переносится на другую платформу.

## 5. Архитектура целевого решения

Расширять существующий framework, не строить второй. Основной стек TS/JS, OS helpers только для native действий. CLI и project GUI вызывают общий план. Graphify нужен исследователю, но не пользователю, запускающему тесты.

| Часть | Обязанность | Существующая основа |
|---|---|---|
| Manifest сценариев | behavior, variants, oracle, layer, criteria, aliases, applicability | architecture registry, source-derived catalogs, migration map |
| Target/build profile | OS/distro/arch, host, engine, role, build flags, payload/source evidence | payload verifiers, research-context, test options |
| Host adapter | launch/identity, own document, create/edit/open, Save/close/restart, process cleanup | owned-windows-host, R7Application, MacR7Application, Linux owned-session |
| Editor adapter | найти настоящий editor/controller, действия, read-back, readiness | SliderDiagramDriver, Mac subclass, actual MS integration helpers |
| Document adapter | собственные PPTX/XLSX, OLE/shape identity, disk snapshot, semantic reopen | presentation helpers, MS package readers, Mac evidence verifier |
| Input adapter | native typing/selection/clipboard/menu с owner/focus proof | Windows OS helpers, Mac native helpers, Linux AT-SPI |
| Scheduler/reporter | IDs/variants, leases, quarantine, all expected attempts, timings | regression-plan и architecture-runner |

Особенно важно выделить `EditorContext`: текущий SliderDiagramDriver многократно ищет редактор через Р7 iframe/selectors. Смена только R7Application на Office launcher не сделает его MS-совместимым. Общие алгоритмические проверки должны получать настоящий controller через adapter с подтверждением identity. Нативные действия остаются отдельными командами, а не глобальной подменой evaluate/DOM.

Предлагаемые новые пути FW уточняются при реализации: `src/scenarios/portable/`, `src/config/platform-parity.ts`, `configs/platform-targets.json`, `scripts/audit-platform-parity.ts`. Не создавать крупный универсальный interface заранее: минимальный contract выводится из первых двух сквозных pilot scenarios и расширяется по фактическим требованиям. Existing aliases/CLI сохранять совместимыми.

## 6. Этапы исполнения и критерии выхода

| Этап | Работа | Проверяемый выход | Владелец |
|---|---|---|---|
| 0 — baseline | Разобрать 340 cases, 3 prerequisites, 81 CLI; связать Mac extras; зафиксировать версии | Каждый case/variant имеет устойчивый ID, inputs/oracle/criteria и все target mappings; unmapped/необъяснённых пропусков 0 | Windows; Mac проверяет свой source/payload |
| 1 — идентичность решений | Таблица packages/bundles/host/engine/flags; Graphify по точным SHA; сравнение blobs, closure и fingerprints | Каждая ячейка SAME_SOURCE / BUILD_VARIANT / SOURCE_DIFFERENT / PAYLOAD_UNBOUND с доказательством; неизвестное не выдано за identical | Обе платформы независимо |
| 2 — contracts | Manifest v1, adapter capabilities, reports, Linux OS+distro axes | Negative controls: потерянный ID, variant, N/A без evidence, skip, неверный payload, stale receipt и cleanup FAIL блокируют полноту | Windows; Mac review contract |
| 3 — qualification | По каждому host: own launch, native action, save/write barrier, normal close, new PID, reopen и cleanup; success/body-error controls | Адаптер квалифицирован на реальном приложении; environment gaps видимы; TERM и Quit разделены | Каждый на своей ОС |
| 4 — pilots | Один native edit/save/restart case bar и один общий installed-bundle algorithm case на каждом target; затем XLSX link+refresh | Одинаковые scenario IDs/semantic assertions без изменения product state ради PASS; evidence отдельные | Windows/Linux и Mac параллельно |
| 5 — полный перенос | Последовательно все группы из раздела 7, включая варианты CLI | Для каждой волны exact set parity и реальный runtime; исходный Р7 не регрессирует | По владению |
| 6 — независимый полный прогон | Frozen manifest и payload на всех профилях; native jobs/receipts, без fail-fast потери хвоста | Каждая применимая ячейка реально attempted, missing/skip/gap 0 для технической готовности | По владению |
| 7 — сопровождение | Автоматический delta gate новых Р7 cases и новых source/payload | Новый Р7 scenario не теряется: mappings обязательны; изменения build/hash инвалидируют затронутые claims | Windows + Mac |

Этапы 0–1 начаты этим исследованием; они не объявлены завершёнными: отсутствует полная привязка Mac payload к source и полный разбор эффективных CLI variants. Этапы 2–7 — планируемая реализация. Не пересчитывать старые receipts как новый полный прогон.

## 7. Волны функционального переноса

В каждой волне сначала basis/Graphify → эквивалентность/различие → перенос → независимые controls → целевой runtime → отчёт. Сохранять существующие случаи отрицательных и граничных значений, состояния undo/redo, роль и restart criteria.

1. Lifecycle и документ: create/cancel/edit/discard, dirty/no-op, Save, restart, reopen, повторный Save, отсутствие лишних объектов. Полный каталог включает Gantt; Linux filter не уменьшает знаменатель.
2. Данные и история: числа/нулевые/отрицательные/пустые/ошибочные значения, формулы/локаль/даты, row/column structure, undo/redo, соседние данные.
3. Импорт и привязки: локальный XLSX, текущая/открытая книга, file/sheet/range selection, update/persistence, path changes, unavailable/cancel/remove, network paths где поддержаны.
4. CF/форматы/шрифты: все существующие batch inputs, priorities/stopIfTrue/scale/negative/reset, literal fg+bg, rendered colors, formatting и embedded fonts. Один batch раскладывается в учётные variants без потери assertions.
5. Отображение и геометрия: axes/grid/scale break, labels/layout/legend/external legend/datatable, fill/border/shadow/rounding, orientation и dense/boundary data; semantic и visual criteria отдельно.
6. Специальные функции и семейства: annotations/arrows/line segments, copy style с разными source/target, Gantt, table resize/alignment, conversion/migration/authentic corpus.
7. Лицензии и сбои: FREE/DEMO/ENTERPRISE, activate/deactivate/invalid/expiry, watermark и экспорт, crash/recovery, corrupted/unavailable sources, concurrent document isolation. SharedKeyLedger reservation до любой активации.

Это порядок внедрения, не разрешение опустить поздние волны. Запуски с ограничением `LIMIT`/grep не закрывают полный manifest.

## 8. Идентичность сборок: обязательная процедура

На каждом ПК и каждой Linux guest независимо записать: package ID/version/SHA, signed/original/diagnostic distinction, installed file manifest, core JS/CSS/vendor hashes, native service hash/arch, host version, engine version, OS/distro/arch, fonts/DPI/locale и license profile без секретов. Использовать существующие verifiers и read-only package extraction; ничего не переустанавливать только ради исследования.

Далее:

1. Версия/путь не доказывают source binding. Получить embedded commit/build manifest/sourcemap или подтверждённую поставку с точным SHA; при отсутствии оставить PAYLOAD_UNBOUND.
2. Для доступных точных source refs выполнить Git diff и dependency/entry closure через отдельный Graphify каждого репозитория, проверить изменённые файлы/flags и callers исходниками.
3. Сравнивать package целиком и логические bundles раздельно: `.deb`/`.rpm` контейнеры различаются, но вложенный plugin может совпасть. Равные hashes доказывают только равные байты соответствующих файлов.
4. Одинаковый source не гарантирует одинаковый build: `IS_R7`, `IS_LIB`, `OFFICE_JS`, корпоративный режим и лицензирование влияют на выполнение. Значения credentials/build secrets не собирать.
5. Если сборки продуктово различаются, адаптировать допустимый workflow, сохраняя проверяемый смысл; новый expected только с основанием. Отсутствующую функцию оставить gap/подтверждённым version difference. Нельзя исправлять product repos для прохождения теста.

## 9. Linux: конкретные обязательства текущего исполнителя

- Снять фактические versions/identity отдельно на Debian/ALT/РЕД ОС; зафиксировать WSL/Xvfb/private DBus ограничения и clean bootstrap.
- Закрыть prerequisites и startup/CDP РЕД ОС после проверки точных транзакций; отсутствие зависимостей не приравнивать к product defect. Установка, требующая отдельного разрешения, остаётся внешним действием, независимые этапы продолжаются.
- Квалифицировать full accessibility/native input и нормальное Quit; текущий TERM cleanup оставить отдельной диагностической гарантией.
- Добавить Linux adapter к общим сценариям, а не три копии сценариев по distro. Вердикт и evidence каждого дистрибутива отдельные.
- Устранить полноту type runner: Gantt видим в manifest; после restart semantic/Edit каждого объекта, а не только OLE count и последний editor.
- Установить возможности Р7 Таблиц: discovery, current workbook, xlsx identity, Save/restart и связь с presentation+opened-workbook scenarios.

## 10. Совместная работа и публикация

Общие contracts/manifests/oracles и Windows/Linux modules первоначально ведёт Windows-писатель. Mac первоначально меняет `src/r7/macos/`, `src/macos/`, `scripts/macos/`, Mac-specific product tests и свои evidence/docs. Shared fixtures/driver/architecture/codemap — согласованный файл-блок: сначала fetch и diff, затем малый commit; Mac присылает обычный Git commit/изменения через общий main, не копии конфигов. Любую необходимую правку вне своей зоны сохранить и интегрировать без перезаписи другого писателя.

Перед каждым блоком fetch/read remote status обоих проектов; перед push повторить fetch и безопасно учесть новый main. Ветки обоих writable repos — main, без новых worktrees. Credentials/auth/local config не переносить. Графы строить локально. В новом общем конфиге только переносимые пути и local overrides. Каждый проект генерирует свою карту; изменения зависимостей и границ модулей включают model/verification/maps в соответствующий commit.

Этот handoff не является сообщением в другой чат и не запускает Mac работу автоматически. Публикуются документы/commits, которые Mac-писатель читает из общего репозитория.

## 11. Критерий завершения

**PORTABILITY_READY**: 100% исходных Р7 product cases и эффективных variants сохранены; все применимые mappings имеют executable scenario, квалифицированные adapters/oracles/fixtures и действительный целевой runtime receipt. Unknown applicability, missing/skip/not-run/testability gap, неподтверждённый cleanup и неучтённый variant — 0. Подтверждённые N/A отдельны, с основанием и принятым отклонением; они не называются выполненными тестами.

**PRODUCT_VERDICT** рассчитывается независимо по каждому payload/host/platform: все обязательные criteria действительно PASS либо конкретный подтверждённый FAIL с evidence. Автоматизированный известный дефект может быть полностью переносимым тестом и одновременно блокировать приёмку продукта. Наличие только collection/unit PASS не закрывает PORTABILITY_READY.

Итоговый пользовательский отчёт содержит baseline/target versions, exact case-set differences, N/A/UNKNOWN, automation completeness, реальное execution completeness, product failures, cleanup и residual risks. В Bitrix — только после ревью и одобрения пользователя.
