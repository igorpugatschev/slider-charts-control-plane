# Собственный вердикт Mac — 15.10.2026

## Конвертация корпуса53 —15.10,15:42 (Барнаул)

**NOT_READY**: дополнительно подтверждён
[MAC-R7-CONVERSION-SAVE-001](BUG-MAC-R7-CONVERSION-SAVE-001.md).
Все53 диаграммы преобразованы в памяти; все53 открываются в редакторе.
49моделей strictmatch,4Gantt требуют узкой квалификации округления геометрии.
Повторная конвертация не создаёт дубликатов и не меняет53hostмодели.
Но toolbarSave и «Файл→Сохранить» disabled; файл остаётся безOLE.
Полный успешный Save→disk→restart corpus поэтому BLOCKED_BY_PRODUCT_BUG.
Это отдельный Mac результат plugin11.0.1, а не Windows вердикт.
Подтверждённый ранее дефект отображения формул также открыт.

## Новый checkpoint — 15.10, 15:15 (Барнаул)

**NOT_READY**, предрелизные проверки продолжаются. Published audit336:
28 RAW_PASSED /27 RAW_FAILED /4 SKIPPED /277 NOT_RUN;8runner errors отдельно.
Это31 дополнительный actual outcome относительно исходных308NOT_RUN.
Сохранён `remaining-v6-published-audit.json`; unpublished последний case report
не добавлен к denominator и будет повторён при resume. RAW_FAILED не равно27багам.

Новый корпус пользователя53слайда/21тип: штатный converter создал53hostOLE,
strict исходные данные совпали53/53. Native menu Save не изменил файл:
на диске0OLE. Первый тест1FAIL67.4s, cleanupPASS, оригинал неизменен.
Причина пока исследуется: focus/окончаниеconverter/history; restartNOT_RUN.
Добавлены8oracle guards и E2E, отдельный UI completion и native Save focus guard.
610unitPASS до последних4focusguards;22launcherunitPASS, Swift compilePASS.
[Исследование корпуса и доказательства](r7-macos-corpus53-conversion-2026-10-15.md).
Ни эти unit, ни успешная конвертация в памяти не меняют релизный вердикт.

## Продолжение полного прогона — 15.10, 14:40 (Барнаул)

NOT_READY сохраняется; найденный дефект не отменяет остальные проверки.
В работе точное возобновление всех308caseID. Последний сохранённый snapshot:
336=23RAW_PASSED+18RAW_FAILED+3SKIPPED+292NOT_RUN. Это учёт actual execution,
не18продуктовыхдефектов и не полная приёмка23функций. Полный прогон не завершён.
Mac адаптер исправляет native выделение/RMB, XLSX host, Windows backend import,
native Save, открытое контекстное меню при Quit и transient x2t discovery.
566unitPASS; guardsx2t18PASS. Две100percentarrow и дополнительныеMekko/Waterfall
проверки прошли с nativeSave/OLE/newPID/reopen. Версии payload прежние.
[Текущий протокол и ограничения](r7-macos-remaining-308-2026-10-15.md).


## Итог повторной проверки — 15.10.2026

Итоговые проверки:58/58 Node PASS,531/531 framework unit PASS (7.5s),
TypeScript/lint PASS,2/2 проверки карты PASS.

Все пять индексов SocratiCode готовы, watchers активны. Core: Full index completed,
4893 chunks/1226 files; desktop:3423/204; methodology:167/86. Реальный linked search
после завершения выполнен. Pre-task exit0 без FAIL; остаётся WARN о различии
MAX_FILE_SIZE_MB профиля одноразового клиента и существующих индексов. Модель,
размерность и коллекции не менялись; предупреждение не скрыто.

Усиленный независимый Mac повтор: arithmetic и zero —2FAIL/0skipped/51.7s.
Исходное число и формула введены клавиатурой; перед native Save проверено появление
OLE-модели в документе. Оба сценария полностью прошли Save → disk → новый PID → reopen.
`=5-5` сохраняет вычисленное0 и формулу, но ячейка продолжает показывать1.
Это устраняет прежнюю неопределённость save gate для нуля. Evidence:
`charts-autotests/artifacts/r7-macos/formula-native-seed-qualified.json` и
`Mac-formula-display-{arithmetic,zero}-native-save-restart-179204{6340696,6367590}.pptx.formula-display.json`.

