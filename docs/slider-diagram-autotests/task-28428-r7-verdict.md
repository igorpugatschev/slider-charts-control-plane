# 28428 «Диаграммы. Закругление» — переаудит

08.10.2026. **PASS проверенного объёма; OLE-001 NOT_REPRODUCED_NATIVE_SCENARIO.**

- Геометрический oracle: применимый сегмент ограничивает радиус
  min(abs(width),abs(height))/2. All — общий минимум, subset — максимальный
  индивидуальный предел с per-element clamp; малый радиус не баг.
- Исторические all/single/subset и соседние столбцы сверены с этим контрактом.
  Новый тест не подменяет GUI-настройку процентов: style/data — явный fixture seam.
- Три различимых bar: native создание/Save, native Ctrl+M/Ctrl+S,
  SDK индивидуальные модели, exact disk1/3OLE и mtime, full restart,
  native thumbnails/doubleclick каждого OLE и exact editor3models — PASS58.4s.
- Receipt multiple-charts-native-identity-1791448400922.json.
  Разные image refs/data hashes; отсутствующий SDK binary id не аттестован.

Эквивалентность all/single/subset; домен геометрия×выбор×процент×сохранение;
границы0/100 и ограничения верхнего сегмента; позитивное сохранение3models;
негативное отсутствие взаимной подмены/неизменные соседние столбцы.
[Source paths и ограничения](task-28428-rounding-revalidation.md).
Все renderer/resize/reverse комбинации и миграция legacy не заявлены покрытыми.
Исторический общий ZIP остаётся фактом, его причина UNKNOWN; старые
API AddSlide/DOM Save оставляли seam. Прежний FAIL текущим native путём не доказан.
