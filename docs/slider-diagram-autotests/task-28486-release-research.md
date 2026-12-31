# 28486 — массовое выделение дат задач Ганта

Контракт карточки: выделяются несколько дат задач, появляется меню,
изменения применяются ко всем выбранным датам; старые диаграммы не ломаются.
Результат 1026618: поведение как массовое выделение задач, пакет Р‑7.
Core dcbd0ebb / desktop 77c4e687, payload→commit UNKNOWN, health/status green.

SocratiCode: symbol SelectionManager, caller Gantt.svelte:381; taskDateLabel
supportsMultiSelection=true. Native ctrl → hover/preSelection → toggleSelection
→ selection.items → GanttTaskTimeStampMenu.getContext activeTasks → изменение
каждой dateLabel + updateTask + defaults → DOM/OLE. Menu symbol/flow подтверждены;
AST map/getContext cycle — кандидаты, фактические Array.map проверены точным
чтением. Impact меню 0 не доказывает неиспользование: graph 10 imports,
consumer menus/ganttChart/index.ts; dispatch динамический. Нужны соседние
тесты обычных задач/вех, потому что selectionManager общий.

| Техника | План / независимый oracle |
| --- | --- |
| Эквивалентность | single/subset/all, совпадающие/разные настройки, старый файл |
| Домен | selection×позиция×режим start/end/start-end×формат×font/color×restart |
| Границы | 0/1/2/3 выбранных дат, первая/последняя, Ctrl toggle |
| Позитивные | текст/геометрия DOM соответствуют выбранным пунктам меню |
| Негативные | ESC, неизменные невыбранные даты, интервалы задач и соседние элементы |

Primary Р‑7 E2E. Fixture API только подготовка задач, native CDP для выбора;
menu handlers проверяемые действия. Date timestamps независимы от label style,
для yyyy oracle — год входного timestamp, не копия форматирующего алгоритма.
Для позиции — относительная геометрия; model property supporting. Полный PASS
требует меню, persistence и совместимость старой модели. Отсутствие старого
визуального эталона фиксируется как отдельный остаток, не молчаливый PASS.

Три primary сценария 1/2/3 даты PASS: Ctrl toggle, ESC без изменения модели,
top (геометрия), start и yyyy (текст), неизменные соседи/интервалы, native save
и restart. Menu ESC требует KeyboardEvent.code; SelectionManager — key.
Старый неверный event оставлял меню, поэтому прежние перекрытия исключены.

Расширение: остальные позиции и режимы, hide, font 18 pt и цвет. Source
SelectFontStyleOption → size/family/weight/color; SelectFontPropOptionBase
changed → setFont → activeTasks loop/updateTask/defaults. Пропорциональное
увеличение CSS текста и видимый цвет — primary supporting GUI; 18 pt=24 px
до масштабирования модели — дополнительный oracle стандартных единиц.
Найден исходный файл editor 11.0.0 с шестью задачами и выключенными датами;
его точная версия capture payload UNKNOWN. Intrinsic compatibility проверяет
timestamp/visibility и сохранение, но не объявляет полный visual baseline.

## Независимое ревью и усиление — 06.10.2026

Ограниченный read-only пакет передан Claude Opus 5.5 через отдельный запуск
OpenCode RouterAI с разрешения пользователя. История Codex и секреты не
передавались. Ответ модели имеет статус pending_review; решения принимает Codex.
Подтверждены пробелы: скрытые даты могли проходить при отсутствии DOM задач;
не проверялся тип выделения, точный состав Ctrl toggle и итоговая сохранность
интервалов. Добавлены assertions видимых полос старой диаграммы, taskDateLabel,
очистки выделения Escape, точных id и исходных from/to после всех операций.
Остаётся расширить проверку шрифта на subset с неизменным соседом. Замечания
про единицы шрифта и семантику конца интервала требуют разделения независимого
GUI oracle и source supporting evidence; ответ модели не является требованием.

Полный повтор дал три PASS и техническую ошибку чтения ещё не готовой модели
старой диаграммы. Следующий повтор выявил null LogicDocument до создания
диаграммы. Эти падения сохраняются в evidence, продуктовый FAIL по ним не вынесен.
Добавлено ожидание готовности модели legacy; требуется повтор с ожиданием host.
