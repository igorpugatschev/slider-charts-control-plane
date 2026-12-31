# Возможность исправления без новой macOS у разработчиков

15.10.2026. Документальное исследование и ранее выполненные runtime контроли.
Новых установок, подписей, изменений разрешений и запусков Office не выполнялось.

## Вывод

**Исправление возможно готовить на доступном разработчикам Mac, а совместимость
принимать на тестовом Mac27.2.** Отсутствие у разработчика новой ОС не мешает
изменить postinstall, XML/resources и signing pipeline. Однако статический анализ
и успешная сборка на старой ОС не докажут работоспособность на27.2.

Наиболее быстрый проверяемый кандидат: тот же функциональный payload с
исправленными server signing/manifest/resources и транзакционным установщиком,
с явно описанным временным доступом Installer при необходимости. Это кандидат
с ограничением доступа, не решение бесшумной установки без разрешений.

## Что подтверждено и что ещё требуется

| Компонент | Основание | Можно сделать без новой ОС | Проверка здесь |
|---|---|---|---|
| Default deny чужого Office container | Apple161835690; фактический EPERM; тот же pkg проходит с временным Installer access | Preflight, отдельный результат отказа, безопасный rollback, инструкция | Доступ отсутствует/выдан/отозван; PowerPoint и Excel отдельно |
| Сервер V8 | Fixed-identifier controls: no-entitlements и JIT-only SIGTRAP; JIT+unsigned executable memory HTTPS/TLS PASS | Переподписать на build-машине Developer ID Application с Hardened Runtime и кандидатными entitlements, затем notarize/package | Запуск именно vendor-signed binary из нового pkg, PID/listener/TLS/reboot |
| AppDomains/controls.html | Microsoft validator FAIL; HTTP404 | Исправить XML и положить/согласовать реально используемый ресурс | Валидатор, все manifest URLs, Office WKWebView |
| Обновление/отказ | bootout раньше запрещённой записи, сервис остаётся выгружен | Stage/backup/rollback; сохранить прежнее работоспособное состояние | Инъекция отказа до/после переключения без повреждения пользовательских данных |

## Регистрация manifest: варианты

### A. Минимальный кандидат для ближайшего ретеста

Сохранить текущую регистрацию WEF, но проверить реальную запись до bootout,
не трогать Office caches заранее, при отказе сообщить host/path/действие.
Повтор установки — только после явного действия пользователя в Privacy & Security.
Временный FDA системному Installer уже показал возможность записи тем же pkg;
после установки разрешение было отозвано. Этот результат не проверяет весь новый
пакет и не доказывает пригодность широкого доступа как постоянного release UX.
Принятие такого ограничения поставки — отдельное продуктовое решение.
Скрипт не должен выдавать себе доступ или изменять TCC database.

### B. Более узкий пользовательский setup-helper

Рассмотреть подписанный .app с постоянным bundle ID, который сам выполняет
регистрацию конкретного пользователя после понятного запроса доступа.
Apple184660124 описывает ограничение точечного разрешения процессов без bundle ID.
**Из этого не следует, что одно добавление bundle ID автоматически исправит доступ.**
Нужен минимальный PoC на этом Mac: запрос/ручная выдача конкретного app-data access,
фактическая запись самим helper, сохранение/отзыв, отсутствие скрытого перехода
к другому ответственному процессу. Не принимать разрешение helper за разрешение
его child install/PackageKit. Проверка Office .wef должна выполняться отдельно
для каждого host. Пока PoC не выполнен — FEASIBLE_CANDIDATE / NOT_TESTED.

### C. Развёртывание через Microsoft365

Microsoft поддерживает централизованное развёртывание Office web add-ins на Mac.
Такой путь потенциально устраняет необходимость записи нашим pkg в чужой WEF
container. Но это требует подходящего tenant, admin, лицензий/Exchange Online
и может быть непригодно offline/perpetual пользователям. Сам локальный HTTPS
server, TLS и его подпись этим не исправляются. Это архитектурный вариант,
не универсальная замена текущего installer и не обещание совместимости localhost.

Microsoft продолжает документировать WEF-copy на Mac именно как sideloading
для тестирования. Network shared-folder catalog из Windows нельзя выдавать
за поддерживаемый Mac обход. Переход на unified manifest сам по себе также
не доказан как решение container deny и не требуется для первого кандидата.

## Сервер: два независимых кандидата

1. Быстрый контроль существующего x86_64 runtime: в build signing pipeline
   `com.apple.security.cs.allow-jit=true` и
   `com.apple.security.cs.allow-unsigned-executable-memory=true`.
   Это расширяет разрешение исполняемой памяти: использовать как проверяемый
   кандидат, исходя из положительного runtime контроля, с оценкой разработчика.
   Ad-hoc на ПК пользователя не заменяет Developer ID/notarization.
2. Целевой вариант с меньшим исключением: актуальный поддерживаемый runtime/
   packager и корректный MAP_JIT, arm64/x86_64. Проверить возможность только
   allow-jit. Архитектура arm64 не гарантирует исправления и требует своего теста.

Не добавлять disable-library-validation или disable-executable-page-protection
без доказанной необходимости. Не отключать Gatekeeper/SIP и не менять trust
для маскировки ошибок. В postinstall не выполнять codesign исходного сервера.

## Что запросить у разработчиков

Для первого обмена достаточно одного исправленного подписанного pkg:
version/build ID/SHA256; source commit; версии Node/V8/packager; архитектуры;
server codesign/entitlements readback; installer scripts diff; manifest/resources
список. Нужны dSYM/build ID для нового crash, а не доступ к developer credentials.
Подпись и notarization остаются на стороне разработчиков; приватные ключи сюда
не передавать. Отдельно указать: вариант A с временным доступом или PoC B.

На тестовом Mac выполнять последовательные итерации с одной изменяемой причиной:
сначала static package/manifest gates, затем регистрация/rollback, затем исходный
server, затем startup двух Office hosts. Не накладывать результаты диагностической
копии на vendor build. Сохранять packageSHA, права до/после, исход установки,
stdout/stderr/crash, PID и URL/TLS, затем собственный документ Save/newPID/reopen.

Проверки, меняющие разрешения/установку, выполняются только после получения
кандидата и необходимых подтверждений пользователя. Текущая задача исследует
возможность; оставшийся Р-7 прогон не возобновляется.

## Источники и ограничения

- [Apple macOS27 release notes](https://developer.apple.com/documentation/macos-release-notes/macos-27-release-notes):161835690/184660124 повторно найдены15.10 в официальном Markdown.
- [Apple Hardened Runtime](https://developer.apple.com/documentation/xcode/configuring-the-hardened-runtime): различие MAP_JIT и unsigned executable memory.
- [Apple allow-jit](https://developer.apple.com/documentation/bundleresources/entitlements/com.apple.security.cs.allow-jit).
- [Microsoft Mac sideload](https://learn.microsoft.com/en-us/office/dev/add-ins/testing/sideload-an-office-add-in-on-mac).
- [Microsoft deployment requirements](https://learn.microsoft.com/en-us/microsoft-365/admin/manage/centralized-deployment-of-add-ins): платформы и ограничения tenant/licensing.
- [Сохранённые контрольные эксперименты](ms-office-macos-recovery-verdict-2026-10-15.md).

Доступ Python urllib к Apple завершился ошибкой локальной цепочки сертификатов;
штатный /usr/bin/curl получил документ с обычной проверкой TLS, без -k и без
изменения trust. Browser reader не обработал text/markdown; это ограничения
получения документа, не доказательство недоступности Apple или проблемы продукта.
