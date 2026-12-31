# Исполнение без зависимости от агента —29.10.2026

## Цель и границы

Исследование, тестирование и регресс запускаются средствами `charts-autotests`.
CLI и собственный локальный HTTP GUI используют общий план и строгие verdicts.
Codex/OpenCode, MCP, skills, Sky и NodeRepl не являются обязательным runtime.
Исследование не ограничивается CLI: GUI может вызывать те же проектные модули.
OS/Office/Р-7/runtimes остаются prerequisites; bootstrap инструментов хранится
в framework, а не в личной настройке агента.

Этап относится к framework, не к функциональной приёмке релиза28554.
Продуктовые исходники не менялись. Bitrix не менялся. Установка продукта и
новые функциональные GUI-прогоны не входят в этот блок.

## context_gate_v1

- Writable roots: `slider-charts-control-plane/main` b194b7f и
  `charts-autotests/main` b7bf178 до изменения. Fetch и remote status изучены;
  на старте новых commits второго писателя не было. CP dirty только собственным
  предыдущим отчётом, он сохранён; FW был чистым.
- Source feeds: core77b9dd9a/MS57fed5f, read-only. Installed Diagram12.0.1.0
  и Office16.0.20527.20088x64 не обновлялись.
- `graphify-workspace --ensure charts-autotests`: READY; tool discovery не
  предоставил Graphify MCP (`tool-unavailable`, зафиксировано до fallback).
  Точные imports/callers, Git delta и тесты прочитаны напрямую. Freshness не
  выдана за полноту graph. Финальный receipt/fingerprint хранится локально в
  ignored `.reports/graphify`, подтверждения карты — в её verification.md.
- Изучены async subprocess, architecture runner, CLI wrappers, license locks,
  Linux process/display и Windows owned lifecycle. Общий helper переиспользован;
  отдельного конкурирующего subprocess transport нет.

Проверяемый промежуточный snapshot research (последующие правки требуют нового
ensure, это не финальный fingerprint commit):

```json
{"schema":"context_gate_v1","source_root":"../charts-autotests","source_sha":"b7bf178e77c7276a74b8012d272e92fe19974d99","dirty":true,"content_fingerprint":"a0a047826713256448c5f8a767fe2bf79eeebde6459e87c58d57cff37213c781","project_path":".reports/graphify/workspace/charts-autotests","tool_receipts":{"ensure":"READY 2026-10-29T05:25:32.529Z; nodes6248/edges15819","query":"tool-unavailable; Graphify MCP absent"},"limitations":["Scoped exact source/import/call fallback","No resolved cross-repository semantic graph"]}
```

## Изменения и решения

1. `regression-plan`: DAG, bounded concurrency1..8, UUID output каждого job,
   literal args, live NDJSON, ожидание независимых siblings. Ресурсы сериализуют
   конфликтующие jobs; cleanup failure quarantines ресурс. Внутренние host/key
   leases не заменяются outer scheduler. Зависимые license activation →
   regression → cleanup остаются последовательными.
2. `project-ui` + `src/ui/index.html`: loopback server, план фиксирован при
   старте, Host/Origin/session nonce, запрет команд/путей из HTTP. Повторный
   запуск409; закрытие сервера ждёт активный run и cleanup. GUI и CLI вызывают
   один `runRegressionPlan`, отдельного GUI verdict нет.
3. 43 простых и6 ordered CLI переведены на общий `runSubprocess` и async FS.
   Сохранены прежние selectors, env/roles, workers, lock labels и exit codes.
   Вместо2 `Atomics.wait` проверяются свободные application/mutation locks,
   отсутствие Р7 PID и владельца CDP до deadline. Это не замена другим sleep.
   Для активации принимается только свежий report с identity текущего flow;
   старый passed JSON больше не разрешает следующий шаг.
4. `qa:research`: pinned Git SHAs, delta/rename, committed blobs, SHA256,
   AST symbols/imports/call syntax. Вызов по синтаксису не является разрешённым
   semantic edge; C#/IPC/runtime требуют отдельного исследования. Пакет даёт
   CONTEXT_READY, а не product PASS.
