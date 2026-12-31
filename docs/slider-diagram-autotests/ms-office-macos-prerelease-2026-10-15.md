# MS Office на Mac: исследование и предрелизный маршрут — 15.10.2026

## Уточнённый результат

Повторная установка10.1.0 успешна с временным доступом Installer; разрешение
отозвано после завершения. Исходный сервер остаётся неработоспособным на этом
Mac; временно запущена диагностическая копия. Microsoft validator подтвердил
ошибку empty AppDomains исходного manifest, controls.html отсутствует.
Office E2E BLOCKED_ADDIN_STARTUP. [Вердикт и контрольные эксперименты](ms-office-macos-recovery-verdict-2026-10-15.md).

## Фактическая попытка установки

15.10в12:06 штатный Installer завершил установку ошибкой postinstall Code112:
запись manifest в PowerPoint Documents/wef запрещена macOS. Общий сервис после
сбоя не восстановлен. Функциональные проверки MS Office BLOCKED_INSTALLATION.
[Подробная причина, журнал и состояние](ms-office-macos-install-failure-2026-10-15.md).

## Граница первоначального исследования

Этот документ — подготовленный Mac test basis и runbook. Предрелизная серия
MS Office **NOT_RUN**, готовность **NOT_ASSESSED**. Наличие файлов не доказывает
регистрацию надстройки, её работу внутри Office или успешное сохранение.
Исследование выполняется отдельно от Р-7. Пока активен Р-7 GUI runner, Office,
installer и другие GUI-сценарии не запускать. Bitrix остаётся read-only.

## Идентичность и evidence

- Задача:28554; Mac MS пакет `SliderDiagram_signed.pkg`, идентификатор
  `ru.slider-ai.diagram.ms-office`, версия10.1.0; manifest10.1.0.0.
- SHA256 пакета: `6aa239983f670c153a218c6408d57a8ac7c76abcfbd4fbb0517c61e679992811`.
- PowerPoint и Excel на этом Mac:16.114. Версия ОС/CPU фиксируется заново
  непосредственно перед запуском, отдельно от renderer User-Agent.
- Receipt framework: `artifacts/ms-macos/package-installed-identity.json`:
  **204 public файлов совпадают**, different/missing пусты. Исключён
  `cert/localhost.key`; приватные ключи не читались. Это `PAYLOAD_MATCH`,
  не продуктовый PASS и не доказательство запуска installer в этом сеансе.
- По переданному controller evidence CA совпадает с пакетом, verify-cert OK.
  Содержимое ключей не требуется. Проверка WEF-контейнеров остановлена TCC:
  **REGISTRATION_UNKNOWN**, отказ доступа не равен отсутствию регистрации.
- Signature receipts различаются по execution context: sandbox сообщает
  **invalid signature**, exit1; разрешённый read-only запуск сообщает
  **signed by a developer certificate issued by Apple for distribution**,
  notarization trusted Apple notary, exit0. Это sandbox limitation, а не
  подтверждённый дефект подписи пакета. Ни trust, ни System.keychain не менялись.
  Не обходить Gatekeeper и не менять права, настройки безопасности или TCC.
- Payload → source commit **UNKNOWN**. Текущие source feeds v12 и Windows
  результаты не являются source binding или ожидаемым результатом Mac10.1.0.

## Context gate и методология

Read-only receipts: CP SHA914b76b2c60f7794b301087d13b4c73f082a1325,
framework SHA993d2e4689cb06f096a7a6edfeae0f455b3dde80 на начало исследования.
SocratiCode health OK, framework green3585chunks/watch active; фактические
`codebase_search` нашли `docs/dev_guide/desktop_office_verification.md` и
Mac R-7 guide/adapter. Office guide описывает Windows-only COM/FlaUI/
WinAppDriver и controlled skip; подтверждённый Mac Office driver не найден.
Отдельный CP context search завис и остановлен: успешного receipt нет.
Product symbols/flow/impact: **NOT_APPLICABLE** к текущей offline установочной
проверке; реализацию storage через несвязанный source commit не выводим.

