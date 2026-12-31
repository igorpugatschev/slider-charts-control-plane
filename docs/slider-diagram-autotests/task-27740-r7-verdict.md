# 27740 «[Диаграммы]. Некорректное поведение стрелок разницы на линейной диаграмме»

07.10.2026. **PASS подтверждённого объёма 27740 в Р‑7.**
Coreeb5c5c51/desktop8a987e15, installed payload→commit UNKNOWN.

Карточка требует создать видимую стрелку разницы уровней после очистки двух
первых рядов line. Message1002958 добавляет сохранение привязки при скрытии
строк line/area и area без начальных пустых/скрытых рядов. Перемещение строк
описано как прежний обход ошибки; общий регресс перемещения концов и иных
семейств стрелок относится к отдельной 28306 и здесь не объявляется закрытым.

| Проверка | Статус |
| --- | --- |
| Line:2 первых пустых ряда, level между оставшимися A/B | PASS: первая/средняя/последняя категория |
| Line:1 первый пустой ряд, level средней категории | PASS: A25→B55, +30, видимость и attachment |
| Line: native создание, видимость canvas, конечная геометрия/подпись | PASS; total3 дополнительных случая также PASS |
| Native отмена preview через Escape без новой стрелки | PASS |
| Скрыть/восстановить1 или2 посторонних заполненных ряда line/area | PASS4 сценария |
| Raw origin A/B, attachment к их реальным видимым точкам | PASS до/после hide/restore и restart |
| Значения, соседние ряды и serialized endpoint origins сохраняются | PASS |
| Area:0 начальных пустых/скрытых рядов, native level | PASS обязательный отдельный сценарий |
| Фактический1OLE/new mtime и полный restart | PASS: line exact arrow/data projection; hide full model, hide и restore сохранялись отдельно |

Точные квитанции в `charts-autotests/artifacts/`:

- `release-28554-line-native-boundaries-durable-20261007.json`:6PASS,
  line blank2 ×level/total ×first/middle/last.
- `release-28554-arrows-hide-canonical-styles-20261007.json`: line/count1 и
  area/count1 PASS; два count2 в этой старой квитанции FAILED на предпосылках.
  Весь старый manifest не объявляется зелёным.
- `release-28554-arrows-hide-two-host-canonical-20261007.json`: count2 line/area
  полный2PASS после исправления identity/default-style fixture предпосылок.
- `release-28554-area-native-no-blank-20261007.json`:1PASS/69.576s;
  `line-arrow-native-area-0-level-positive-1791376386136.json`.
- `release-28554-line-one-blank-boundary-20261007.json`:1PASS/67.210s,
  skipped/unexpected/flaky0; `line-arrow-native-line-1-level-positive-1791376924111.json`.
  Exact raw input имеет один первый пустой ряд и A/B25/55; до/после restart
  caption+30/visibletrue, pixelDelta88, фактический disk1OLE/exact arrow/data projection.

Пять техник выполнены в относящемся к карточке объёме: классы пустых,
заполненных/скрытых и обычных рядов; домен line/area ×создание/cancel/hide/
restore/save/restart; границы первой/последней категории,0 начальных пустых
рядов area,1/2 line и1/2 посторонних скрываемых рядов; позитивное native
создание/видимость/привязка; негативная отмена без объекта и операция скрытия
посторонних рядов без смены концов. Неизменные данные — дополнительный invariant,
а не замена negative действия.

Независимый oracle: выбранные именованные A/B с известными raw values,
стрелка видна и присоединена к соответствующим rendered points; native hide
не заменяет endpoint соседним рядом. Runtime dataset ordinals могут измениться,
поэтому защищены raw origin и attachment, а не равенство screen indices.
Для line положительная разница задана арифметически; area проверяет геометрию,
идентичность концов и неизменность подписи при hide/restore. Абсолютная area
арифметика UNKNOWN: caption area0 `-25` наблюдался, но его правильность не
аттестована. Card1002958 требует устранить смещение, не задаёт формулу area.

Границы PASS: начальный offset0/1/2 проверен представителями area0/line1/line2;
каждая комбинация этих offsets с каждым типом не заявляется пройденной.
Скрытие самого endpoint, signed/zero caption policy и прочие семейства/
перемещение концов здесь не аттестованы. Общая
разница28306 и её cross-family regression остаются отдельной задачей.
[Research и source flows](task-line-arrows-release-research.md).

08.10 уточнение после указания пользователя о source contract: для точной
area/positive/empty0/start1/LEVEL fixture прежняя арифметика UNKNOWN снята.
Исходные25/55 дают накопительные rendered уровни80/55 и expected−25;
новый строгий native repeat1PASS в
`release-28554-area-level-stacked-source-contract-20261008.json` подтвердил его.
Прочие пары/форматы Area этим не аттестованы.
[Общий регресс28306 завершён](task-28306-r7-verdict.md).
