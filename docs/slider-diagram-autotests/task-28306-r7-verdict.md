# 28306 «Диаграммы. Стрелка общей разницы в линейной диаграмме»

08.10.2026. **PASS подтверждённого объёма постановки в Р‑7.**
Карточка1014342 требует TOTAL между двумя точками Line и регресс TOTAL/LEVEL
других диаграмм. Релизные сообщения добавляют перенос концов и Area.
Дополнительная арифметическая проверка многорядной Area также завершена PASS.

Источник недокументированных правил — исходный алгоритм по указанию пользователя
08.10, кроме явно нелогичного поведения. После исследования ожидаемые значения
заданы константами; production formatter не вызывается как единственный oracle.
Core dc11d699 / desktop b3ad513d; соответствующие arrow/label/render source файлы
не изменились относительно предыдущего basis eb5c5c51. Р‑7 2025.4.1.1604,
config11.0.1; установленный payload→source commit UNKNOWN.

## Проверенный объём

| Чек-лист | Результат |
| --- | --- |
| Line: первая/средняя/последняя категория, LEVEL/TOTAL | PASS6; точные положительные подписи |
| Line: native перенос From/To для обоих режимов | PASS4; новые именованные концы/подписи и disk/restart |
| Одна серия, разные индексы0→2: 50→20 / 20→20 | PASS4: строго «−30» / «+0», LEVEL/TOTAL, фактический canvas draw подписи |
| Отрицательные входы/переход через ноль | PASS2; обе native операции и точная арифметика |
| Нулевое входное значение | PASS2; LEVEL/TOTAL, создание и disk/restart |
| Bar / GroupedBar LEVEL/TOTAL | PASS4 уникальных сценария |
| Связанные renderer ветви | PASS19 уникальных сценариев, таблица ниже |
| Многорядная stacked Area LEVEL | PASS1: raw A/B25/55 → rendered80/55 → строго−25, native создание и disk/restart |
| ESC отменяет preview без новой стрелки и изменения данных | PASS в перечисленных сценариях; строгие model guards там, где заявлена полная модель |
| Same-target, удаление и сохранение удаления | PASS LEVEL/TOTAL; полная модель и restart |
| Повтор той же TOTAL стрелки | PASS: rawcount1, тот же ID/модель |
| Начальные пустые ряды0/1/2, hide/restore1/2 | PASS объёма [27740](task-27740-r7-verdict.md) |

| Семейство | LEVEL | TOTAL |
| --- | --- | --- |
| Waterfall | +85 PASS | +40 PASS |
| WaterfallDesc | −45 PASS | +40 PASS |
| CompositeBar | +40 PASS | +40 PASS |
| CompositeGroupedBar | +40 PASS | +40 PASS |
| Butterfly | main +40 PASS | secondary +20 PASS |
| 100percent | +40% PASS | +40% PASS |
| Mekko | +160% PASS | Не входит в19 представителей |
| MekkoNonPercent | +40 PASS | +40 PASS |
| 100percentArea | +40 PASS | Не входит в19 представителей |
| Area | −25 PASS многорядной fixture | +40 PASS однорядной fixture |
| AreaUnstacked | +40 PASS | +40 PASS |

Family19 проверяет native Cancel/create, raw origin, точную подпись со знаком
и единицей, конечные координаты/видимость, source-backed attachment и неизменные
данные. SDK содержит ожидаемую модель; Ctrl+S пишет единственный новый OLE с новой
mtime; полная модель и присоединение повторно проверены после restart.
Старые Line boundary/move проверки сохраняют arrow/data projection, не весь стиль;
новые source-contract/lifecycle/family проверки используют полную модель.

## Пять техник и достаточность

- Классы эквивалентности: одна/несколько серий, положительные/отрицательные/нулевые
  значения и разница, обычные/пустые/скрытые ряды, разные семейства renderer.
