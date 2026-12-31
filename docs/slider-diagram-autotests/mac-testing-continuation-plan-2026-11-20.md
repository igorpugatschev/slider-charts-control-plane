# Продолжение тестирования Slider Diagram на Mac — 20.11.2026

## Решение и границы

Установку не запускать: пользователь подтвердил, что исправление Mac-установщика
для релиза 12.0.2 ещё ожидается. Текущий статус доставки продукта — **BLOCKED**.
Новый номер версии, tag v12.0.3 в Windows source feed и успешные проверки
фреймворка не снимают этот блокер. Текущая установленная версия в этой задаче
не измерялась; наблюдения октября/ноября не выдаются за состояние Mac сегодня.

До исправленного пакета разрешённая следующая работа — подготовка сценариев,
проверка framework без GUI и статическое исследование явно полученных пакетов.
Плановые native/GUI-прогоны остаются NOT_RUN. Актуализация 20.11:
исторический baseline фреймворка `5e20dfb`; текущий FW `7c2f971` после двух реально
выполненных блоков — `0b2fa6e` (учёт BLOCKED и async CLI) и `7c2f971` (headless-проверки
дельты core, 17 PASS). Прежние NOT_RUN относятся к плановым native/GUI-проверкам,
которые по-прежнему не выполнялись.
Установку/переустановку выполняет пользователь вручную. Перед реальным прогоном
нужны его подтверждение установки и новое поручение на native/GUI-проверки.
Ручные регистрации manifest и диагностические обходы не принимаются как
релизная установка. Исторические функциональные результаты сохраняют свой scope.

## Исследованная дельта

Fetch origin выполнен повторно; новых расхождений с upstream не найдено.

| Зона | Текущая ревизия | Основание сравнения |
| --- | --- | --- |
| control-plane/main | 0c3875d | Обновления процесса 05–09.11 и текущий PROJECT_STATUS |
| charts-autotests/main | 5e20dfb (исторический baseline); текущий FW 7c2f971 | Изменения 05–16.11, новые qualification/research/phase gates; два выполненных блока: `0b2fa6e` (BLOCKED не становится PASS, CLI async) и `7c2f971` (headless 17 PASS) |
| core/build/v12 | 86643718 | Точный diff от прежнего локального 16f632f3: 6 commits |
| ms-office/dev-charts | a9e83e8 | Точный diff от прежнего локального 21ec720: 14 commits |

Актуализация 20.11.2026: `5e20dfb` в таблице — исторический baseline, текущий
FW — `7c2f971`. Реально выполнены два блока: `0b2fa6e` (учёт `BLOCKED`, async CLI)
и `7c2f971` (headless 17 PASS, source `86643718…`, `UNBOUND`). Прежние `NOT_RUN`
относятся к плановым native/GUI-проверкам, которые остаются `NOT_RUN`.

В control-plane сохранены прежние дополнения PROJECT_STATUS и два отчёта
установщика от 06.11. Отчёты прочитаны, не переписаны и доставляются вместе
с этим статусом.

### Управляющий проект

- Graphify заменил SocratiCode как обязательный source-маршрут; на этом Mac
  проверены четыре отдельных графа, выполнены реальные MCP-запросы и чтение
  exact diff. Графы CURRENT, extraction PARTIAL; усечённые запросы дают только
  выбранные связи, не полный impact-аудит. IPC/host lifecycle остаются runtime.
- Окружение EU7 принято пользователем 09.11 после исправлений временных путей
  и LF/CRLF. Последний сохранённый контрольный результат управляющего слоя:
  481 PASS / 4 SKIP / 0 FAIL, bootstrap READY. Сегодня suite не повторялась.
  В отчёте EU7 есть первоначальный NOT_ACCEPTED: читать поздний результат,
  а не переносить первый заголовок в новый вердикт.
- Bitrix читается общим CLI, с сохранением gaps; получение новых требований
  не зависит от наличия авторизованного встроенного браузера. Публикация
  требует отдельного пользовательского ревью/одобрения.