5. Windows default adapter находится в проекте (PowerShell/Win32), проверяет
   PID/path/start/HWND/document и посылает WM_CLOSE только собственному окну.
   Не закрывает borrowed host, не подтверждает discard и не использует kill.
   Его scope — assert/close, произвольный GUI сценария не возникает автоматически.
   Старый Sky adapter оставлен явно выбираемой integration.
6. Linux: переносимые env/paths, UUID workspace, сохранение чужих PID, lease
   на startup/restart/cleanup, executable/start identity до TERM/KILL, quarantine.
   TERM→KILL — контролируемый forced cleanup, не подтверждённый обычный Quit.
   Xvfb не удаляет занятые socket/lock; screenshot paths quoted, stderr свой.
7. Quality bootstrap: `tools/quality`, проектный lock pinned crapper/dryer/c8
   и parser dependencies. Default dry-run, `--apply` явный. Existing wrong/dirty
   installation не перезаписывается. `UB_TOOLS_DIR` — только явный override.
   Python build dependencies не полностью hermetic (setuptools>=68).
8. Typed async scope расширен; blocking baseline84→23 идентичности/вызова:
   удалены50spawnSync,2Atomics.wait,9FS calls. Оставшиеся23 в8модулях —
   точные legacy calls visual review/archive, codemap/markdown/capability catalog
   и MS CF ZIP fixtures/verifier;
   это исключения, не право добавлять новые Sync вызовы. Старые ID не менялись.

## Ошибки подхода и исправления harness

