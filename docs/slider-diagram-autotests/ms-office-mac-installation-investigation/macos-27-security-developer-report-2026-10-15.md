# Slider Diagram MS Office: защита macOS 27 и рекомендации разработчикам

Дата: 15 октября 2026. Задача поставки: 28554. Проверено на одном Mac.

## Вывод для разработчиков

Первоначальный отказ установки соответствует документированному изменению
macOS 27: доступ к контейнерам приложений другого developer team запрещается
по умолчанию без прежнего диалога. Тот же pkg установился после временного
разрешения системному Installer. Это несовместимость текущего сценария
установки с политикой доступа, а не доказательство повреждения локальной ОС.

Независимый сбой сервера связан с разрешениями исполняемой памяти: исходный
x86_64 binary с Hardened Runtime и без entitlements падает в V8; одинаково
подписанные диагностические копии запускаются только при добавлении
`allow-unsigned-executable-memory` к `allow-jit`. Изменение именно macOS 27,
которое впервые ввело бы такое требование для этого runtime, НЕ установлено.
Нельзя объединять два сбоя в один «новый запрет JIT в macOS 27».

Релизный пакет на этой конфигурации не принят: установка выполнена с временным
доступом, исходный сервер FAIL, Office E2E BLOCKED_ADDIN_STARTUP.

## Идентичность окружения и поставки

| Объект | Проверенная идентичность |
| --- | --- |
| ОС | `sw_vers`: macOS 27.2, build `26B5101f`; arm64 |
| Канал ОС | Apple связывает build с 27.2 beta 3; это не проверка на стабильной предыдущей macOS |
| Office | PowerPoint и Excel 16.114 |
| Пакет | `SliderDiagram_signed.pkg`, receipt `ru.slider-ai.diagram.ms-office`, 10.1.0 |
| SHA256 pkg | `6aa239983f670c153a218c6408d57a8ac7c76abcfbd4fbb0517c61e679992811` |
| Подпись pkg | Developer ID Installer, team `K8J6QB4M42`; notarization trusted при проверке вне sandbox |
| Сервер | `/Applications/SliderDiagram/slider-diagram-macos`, x86_64, Hardened Runtime, entitlements отсутствуют |
| SHA256 сервера | `0f00d5a44edcc1fd93410044e52f0fd6eb87108a642e90fb5c9f8f2a4566ffac` |
| Ресурсы | 204/204 публичных файлов совпадают с pkg; private key исключён до чтения |
| Payload → source commit | UNKNOWN; исходники Mac packaging не привязаны к поставке |