- Телеметрия учитывает event.id реального V2-клиента; план v1.2 расширяет
  наблюдаемость внешних сервисов. Это инструментальные изменения; включение
  новых сборщиков и live-клиента не входит в подготовку продуктового регресса.

### Фреймворк

- Mac producer `scripts/qualify-r7-macos-host.ts`: раздельные Р-7 Презентации
  и Таблицы, success/body-error, собственный PID/executable/start/document,
  штатный quit и независимое отсутствие процесса/listener. Требуется opt-in
  `--allow-native`. Он не доказывает Save, reopen или работоспособность Office.
- QualificationReceiptV1 требует фактических evidence и payload binding.
  `UNBOUND` не становится квалификацией даже при legacy PASS.
- Канонизация tmp-корней через realpath исправляет Mac fixtures без ослабления
  symlink/path guards; Windows-only updater controls теперь пропускаются на Mac.
  Новый baseline всего framework нужно измерить заново, старые числа не суммировать.
- `agent-desktop` — опциональный Mac research helper для AX-наблюдений, не
  обязательная зависимость CI. Не доказывает canvas/данные/сохранение. Наличие
  пакета не означает native qualification. Установка helper и Accessibility
  автоматически не выполняются.
- Read-only reverse-engineering CLI исследует JS/payload и строит обязанности
  oracle. .NET adapter требует явно заданный JSON-compatible tool; Windows
  executable и интерфейс адаптера нельзя считать готовыми для Mac без проверки.
- Новый phase gate разделяет context/product/regression/publication; RUN
  разрешает фазу, но не запускает её и не является product PASS.

### Продукт и применимость Mac

| Изменение | Подтверждённый source | План Mac-проверки |
| --- | --- | --- |
| Наследование общего стиля меток вертикальной линии | core `chartJSChartControllerBase.ts`: добавлен update('verticalLine') | Общий редактор: смена общего стиля, явный override, reset, save/reopen |
| Цвет оси категорий в меню | core `customAnnotationsMenus.ts`: default из annotationsService.getDefaults('line') | Тема/цвет/прозрачность: меню и rendering согласованы; explicit color и reset. В source есть 3 unit controls |
| Worker загружается позже окна связей Excel | core RPCClient/RPCServer: rpc.ready, повтор pending getAll с тем же ID | После разрешённого запуска Office: холодный/тёплый старт, задержанный worker, повторное окно, разные книги; записи не повторяются. В source есть async unit controls |
| Copy Style, account UI thread, shared WebView2 environment, duplicate subscriptions | C#/VSTO/WinForms/WebView2 в ms-office | Windows-specific реализация. Mac получает независимые пользовательские сценарии копирования стиля/аккаунта/окон; эти commits не доказывают исправление Mac |

В просмотренной дельте ms-office нет изменений Mac preinstall/postinstall/helper.
Это Windows source feed, а не полный исходник Mac-пакета: отсутствие diff не
доказывает отсутствие работы разработчика в другом репозитории. Связь любого
нового Mac payload с этими commits пока UNKNOWN.

Windows research 16.11 (`charts-autotests/docs/reverse-engineering-research.md`)
нашёл в EXE/DEB/RPM 12.0.2 отсутствие scaleFactor и DIV guard для задачи29056.
Это предупреждение о составе тех конкретных пакетов, не проверка Mac PKG.
29196: HTTP49254/WS49255 найдены в Р-7 loader других платформ; Mac transport,
bind и удаление CA не доказаны. MS Office HTTPS проверять отдельно.29114 о
Linux group ownership — Linux scope, прямой Mac ретест ей не приписывать.

## Подтверждённые проблемы подготовки — P0 до приёмки

1. `src/qa/task-phases.ts:summarizePlatforms` не учитывает BLOCKED при вычислении
   итогового статуса. Чистый вызов на Mac с PASS Р-7 и BLOCKED Excel вернул PASS.
   Существующие unit контролируют NOT_RUN/FAIL, но не смешанный BLOCKED.
   Добавить отрицательные controls (PASS+BLOCKED, только BLOCKED, смешанные
   платформы), затем исправить учёт обязательных блокированных строк. До фикса
   не использовать этот агрегат как окончательный релизный gate.