Обработка регистрации Р-7: указание пользователя29.10 распространяется на
Windows и Linux. Общая точная политика — `configs/known-ui-notices.json` в FW.
Проверен прежний MS маршрут: `scripts/ms-office/lib/os-win.ps1`
Get-ModalDialogs/Get-ModalDialogText/Close-ModalDialogs, callers run-phase.ps1
и Invoke-RibbonAction/CopyStyleCheck. Он использует own PID, но выбирает первую
Invoke-кнопку либо WM_CLOSE без точной политики текста. Это не готовый
универсальный обработчик Р-7. В Windows реальная кнопка имеет UIA class
CCPushButton (Pane, без Invoke), native Win32 class Button. Адресный
SendMessageTimeout(BM_CLICK) после полной проверки закрыл предупреждение;
PostMessage не подтверждал действие. Microsoft отдельно описывает ограничения
[BM_CLICK для inactive dialog](https://learn.microsoft.com/en-us/windows/win32/controls/bm-click).
Активация окна/глобальный ввод в успешной Windows-проверке не использовались.

- Playwright1.61 UI игнорирует `--test-list`. Первая GUI-обёртка поэтому могла
  показать невыбранные native/product tests. Stub argv-тест этого не обнаружил.
  Прототип удалён из исходников, оставлен только в ignored evidence; заменён
  проектным HTTP GUI с реальными HTTP controls.
- Oracle порядка независимых jobs был неверным: сравнивался точный стартовый
  порядок при параллельных mkdir. Теперь проверяется множество; порядок
  зависимых jobs и общего ресурса проверяется отдельно и строго.
- В реальном Windows helper `ConvertFrom-Json` превращает ISO в DateTime.
  Повторный Parse через строку культуры терял UTC/microseconds, создавая ложный
  PID/start mismatch. Отдельный helper сохраняет DateTime; exact ownership
  comparison не ослаблен. Реальный pwsh control1/1PASS.
- Первый MS shutdown trial не дошёл до body из-за этой ошибки harness;
  повторный native запуск отклонён auto-review из-за ограничения «без native
  hosts». После этого пользователь явно разрешил qualification всехWindows
  hosts и Linux. Собственная quarantine разобрана после подтверждения пустых
  family; повтор дошёл до body, но остановился на дополнительных/модальных
  окнах. Актуальная диагностика и границы — в PROJECT_STATUS.
- `node --import tsx` поверх Playwright CLI дал load-hook конфликт; Playwright
  запускается собственным loader через `node .../cli.js`. Это ошибка команды,
  не продукта и не успешный тестовый результат.

## Проверки Windows

Windows10.0.26220 x64, Node22.22.0, установленный Playwright1.61.
Native Mac NOT_RUN. Linux native qualification описана отдельно ниже;
Windows Node stubs не заменяют runtime другой ОС.
Измеренные durations относятся к указанному набору и workers, не доказывают
ускорение продукта или всей матрицы.

- Simple CLI:145/145PASS, 0SKIP/flaky,31.568s,3workers;
  ordered/race/ESLint controls58×2=116/116PASS,33.7s,2workers.
- Linux backend/lifecycle/display controls41×2=82/82PASS,2.449s outer,
  Windows Node injected backend, не native Linux.
- Project HTTP GUI:5×2=10/10PASS,1.7s; default Windows adapter CLI controls
  и quality setup controls выполнялись без запуска Office.
- Настоящий headless Chromium149.0.7827.55: GUI2/2PASS6.0s, запуск кнопкой,
  live RUNNING→PASS и следующий FAIL, собственные evidence roots, literal HTML
  без XSS. Windows native lifecycle: Excel2/2PASS, Р-7 Презентации/Таблицы4/4PASS,
  включая intentional body error и фактический выход PID/family/launcher.
  PowerPoint NOT_QUALIFIED: после закрытия основного осталось LastSaved окно;
  неизвестное дополнительное окно автоматически не закрывалось.
- Bootstrap quality tools реально выполнен на Windows. Итоговые lint,
  typecheck, qa:portable, quality и полный framework receipt с составом
  проверок приведены в Windows-секции PROJECT_STATUS. Все1513исходных ID
  сохраняются; новые controls дополняют их. Повторы targeted проверок не
  складываются с полным прогоном как уникальное покрытие.

## Дополнение: фактическая Linux и Windows qualification

После первого NOT_RUN Git установлен только из3разрешённых Debian packages:
Git/git-man1:2.39.5-0+deb12u3, liberror-perl0.17029-2. Обновлений/удалений нет.
Сеть гостя была недоступна; проектный downloader на Windows проверил официальные
deb по trusted apt SHA256, installer перепроверил их. Наличие чужих pending
man-db=iF/x11-apps=iU не привело к их configure. Первые полные snapshots потеряны
при очистке guest `/tmp`; stdout и persistent dpkg journal сохранены, утраченные
данные не воссоздавались. Bootstrap теперь пишет в `/var/tmp`/явный override,
поддерживает фактический новый package set и имеет5безопасных Bash stub controls.

Linux native2/2PASS на Debian12, uid1000, Node22.14.0, tsx4.22.4,
host2026.3.1-3617/plugin12.0.0: собственные blank PPTX, CDP8080, expected body
error preserved, TERM cleanup PID/CDP/Xvfb. Это не normal Quit/full tree/product
regression. Source работал с Windows mount и отдельным guest tsx; clean Linux
npm-ci install NOT_RUN. Windows node_modules из гостя не менялись.

Первые4notice probes давали OWN_APPLICATION_NOT_EXPOSED_BY_ATSPI. Bundled
Qt5.12.12 поддерживает process-only accessibility flag; это проверено по
библиотеке и [исходнику Qt5.12.12](https://raw.githubusercontent.com/qt/qtbase/v5.12.12/src/platformsupport/linuxaccessibility/dbusconnection.cpp).
Новый штатный TS launcher создаёт private DBus + OS-local XDG0700 и ждёт
readiness дерева по deadline. Normalroute2/2PASS,4/4notice probes прочитали
реальное own tree и вернули NOT_OBSERVED; startup readiness1.40/1.04s.
Предупреждение в Linux не появилось: реальный ACK остаётся NOT_RUN.
Synthetic Python15controls повторяемы из самого FW, включая reader-negative;
Node/Linux observer+launcher18×2=36PASS. Собственные private services, Xvfb и
runtime после normalroute отсутствуют. Первый daemon, оставленный ранним
global-XDG экспериментом, адресно завершён после доказательства UID/exe/start/
parent/privatebus/env; системная шина не останавливалась.

Windows host versions: Excel/PowerPoint16.0.20527.20088, Р-7
2025.4.1.1604. Exact own-helper qualification: Excel2/2PASS,
Р-7 Презентации/Таблицы4/4PASS. Legacy hook подключён только к default Windows
backend на startup/polls/CDP/cleanup, сохраняет prototype/instanceof/private/
расширенные методы. В его реальном thin-профиле startup0/2 заблокирован
совершенно другим updater «Обновление программного обеспечения»; unknown
кнопки не нажимались, cleanup PASS. Выбор «Напомнить позже» передан пользователю.
Это не подтверждённый дефект регистрации/продукта. PowerPoint new OS adapter
NOT_QUALIFIED из-за LastSaved окна, его карантин сохранён; исходный MS COM
маршрут не заменялся этим новым узким adapter.

Существующий MS helper проверен в `scripts/ms-office/lib/os-win.ps1`:
`Get-ModalDialogs` отбирает visible #32770 окна своего HostPid,
`Get-ModalDialogText` читает UIA Text, `Close-ModalDialogs` вызывает первую
доступную Invoke-кнопку либо WM_CLOSE. Callers — `lib/run-phase.ps1`,
`Invoke-RibbonAction` и `Invoke-MsOfficeCopyStyleCheck.ps1`. Это подтверждает
наличие обработки в MS-сценариях, но не доказывает точный контракт Р-7 OK.
Для Р-7 Windows/Linux используется единая policy с точным текстом/кнопкой;
неизвестный updater и пользовательский file picker не закрываются этим hook.

Generator карты разделён на27стадий: CC179→1 у main,20→2 у reader,
остальные≤14. Все прежние guards сохранены; normalized20nodes/49edges/45flows
и document graph до расширения карты совпали полностью. Focused32/32PASS,
baseline23не менялся. Финальная карта расширяет общий runtime path до src/r7,
включая Windows/Linux evidence:20nodes/51edges/45flows, лимит20узлов сохранён.

Финальный Windows headless framework после freeze:1556/1556PASS
(824unit+32static-contract+700component-integration),193.472s,
concurrency2/jobs workers1,0SKIP/flaky. Receipt:
`artifacts/regression-plan/fc185f36-1f84-40e5-9a23-d0631fddf360/summary.json`.
Inventory1987unique IDs, все1513baselineIDs сохранены, title/project/titlePath
не изменились. Ещё5macOS и3native/installed-payload component nodes не входят
в штатную headless Windows selection; это явные границы профиля, не PASS.
Полные lint/typecheck PASS; qa:portable254files/0violations;
changed quality344functions/0CC>15/0exactduplicates. Coverage для CRAP n/a,
mutation не выполнялся; одна near-clone пара0.82 относится к разным направлениям
SCP, не скрыта ignore. CP hooks35/35PASS, portable paths FAIL0/WARN150.

Последнее Windows исправление отделяет registration-only notice probe от
global UI readiness. Положительные/отрицательные controls32/32PASS;
synthetic WinForms3/3PASS: неизвестный modal остаётся нетронутым (actionNONE),
notice возвращает NO_MATCH, assert/close отклоняют заблокированное окно.
Thin qualifier отдельно проверяет OS-ready после CDP и снимает собственный
диагностический snapshot до cleanup. Native повтор после этой правки NOT_RUN
до ответа пользователя по updater; предыдущие0/2 не заменены PASS.

Далее после публикации framework: выбрать updater precondition, продолжить
native сценарии на точных payload/build. Для Linux отдельно подтвердить ACK
на реально возникшем warning; создавать его через изменение лицензии нельзя
без отдельного разрешения. Для PowerPoint квалифицировать дополнительное окно
через доказанное владение документом, сохранять исходные данные. Mac runtime
этого этапа NOT_RUN.

## Продолжение

Исполнитель начинает с framework `docs/portable-execution.md`: `npm ci`,
проектный bootstrap, `qa:research`, `test:plan` или `test:ui -- --plan ...`.
Для native использовать явный профиль оператора (этот этап уже разрешён).
Excel и обе Р-7 специализации квалифицированы в указанном узком scope;
для PowerPoint осталось дополнительное LastSaved окно. Разбирать только
собственную quarantine после проверки пустой family. Сохранять отдельные
Mac/Linux результаты. Не переносить
исторический Sky8/8PASS на новый adapter. Linux architecture platform ещё
не отдельная ось общего registry; native Linux CLI документируется отдельно.
