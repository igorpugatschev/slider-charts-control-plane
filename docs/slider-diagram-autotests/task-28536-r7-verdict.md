# 28536 «Диаграммы. Частичное изменение текста метки»

**Текущий переаудит08.10: INSUFFICIENT_EVIDENCE**, прежний продуктовый FAIL
для freeze отозван. Нужен независимый UI/IPC heartbeat и native hit-chain;
потеря ответов одного CDP socket не доказывает зависание редактора.
Частичный font/color и соседи PASS остаются действительными.
[Актуальный реестр](release-28554-bug-revalidation.md).

07.10.2026. Вердикт **FAIL**:
[BUG-R7-TEXT-001](BUG-R7-TEXT-001-whole-selection-freezes-editor.md).
Проверен установленный Р‑7; payload→commit UNKNOWN. Достаточное основание FAIL —
повторённая потеря отзывчивости редактора при штатном whole native drag после
частичного оформления, с независимым mixed-selection контрактом.

| Проверка | Результат |
| --- | --- |
| Double click и native prefix А/АБ, bar и Table literal | PASS до whole шага |
| Полужирное/цвет только выбранных1/2 символов | PASS |
| Остаток БВГ/ВГ и сосед, исходные Table raw11/22 | PASS до whole шага |
| Native caret focus, empty selection/menuhide, reselect текущего bold | PASS в последнем whole наборе; предыдущий Table1 menu candidate сохранён в research |
| Whole4 mixed text native drag | FAIL четыре раза; guarded bar1 repeat подтвердил move2/hit/focus |
| Mixed menu после полного выделения | NOT_RUN из-за потери ответов |
| Завершение edit, exact native disk/1OLE/mtime/restart | NOT_RUN после дефекта |
| Ctrl+B и protected raw Table value | Отдельные domains; default меню, raw ORACLE_REQUIRED |
| Остальные line/composite/area/bubble/doughnut/radar labels | NOT_RUN этим набором |

Пять техник применены в [дизайне](task-28536-release-research.md), с явными
ограничениями исполнения:

- Эквивалентность: prefix1/2 и whole mixed4; editable literal bar/Table;
  protected raw — отдельный непокрытый класс.
- Доменное: renderer×selection length×font/color×selection/menu transition;
  source raw values/сосед защищены, persistence domain не достигнут.
- Границы:1символ,2символа и весь4символьный текст; zero-selection переход
  выполнен, остальные длины/переносы строк NOT_RUN.
- Позитивное: native partial font/color, reselect, точный prefix и остаток PASS.
- Негативное: пустое выделение не должно оставлять активное selection menu;
  этот переход проверен. Невалидные входы и protected raw editing NOT_RUN.
  Неизменность соседей сама по себе не названа negative input тестом.

Подтверждённый объём — достаточный FAIL, не полная аттестация функционала.
Квитанции: `release-28554-partial-native-whole-20261007.json` (4FAIL),
`release-28554-partial-whole-hit-phase-20261007.json` (guarded repeat),
per-case `partial-label-bar-1-1791369445294.json` и before-whole PNG.
Карточка `.reports/bitrix-context/28554/28536.json`, сообщения1030114/1031406.
Root UNKNOWN; зависание всего Р‑7/Windows не доказано. Keyboard control будет
добавлен отдельной characterization, без снятия наблюдаемого drag FAIL.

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

## Проверенный corrected keyboard control

`release-28554-partial-keyboard-precision-corrected-20261007.json`:
1PASS,0unexpected,0skipped,57.393s (66845). Явный keyboard mode подтвердил
whole/mixed menu, prefix/remainder/protected values, exact model/1OLE/mtime
и restart с computedCSS precision0.001px. Это отдельная characterization
клавиатурного пути; whole mouse drag FAIL/BUG-R7-TEXT-001 сохраняется.
Диск/restart теперь подтверждены для этого bar1 keyboard control, а не
недостигнутого hanging mouse пути/всех renderer domains.
