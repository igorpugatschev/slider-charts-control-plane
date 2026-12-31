# Проверка минимального исправления на Mac —15.10.2026

Актуальное продолжение: [Save/restart Mac-вердикт](../ms-office-macos-save-restart-verdict-2026-10-15.md).
Он дополняет исторический снимок ниже. Пользователь уточнил, что первое
соединение было длительным; расследование его причины исключено из нового этапа.

## Итог

**Работоспособность локального кандидата подтверждена в ограниченном объёме:**
установка завершилась, исправленная копия сервера работает и повторно запускается,
после перезапуска/ручного добавления надстройки пользователь создал диаграммы
в Excel и PowerPoint. Вкладки/команды обоих hosts проверены отдельно; PowerPoint
сохранил диаграмму в PPTX и показал её после закрытия/повторного открытия документа.

Это **не принятие релизной подписи или полного предрелиза**: пакет unsigned,
server ad-hoc diagnostic; первый запуск Excel был с ошибкой, её текст неизвестен.
Автоматическое появление/активация надстройки без ручного добавления не доказаны.
Без временного явно выданного доступа Installer регистрация всё ещё запрещена.

## Что именно изменено

- Оригинальный pkg сохранён в Downloads и отдельной локальной копии. SHA256
  `6aa239983f670c153a218c6408d57a8ac7c76abcfbd4fbb0517c61e679992811` не изменился.
  Исходный установленный binary также совпал с прежним SHA0f00d5a4….
- [Сборщик](build-experimental-package.py) сам распаковывает pkg после проверки
  exactSHA; нельзя подать иной expanded payload и выдать его за исходный.
- Кандидат10.1.0.1 поставлен отдельно в `/Applications/SliderDiagram-MacFix-PoC`,
  LaunchAgent `ru.slider-ai.diagrams.macfix-poc`. Старый payload и его plist
  не заменены. Старый диагностический job временно выгружен, копии manifest
  сохранены установщиком в root-only state для отката.
- [Preinstall](poc-preinstall.zsh) проверяет создание/запись/удаление временного
  файла в обоих Office WEF **до** остановки сервиса; затем делает backup.
- [Postinstall](poc-postinstall.zsh): проверки подписи/плистов, stage manifest,
  проверки неизменности originals, отдельный agent, собственный listener/TLS
  readiness; EXIT trap вызывает [rollback](poc-rollback.zsh) при отказе.
  Широкая очистка Office caches и изменение CA trust исключены.
- Server подписан локально с Hardened Runtime и
  [двумя entitlements](candidate-server.entitlements.plist): allow-jit,
  allow-unsigned-executable-memory. Это контролируемый diagnostic вариант.
- [Manifest patch](manifest-minimal.patch): удалить пустой AppDomains;
  DefaultSettings controls.html→commands.html. index.html не использован:
  это dialog editor с параметрами/RPC, а не command bootstrap.

## Фактические проверки

| Проверка | Результат и граница |
|---|---|
|8 pure tests генератора/guards + zshsyntax |PASS; не заменяют actual fault injection|
|Официальный Microsoft office-addin-manifest3.0.1 |VALID; XMLsha4cd2c1dd… совпал с установленной|
|Preflight безFDA |EPERM PowerPoint; state не создан, прежний PID26005/listener49252 сохранился — PASS отрицательного контроля|
|Штатная установка через Installer после согласованного временного доступа |PASS17:59:31 Барнаул; package receipt10.1.0.1|
|Первый установленный server |PID78654 из candidate prefix, HTTPScommands normalTLS PASS|
|Повторный kickstart после завершения установки |Новый PID79233; `/api/health`→Ok, без прежнего V8 SIGTRAP|
|Manifest URL probe |11/11 AVAILABLE; gate намеренно BLOCKED только по DIAGNOSTIC_SERVICE|
|Временный доступ после установки |Запись Installer отсутствует в UI «Доступ к диску»; дополнительные приложения не включались|
|Excel create |Пользователь перезапустил Excel и вручную добавил add-in; повторное создание PASS по его сообщению. Вкладка и команды подтверждены агентом|
|PowerPoint create |PASS по сообщению пользователя после ручного добавления; команды подтверждены агентом|
|PowerPoint native Save→disk→document reopen |PASS наличия/изображения диаграммы: собственный PPTX3798201bytes,1image; PNG извлечён и визуально проверен, в повторно открытом документе диаграмма видна|
|Excel Save/reopen и editable model после reopen |NOT_TESTED; вызов Edit приводит к UI capture0×0, результат диалога не доказан|
|Полный новый процесс Office с edit/read-back |NOT_TESTED; PowerPoint reopen был в том же процессе|
|Actual rollback после искусственного отказа postinstall |NOT_RUN; только pure guards и отрицательный preflight|