- Домен: LEVEL/TOTAL × происхождение концов × первый/средний/последний индекс ×
  stacked/grouped/percent/cumulative/dual-axis × create/cancel/move/save/restart.
- Границы: первая/последняя категория, ноль и переход знака,0/1/2 пустых ряда,
  1/2 скрываемых ряда и одна содержательная серия с разными конечными индексами.
- Позитивные проверки: trusted native создание/перенос/удаление, точная подпись,
  фактическая геометрия, данные и долговременное хранение.
- Негативные проверки: ESC preview без объекта, same-target raw0, TOTAL duplicate
  raw1 и сохранение неизменных данных/соседей при операциях.

Представители выбраны по отличающимся алгоритмическим ветвям, а не полный Cartesian
перебор типов/режимов/форматов. Проверен default General/ABS0; currency, templates,
relative labelType1/2/3 и все разновидности layout этим PASS не аттестованы.
LEVEL duplicate остаётся TESTABILITY_GAP: существующая стрелка перехватывает
native target повторного создания. Старый equal-series TOTAL остановился на
совпадающих экранных точках разных рядов; баг арифметики этим не доказан.

## Квитанции и исправленные ложные остановки

Все JSON/trace/собственные PPTX хранятся локально в ignored framework `artifacts/`.
Имена manifest:

- `release-28554-line-native-boundaries-durable-20261007.json`:6PASS.
- `release-28554-line-move-from-20261007.json` и
  `release-28554-line-move-to-20261007.json`: по2PASS.
- Bar/GroupedBar union: `release-28554-bar-arrows-four-owner-fixed-20261008.json`
  содержит только BarLEVEL PASS; `release-28554-bar-total-host-diagnostic-20261008.json`
  содержит BarTOTAL PASS; `release-28554-grouped-arrows-two-host-diagnostic-20261008.json`
  содержит2PASS. Первая квитанция целиком не зелёная.
- `release-28554-line-negative-zero-meaningful-series-20261008.json`:4PASS.
- `release-28554-line-cross-zero-source-contract-20261008.json`:2PASS.
- `release-28554-line-zero-input-native-hit-20261008.json`:2PASS.
- `release-28554-line-native-lifecycle-20261008.json`: только TOTAL PASS;
  LEVEL остановился на повторном создании, не объявляется пройденным.
- `release-28554-line-level-same-delete-20261008.json`:1PASS, scope без duplicate.
- `release-28554-area-level-stacked-source-contract-20261008.json`:1PASS;
  только area/positive/empty0/start1/LEVEL, raw25/55 и rendered80/55 защищены.
  Stack обрабатывает B до A:55 и55+25=80;55−80=−25. Это не raw Line delta30.
- Family union: `release-28554-family-nineteen-exact-contract-20261008.json`
  содержит9PASS/10fixture failures; `release-28554-family-ten-canonical-fixtures-20261008.json`
  содержит6PASS/4 остановки; `release-28554-family-four-system-axis-fixtures-20261008.json`
  содержит4PASS. Независимая сверка дала ровно19 уникальных PASS type/mode/side,
  без failed старых попыток и двойного счёта. Старые manifests целиком не зелёные.

Ложные остановки: RMB попадал в datalabel/annotation; LEVEL ожидал центр вместо
source edge; neutral tick slots меняли длину при restart; Composite guard требовал
explicit type/axis вместо effective meta и не учитывал служебный system aggregate;
owned seed оставлял default100 tail строки100%=; getContext материализовал false
до первой операции. Fixture подготовка выполняется до baseline с точными guards,
не игнорирует поля в full-model oracle. Допуск геометрии3px не расширялся.
Синтаксическая ошибка QA helper исправлена и отдельно проверена; не product bug.

Полные flows/dependencies/impact/ограничения:
[Line research](task-line-arrows-release-research.md),
[family runtime research](task-arrow-family-runtime-research.md).
Новых подтверждённых продуктовых дефектов в проверенном объёме28306 не найдено.