2. `scripts/qa/task-phase.ts` использует readFileSync; его CLI unit использует
   spawnSync и синхронные fixtures. Это остаток блокирующих операций в новой
   цепочке. Перевести на fs/promises/runSubprocess и async/await, добавить scope
   в существующие async guards; сохранить CLI ID/exit codes и negative controls.

Это findings анализа, не выполненные исправления. Payload/provenance/cleanup
проверки нельзя ослаблять ради зелёного результата.

## Последовательность продолжения

### 1. Сейчас: подготовка без установки и GUI

- Закрепить denominator: stable case ID × платформа × host × payload и oracle;
  отдельно framework, package/static, headless editor, native lifecycle/product.
  Восстановить полный реестр, не подменять его прежним счётчиком «308».
- Выполнить два P0 framework-исправления выше с red→green controls, затем
  targeted unit, typecheck, lint/async guards. Один раз измерить полный unit
  baseline Mac; публиковать результаты по мере окончания независимых групп.
- Подготовить headless проверки цвета оси/вертикальной линии и RPC readiness,
  переиспользовав независимые ожидания существующих тестов; продуктовые
  исходники не изменять. Результаты headless не закрывают native integration.
- При получении кандидата12.0.2: без исполнения проверить SHA/version/подписи,
  install scripts, helper identity, server и plugin payload. Проверить нужные
  фиксы29056 именно в Mac-пакете. Не ставить инструменты и не запускать payload.
- Собрать installer checklist и безопасную диагностику переходов службы,
  permissions, cancellation/rollback. Все новые сценарии TypeScript async;
  Python только технические helpers. Общие installer/GUI/restart сериализованы.

### 2. Когда разработчик передаст исправленный пакет: ручная установка

Пользователь устанавливает10.1 и затем кандидат12.0.2 поверх неё. Зафиксировать
результат каждого host до обновления: исторически10.1 имела неработающий Excel,
поэтому исправность baseline нельзя предполагать. До попытки — own PID/image,
plist paths/labels, разрешения, версии hosts и точные SHA обоих пакетов.

Обязательные независимые installer checkpoints:

1. **TCC/Office registration:** доступ сохраняется после Check Access и после
   замены helper; PowerPoint и Excel проверяются отдельно. Нельзя считать
   подпись всего PKG доказательством корректной identity самого helper.
2. **LaunchAgent switch:** старый системный/user Label действительно исчез
   до bootstrap новой регистрации, собственный прежний процесс завершился,
   новый PID/image/hash соответствует новому payload. Ошибка06.11: конфликт
   одинакового Label, фаза switch-shared-server, Installer112; гипотеза гонки
   bootout/bootstrap ещё не полностью доказана.
3. **Readiness и rollback:** listener и протокол соответствуют компоненту,
   manifest актуален; отмена/отказ не оставляют частичного обновления. Проверить
   не только живой процесс, но фактические прежние файлы и регистрацию.
4. **Дополнительные lifecycle-варианты:** повтор/clean install, работающая и
   остановленная служба, поддерживаемые варианты plist, отказ/отзыв доступа —
   отдельные ручные попытки по согласованной матрице с сохранением логов.

Кейс `MAC-MS-UPGRADE-001` обязательный: при FAIL/BLOCKED/NOT_RUN передача
пользователю запрещена. Исправления запуска сервера не закрывают TCC и наоборот.
Запись видео/снимков организовать до ручной попытки, записывать только нужные
окна; предыдущий архив27.10 содержит снимки, но не видео.

### 3. После подтверждённой установки: квалификация и targeted Mac-регресс

- Связать installed payload с пакетом/source либо оставить UNBOUND и явно
  ограничить вывод. Проверить runtime, документ, PID/focus, locks и cleanup.
- Раздельно квалифицировать Р-7 Презентации/Таблицы; qualification success и
  body-error. Для Office сначала установить реальную применимость Mac adapter;
  Windows adapter или AX inventory её не заменяет. Неподдержанный путь —
  TESTABILITY_GAP с ручным пользовательским evidence, не автоматический PASS.
