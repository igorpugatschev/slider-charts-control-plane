# 28302 — Диаграммы. Форматы дат

Вердикт: **FAIL в Р‑7** по релизному контракту форматов дат, 07.10.2026.
[Research gate](task-28302-release-research.md),
[поздние требования релиза](task-28554-context.md).
Три исходных monthly формата прошли отдельные проверки; FAIL относится к
поздним root замечаниям1040088 / 1040086 и не объявляет эти monthly проверки
неуспешными.

| Проверка | Статус и граница |
| --- | --- |
| `MMMyyyy`, `MMMyy`, `MM.yyyy`, 1/2/31мая2026 | PASS в ранее записанном релизном прогоне: `май.2026`, `май.26`, `05.2026` |
| Contemporary weekday `ddd dd.mm.yyyy` | FAIL: `пн 05.10.2026` вместо `Пн 05.10.2026`, import и restart |
| Custom `h:mm:ss AM/PM`, перед/на/после полудня | PASS отображения 11:59:59AM / 12:00:00PM / 12:00:01PM |
| Тот же формат около полуночи | FAIL: `23:59:59 PM`, `0:00:00 AM`, `0:00:01 AM` вместо11PM / 12AM / 12AM |
| Числовые serial и коды weekday/AMPM форматов | PASS в шести AMPM и одной weekday ячейке |
| Quoted `"AM/PM"`, значения14:07:04 / 12:00:00 | PASS: буквальный суффикс,24-часовой вид, restart |
| Неизменный General20 сосед и SHA исходника | PASS |
| Запись одной OLE, native Ctrl+S и полный restart | PASS lifecycle; отображения сохраняют указанные FAIL |

Дефекты: [BUG-R7-DATE-001](BUG-R7-DATE-001-weekday-case-lost.md),
[BUG-R7-DATE-002](BUG-R7-DATE-002-ampm-uses-24-hour-clock.md).
Oracle независим от formatter продукта: текст root сообщения1040088 требует
заглавный weekday,1040086 —12-часовой час при AM/PM. 05.10.2026 является
понедельником, Excel serial46300. Ранний пример05.01.1900 из переписки не
копируется как календарный oracle: Excel1900 weekday compatibility отдельно
UNKNOWN. Полночь12AM и полдень12PM определяют expected граничных строк.

Первичный слой свежего теста — E2E редактора закрытого XLSX и PPTX persistence,
баровая диаграмма. Actual Preview driver выбирает файл/лист/диапазон API;
системный диалог не включён. Dynamic fixture проверена по ZIP/XML: numeric
serial и custom numFmt. AM/PM ExcelJS builtin19 преобразован в действительный
custom164, поэтому дефект не выводится из неоднозначной локализации builtin.

## Пять техник и остаток

- Эквивалентность: три monthly режима, короткий weekday,12-часовой AMPM,
  буквальный quoted суффикс; General контроль.
- Домен: формат × дата/время × позиция × import/restart. Три monthly режима
  и свежие closed-XLSX случаи имеют отдельные evidence; их не смешивать в
  утверждение одного полного GUI сценария.
- Границы: начало/конец мая и первые/последние метки в monthly проверках;
  ±1сек около12:00/00:00, одна/несколько исходных ячеек в свежем тесте.
- Позитивное: expected monthly строки, корректные полуденные AMPM строки,
  raw values, числовые форматы, сохранение и restart.
- Негативное: quoted AM/PM сохраняет24-часовое отображение, соседи и источник
  не меняются. Cancel, недатированная метка и invalid-date ввод NOT_RUN.

Требование1038138 (single/subset/all/mixed selection, отображение текущего
выбранного формата), другие места применения в Gantt/doughnut и все date-menu
переходы ещё не покрыты полностью. Не объявлять их PASS этим вердиктом.
Source feeds eb5c5c51 / 8a987e15 проиндексированы; source содержит кандидаты
исправлений, но payload→source commit UNKNOWN, runtime FAIL остаётся.

## Evidence

Сводка `charts-autotests/artifacts/release-28554-date-time-import-20261007.json`:
3 FAIL,1PASS без expected-failure masking; сырьё:
`date-time-import-weekday-1791351439895.json`,
`date-time-import-ampm-boundaries-1791351500753.json`,
`date-time-import-quoted-ampm-1791351551857.json`.
Monthly evidence: `release-28554-month-formats.json`.
Тест и команда повтора: [вердикт28142](task-28142-r7-verdict.md).