Windows default collection336/336. Прерванная Mac серия опубликовала27групп:
17 RAW_PASSED +8 RAW_FAILED +3 SKIPPED +308 NOT_RUN =336; отдельно8runner errors.
RAW_PASSED не равен принятому функциональному PASS, RAW_FAILED не равен дефекту.
Полный предрелизный набор и дополнительные конфигурации не завершены.
Аудит: `artifacts/r7-macos/windows-isolated-20261015-audit.json`.
Открытие связанной книги запускает второй процесс Р-7: требуется отдельная
квалификация multi-document адаптера. Чужие документы не закрывались.

Лицензирование реально использовало два ключа через общий GitLab ledger:
300всего/31использован/269свободно. Повторная выдача не выполнялась.
FREE→ENTERPRISE/restart и ENTERPRISE→FREE/restart подтверждены метаданными и
export flags; независимая визуальная приёмка watermark не завершена.
Один cleanup assertion расходится с последующим состоянием; он читает первый
iframe один раз и пока не доказывает продуктовый дефект. Отдельный read-only
role probe `bar-license-role-probe-1792046249049.json`: FREE, PASS, без
активации/деактивации. Ключи в отчёт не включены.

**Р-7 Mac: NOT_READY** для проверенного plugin11.0.1, Р-72026.1.2/macOS27.2arm64.
Блокер: MAC-R7-FORMULA-DISPLAY-001. Даже после его исправления необходимы
оставшийся regression и визуальные/лицензионные oracles. MS Office ожидает
исправленный пакет по указанию пользователя.


## Релизный вердикт Р-7: НЕ ГОТОВА / NOT_READY

Текущий проверенный Mac пакет Р-711.0.1 не рекомендован к выпуску.
Подтверждён [MAC-R7-FORMULA-DISPLAY-001](BUG-MAC-R7-FORMULA-DISPLAY-001.md):
после ввода формулы ячейка показывает прежнее число, хотя вычисленное значение
и диаграмма уже изменились. Например, `=10+5-7` даёт8, но пользователь видит1
в таблице даже после сохранения и нового запуска Р-7. Windows verdict не перенесён.

Собственный Mac набор формул:5FAIL/0skipped,255.5s. Для8/20/−2/1.5 полностью
исполнены native Save → OLE → новый PID → reopen; дефект отображения сохраняется.
Для0 stale display подтверждён после Enter, дальнейший save/OLE gate не прошёл,
причина отдельно UNKNOWN. Эти5падений относятся к одной группе поведения,
а не автоматически к пяти разным дефектам.

Ранее20типов create/model-save/reopen и6input/fill/XLSX проверок дали положительные
результаты в указанных ниже границах. Они не отменяют найденное расхождение.
Весь Windows336-case набор и дополнительные конфигурации ещё не аттестованы
на Mac; отдельные adapters/лицензионные/визуальные сценарии не закрыты.
Поэтому даже после исправления формул потребуется завершить оставшийся scope.

Инфраструктура: hooks/SocratiCode code fixes58/58Node PASS; framework521/521unit
PASS29s, typecheck/lint PASS. Это не продуктовые тесты. Первичные source индексы
ещё строятся; общий infrastructure gate не объявляется PASS до их готовности.
Причины и проверки восстановления.
Проверки MS Office по указанию пользователя отложены до исправленного пакета.

Ниже сохранён прежний checkpoint как история; его NOT_ASSESSED и MS/keys
формулировки не заменяют этот актуальный самостоятельный вердикт Р-7.

MS Office Mac получил [отдельный вердикт после восстановления](ms-office-macos-recovery-verdict-2026-10-15.md):
установка с разрешённым доступом выполнена, но исходные server/manifest не
проходят проверку на этом окружении; Office E2E BLOCKED_ADDIN_STARTUP.
Тестовая книга ключей получена (271 доступный), ключи не расходовались.