- Общий core: axis color/transparency/reset, verticalLine style/override/reset,
  Copy Style с сохранностью данных; positive/negative/boundary/эквивалентности.
- Excel: холодный и тёплый запуск, Account, создание, окно связей/worker,
  несколько книг и изоляция ID, импорт XLSX, число/формула/локаль с клавиатуры,
  edit/save/disk read-back/закрытие/новый PID/reopen.
- PowerPoint: Account, создание, edit/Copy Style (обычный/группированный объект),
  отсутствие двойных действий после повторного открытия редактора; save/disk
  read-back/новый PID/reopen. Не считать проверку Account созданием диаграммы.
- Р-7: прежние formula-display, conversion53/save, refresh-links/save и ввод;
  полный корпус при подтверждённых ресурсах, иначе отдельный меньший scope.
  Проверить фактический Mac transport после изменения HTTP/WS, связь документа,
  отказ сервера и очистку legacy trust только если это контракт кандидата.

### 4. Полный прогон и вердикт

После targeted — полный применимый release denominator четырёх Mac hosts.
Найденный дефект не отменяет независимые оставшиеся проверки; конфликтующий
GUI lane после неподтверждённой уборки останавливается. Headless группы —
параллельно с изолированными workspace/evidence, native jobs только после
квалификации и с lease общих ресурсов. Сохранять case outcomes и SHA256 по ходу.

Отдельные итоги: Installer/lifecycle, Р-7 Презентации, Р-7 Таблицы, Excel,
PowerPoint. Windows/Linux evidence — только контекст. SKIP/XFAIL/NOT_RUN,
непроверенный source binding и TESTABILITY_GAP перечисляются явно.
Краткий отчёт пользователю → ревью → публикация в основной карточке28554
только после одобрения; при дефектах отдельные bug/test отчёты.

## Фактическая проверка этого анализа

- Четыре origin fetched, HEAD/upstream без расхождений.
- Graphify ensure четырёх проектов: CURRENT/PARTIAL; MCP graph_stats и по одному
  query_graph каждого проекта успешны. Точные sources/tests/diffs просмотрены.
- Один чистый probe агрегатора: PASS+BLOCKED → ошибочный PASS.
- На момент исходного анализа никаких suite/unit/headless/native/GUI/installation запусков не выполнялось; это утверждение относится только к тому анализу, а не к последующим блокам `0b2fa6e`/`7c2f971`, где headless-проверки были реально выполнены (17 PASS);
  работоспособность текущего продукта и новых исправлений не аттестована.
- Context receipts/fingerprints и probe: ignored
  `.reports/mac-testing-plan-20261120/`. Карты не перегенерированы: изменяется
  только датированный план внутри существующего docs-модуля, не маршруты кода.

## Опорные файлы

- [Обязательный installer gate](release-install-upgrade-gate.md).
- Локальные отчёты06.11: `macos-installer-failure-bug-report-2026-11-06.md`,
  `macos-installer-failure-testing-report-2026-11-06.md` (доставляются вместе с этим планом).
- Framework: `src/qa/task-phases.ts`, `scripts/qa/task-phase.ts`,
  `tests/unit/qa-task-phase.spec.ts`, `docs/qualification-receipt-v1.md`,
  `docs/reverse-engineering-research.md`, `src/research/agent-desktop/README.md`.
- Core: `src/controllers/chart/base/chartJSChartControllerBase.ts`,
  `src/menus/customAnnotationsMenus.ts` и его тесты,
  `src/ms-office-specific/rpcClient.ts`, `rpcServer.ts`, `rpcClient.test.ts`.
- MS Windows feed: `PowerPointAddIn4.ChartEditor/MainForm.cs`,
  `ChartEditorControllerFabric.cs`, `Service/WebView2EnvironmentProvider.cs`,
  `Slider.OfficeBridge.Tests/PowerPointCopyStyleComTests.cs`.