Точечно прочитаны три package fragments: `Payload/SliderDiagram/manifest.xml`,
`Scripts/postinstall`, `PackageInfo`. Secret/cert/key contents не читались.

Применён qa-test-design: K-KANER-ORACLE-INDEPENDENT,
K-COPELAND-STATE-INVALID, K-COPELAND-BOUNDARY-TRIPLE,
K-KULIKOV-EQUIVALENCE-REPRESENTATIVES, K-TANG-KEYBOARD-FOCUS-PATH,
K-GOOGLE-TESTABILITY-EARLY. Technique/coverage IDs сверены с taxonomy;
conflicts пуст. Модели: независимый oracle, state transitions, domain/classes,
подтверждённые границы, keyboard focus и testability. Любой неизвестный лимит
остаётся ORACLE_REQUIRED; не выдумывать границы из текущего поведения.

## Установочная модель и безопасный следующий шаг

Manifest — Office TaskPaneApp, Presentation+Workbook, ReadWriteDocument,
GUID `2fce1f55-a55d-4bf0-8112-5d7c8e8ccaf1`; HTTPS localhost49252,
`controls.html`, long runtime `commands.html`. По
[Microsoft Learn](https://learn.microsoft.com/en-us/office/dev/add-ins/concepts/browsers-used-by-office-web-add-ins)
Office Mac использует WKWebView. Это отдельный runtime; Chromium CDP launcher
Р-7 и Windows COM/VSTO не считаются Mac Office драйвером.

Postinstall заменяет LaunchAgent `ru.slider-ai.diagrams`, записывает WEF
`slider.xml` для двух Office hosts, при прежнем manifest удаляет оба Office
cache directories, перезапускает общий server, добавляет CA trustRoot в
System.keychain. Общий server используется и Р-7: после любых разрешённых
установочных изменений повторить identity Р-7. Переустановка до UI inspection
не нужна; повторный installer нельзя считать безвредным копированием файлов.

**Первый безопасный actual UI шаг после завершения Р-7:** подтвердить отсутствие
активного GUI runner, открыть PowerPoint и создать собственную пустую локальную
презентацию. Проверить видимую вкладку/список надстроек Slider Diagram; сохранить
скриншот, host version/PID и результат регистрации. Не закрывать пользовательские
документы, не выбирать системные security bypass и не менять trust. Если
надстройка видна — вызвать создание диаграммы и зафиксировать фактическое
окно/ошибку. Если нет — статус REGISTRATION_BLOCKED/UNKNOWN с evidence;
отсутствие в одном меню ещё не доказывает поломку installer. Для Excel повторить
независимо со своей пустой книгой. TCC-проблему не обходить через другой процесс.

## Поток и собственные oracles

`native ribbon → Office command runtime → editor/input → chart state → Office
shape/model → native Save → PPTX/XLSX на диске → новый host PID → reopen/edit`.
До исследования соответствующие связи помечены **DYNAMIC_RUNTIME/UNKNOWN**.

У Р-7 проверен OLE; **Mac Office storage contract пока UNKNOWN**. На собственном
минимальном PPTX сравнить ZIP до/после: slides/shapes/relationships/embeddings/
customXml. Лишь после обнаружения фактического носителя данных написать decoder
и независимый literal read-back. Нельзя принимать число OLE объектов как
единственный Office oracle или принуждать Office к R-7 формату.

Native AX/клавиатурный helper — кандидат для ribbon, ввода, Save/quit/reopen.
AppleScript dictionary можно исследовать отдельно для open/save; прямое
изменение документа через scripting отмечать integration seam. WKWebView DOM
наблюдаемость пока TESTABILITY_GAP. Отдельный браузер Playwright/WebKit даёт
supporting editor integration, не native Office E2E PASS.

## Подготовленный scope

Все строки ниже **NOT_RUN**; primary layer каждого пользовательского сценария
E2E, offline decoder/payload проверки — supporting integration. Windows case ID
сохраняется в traceability, но expected и verdict Mac квалифицируются отдельно.

| ID | Что выполнить в Mac Office | Независимый oracle/evidence |
|---|---|---|
| MSM-01 | Регистрация отдельно PowerPoint/Excel; создание/закрытие editor | Видимый host command, доступное окно, ошибки, screenshot/PID |
| MSM-02 | Все20 пользовательских типов; создание, редактирование, duplicate/delete | Заданные literal данные, тип и количество объектов; native Save/disk/newPID/reopen; геометрия отдельно |
| MSM-03 | Keyboard input, focus, Tab/Enter/Esc, Cmd+C/V, decimal/negative/zero | Ввод -1/0/1/1500.25 и текст; exact данные после commit/save/reopen; trusted keyboard evidence |
| MSM-04 | Оформление: fill/alpha/линии/подписи/легенда/оси/шрифты/multiline | Заданные значения, независимая geometry/raster с Mac fonts/DPR; persistence; Windows PNG не baseline |
| MSM-05 | XLSX literal import; несколько sheets, числа/текст/пустые/даты1900/1904 | Собственный workbook с заранее вычисленными literal expected; preview→apply→disk/reopen; настоящий picker/Cancel/Esc |
| MSM-06 | Формулы: supported/unsupported, cached/uncached, ошибки/CF | Fixture exact values и подтверждённый warning contract; сохранение прежних данных при Cancel; неизвестное ORACLE_REQUIRED |
| MSM-07 | Excel links: source update, ribbon refresh, два независимых источника/слайда | 10/20/30→11/21/31 и40/50/60→41/51/61, native Excel Save→refresh→native PPT Save→disk/newPID; изоляция источников |
| MSM-08 | Missing/moved source, восстановление, invalid range, отмена | Нет нежелательной потери/перезаписи; recovery; текст ошибки только по подтверждённому контракту |
| MSM-09 | FREE/ENTERPRISE, watermark/permissions, лицензия/registration | Реальная роль подтверждается независимо; роли не переключать неразрешённым seam; ORACLE_REQUIRED без test accounts |
| MSM-10 | Все Windows R-7 prerelease tests, включая known defects/retests | На каждый inventory ID: Mac equivalent/run evidence или явный BLOCKED/NOT_APPLICABLE с причиной; no silent skip |
| MSM-11 | Office clipboard/style copy, table, data links commands из manifest | Достижимая native команда и сохранённый пользовательский результат; специфика Excel/PowerPoint отдельно |
| MSM-12 | Повторный Save, закрытие без Save, reopen, изоляция двух документов | State-transition и negative unchanged oracle; dirty/save evidence, собственные файлы/PID |

Число Windows specs не равно числу Mac требований. Финальный ledger обязан
содержать denominator всех актуальных Windows cases, Mac applicability, own
oracle, automation path, actual result, defect/testability distinction и
artifact. Любая неподдержанная строка не исчезает из denominator молча.

## Условия достаточности и отдельный вердикт

До product verdict для каждой значимой функции нужны позитивные и негативные
классы, зависимые domains, доказанные boundary cases, state transitions и
save/readback/reopen. Проверять empty/missing/invalid sets и отсутствие побочных
эффектов. Применимость геометрии/форматирования/лицензии подтверждать отдельно.

Release-ready нельзя объявить по payload match, одному smoke, unit green или
prepared matrix. Итоговый Mac Office report разделяет PASS/FAIL/BLOCKED/NOT_RUN,
числитель/знаменатель, confirmed defects и oracle gaps. Р-7 verdict и MS Office
verdict отдельные. Текущее состояние: PAYLOAD_MATCH; registration/runtime/
save/reopen/data/links **NOT_RUN**, release **NOT_ASSESSED**.

## Read-only identity команды

Команды ниже только инспектируют; отказы доступа сохранить как evidence.
Не читать приватные ключи и активные .env.

```sh
pkgutil --check-signature "$HOME/Downloads/SliderDiagram_signed.pkg"
shasum -a 256 "$HOME/Downloads/SliderDiagram_signed.pkg"
pkgutil --pkg-info ru.slider-ai.diagram.ms-office
/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' '/Applications/Microsoft PowerPoint.app/Contents/Info.plist'
/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' '/Applications/Microsoft Excel.app/Contents/Info.plist'
launchctl print "gui/$(id -u)/ru.slider-ai.diagrams"
lsof -nP -iTCP:49252 -sTCP:LISTEN
codesign -dv --verbose=2 /Applications/SliderDiagram/slider-diagram-macos
shasum -a 256 /Applications/SliderDiagram/manifest.xml
```

## Повторяемый offline payload gate

Реализация framework: `scripts/macos/verify-ms-package.py`; pure tests:
`scripts/macos/test_verify_ms_package.py`. Installer scripts не запускаются.
Exact MS identifier/version10.1.0 проверяются до comparison; pkg распаковывается
только во временный каталог. В отчёт попадают paths/hashes metadata без public
file contents. `cert/localhost.key` исключается до чтения; остальные secret-like
paths, traversal, symlinks и malformed metadata отклоняются.

```sh
python3 -B scripts/macos/test_verify_ms_package.py
python3 -B scripts/macos/verify-ms-package.py "$HOME/Downloads/SliderDiagram_signed.pkg" --execution-context approved-read-only --output artifacts/ms-macos/automated-package-gate.json
```

`--execution-context` — явно указанная provenance запуска, не автоматическое
определение привилегий. Команда не запрашивает и не меняет trust. Nonzero для
identity mismatch, invalid/unsigned/unknown signature или malformed input.
`OFFLINE_MATCH` не является runtime/product PASS.

Фактический запуск15.10:7/7 pure unit PASS. Approved read-only receipt
`artifacts/ms-macos/automated-package-gate.json`: identity MATCH204/204,
signature TRUSTED, gate OFFLINE_MATCH, exit0. Соседний
`automated-package-gate-sandbox.json`: identity MATCH204/204, signature INVALID,
gate BLOCKED_SIGNATURE, exit1. Оба сохраняют исходные pkgutil stdout/stderr,
exitcode и execution context. Расхождение не исправлялось установкой, изменением
trust или обходом проверки подписи. Registration/runtime остаются NOT_TESTED.

## Автоматический manifest/service contract probe

После разрешённой установки того же пакета15.10 receipt версии10.1.0 получен
в12:20:58; временный доступ installer к FDA удалён после выхода. Оригинальный
server по controller evidence продолжает завершаться SIGTRAP в V8. Разрешённая
диагностическая копия с runtime+allow-jit+unsigned-executable-memory запущена
отдельно; оригинал не менялся. Этот режим не является релизной приёмкой.

Новый CLI `scripts/macos/probe-ms-service.py` читает installed manifest и только
ProgramArguments[0] LaunchAgent, сравнивает SHA оригинального и configured
binary, выполняет GET объявленных runtime resources: controls, commands, icons.
SupportUrl не является runtime resource. До GET применяется exact allowlist
`https://localhost:49252`; off-origin, credentials, query/fragment и traversal
отклоняются. Redirect не следует. Curl использует обычную TLS verification,
без `-k` и без пользовательского curlrc; body уходит в `/dev/null`, в receipt только status/size/TLS metadata.
CLI не запускает/не завершает server, не меняет LaunchAgent/trust/Office.
Configured ProgramArguments не доказывает принадлежность live listener;
подтверждение PID остаётся отдельным runtime evidence.

```sh
python3 -B scripts/macos/test_probe_ms_service.py
python3 -B scripts/macos/probe-ms-service.py --output artifacts/ms-macos/manifest-service-contract.json
```

Pure units6/6 PASS отдельно от GUI runner. Фактический service probe возвращает
nonzero: `BLOCKED`, blockers `DIAGNOSTIC_SERVICE` и
`MANIFEST_RESOURCES_UNAVAILABLE`. `controls.html` объявлен manifest, отсутствует
в исходном распакованном pkg по controller evidence, и возвращает HTTP404 через
диагностический server; commands/index ранее200, TLS verify0. Все actual URL
результаты доступны в ignored receipt. Даже доступность всех declared resources
не даёт PASS при diagnostic executable. `SERVICE_CONTRACT_AVAILABLE` обозначает
только этот узкий contract, а не Office registration/save/reopen.
