# BUG-R7-TEXT-001: редактор перестаёт отвечать при выделении смешанного текста

**Переаудит08.10: INSUFFICIENT_EVIDENCE.** Timeout общего CDP socket не
доказывает потерю отзывчивости GUI. Независимого UI/IPC heartbeat нет;
source guard существует, protected anchors отсутствуют в literal fixture.
Причина timeout UNKNOWN. Не предъявлять как подтверждённый GUI freeze.
Ниже сохранены исторические наблюдения; их прежняя интерпретация пересмотрена.

07.10.2026. Задача **28536 «Диаграммы. Частичное изменение текста метки»**.
Установленный Р‑7 Desktop2025.4.1.1604; payload→source commit UNKNOWN.
Серьёзность: блокируется дальнейшее редактирование текста в проверенной странице.
Зависание всего Windows-приложения не установлено; JS root cause UNKNOWN.

## Воспроизведение и независимый oracle

1. Создать bar с буквенной меткой АБВГ; native double click открыть редактор.
2. Выделить А, штатным меню установить полужирное начертание и цвет.
   Остальные БВГ сохраняют исходное оформление; сосед не меняется.
3. Native click по glyph снять выделение, затем вновь выделить А.
4. Native drag от первого к последнему символу выделить всю АБВГ.

Expected: редактор продолжает отвечать, выделяется весь текст и меню показывает
смешанное начертание. Basis — постановка карточки28536: параметры выделенного
фрагмента, повторное выделение и mixed state полного текста. Message1030114
подтверждает segment labels и Table;1031406 указывает сборку после изменения
размеров таблицы. Эти сообщения не используются как source-derived oracle.

Actual: во время второго mouse move CDP Input перестаёт отвечать30s;
последующие Runtime/probe/screenshot также не отвечают. Press и move1 завершены.
В guarded bar1 начальная точка421.059/410.938, конечная455.159/410.938;
move2 на434.699/410.938 записан before, after отсутствует.
Обе конечные точки прошли strict hit внутри текущего contenteditable input
(firstHit SPAN,lastHit DIV), focus подтверждён. Предварительный screenshot
показывает неперекрытую АБВГ; меню справа не закрывает траекторию.

## Evidence и границы

- `charts-autotests/artifacts/release-28554-partial-native-whole-20261007.json`:
  четыре повторения bar/table ×prefix1/2, все whole-drag responsiveness FAIL.
- `release-28554-partial-whole-hit-phase-20261007.json` и
  `partial-label-bar-1-1791369445294.json`: strict endpoint guards и точный move2.
- `partial-label-bar-1-1791369445294-before-whole.png`: baseline до drag.
- Debugger pause frames пусты, subsequent Runtime и screenshot timeout;
  это ограничивает root analysis, но не отменяет наблюдаемую потерю ответов.
- Bar/table literal используют АБВГ; Table raw числовые значения11/22 сохранялись
  до проблемного шага. Protected raw value domain отдельно ORACLE_REQUIRED.
- Полное disk/restart частичного оформления NOT_RUN: выполнение остановилось
  раньше. Count-only save guard заменён exact models/mtime/1OLE, ещё NOT_RUN.
- Keyboard control отдельный прогон; его результат основной агент добавит
  отдельно. Он не заменяет native drag и не объявляет этот дефект исправленным.

Source hypothesis: selectionchange→adjustSelection и изменение inline span
могут породить дополнительные selection events. Protected normalization имеет
changed guard; у literal нет подтверждённых protected anchors. Стек не получен,
поэтому reentrancy/protected-loop не объявлены причиной. Coreeb5c5c51,
desktop8a987e15, SocratiCode flows/impact46files описаны в
[research](task-28536-release-research.md).

Ретест: installed fix→commit, guarded native drag bar/table1/2, весь mixed text,
пустое выделение/reselect/menu, прочие типы меток, точный disk/restart.

## Явный keyboard control, 07.10

`release-28554-partial-whole-keyboard-control-20261007.json`, per-case
`partial-label-bar-1-1791369629699.json`: keyboard whole АБВГ/mixed menu,
empty/reselect, exact1OLE/model/mtime и protected restart прошли substantive
checks. Итоговый test FAIL только exact computedCSS font-size string:
13.3333px перед save против13.3329px после restart (0.0004px). Это не
самостоятельный font-size defect; source выбранный10pt invariant сохранён.
Новая проверка сравнивает численно с допуском0.001CSSpx; все остальные
glyph fields exact. Corrected GUI NOT_RUN, control не объявлен полностью PASS.
Drag move2 responsiveness FAIL сохраняется независимо от keyboard control.
