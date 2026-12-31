# MS Office на Mac: восстановление и вердикт — 15 октября 2026

**Позднейший эксперимент15.10:** отдельный PoC установлен, server/restart PASS,
пользователь подтвердил создание Excel/PowerPoint. Это не приёмка исходного
vendor payload. [Факты и ограничения](ms-office-mac-installation-investigation/experimental-results-2026-10-15.md).

Уточнение причин после исследования документации Apple:
[изменения защиты macOS27 и рекомендации разработчикам](macos-27-security-developer-report-2026-10-15.md).
Default deny чужих контейнеров документирован для27; появление нового требования
JIT именно в27 не доказано. Проверенная ОС27.2 build26B5101f относится к beta3.

**Вердикт: пакет MS Office 10.1.0 не готов к приёмке на проверенном Mac.**
Повторная установка завершилась успешно, однако исходный сервер аварийно
завершается, а manifest содержит подтверждённую ошибку схемы. Полный набор
функциональных проверок Office заблокирован на запуске надстройки.

## Это пакет или локальный ПК?

Нельзя свести все наблюдения к одной причине. Проверки разделены:

| Наблюдение | Контроль | Вывод |
| --- | --- | --- |
| `postinstall`: Operation not permitted, Code112 | Тот же неизменённый pkg повторно установлен с временным полным доступом только системному Installer | Непосредственная причина первого отказа — разрешения macOS на этом ПК. Не доказана универсальная поломка installer |
| После отказа LaunchAgent оставался выгруженным | Скрипт останавливает его до записи manifest и запускает только после неё; `set -e` прерывает промежуточный сбой | Подтверждён риск обработки ошибки: сервис не восстанавливается при отказе записи |
| Исходный сервер падает с SIGTRAP в V8 SetPermissions | Повторный запуск после успешной установки; отдельные копии с контролем подписи/entitlements | Совместимость сборки сервера с защитой памяти на этом Mac; это отдельная проблема от доступа Installer |
| Пустой `AppDomains` в manifest | Официальный Microsoft validator 3.0.1, ошибка схемы на строке22; manifest совпадает с оригинальным pkg | Подтверждён дефект содержимого пакета, независимый от настроек Office |
| Объявленный `controls.html` отсутствует | В исходном pkg файла нет; HTTPS404 при TLS0, тогда как commands/index200 и ещё10 ресурсов доступны | Подтверждено несоответствие manifest и поставляемых ресурсов; влияние fallback на конкретный host требует отдельного ретеста |
| Slider Diagram неактивна в обоих hosts | Свежая установка, собственные пустые документы, доступный диагностический HTTPS service | Запуск надстройки заблокирован. Причинная связь именно с ошибкой схемы не доказана одним статическим validator |

Проверена одна машина: macOS27.2, build26B5101f, arm64; PowerPoint и Excel16.114.
Повтор на другом Mac/чистой системе не выполнялся. Полную исправность всех
компонентов локальной ОС или универсальность серверного сбоя для всех Mac
не заявляем. Матрица поддерживаемых продуктом версий macOS не подтверждена.

## Контролируемое восстановление

Пакет из задачи28554: `SliderDiagram_signed.pkg`10.1.0,
SHA256 `6aa239983f670c153a218c6408d57a8ac7c76abcfbd4fbb0517c61e679992811`.
Подпись и notarization вне sandbox подтверждены. Повтор штатной установки
успешен в **12:20:58 по Барнаулу**; `pkgutil` вернул receipt10.1.0.
Пользователь отдельно подтвердил временный доступ Installer, Touch ID и
принятие лицензионного соглашения. После завершения macOS записала
`Cleared permissions on Installer.app`, запись Installer исчезла из списка FDA.
Другим приложениям доступ не выдавался; SIP остаётся включён.

Исходный сервер сохранён без изменений, SHA256
`0f00d5a44edcc1fd93410044e52f0fd6eb87108a642e90fb5c9f8f2a4566ffac`.
Он x86_64, подписан с Hardened Runtime, entitlements отсутствуют.
Прямой запуск завершается SIGTRAP в `v8::base::OS::SetPermissions`.
`NODE_OPTIONS=--jitless` результата не изменил; применение этой переменной
упакованным runtime не подтверждено.

Важно: crash-report исходного сервера от **12:03** предшествует первой попытке
установки в12:06. Поэтому утверждение «installer вызвал сам crash сервера»
неверно: postinstall оставил агент выгруженным, а runtime-проблема существовала
раньше. Число12 в assertion V8 не трактуется как фактически прочитанный errno.

С разрешения пользователя создана отдельная диагностическая копия. Локальная
подпись сохраняет Hardened Runtime и добавляет `allow-jit` и
`allow-unsigned-executable-memory`. Копия запускается и отвечает commands/index
по HTTPS с обычной проверкой сертификата. Системные настройки code-signing,
Gatekeeper и TCC не отключались; релизный binary не переподписывался.

Для исключения влияния одной только переподписи выполнены последовательные
контроли. Итоговый протокол использует один и тот же code-signing identifier
`ru.slider-ai.diagram.diagnostic-control` во всех копиях:

