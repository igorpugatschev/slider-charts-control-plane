# BUG-R7-DATE-002 — AM/PM сохраняет 24-часовой час на границах

Подтверждён07.10.2026, Р‑7, bar, штатный closed-XLSX Preview.
Root28554 сообщение1040086 требует12-часовой час при AM/PM;
суффиксPM не допускает `14:07:04 PM` вместо `2:07:04 PM`.
Тест использует действительный custom `h:mm:ss AM/PM`, numeric serial46300
с дробью суток. XML сырья проверен до GUI; это не локализуемый builtin19.

## Воспроизведение и результат

1. Импортировать созданную тестом книгу «Даты», A1:G3, в новую bar.
2. B2:G2 содержат6числовых дат/времён, третья строка — General20 контролы.
3. Прочитать редактор, native Ctrl+S, одна OLE, полный restart и повтор.

| Время | Expected | Actual import/restart |
| --- | --- | --- |
| 11:59:59 | 11:59:59 AM | 11:59:59 AM, PASS |
| 12:00:00 | 12:00:00 PM | 12:00:00 PM, PASS |
| 12:00:01 | 12:00:01 PM | 12:00:01 PM, PASS |
| 23:59:59 | 11:59:59 PM | 23:59:59 PM, FAIL |
| 00:00:00 | 12:00:00 AM | 0:00:00 AM, FAIL |
| 00:00:01 | 12:00:01 AM | 0:00:01 AM, FAIL |

Raw serial сохранены с допуском меньше0.01сек, форматы сохранены;
General20 соседи и SHA источника неизменны. Негативный контроль quoted
`hh:mm:ss "AM/PM"` PASS: `14:07:04 AM/PM`, `12:00:00 AM/PM` до/после restart.
Литерал не должен включать12-часовой режим.

Evidence: `charts-autotests/artifacts/date-time-import-ampm-boundaries-1791351500753.json`,
quoted контроль `date-time-import-quoted-ampm-1791351551857.json`;
сводка `release-28554-date-time-import-20261007.json`. Тест
`tests/r7-desktop/date-time-import-release.spec.ts`, `ampm-boundaries`.

Source exact formatter содержит `hour % 12 || 12`, но соответствие установленному
payload UNKNOWN (feeds eb5c5c51 / 8a987e15). Runtime причина UNKNOWN;
source-исправление не считается runtime PASS. Builtin19, форматA/P, открытый
источник, другая локаль и форматменю NOT_RUN.
Пять техник и ограничения: [28302](task-28302-r7-verdict.md).
