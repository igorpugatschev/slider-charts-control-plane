# Линия: 26926, 28074, 28434

Core dcbd0ebb, desktop 77c4e687; payload→source UNKNOWN. SocratiCode green,
watchers active, контекст требований получен из карточек и release context.

## Независимые контракты

- 26926, сообщение 1007196: заливка сегмента берётся из второй ячейки отрезка;
  раньше окрашивался лишь маркер. Требуется настоящее cellFill/привязка.
- 28074, результат 1006848: первый клик — вся линия, второй — один отрезок;
  Ctrl добавляет несколько и позволяет выбрать один без прежнего выделения.
  Меню отдельное; его цвет/стиль меняют только выбранные отрезки. Легенда
  и старые диаграммы сохраняют работоспособность.
- 28434: на графике >5 линий последовательный выбор цвета через легенду
  должен работать и на пятой линии. Сообщение «случайно исправил» — не oracle PASS.

## Алгоритмы и зависимости

LineSegmentSelectionController.getHovered: текущая selection/ctrl, проверка
point hit, LineSelectionService.findSegmentIndex → endpoint segment index.
LineSegmentContextMenu.getContext → getSelectedLineSegments/resolveOriginSegment
→ applyLineSegmentColor/Border → setSegmentOption → controller.update →
segmentBorderColor/Dash/Width → Chart.js line segment style → canvas/OLE.
LegendItemMenu.setColorFillProp synchronizes line dataset+all segment indices.
cellFill в FillColorSelect устанавливает fromTable=true; обычный accent с этим
flag не заменяет проверку настоящего меню cellFill.

SocratiCode symbol/flow getContext и applyLineSegmentColor подтверждены;
полиморфный update показывает чужие Table/Label кандидаты — DYNAMIC_RUNTIME,
они не доказанные вызовы line. Impact lineSegmentContextMenu depth2=0 не
доказывает отсутствия использования; runtime menus подключены динамически.
getMajorLineColor callers lineContextMenu и radar, graph style helper —
9 consumers включая line data service/data/selection/menus. LegendItemMenu
graph — 13 imports и legend/index consumer. Exact-content уточнило пути выше.

## Модель до реализации

| Техника | 28434 | 26926/28074 |
| --- | --- | --- |
| Эквивалентность | обычные 4, порог 5, >5 (6) серий | whole/single/Ctrl multiple, solid/table fill, positive/negative/blank |
| Домен | серия×порядок×legend/color×restart | origin/runtime indices×segment selection×цвет/стиль×restore |
| Границы | 4/5/6 линий, первая/пятая/последняя | 1/2/3 точки, первый/последний отрезок, 0/1/несколько selected |
| Позитивные | реальные меню, каждый цвет виден, save/restart | выбранные свойства/маркер и линия соответствуют ячейке конца |
| Негативные | отмена, соседние серии и значения не меняются | невыбранные отрезки не меняются, ESC/пустые данные |

Первичный слой E2E; test fixtures через API, действия через пользовательские
обработчики и CDP pointer. Independent color oracle — выбранный swatch и
пиксели линии, значения защищены отдельно. Модель сериализатора — supporting.
Для 28434 достаточно полной последовательности 4/5/6, отмены и restart;
26926/28074 дополнительно требуют table/legacy fixtures, не закрывать их этим
тестом легенды. Сетевые/авторизационные роли NOT_APPLICABLE для локального цвета.

## Продолжение 06.10

28074: native pointer проверки 2/3/4 точек PASS, включая единственный отрезок,
Ctrl добавление/снятие, цвет и толщину выбранных участков, ESC, неизменность
соседей/данных/легенды и restart. Один внутренний файл editor 11.0.0 также
сохранил данные и легенду. В нём уже есть segmentOverrides; он не доказывает
совместимость файлов до появления этой возможности и прежнего внешнего вида.
Полный вердикт открыт.

26926: GlobalStylePanel.setUseCellColors меняет три fromTable в theme defaults;
save сохраняет локальную тему, без cloud save. Настоящий checkbox включился
через label и штатный handler. Первый прогон остановился на предпосылке:
setCreationOptions сравнивает JSON.stringify объектов и зависит от порядка
ключей. Отказ этой предпосылки не является продуктовым дефектом линии.
Повторная проверка восстанавливает исходное false через GUI; дополнительно
нужны явные assertions размера импортированного диапазона, canvas и persistence.
Первое наблюдение цвета правильное, но оставшиеся значения default вне диапазона
не позволяют считать его достаточным покрытием границы двух точек.
