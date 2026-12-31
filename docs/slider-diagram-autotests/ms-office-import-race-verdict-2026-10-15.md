# 28554 — гонка импорта MS Office, Windows, 15.10.2026

Вердикт: **NOT_REPRODUCED** для гонки `cellUpdated` в перечисленных чистых
GUI-сценариях PowerPoint, Windows, Slider Diagram 12.0.0-rc.1. Прежний FAIL
не является подтверждённым релизным дефектом продукта. Ошибки автотеста
подтверждены отдельно. Это не утверждение об исправлении vendor callback
или невозможности всех timing interleavings. В Bitrix ничего не отправлено.

## Версии и границы

Проверяется PowerPoint 16.0.20430.20146, установленный редактор Slider Diagram
12.0.0-rc.1 из MSI 12.0.0. Core: `8270b9b2ae181bb92824be79118b83e2f4cc76ed`;
desktop: `2855c8374574c6d5cff44056a25d521ee457d851`.
Точное соответствие installed payload исходному commit — UNKNOWN.
Excel для этой гонки — NOT_RUN; результаты PowerPoint на него не переносятся.

## Алгоритм и исследование через SocratiCode

Health GREEN, индексы core/desktop актуальны, watchers работают.
Выполнены context search, linked source search, symbols, flow, impact и graph.
Исследованы `chartEditor.openLinksMergeWindow`, `chartSpreadsheetController.applyChanges`,
`addNewRanges`, `fillRange`, `spreadsheetController.setSheetValues`, lifecycle
`mount/destroy`, `chartDataLinksController.add`, `getDataHash`.

Путь: выбор файла/диапазона → preview → placement → заполнение Luckysheet →
Save: `await applyChanges()` → синхронизация conditional formats → чтение
spreadsheet в chart data → close/destroy → `afterInit` и новый spreadsheet.
Cancel также вызывает close/destroy/afterInit. Добавление link асинхронно
вычисляет hash через WebCrypto. `Promise.allSettled` не дожидается произвольных
таймеров Luckysheet и не отменяет их.

В установленном vendor callback `cellUpdated` отложен через `setTimeout(0)`
и читает текущее глобальное `flowdata[e][l]` без проверки поколения sheet
и наличия строки. Разрушение контроллера снимает собственные listeners,
но не отслеживает этот vendor timer. Аналогичная конструкция есть в source
vendor; файлы не идентичны. Installed vendor SHA256:
`F9E176AB4BC51489364D25CA48E9B536CEFCDEB8207B72FA88D47A4F1427E31B`.

Это подтверждённый риск lifecycle, но само наличие конструкции не доказывает
воспроизводимый пользовательский дефект. Для vendor `cellUpdated` — NO_SYMBOL,
AST dependency information отсутствует; применён exact-content fallback.
Graph показывает шесть потребителей spreadsheet controller и шесть затронутых
файлов chart spreadsheet controller. Некоторые polymorphic вызовы разрешены
графом неверно; фактические runtime edges проверены чтением исходников
(DYNAMIC_RUNTIME). Нулевой результат отдельного impact-запроса не означает
отсутствия зависимостей.

## Почему старый автопрогон недостаточен для FAIL продукта

Evidence находится в ignored `charts-autotests/artifacts/ms-file-import-20261015-v1`
и `ms-file-import-20261015-v2`. Основные падения были TEST_PRECONDITION:
непригодная геометрия сегмента/выход raster sample за canvas. В v1 cleanup
восстанавливал модель, но оставлял импортированный CF в живом Luckysheet.
В v2 равенство модели также не доказывало здоровье runtime.

Однако callback ошибки нельзя объяснить только finally/restore:

| Прогон | Переход и время, UTC+07 | Событие |
| --- | --- | --- |
| v1, PID 23284 | preview Cancel equality 13:16:42.351 | Event 13429 в 13:16:42.5056676, до Save и cleanup |
| v2, PID 25496 | placement Cancel equality 13:43:00.967722 | Event 13485 в 13:43:01.0075597, до Save assertions и cleanup |

Оба события: TypeError reading `0`, installed vendor 2191:52680.
Время восстановлено из trace wallTime/monotonicTime и сопоставлено с EventLog
по PID. Следовательно, отдельно проверяются Cancel → reopen, а не только Save.
Ошибки закрытия старых процессов и поздней загрязнённой сессии исключены.

## Чистый GUI: уже проверено

Сессия «MS Office портирвание автотестов» владеет GUI, Sky и CDP9335.
Нативные кнопки/диалоги используются без model setters и test cleanup.
Независимый анализ evidence выполняется без изменения живого редактора.

- SUM: A1:D2, B2=10, C2=20, D2=`SUM(B2:C2)` с cached 30.
  После native Save на графике 10/20/30, в D2 выражение `=СУММ(B2:C2)`.
  Редактор данных работоспособен, новых callback ошибок нет.
