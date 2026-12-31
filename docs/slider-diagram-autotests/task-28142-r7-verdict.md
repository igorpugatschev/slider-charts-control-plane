# 28142 — Диаграммы. Сохранение формата Excel при копировании и привязке данных

Вердикт: **FAIL в Р‑7**, подтверждён 07.10.2026. Основание:
[требования](task-28142.md), [research gate](task-28142-release-research.md).
Источник обязан сохранять числовое значение и формат в редакторе данных;
оформление подписи самой диаграммы не обязано совпадать с Excel.

Повторён существующий
[BUG-R7-BAR-031: импорт времени добавляет сутки](../../../charts-autotests/docs/bugs/BUG-R7-BAR-031-imported-time-adds-day.md).
В действительном XML исходника B2 = `0.5242592593`, формат `hh:mm:ss`.
После штатного Preview и после native Ctrl+S / полного restart значение
`1.524259270834591`: добавлены примерно 86400 секунд. Вид `12:34:56` и
код формата верны, поэтому одного визуального сравнения недостаточно.

| Проверка 07.10 | Статус |
| --- | --- |
| XML исходника: raw numeric и действительный numFmt | PASS |
| Время без даты: сохранение raw serial при import/restart | FAIL, BUG-R7-BAR-031 |
| Вид времени и его формат при import/restart | PASS |
| Дата с коротким днём недели, raw serial46300 | Число/формат PASS; регистр FAIL, BUG-R7-DATE-001 |
| Custom AM/PM, шесть границ полудня/полуночи | Числа/формат PASS; три отображения FAIL, BUG-R7-DATE-002 |
| Quoted `"AM/PM"`: литерал сохраняет 24-часовой вид | PASS, два значения после import/restart |
| Соседи General20, неизменный SHA источника | PASS во всех четырёх сценариях |
| Native Ctrl+S, новая запись с одной OLE, полный restart | PASS как подготовка persistence-проверок; значения выше сохраняют отклонения |

Подробности новых отображений:
[weekday](BUG-R7-DATE-001-weekday-case-lost.md),
[AM/PM](BUG-R7-DATE-002-ampm-uses-24-hour-clock.md).

Первичный слой — E2E через реальный редактор и сохранение PPTX; XLSX/лист/
диапазон подготовлены API существующего Preview driver, системный файловый
диалог не проверялся. Новые исходники eb5c5c51 / 8a987e15 обновлены и
проиндексированы; соответствие установленного payload source commit UNKNOWN.
Наличие исправления в source не переопределяет наблюдение runtime.

## Пять техник и границы покрытия

- Эквивалентность: time-only, contemporary date/weekday, custom12-hour,
  quoted literal, General control. Builtin19 и custom AM/PM разделены:
  ExcelJS builtin19 заменён действительным custom164 до импорта.
- Домен: тип ячейки × формат × час × import/restart; bar и закрытый XLSX.
  Не переносить результат на открытый Р‑7 источник, clipboard или другие типы.
- Границы: 11:59:59 / 12:00:00 / 12:00:01 и 23:59:59 / 00:00:00 / 00:00:01;
  одна и несколько ячеек, первые/последние позиции диапазона.
- Позитивное: числовая дата, формат и соседние General значения, сохранение
  и restart; independent expected serial из XML и календарной даты.
- Негативное: quoted `"AM/PM"` не является переключателем12-часового времени;
  исходный файл и контрольные соседи не меняются. Повреждённый XLSX NOT_RUN.

Недостаточность полного покрытия не отменяет воспроизведённый FAIL.
Открытый источник/clipboard, обновление формата, все варианты меню числовых
форматов, переносы многострочного текста и пустые диапазоны требуют отдельных
проверок. Старая custom-date ошибка на builtin14 после исправления fixture
NOT_REPRODUCED; не переиспользовать её как основание этого вердикта.

## Evidence и повтор

В `C:/home/qa/slider/charts-autotests/artifacts/`:

- `release-28554-date-time-import-20261007.json`: 3 FAIL, 1 PASS, 210 секунд;
  expected failures не использованы.
- `date-time-import-time-raw-1791351384480.json`: raw и display до/после restart.
- `date-time-import-weekday-1791351439895.json`.
- `date-time-import-ampm-boundaries-1791351500753.json`.
- `date-time-import-quoted-ampm-1791351551857.json`: PASS.

Тест: `tests/r7-desktop/date-time-import-release.spec.ts` в charts-autotests.
Статические typecheck и targeted ESLint PASS. Запуск из корня framework:

```powershell
$env:SLIDER_R7_RUNNER_ENABLED='true'
npx playwright test --project=r7-desktop tests/r7-desktop/date-time-import-release.spec.ts --workers=1
```