## Текущий предрелизный checkpoint

**Mac release readiness: NOT_ASSESSED — полный набор ещё исполняется.**
Результаты ниже расширяют первоначальный pilot, но не закрывают весь release scope.

| Область | Подтверждённый результат | Ограничение |
| --- | --- | --- |
| 20 типов диаграмм | 19 PASS в общей серии и Gantt PASS в отдельном ретесте | Создание, сохранность модели, native Save, OLE и новый процесс; геометрия всех типов не аттестована |
| Ввод с клавиатуры | PASS для -1, 0, 1, 1500.25 с сохранением и повторным открытием | Clipboard, пустые/некорректные значения и undo/redo требуют отдельных результатов |
| Заливка | PASS для #2F80ED и alpha65 у выбранного сегмента | Не полная проверка оформления и не пиксельный oracle |
| Импорт XLSX | PASS для literal значений 10.25/-12/0/18; исходная книга не изменена | Формат 0.00 подтверждён только в preview; native picker и все переходы не закрыты |
| Закрытие без сохранения | PASS отдельного Mac-теста, 27.6s | Только принадлежащий тесту документ; исходный файл побайтно неизменен |
| Windows default набор на Mac | Collection 336/336; квалификационная серия 4/4 PASS | 23 случая заблокированы предпосылками адаптера; основная серия 313 ещё идёт, промежуточные падения не объявлены дефектами |
| Дополнительные конфигурации | Собраны 18 пакетов, 43 запуска сценариев | Collection не является выполнением; runtime ещё требуется |
| MS Office Mac | Все 204 публичных файла payload совпали с MS pkg10.1.0 | Приватный ключ исключён из чтения. Регистрация и работа в PowerPoint/Excel ещё не подтверждены |

Доказательства находятся в `charts-autotests/artifacts/r7-macos/` и
`artifacts/ms-macos/package-installed-identity.json`. Полный построчный реестр:
[Mac parity](macos-windows-parity-2026-10-15.md).
Перенос Windows expected-failure отключён: он остаётся справочной annotation,
а проверка на Mac сохраняет строгие assertions.

## Первоначальный pilot — исторический результат

**Первоначальная Mac release readiness: NOT_ASSESSED.** Ни один Windows verdict не используется
как Mac verdict. Проверен один самостоятельный R-7 Mac integration-сценарий;
MS Office и остальные функциональные области не аттестованы.

Basis: macOS27.2/arm64, Р-7 приложение2026.1.2, Р-7 plugin11.0.1 из pkg задачи28554
от5октября;203/203 static assets совпали. Shared server побайтно совпал с MS pkg10.1.0.
Payload→source SHA UNKNOWN. Исходники build/v12 не назначаются oracle Mac-пакета.
[Исследование и risk/state/domain model](macos-independent-research.md).

| ID | Собственный Mac результат | Объём и evidence |
| --- | --- | --- |
| MAC-PAYLOAD-001 | MATCH | Автоматический gate203/203 + service MS variant; package SHA в reference/report. Это identity check, не functional acceptance |
| MAC-LIFECYCLE-001 | PASS | Обычные положительные literal данные одного bar сохраняются в OLE и читаются после нового запуска |
| MAC-SAVE-002 | PASS | Реальное native меню RU «Файл → Сохранить»: enabled, AXPress, disk read-back, новый PID/reopen |
| MAC-DATA-003 | NOT_TESTED | Native typing/clipboard, ноль/знак/пустые значения/overflow, undo/redo |
| MAC-XLSX-004 | NOT_TESTED | Mac picker/Cancel, missing/restore, refresh и сохранение |
| MAC-TEXT-005 | NOT_TESTED | Переносы, mixed fonts, Mac geometry; Windows TEXT-HEIGHT-001 не является Mac FAIL |
| MAC-LICENSE-006 | ORACLE_REQUIRED | Контракт Mac ролей/переходов и применимость ключей не подтверждены |
| MAC-MSOFFICE-007 | NOT_TESTED | PowerPoint host и его собственные Save/reopen/links |