- Native F12 Save создал `artifacts/ms-native-sum-import-20261015.pptx`.
  Независимый разбор XML подтвердил значения, выражение и file link A1:D2
  листа «Данные». Полный restart ещё не подтверждён этим фактом.
- CF fixture: B2=2, C2=5, D2=6; независимый oracle blue/blue/red.
  Хеш и OOXML fixture сверены с manifest.
- Native preview Cancel: модель точно равна baseline, links остаётся 0,
  новых ошибок после marker 14:08:11.5507361 нет.
- Native placement Cancel: модель независимо сравнена с baseline и совпадает;
  новых событий после marker 14:13:01.5782167 нет. Повторный preview и переход
  в placement после обеих отмен выполнены штатными GUI-действиями.
- Native CF Save: `ms-native-cf-import-applied.json` содержит 2/5/6,
  `contexts.colorCells` blue/blue/red и два правила с priority 1/2.
  На этом screenshot file fill ещё не подтверждён: theme цвета не являются
  raster oracle для CF. После начала сценария есть только два успешных
  init-события 13527/13528, новых callback ошибок нет.
- После native редактирования соседней E2 и SaveChart/CtrlS независимый
  XML-разбор PPTX подтвердил второй chart с 2/5/6/70 и blue/blue/red;
  первый chart сохранил SUM. Промежуточный `after-user-edit.json` ещё содержал
  69: ввод был закоммичен при blur/SaveChart. Это момент снятия evidence,
  а не потеря редактирования или баг продукта.
- PowerPoint PID 20192 закрыт штатно; перед стартом проверено отсутствие
  процесса. Новый PID 31760, старт 14:21:52. SUM открыт нативно; независимое
  сравнение `ms-native-sum-import-reopened.json` с applied receipt даёт точное
  равенство модели, включая 10/20/30, СУММ и один file link. Screenshot
  повторного открытия подтверждает диаграмму без окна ошибки.
- CF также открыт нативно в новом процессе: `ms-native-cf-import-reopened.json`
  и screenshot подтверждают 2/5/6/70. Рассчитанные цвета сохранились; два
  правила находятся в `dataLinks[0].conditionFormats`. Пустой runtime
  `contexts.spreadsheet.conditionFormats[0]` отдельно не доказывает потерю
  правил. Видимая заливка из файла остаётся вне этого verdict.
- `ms-native-sum-cf-reopened-events.json` содержит две startup ошибки
  14:21:54/55: нет active document window / active presentation.
  Они возникли до открытия chart и не являются `cellUpdated`. Новых ошибок
  исследуемого callback после чистых переходов и reopen нет.

Отдельный OfficeBridge timeout после медленного системного выбора файла
не является доказательством гонки `cellUpdated` и не включён в её verdict.

## Итоговый чек-лист

| Проверка | Windows PowerPoint 12.0.0-rc.1 |
| --- | --- |
| Native SUM import → placement Save, 10/20/30 и выражение | PASS |
| CF preview Cancel → reopen, baseline неизменен | PASS |
| CF placement Cancel → reopen, baseline неизменен | PASS |
| Повторный CF import → Save, данные 2/5/6 | PASS |
| Пользовательское изменение E2 → Save, значение 70 на диске | PASS |
| Native Save → полный новый процесс → reopen обоих chart | PASS |
| Воспроизведение ошибки cellUpdated в этих маршрутах | NOT_REPRODUCED |
| Видимая CF file fill / все timing interleavings / Excel | NOT_RUN |

## Следующий шаг для автотестов

В MS harness необходимо отделять readiness после каждого Cancel от равенства
модели, проверять здоровье runtime до cleanup, восстановление spreadsheet/CF
и пригодность raster geometry. Программный facade integration нельзя выдавать
за native E2E. Ожидание фиксированного времени само по себе не доказывает
устранение lifecycle-risk. Тесты и MS execution document ведёт MS-сеанс;
этот отчёт не заменяет его qualification результатов.

Если ошибка появится вновь, сопоставлять PID, marker, callback stack и фазу
до любых test mutations. Самостоятельно открытый code risk не переименован
в подтверждённый пользовательский баг. Startup host errors рассматриваются
отдельно только при доказанном влиянии на пользовательский результат.

## Проверки артефактов и ограничения среды

`git diff --check` прошёл. Собственный CP codemap generator и `--check` прошли
с Python `-X utf8`; первоначальный запуск без UTF-8 завершился ошибкой кодировки
вывода консоли, а не валидации модели. Все три файла карты перегенерированы
совместно; чужие изменения сохранены.

Post-task hook без FAIL. WARN: совместные dirty trees CP/FW, чистые detached
source feeds вместо ожидаемой hook ветки master и текущая incremental
индексация CP после правки документа. Это не результаты продукта. Core/desktop
индексы GREEN, watchers активны; проверки и watchers не отключались.