PPTX SHA256 `407385fda0cdb911b622d82e022c5bd0b540ba0d206737a1763bf1053e7567d4`.
Имя shape `SLIDERAIWATERFALLCHART!4` сохранено; оно **не квалифицировано как
тип модели**. Shared Windows/R7 inspector вернул0SliderShapes: этот Mac storage
формат им не распознан. Запрос диагностической гипотезы GET/api/storage/4 дал404;
нельзя считать суффикс имени storage ID или объявлять потерю данных.
Полная модель/редактируемость этим read-back не подтверждаются.

## Оставшиеся риски и реальные ограничения

Первый Excel запуск завершился ошибкой; пользователь не помнит текст.
После перезапуска и ручного добавления создание удалось. В фильтрованном
server log есть ошибки Office SDK, включая
`OSF.DDA.RichApi.richApiMessageManager.register`; временная связь именно с первой
ошибкой пользователя UNKNOWN. Они требуют отдельного controlled first-run
повтора, а не автоматического объявления исправленными или новым release bug.

Кнопки Home→Add-ins первоначально не открывали список через доступный агенту UI.
Успешное ручное добавление пользователя преодолело этот этап; оно не является
доказательством автоматической регистрации/активации. Connected experiences
preferences прочитаны точечно: обе1; CEFRuntimeLoggingFile отсутствовал.
Никаких privacy/logging preferences не менялось, Office caches не удалялись.
Посторонние thinkcell диалоги отменены; лицензии/доступы thinkcell не изменялись.
Секретные поля этих диалогов не копировались в evidence.

PoC рассчитан на исследованный существующий профиль/WEF/service. Проверки leaf
symlink/foreign changes не заменяют production защиту от подмены ancestor dirs
и loaded job arguments. Нельзя отдавать этот изолированный harness клиентам как
готовый универсальный installer. Релизная сборка требует Developer ID/notarization
и повторного теста именно vendor-signed pkg.

## Где доказательства и конкретные правки

- [Developer changes](developer-changes.md), manifest patch, entitlements и
  исполняемые скрипты рядом с этим файлом публикуются в Git.
- `.reports/experiment-20261015/` здесь же: original.pkg, candidate.pkg,
  build/installed receipts, отфильтрованный install.log, официальный validator,
  URL probe, entitlements readback, пользовательский PPTX/PNG, status.json.
- `evidence-manifest.json` внутри локального каталога связывает SHA256/размеры.
  Binary/evidence ignored; для передачи копировать каталог целиком.
  Полный server log с потенциальными storage/credential данными не переносился;
  `office-errors-filtered.json` содержит только поля ошибок/stack/appInfo.
- Рабочие сборочные файлы также остаются в `/private/tmp/slider-ms-mac-fix-20261015/`.

## Следующий обязательный developer gate

Портировать минимальные изменения в vendor pipeline, исправить version preserve,
проверить rollback и отсутствие широкого FDA как отдельное требование UX.
Передать новый signed/notarized pkg. На этом Mac повторить cold first run,
PowerPoint/Excel activation, Save→новыйPID→Edit→точные данные; только затем полный
Office предрелиз. Р-7 прогон по прежнему остановлен и не возобновлялся.

`context_gate_v1`: FW6950546, CP832c91a на начало работы; MCP health OK,
FWgreen3985chunks/watcheractive/graph426-1030; indexedSHA UNKNOWN.
Concept search нашёл verify-ms-package/probe-ms-service, context RESULT_MISSING;
graph для Python helper NO_SYMBOL/RESULT_MISSING. Новый product source не менялся:
исследован exact original package, source binding UNKNOWN; symbols/flow/impact
product NOT_APPLICABLE, фактический installer/server — DYNAMIC_RUNTIME.