MAC-LIFECYCLE-001 и MAC-SAVE-002 — два свойства в одном сценарии,
а не два независимых теста. Два новых запуска:26.4s и22.8s, оба PASS.
Независимые expected: A=10/15,B=24/18; сравнение с OLE file и новой editor-сессией.
Вход задаётся через Luckysheet API; Save native; Cmd+S не исполнялся.
Полная модель оформления/все типы диаграмм/визуальный regression не покрыты.

Runtime receipt: меню Save enabled=true, shortcutCharacter=S, modifiers=0,
keyboardExecuted=false. Реальная ОС27.2/arm64; renderer MacIntel/en-US/DPR2,
viewport1710×945, UA рекламирует Intel Mac OS X10_15_7/Chrome109/AscDesktopEditor7.4.0.
Это characterization; UA не доказывает actual engine или фактическую ОС/CPU.

Долговечные ignored evidence в charts-autotests/artifacts/r7-macos:
`bar-persistence-1792030453463.pptx` и одноимённые `.manifest.json`, `.payload.json`,
`.runtime.json`, `.native-save.json`, `.after-restart.png`.
Ранние прогоны до native меню остаются отдельным host-Save pilot.

Технические проверки фреймворка:486/486 unit PASS8.8s, Python4/4 PASS,
typecheck/scoped lint PASS. Это качество framework, не product coverage.
Pre-commit git/secret checks PASS; Windows package-path hook FAIL сохраняется.
Новых Mac product defects в этом ограниченном сценарии не подтверждено.

Следующая работа: самостоятельные Mac-эксперименты с native вводом/Save/Cancel,
потом locale-dependent числа/даты и XLSX с собственными expected. Для каждого
кейса сначала applicability, flow/риски/oracle, затем код и Mac verdict.


### Продолжение v7: независимая классификация

Промежуточный аудит336:32 RAW_PASSED /42 RAW_FAILED /5 SKIPPED /257 NOT_RUN.
Серия продолжается. Результаты rounded-selection с неуспешным Ctrl-click на Mac
требуют adapter retest; недостающий -darwin visual baseline — ORACLE_GAP,
автоматически созданный actual не принимается как expected. Эти ошибки
не увеличивают число подтверждённых продуктовых дефектов. Подготовлены12 CF
inputs;7 независимых Excel color sidecars пока не подготовлены.
Вердикт остаётся NOT_READY по подтверждённым формульному и conversion Save
дефектам и незавершённому regression. Подробности — в протоколе оставшихся308.


### Mac input qualification и продолжение248

Framework0dc99cb опубликован,651/651unitPASS13.2s, typecheck/lint PASS.
Новые native tests:1PASS/1FAIL;6exact selection states bar/groupedBar
подтверждены trusted Meta без Ctrl. FAIL grouped модели оставлен строгим:
добавляется default datasetOptions.barsIsSecondCompositeScale=false.
Это observation с supporting source evidence, не новый подтверждённый bug.
[Квалификация и ограничения](r7-macos-native-selection-qualification-2026-10-15.md).

v7 опубликован:336=32RAW_PASSED+51RAW_FAILED+5SKIPPED+248NOT_RUN.
v8 `windows-candidate-specs-NexkM8` продолжает248 с сохранёнными caseID,
исходными assertions и19hash Mac adapter source. Уже измеренные adapter gaps
не переименовываются в PASS; отдельные ретесты будут иметь новые receipts.
Mac verdict NOT_READY остаётся: два подтверждённых дефекта и незавершённый
полный regression/визуальные/лицензионные oracles. MS Office Mac ждёт пакет.

## Продолжение: native ввод и Save

Четыре Mac проверки полной замены, commit, disk и reopen в новом PID PASS.
702unit PASS; полный336 checkpoint:34RAW_PASSED/63RAW_FAILED/5SKIPPED/234NOT_RUN.
CF повтор прошёл Save/restart, но FAIL проверки условных цветов.
[Доказательства и границы](r7-macos-native-edit-save-qualification-2026-10-15.md).
NOT_READY сохраняется: два подтверждённых дефекта и неполный предрелизный прогон.
