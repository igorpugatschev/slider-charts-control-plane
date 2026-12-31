# Минимальный кандидат исправления: файлы и критерии —15.10.2026

Эксперимент установлен и проверен в ограниченном объёме.
[Фактические результаты и границы](experimental-results-2026-10-15.md): installer/server PASS,
ручное создание Excel/PowerPoint подтверждено пользователем, полный Office E2E не принят.

## Прямые изменения поставки

1. Применить [manifest-minimal.patch](manifest-minimal.patch) к обеим копиям
   manifest (Payload и Scripts): удалить пустой AppDomains; заменить
   DefaultSettings SourceLocation controls.html на commands.html.
   Runtime/FunctionFile уже commands.html, их не менять. index.html — dialog UI,
   требует параметров/RPC; голый index не заменяет command bootstrap.
   Официальный office-addin-manifest3.0.1 дал VALID для исправленной XML.
2. [candidate-server.entitlements.plist](candidate-server.entitlements.plist)
   — проверяемый кандидат для существующего x86_64 V8: allow-jit и
   allow-unsigned-executable-memory. Применять при Developer ID Application
   signing в build pipeline до notarization. На пользовательском ПК codesign
   не выполнять. Более узкий MAP_JIT/runtime upgrade остаётся отдельной работой.
3. Исправить preinstall version preservation: равная версия сейчас возвращает
   прежний падающий server поверх candidate. Signing/config revision должна
   учитываться при принятии решения, а не только server-version1.0.0.
4. Preflight доступа к обоим WEF выполнять до bootout и до необратимой замены
   payload. Реальный mktemp/write/remove из ответственного процесса; EPERM —
   отдельная понятная ошибка. POSIX chmod/root не заменяют macOS permission.
5. Stage/backup/rollback, никаких широких удалений Office caches или скрытой
   выдачи доступа. Восстанавливать прежнюю конфигурацию и состояние сервиса.
   Проверять неизменность файлов перед записью, отвергать symlinks/чужие изменения.
6. После bootstrap подтвердить собственный процесс/listener и HTTPS с TLS
   проверкой. Release gate дополнительно: websocket/API и запуск в обоих hosts.

## Исполняемый PoC

[build-experimental-package.py](build-experimental-package.py) проверяет exact
SHA исходного pkg и самостоятельно распаковывает его; посторонний expanded
payload не принимается. Использует [preinstall](poc-preinstall.zsh),
[postinstall](poc-postinstall.zsh), [rollback](poc-rollback.zsh).
Отдельные prefix/label защищают оригинальную установленную поставку:
`/Applications/SliderDiagram-MacFix-PoC`, `ru.slider-ai.diagrams.macfix-poc`.
Меняются только две пользовательские регистрации manifest с backup.
Прежний service при необходимости временно выгружается; его plist не заменяется.
CA trust не меняется. Пакет unsigned, server ad-hoc diagnostic, не vendor release.

Локальные бинарные файлы и evidence:
`.reports/experiment-20261015/` в этом же каталоге; original.pkg сохранён,
SHA6aa239983f670c153a218c6408d57a8ac7c76abcfbd4fbb0517c61e679992811.
Кандидат SHA72f0ee51b29da4828928fd6040c83228245a417148bb62ec193295407e564c19.

Воспроизводимая сборка без установки:

```sh
python3 build-experimental-package.py --original /path/to/original.pkg --output /private/tmp/slider-msfix-new-build
python3 test_experimental_package.py
```

Выходной каталог должен отсутствовать. Выполнять из данного каталога.
Pure проверки не заменяют actual installer/rollback:8PASS, zshsyntaxPASS.
Негативный runtime preflight безFDA:EPERM PowerPoint, state не создан,
прежний PID26005/listener49252 сохранён. Временный доступ выдан с отдельного согласия; после установки запись Installer
отсутствует в UI. Кандидат установлен, полный actual rollback ещё NOT_RUN.

Ограничения PoC: рассчитан на уже исследованный Mac с установленным старым
сервисом/Office и существующими WEF; не универсальный fresh-install/upgrade.
Leaf guards не дают атомарной защиты от подмены родительских каталогов; loaded
service identity требует внешнего контроля. Release implementation должна
иметь полноценную state/ownership model и тесты fault injection.

Успех установки, запуск сервера и Office создание/Save/reopen фиксировать
раздельно. Даже полный локальный PASS не принимает vendor signing/notarization.
