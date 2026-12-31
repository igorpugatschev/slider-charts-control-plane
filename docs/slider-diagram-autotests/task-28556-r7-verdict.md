# 28556 — WEB. ДИАГРАММЫ. Сделать рефакторинг расчета размера таблицы при ресайзе.

Вердикт PASS для Р‑7: подтверждённый пользовательский объём ресайза,
роста шрифта и регрессии таблицы внутри диаграмм. Web autosave race и
исключение cellFill из web UI не входят в Р‑7 — карточка явно разделяет платформы.
Сообщение 1035520 даёт пакет Р‑7 для проверки, 1037292 подтверждает применимость.

## Версии и research gate

Core dcbd0ebb, desktop 77c4e687; Р‑7 2025.4.1.1604, текущий payload
восстановлен пользователем, 194 MSI-хэша совпали, commit→payload UNKNOWN.
Старый framework docs/qa-tasks/task-28556-table-resize.md использован как
независимая модель, а не как подтверждение старого build на новой установке.

SocratiCode health/source index green, watchers active. Context — карточка,
результат о шрифте 1035442 и существующая модель ресайза. Source search нашёл
tableChartLayout; symbol calculateEmbedTableSizes 338–400, caller
TableChart.svelte:204; flow проходит через column/min-content/text-height
helpers; impact depth2 33 файла. Graph уточнил четыре прямых consumers:
TableChartController, Selection.svelte, TableChart.svelte, TableChartService.
Exact-content проверка показала общий расчёт геометрии и отдельные причины
resize. Количество функций не используется как oracle пользовательского вида.

## Чек-лист и пять техник

- PASS: ручное сжатие одной колонки и дальнейшее сжатие к минимуму — ширина
  положительная, соседние колонки не исчезают; ручной минимум проверяется.
- PASS: уменьшение всего объекта, ненулевые размеры и сохранение отношений
  ширин после save/restart. Абсолютные CSS px при общем масштабировании
  не подменяют требование видимости и относительной геометрии.
- PASS: шрифты 14/16/18/48, текст помещается; submenu повторно открывается
  после каждого изменения. При большом шрифте строка растёт.
- PASS: узкая таблица с пустой ячейкой и одним символом A не становится нулевой.
- PASS: таблица данных 100percent (decimal/percent/custom format), foreground
  pixels>100, положительные width/height, значения/форматы и restart.
- PASS: table часть groupedBar regression, видимость/форматы/save/restart.
  Весь groupedBar тест фактически FAIL из-за двух знаков внешних подписей;
  runner test.fail не считается PASS. Этот сбой не относится к геометрии таблицы.

Эквивалентность: standalone/embedded, пустой/короткий/текст, малый/большой font.
Домен: ручная колонка/весь объект × текст/font × save/restore; границы: 20
при ручном сжатии, шрифты около 16 и 48, нулевая опасная ширина, пусто/1 символ.
Позитивные: реальная геометрия/text fit; негативные: сильное сжатие и пустые
ячейки не делают таблицу невидимой. Primary layer — E2E; unit утилит — supporting.

## Квитанции и остаточный риск

charts-autotests/artifacts/release-28554-table-retest.json — 3/3 PASS, 70.97 s.
release-28554-table-in-chart.json — 1 фактический PASS, один expected FAIL
вне table assertion. Новый geometric alignment набор 28662 — 3/3 PASS,
дополнительный контроль меню/сохранения ячеек.

Сложные merged cells, смешанный rich text и все chart types не исчерпаны;
они остаются рисками соседней задачи 28536. Сравнение WEB autosave не выполнено.
PASS относится к указанному Р‑7 объёму, не всем платформам и входным каналам.

Команды из charts-autotests:

```powershell
$env:SLIDER_R7_RUNNER_ENABLED='true'
npx playwright test --project=r7-desktop tests/r7-desktop/table-resize-regression.spec.ts --workers=1
npx playwright test --project=r7-desktop tests/r7-desktop/percent-data-table-regression.spec.ts tests/r7-desktop/grouped-bar-labels-legend-table.spec.ts --workers=1
```
