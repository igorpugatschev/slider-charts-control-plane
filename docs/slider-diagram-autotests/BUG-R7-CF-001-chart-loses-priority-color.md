# BUG-R7-CF-001: диаграмма теряет цвет правила с высшим приоритетом

07.10.2026. Задача28132 «Диаграммы. Подтягивание цвета ячеек».
Серьёзность: неверное оформление данных без предупреждения. Нарушение
подтверждено дважды в установленном Р‑7; исходники продукта не изменялись.

## Воспроизведение

1. В глобальных настройках включить «Использовать заливку из прикрепленного
   файла», сохранить через штатную видимую кнопку.
2. Создать bar, импортировать оригинальный XLSX `Лист1`, диапазон B3:E9
   через настоящий preview/apply.
3. Проверить сегмент, соответствующий E4=5. В исходном OOXML для E4 действуют
   оба правила: priority1 `<6`, синий5B9BD5; priority2 `>2`, красныйFF0000.

Expected: сегмент синий — применяется priority1. Oracle — независимые значения
и правила оригинального файла, контракт28132 и
[порядок CF](https://learn.microsoft.com/en-us/office/dev/add-ins/excel/excel-add-ins-conditional-formatting).

Actual: сегмент красный. Число5 и привязка правильные; импортированная клетка
имеет backgroundFF0000, Chart.js element background `rgba(255, 0, 0, 0.91)`.
Независимый backing pixel `[254,9,3,253]` подтверждает красную отрисовку.
Контроль C4=3, где действует красное правило, показал красный сегмент.
Глобальная настройка возвращена к исходному значению: false в первом прогоне,
true в повторе; оба артефакта подтверждают settingRestored=true.

## Доказательства и ограничения

- Original fixture SHA256:
  `7C646172686B1EE0A6942C24C3E1CE9A2CA0AE61DFABE9152C31FFB9F9E9ABF9`.
- `release-28554-conditional-chart-original-native-20261007.json` — FAIL;
  per-case `conditional-chart-original-1791358585015.json`.
- `release-28554-conditional-chart-priority-repeat-20261007.json` — повтор FAIL;
  per-case `conditional-chart-original-1791358929010.json`, failure PNG/trace.
- Старый `conditional-priority-release.spec.ts` проверял canvas **Preview**,
  где E4 синяя; chart color был явно NOT_RUN. Его PASS не является PASS диаграммы.
- Coreeb5c5c51, desktop8a987e15; Р‑7 Desktop2025.4.1.1604. Payload→commit UNKNOWN.

Source candidate: importedConditionalFormattingEvaluator применяет несколько
совпавших правил и перезаписывает background. Это поддерживающая гипотеза,
а не доказанная причина installed payload. Индексы/значения/CF metadata
сверены; неверный crop не подтверждён. Четыре внутренних CF записи не считаются
отдельным багом: исходное красное правило имеет три disjoint диапазона.

Границы, повторное обновление, сохранение/restart и другие CF типы фиксируются
отдельно в [исследовании28132](task-28132-release-research.md). Исходный дефект
не подменяется ними и не объявляется исправленным по Preview.