Канал сборки подтверждается [каталогом Apple, запись 27.2 beta 3 / 26B5101f](https://developer.apple.com/news/releases/?id=09142026e)
и [release notes 27.2](https://developer.apple.com/documentation/macos-release-notes/macos-27_2-release-notes).
По сообщению пользователя до перехода на 27 надстройки устанавливались успешно.
Это полезный исторический контроль, но идентичность прежнего пакета и старой
версии ОС не зафиксирована; воспроизведение на них ещё не выполнено.

## 1. Что изменилось в защите файлов

[Apple: macOS 27 Release Notes](https://developer.apple.com/documentation/macos-release-notes/macos-27-release-notes?changes=l_2):

- **161835690:** обращение к app data/app group containers чужого developer team
  больше не вызывает автоматического запроса; по умолчанию доступ отклоняется,
  управление перенесено в Privacy & Security.
- **184660124:** известная проблема выдачи точечного доступа процессам без
  bundle ID; Apple описывает временный Full Disk Access как workaround.
- **178668601:** дополнительная защита XProtect может ограничивать чужие данные.
  Её участие именно в нашем отказе не доказано.
- **90775556:** прямой доступ приложений к TCC database больше не поддерживается.
  Исправлять установку редактированием базы разрешений нельзя.

Защита чужих контейнеров существовала раньше: [документация Apple для macOS 14+](https://developer.apple.com/documentation/security/accessing-files-from-the-macos-app-sandbox)
описывает прежний запрос согласия. Следовательно, существенная дельта здесь —
переход от запроса к default deny, а не впервые появившиеся POSIX-права.

### Фактический отказ и контроль

Время ниже — 15.10.2026, Барнаул (UTC+7).

| Время / действие | Наблюдение |
| --- | --- |
| 12:06:05, штатный Installer | Administrator authorization granted, установка от root |
| 12:06:10, postinstall | chown/chmod каталога `Documents/wef` и запись временного `INS@…` отклонены: `Operation not permitted` |
| Завершение попытки | `PKInstallErrorDomain Code112`, `NSFilePath=./postinstall`; receipt отсутствовал |
| TCC correlation | `/usr/bin/install` отнесён к `com.apple.installer`, service `kTCCServiceSystemPolicyAppDataDetailed` |
| Повтор того же pkg с временным FDA только Installer | Установка завершена 12:20:58, receipt 10.1.0 появился |
| После выхода Installer | `Cleared permissions on Installer.app`, запись FDA исчезла; SIP включён |

Целевые пути: `~/Library/Containers/com.microsoft.Powerpoint/Data/Documents/wef`
и аналогичный `com.microsoft.Excel`. Это документированные Microsoft
[пути sideload manifest](https://learn.microsoft.com/en-us/office/dev/add-ins/testing/sideload-an-office-add-in-on-mac),
но наличие такого пути не даёт стороннему pkg разрешение его изменять.

Контролируемое изменение разрешения устранило отказ записи. Прямой deny-record
sandboxd не найден; частное решение TCC и конкретное XProtect rule не извлечены.
Соответствие новой политике Apple подтверждено, полный разбор реализации
системного механизма остаётся за Apple. Из одного EPERM нельзя вывести TCC;
вывод основан на совокупности пути, attribution и успешного повторного контроля.

### Исправление установщика

1. Разделить установку общего service/payload и регистрацию manifest для
   конкретного пользователя. До остановки действующего сервиса проверить
   доступ из того же ответственного процесса, который выполнит запись.
   Проверка только `test -w`/POSIX не гарантирует разрешение macOS; нужен
   контролируемый create/write/remove временного файла в целевой папке.
2. При отказе показать имя компонента, целевой Office host и понятную инструкцию
   по Privacy & Security. Отсутствие разрешения должно быть отдельным результатом,
   а не общим сообщением «ошибка установки» после частичного обновления.
3. Для пользовательской регистрации рассмотреть подписанное `.app` с устойчивым
   bundle ID и явной интерактивной настройкой доступа. Это проектный вариант,
   требующий PoC на macOS 27: bundle ID сам по себе доступ не предоставляет,
   а разрешение helper не означает разрешение дочернему install/PackageKit.
   Присоединить Slider к Microsoft App Group собственным entitlement нельзя.
4. Временный FDA только системному Installer допустим как явно согласованный
   workaround с удалением после установки; не делать его незаметным или
   постоянным требованием. Для production рассмотреть поддерживаемое Microsoft
   централизованное развёртывание manifest; пригодность к этому продукту проверить.
5. Исправить транзакционность `postinstall`: сейчас `set -e`, bootout на строке49,
   запись manifest60–61, bootstrap70–72. Отказ между ними оставляет агент
   выгруженным. Подготовить/stage и проверить новые файлы до переключения,
   сохранять прежние plist/manifest, атомарно заменять где возможно, выполнять
   rollback при ошибке. Восстанавливать прежнее состояние сервиса, не запускать
   безусловно уже неисправный binary и не маскировать ошибку через `|| true`.
6. Не очищать широкие Office caches до успешной регистрации; не менять ownership
   чужих контейнеров рекурсивно. Проверять активного пользователя отдельно от
   root установщика; тестировать отсутствие Office/профиля, upgrade и повтор.

Строки относятся к `Scripts/postinstall` внутри исследованного pkg, а не к
неподтверждённому source checkout.

## 2. Сервер: разрешения памяти, а не ошибка копирования

Исходный сервер падает с `EXC_BREAKPOINT/SIGTRAP`, верхний значимый frame
`v8::base::OS::SetPermissions`; assertion `Check failed: 12 == (*__error())`.
Число12 — ожидаемое значение в проверке, а не измеренный фактический errno.
Crash от12:03 предшествует установке12:06: installer не является причиной
этого crash, хотя его обработка ошибки оставила LaunchAgent выгруженным.

Для всех вариантов ниже одинаковы Mac, исходный binary, ресурсы, аргументы,
ad-hoc signing и identifier `ru.slider-ai.diagram.diagnostic-control`.

| Entitlements при сохранённом Hardened Runtime | Результат |
| --- | --- |
| Нет | SIGTRAP, process exit −5 |
| Только `com.apple.security.cs.allow-jit` | SIGTRAP, process exit −5 |
| `allow-jit` + `com.apple.security.cs.allow-unsigned-executable-memory` | Собственный listener, HTTPS commands.html 200 с проверкой TLS |

Контроль не равен проверке Developer ID signed релиза. Вариант только с
unsigned-executable-memory не выполнялся: минимальность пары не установлена.
`NODE_OPTIONS=--jitless` не помог, но его применение упакованным runtime не
подтверждено; это не доказательство сбоя при действительно выключенном JIT.

[Apple: allow-jit](https://developer.apple.com/documentation/bundleresources/entitlements/com.apple.security.cs.allow-jit)
покрывает выделение через `MAP_JIT`.
[Apple: unsigned executable memory](https://developer.apple.com/documentation/bundleresources/entitlements/com.apple.security.cs.allow-unsigned-executable-memory)
разрешает более широкий способ работы с памятью и требует оценки риска.
Различие этих механизмов существовало задолго до 27, что видно, например, в
[изменении Chromium 2019 года](https://chromium.googlesource.com/chromium/src/+/c04904fcd300a13f630d905b5a3a0376a25d7a94).
Это историческое подтверждение, не доказательство конкретного allocator Slider.

**Подтверждено:** текущая signing/runtime конфигурация не работает на этой ОС;
добавление разрешения памяти меняет исход контроля. **Не подтверждено:** новая
JIT-policy именно27, конкретный отказавший syscall/errno, дефект Rosetta,
универсальность для всех Mac или работоспособность этого же binary на26.

### Исправление сервера

1. Кандидат быстрого исправления для текущего x86_64 runtime — подписать
   исполняемый сервер Developer ID Application с Hardened Runtime и проверенной
   парой entitlements. Entitlements включить в build/signing pipeline до
   notarization, затем собрать и notarize новый pkg. Не переподписывать файлы
   на машине пользователя и не заменять релиз ad-hoc копией.
2. Более узкий целевой вариант — обновить поддерживаемый Node/V8/packager,
   проверить allocator `MAP_JIT`, собрать arm64 и x86_64 варианты. На arm64
   проверить возможность оставить только allow-jit. Это требует реального
   теста; native сборка сама по себе исправления не гарантирует.
3. При диагностике allocator сохранять syscall, protection flags, адрес/размер
   и фактический errno непосредственно после отказа; включить dSYM/build ID,
   версии Node/V8/packager и payload→source SHA в выпуск. Не добавлять
   disable-executable-page-protection/disable-library-validation без отдельной
   доказанной необходимости.
4. Smoke в CI должен исполнять именно подписанный и notarized payload из pkg:
   codesign verify + entitlements readback, запуск от обычного пользователя,
   HTTPS/TLS, websocket, перезапуск LaunchAgent и запуск после перезагрузки.

## 3. Независимые ошибки содержимого пакета

Microsoft validator `office-addin-manifest@3.0.1`: пустой `AppDomains`, FAIL.
Объявленный `controls.html` отсутствует в pkg, фактический HTTPS404; из12 URL
11 доступны. Исправить XML по [схеме AppDomains](https://learn.microsoft.com/en-us/javascript/api/manifest/appdomains)
и согласовать fallback URLs с ресурсами поставки. Эти дефекты не вызваны
macOS27. Их причинная связь с disabled UI в обоих Office hosts ещё не доказана
ретестом исправленного manifest; не закрывать ими расследование UI автоматически.

## 4. Критерии ретеста и остаточные вопросы

Все строки ниже — план, не исполненные проверки нового релиза.

| Проверка | Ожидаемый результат |
| --- | --- |
| Тот же исходный pkg на macOS26 и стабильной27; отдельно27.2 beta | Сопоставимые Office/архитектура/права, хеш pkg; установить границу регрессии |
| Новый pkg: чистая установка, upgrade, повтор, обычный пользователь | Явный access flow, manifest в обоих hosts, receipt и рабочий service |
| Отказ в доступе / отзыв доступа | Понятное сообщение, сохранены прежние файлы и состояние service |
| Ошибка копирования после подготовки | Отработал rollback, нет частично зарегистрированного обновления |
| Новый подписанный server: arm64 и x86_64 на Apple Silicon; Intel если поддерживается | Нет V8 crash, HTTPS/TLS и websocket, повторный запуск/перезагрузка |
| Новый manifest | Microsoft validator PASS, все объявленные URL доступны |
| Excel и PowerPoint | Надстройка активна, create → save → quit → reopen сохраняет диаграмму |

Отдельно сравнить чистую27 и обновлённую с26, разрешение отсутствует/выдано/отозвано.
Не отключать SIP/Gatekeeper/TCC для получения PASS. Полные предрелизные проверки
продолжать после этих gates; диагностический service не даёт релизного PASS.

## Приложение: доказательства и границы исследования

Исходные локальные receipts находятся в соседнем `charts-autotests/artifacts/ms-macos/`
(ignored evidence; не передаются одним клонированием control-plane):

- `installation-failure-20261015.log/.json` — время, root authorization, Code112;
- `recovery-controlled-comparison.json` — повторная установка, разрешения, payload;
- `server-entitlement-controls-fixed-identifier.json` — три контроля и хеш оригинала;
- `server-fixed-id-*.log`, `original-server-startup-after-install.log` — startup;
- `official-manifest-validation.json` — официальный вывод и SHA manifest;
- `manifest-service-contract-final.json` —12 HTTP/TLS результатов.

Crash оригинала: `~/Library/Logs/DiagnosticReports/slider-diagram-macos-2026-10-15-120319.ips`.
Для передачи за пределы ПК приложить эти receipts после проверки на секреты;
не включать private keys, лицензионную книгу или полные окружения процессов.
Текущее разрешённое диагностическое состояние и предыдущие проверки описаны в
[протоколе восстановления](ms-office-macos-recovery-verdict-2026-10-15.md).

`context_gate_v1` этого уточнения: control-plane SHA
`097a1e43402a7d71dc8e0c14d936439527050aab`; после fetch прочитаны изменения второго
писателя в Git diff. MCP health OK; status:1143chunks, incomplete223/226,
watcher inactive, graph77/67 устарел. INDEX_STALE; indexed SHA UNKNOWN.
Context search вызван, но ответ не получен в ограниченном ожидании; выполнение
остановлено без перезапуска host. Новое исследование product source не выполнялось:
канал DYNAMIC_RUNTIME + exact-content verification сохранённых receipts/pkg +
официальная документация Apple/Microsoft. Symbols/flow/impact source —
NOT_APPLICABLE для этого документального уточнения. Полный инфраструктурный
gate не пройден: hook сообщает отсутствие установленного SocratiCode package.
Это не изменяет исходы runtime, но не позволяет заявить все gates PASS.
Дополнительно pre-edit hook отклоняет абсолютные POSIX paths как outside
configured workspaces даже при Mac paths в локальном config; это ограничение
переносимости hook. Фактические изменения ограничены явно разрешённым
control-plane; product sources и системная конфигурация не изменялись.
Pre-commit: ветки/секреты PASS, dirty WARN соответствует шести файлам отчёта
и карты. Проверка карты `--check`, JSON, локальных ссылок и `git diff --check`
прошла; общий инфраструктурный результат остаётся FAIL.
