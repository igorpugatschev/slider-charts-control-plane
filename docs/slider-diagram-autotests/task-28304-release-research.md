# 28304 «Диаграммы. Вехи»: test basis

Постановка: скрывать дату вехи. Сообщение 1013958: меню маркера
«Скрыть/Добавить дату», меню даты «Скрыть»; новая веха наследует последние
настройки. 1013960 добавляет residual regression: позиция создания под
курсором и правила цветов задач. Исторический PASS не переносится на релиз.

Core dcbd0ebb, индекс complete/green. Context search нашёл реестр, source
search — GanttMilestoneMenu/GanttMilestoneTextMenu и MilestoneMark.svelte.
Symbols updateMilestone: восемь menu callers; flow → CRUD.update.
hideDate — NO_SYMBOL (arrow callback); точечное чтение подтверждает
dateVisible=false → defaults → updateMilestone. Graph menu содержит
controller, milestone type, date picker, font/fill/shadow/hotkey options;
ganttChart/index импортирует меню. Impact=0 — ограничение AST/callbacks,
не отсутствие зависимости. Связь Svelte DOM/CRUD: DYNAMIC_RUNTIME.

Путь: native marker/date click → меню → dateVisible/defaults → CRUD model
→ MilestoneMark условный DOM sg-milestone-date → OLE → restart.
Модель даты не должна измениться от скрытия. Другие вехи не меняются;
показ восстанавливает дату. Oracle основан на действиях карточки и сохранении
пользовательских данных, а не копии преобразования source.

| Техника | Случаи |
| --- | --- |
| Эквивалентность | дата показана/скрыта, меню маркера/самой даты |
| Домен | вход меню × одна/две вехи × defaults новой вехи × save/restart |
| Границы | 0 действий, 1/2 вехи, первая/последняя; соседняя не меняется |
| Позитивные | hide/show, наследование, сохранение состояния и самой даты |
| Негативные | ESC без выбора не скрывает дату, пустой клик не меняет вехи |

API допустим для подготовки вех; действие hide/show выполняется через GUI.
Тестирование создания под курсором и цветов задач — отдельный residual
charter, не закрывается API fixture. Статус: В РАБОТЕ.

## Дополнительное исследование создания — 07.10.2026

Source feeds eb5c5c51 / 8a987e15; payload→commit UNKNOWN. Реальный MCP health
PASS, core green, watcher active, граф1143files/4201edges построен заново в
текущем сеансе. Context search запроса «28304 1013960 Гант задачи цветовые
правила курсор создание» вернул нерелевантные AGENTS/matrix fragments:
RETRIEVAL_GAP именно этого запроса. Exact сохранённая карточка28304 подтверждает
1013958/1013960; linked source search нашёл GanttMilestoneMenu,
GanttService / GanttChartData defaults и GanttSpreadsheetAdapter.

Symbols GanttChartController.addMilestoneAtPoint420 / addMilestone415;
flow: native menu → event.offsetX → getDateByPosition → createMilestoneModel106
→ roundToMagnetUnit → CRUD.create → MilestoneMark DOM. Graph controller
30 imports/4 importer entries, impact depth1 семь файлов; отдельный
GanttService graph13imports/4 importer entries (один controller дублирован),
symbols11. Svelte menu dispatch/CRUD→DOM — DYNAMIC_RUNTIME. Эти запросы
подтверждают архитектуру, не нормативную формулу expected координаты.

Exact источники:

- `src/menus/ganttChart/ganttRowMenu.ts`: настоящий RMB пункт «Добавить веху»
  вызывает addMilestoneAtPoint с rowId, x=event.offsetX, showLine=false;
  «Добавить задачу» — addTaskAtPoint. TimelineMenu создаёт веху-линию отдельно.
- `src/controllers/chart/ganttChartController.ts:377,415,420`: дата из x,
  создание модели через GanttService и CRUD.
- `src/services/ganttService.ts:86,106,189`: task цвет получает theme accent,
  затем defaults.task и explicit model; milestone defaults копируются, но
  marker.color заново строится из explicit model.color / marker.color / accent.
- `src/menus/ganttChart/ganttMilestoneMenu.ts:157`: изменение marker color
  вызывает updateMilestone, но в этом callback нет setDefaults. Это кандидат
  нарушения наследования настроек, пока не runtime дефект.
- `src/chartsData/adapters/ganttSpreadsheetAdapter.ts:resolveTask`: импорт
  новых задач использует отдельное чередование accent; не переносить этот
  source алгоритм в oracle native создания задач.
- `svelte-gantt/src/entities/MilestoneMark.svelte`: x визуального SVG центрирован
  относительно left, цвет model.marker участвует в SVG и borderBottomColor.

## Независимые контракты и новый тест

1013958 прямо требует переносить **все настройки последней изменённой вехи**
на новую. Поэтому выбранный пользователем цвет marker имеет независимый oracle
наследования; это другой контракт, чем неописанные цветовые правила задач.
1013960 требует создания под курсором без постоянного сдвига вправо.

Новый `charts-autotests/tests/r7-desktop/milestone-creation-release.spec.ts`
подготовлен, но **GUI NOT_RUN**. API только создаёт две reference вехи на первой
строке. Затем native mouse меняет цвет первой, отменяет RMB меню через Escape,
создаёт две вехи на другой строке через «Добавить веху». Cursor x берётся из
фактического SVG reference. Expected — та же дата и x той reference: вычисление
getDateByPosition/snap не копируется в тест. Проверка DOM x использует2px как
инженерный допуск совпадающих отрисованных центров, не продуктовую допустимую
ошибку координат. Если viewport после создания изменился, сначала исключить
изменение layout/масштаба, а не автоматически регистрировать геометрический баг.

Проверяются выбранный marker color и фактический borderBottomColor новой вехи,
неизменность соседей, native Ctrl+S, новая запись одной OLE и restart.
Нативные события используются также для выбора цветовой палитры. Недоступность
меню/locator/hit-test — TESTABILITY_GAP, не автоматический продуктовый FAIL.

| Техника | Дополнительный тест / остаток |
| --- | --- |
| Эквивалентность | Reference/новая веха, исходный/изменённый цвет; task/веха-линия не покрыты |
| Домен | Две x-позиции × разные строки × native creation × restart; разные масштабы и ширины панели NOT_RUN |
| Границы | 0 после ESC,1/2 созданные вехи, левая/правая reference в пределах viewport |
| Позитивное | Создание ровно одной вехи за action, дата/x и наследование явного выбора пользователя |
| Негативное | ESC без выбора, неизменность reference/соседей, отсутствие случайных дополнительных элементов |

Цветовые **правила задач** из1013960 остаются ORACLE_REQUIRED: карточка не
описывает условия применения, приоритет default/theme/user rule и конкретные
expected цвета. 28132 описывает правила ячеек Luckysheet; применять их к Ганту
без evidence нельзя. Существующий API hide/show тест не закрывает ни это
требование, ни native создание под курсором. Полный вердикт28304 не назначен
этим исследованием.

Targeted ESLint и typecheck нового файла PASS; GUI исполняет основной агент
последовательно из framework:

```powershell
$env:SLIDER_R7_RUNNER_ENABLED='true'
npx playwright test --project=r7-desktop tests/r7-desktop/milestone-creation-release.spec.ts --workers=1
```