| Копия | Результат |
| --- | --- |
| Ad-hoc + Hardened Runtime, без entitlements | SIGTRAP |
| То же + только allow-jit | SIGTRAP |
| То же + allow-jit и allow-unsigned-executable-memory | Собственный listener и HTTPS200/TLS0 |

Это контроль необходимости дополнительного разрешения executable memory для
этого runtime/окружения, а не приёмка изменённой копии как релизного продукта.
[Apple: разрешения JIT](https://developer.apple.com/documentation/bundleresources/entitlements/com.apple.security.cs.allow-jit),
[исполняемая память](https://developer.apple.com/documentation/bundleresources/entitlements/com.apple.security.cs.allow-unsigned-executable-memory).

## Текущее состояние машины

LaunchAgent `ru.slider-ai.diagrams` временно направлен на разрешённую копию:
`~/Library/Application Support/SliderDiagram/diagnostic-server-20261015/slider-diagram-macos`.
Оригинальный plist сохранён в том же каталоге как `original-launchagent.plist`.
Данные/сертификаты читаются из штатного `/Applications/SliderDiagram`.
Этот runtime помечается **DIAGNOSTIC_SERVICE** во всех автоматических проверках.
Релизный сервис не объявляется восстановленным в исходной конфигурации.

PowerPoint и Excel показывают Slider Diagram в developer add-ins как disabled;
диаграмма не создана. В Excel выполнен контроль самого host: native ввод
`=10+12`, native Save собственной книги; в OOXML A1 содержит formula10+12 и
cached value22. Это узкий положительный контроль вычисления/сохранения Excel,
не полная аттестация Office или локального ПК.

## Автоматизация и evidence

`context_gate_v1`: framework main760d3f8, control-plane main46c886f перед
изменениями. SocratiCode health OK, status green3641chunks, watcher active,
graph379files/959edges; indexed SHA не предоставлен. Фактические search receipts
для payload/key-pool helpers и impact/fallback нового MS gate получены; package
и native Office наблюдения — DYNAMIC_RUNTIME, не вывод из индекса product source.
Payload→source commit остаётся UNKNOWN. Карты обоих репозиториев обновлены
собственными генераторами. Hook с Windows package-path не является доказательством
работоспособности MCP или продуктового окружения.

Новый `scripts/macos/probe-ms-service.py` повторяет GET объявленных manifest
ресурсов с обычной TLS-проверкой и отделяет configured release path от
диагностического. Он не запускает сервер, не следует redirects и не меняет trust.
Фактический результат:12 ресурсов,11 доступны, controls404; gate BLOCKED.
Шесть pure unit-тестов CLI прошли. Статический официальный validator запускается
командой из receipt; его FAIL является продуктовым результатом схемы,
не поломкой фреймворка.

Evidence в `charts-autotests/artifacts/ms-macos/`:

- `recovery-controlled-comparison.json` и `original-server-startup-after-install.log`;
- `server-entitlement-controls-fixed-identifier.json` и три отдельных startup log;
- `official-manifest-validation.json` — raw Microsoft output, SHA обоих manifests;
- `manifest-service-contract-final.json` —12 HTTP/TLS результатов;
- `excel-host-control-20261015.xlsx` — собственный контрольный документ.

Официальное правило Microsoft: [AppDomains не может быть пустым](https://learn.microsoft.com/en-us/javascript/api/manifest/appdomains).
Наличие shared runtime само по себе не ошибка: версия Office16.114 выше
[минимальной поддержки PowerPoint Mac16.46](https://learn.microsoft.com/en-us/javascript/api/requirement-sets/common/shared-runtime-requirement-sets).

## Решение для предрелизного этапа

Установка **PASS только при явно выданном временном доступе**. Работа исходного
серверного payload и manifest **FAIL на проверенном окружении**; Office E2E
**BLOCKED_ADDIN_STARTUP**, остальные функциональные области **NOT_RUN**.
Нужен исправленный подписанный сервер и корректный manifest/resources, затем
ретест на исходной поставке без диагностической копии. Подмена manifest или
добавление отсутствующего HTML ради зелёного результата не выполнялись.

Ключи получены из `charts-autotests/main`760d3f8/d01b2c3. Локальная книга имеет
права600:300 записей,29 использованных,271 доступная. В этом Mac-сеансе ключи
не расходовались. Предыдущий BLOCKED_KEY_FILE больше не актуален; перед
лицензионным запуском требуется контролируемая сессия пула и cleanup.

После этого получен общий ledger924f5cf и правила двух писателей6b84bff/71c90f1.
На Mac выполнен read-only `new SharedKeyLedger().status()` против GitLab:
300/29/271, без acquire. Шесть unit ledger/pool прошли11.5s на искусственных
данных. Для реальных прогонов используется только общий API с durable reservation
до активации; локальная книга не является обходным источником выдачи.
Инфраструктурный post-task hook по-прежнему FAIL из-за поиска установленного
SocratiCode package по Windows-конфигурации; прямой MCP health/status доступны.
Полное закрытие инфраструктурных gates не заявляется.

После объединения общий TS unit-набор на Mac: **508/508 PASS10.4s**;
typecheck и scoped lint PASS. Python Mac suite17/17 PASS. Это проверки
фреймворка; они не изменяют BLOCKED результат запуска надстройки Office.
