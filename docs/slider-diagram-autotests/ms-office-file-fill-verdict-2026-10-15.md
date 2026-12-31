# 28132 «Диаграммы. Подтягивание цвета ячеек»: MS Office, 15.10.2026

Основной native GUI-сценарий заливки из закрытого XLSX — **PASS** в PowerPoint
на Windows, Slider Diagram 12.0.0-rc.1, включая сохранение включённой настройки
и цветов после полного перезапуска PowerPoint. Это ограниченный verdict,
не приёмка всех маршрутов 28132. В Битрикс ничего не отправлено.

## Версии и основание

PowerPoint 16.0.20430.20146; MSI12.0.0, editor12.0.0-rc.1.
Installed `editor.js` SHA256:
`631775820A1C2A9A3F82BBE1B226E94E087CC6A05908E1E8875572ECEFBDFCD3`.
Core `8270b9b2ae181bb92824be79118b83e2f4cc76ed`, desktop
`2855c8374574c6d5cff44056a25d521ee457d851`; mapping payload→commit UNKNOWN.
Source не изменён. Прочитаны актуальные удалённые статусы CP/FW, включая
Mac-продолжение308; результаты Mac plugin11.0.1 к Windows не применяются.

Данные: `charts-autotests/artifacts/ms-file-import-independent-20261015/cf-priority-boundaries.xlsx`.
Хеш и OOXML сверены с manifest в предыдущем независимом анализе; значения
B2=2,C2=5,D2=6, правила для B2:D2: priority1 `<6` blue, priority2 `>2` red.
Импорт A1:D2 листа «Данные». Остальные категории/ряды новой stacked bar остаются
контролем отсутствия побочного изменения. Ожидаемый цвет задан буквально:
2→blue,5→blue,6→red. Product evaluator для вычисления expected не вызывается.

## Алгоритм и связи SocratiCode

Health GREEN, core3709 chunks, graph1189/4373; desktop2434,194/268;
incremental completed, оба watchers active. Выполнены context/linked search,
symbol/flow/graph/impact и exact-content verification.

1. Правила XLSX попадают в file link; `applyImportedConditionFormatsToData`
   сортирует их по возрастанию priority. Низкоприоритетное правило не заменяет
   уже установленную conditional fill. При повторном расчёте восстанавливается
   исходная заливка, затем вычисляется новая.
2. `chartJSChartSpreadsheetAdapterBase.updateFromSpreadsheetCellData` переносит
   `cell.bg` в `contexts.colorCells.colors[dataset][index]`.
3. `barChartDataServiceBase` вызывает `resolvedDatasetsColor`, учитывая порядок
   категорий и исходный dataset index; далее `toResolvedColorsFill` →
   `toResolvedExtendedColor`. Только `fromTable=true` подставляет цвет ячейки.
4. В градиенте оба color stops разрешаются отдельно. Если табличный источник
   включён лишь для одного цвета, второй остаётся самостоятельной настройкой.
   Яркость/прозрачность применяются после выбора источника цвета.
5. `barChartUtils.resolveDatasetsBackgroundColor/useGradientBars` формирует
   canvas gradient внутри сегмента. Поэтому exact RGB(0,0,255) в каждой точке
   не является oracle при сохранённой яркости второго цвета -40.

Подтверждённые узлы: `applyImportedConditionFormatsToData` имеет callers в
editor, spreadsheet controller, link service и тестах; граф evaluator содержит
3 imports/8 consumers. `resolvedDatasetsColor` имеет3 callers в bar/grouped/
waterfall. `toResolvedExtendedColor` имеет13 callers; graph colorSchemeUtils
8 imports/18 consumers, impact depth1 —62 files. Это широкая общая зависимость,
а не доказательство runtime всех типов диаграмм.

NO_SYMBOL для object method `resolveDatasetsBackgroundColor` и protected
`updateFromSpreadsheetCellData`; их edges проверены exact source. В flow
evaluator ложные разрешения `Set.add` в `utils.add` и Array.map в посторонний
map не используются как доказательство; runtime chart mapping проверен receipt.

## Чистый GUI и независимая квалификация измерений

MS-сеанс владеет PowerPoint/Sky/CDP9335. Этот анализ не меняет GUI/runtime.
После чистого импорта, двух Cancel/reopen и полного restart модель содержала
нужные цвета, но `fromTable` был OFF: theme-заливка в этом состоянии ожидаема.
Её нельзя объявлять потерей CF.

В новом процессе PID31760 через legend→palette штатно включён табличный
источник **для обоих цветов** ряда. Модель подтверждает два `fromTable:true`.
Screenshot `ms-native-cf-file-fill.png` показывает blue/blue/red. Независимо
сверены geometry и pixel receipts:

- Уникальный видимый несистемный dataset origin.datasetIndex=0.
- Размер canvas1079×540, CSS1079.4×540.1; преобразование координат учтено.
- Три пробы каждого сегмента:20/25/30% ширины и середина высоты;9/9 внутри
  canvas и фактических сегментов, не на подписи/границе. Высоты1.9168/4.7919/
  5.7503 CSSpx: сегменты малы, но эти конкретные пробы пригодны.
- Для2: RGBA(0,0,224…235,255); для5:(0,0,223…232,255);
  для6:(223…233,0,0,255). Яркость отличается из-за градиента, hue и приоритет
  соответствуют независимому oracle. Screenshot просмотрен отдельно.

Evidence ignored в `charts-autotests/artifacts`: `ms-native-cf-file-fill-geometry.json`,
`ms-native-cf-file-fill-pixels.json`, `ms-native-cf-file-fill-model.json`, PNG.
`ms-native-cf-file-fill-disk.json` — поддерживающая проверка SaveChart/CtrlS.
Дополнительно независимо разобран XML самого PPTX: chart model точно равна
`ms-native-cf-file-fill-model.json`, оба fromTable сохранены, цвета blue/blue/red,
правил в link2.

PowerPoint PID31760 штатно закрыт; новый PID24176 запущен в14:41:58.
В own PPTX выбран второй слайд и штатный Edit. Независимо сравнены
`ms-native-cf-file-fill-reopened.json` и pre-save model: точное равенство,
изменённых top-level keys нет. Сохранены 2/5/6/70, оба fromTable, цвета и link
с двумя правилами. Screenshot `ms-native-cf-file-fill-reopened.png` просмотрен:
2/5 синие,6 красный, соседние сегменты сохранили theme. Инструмент снимка
не изменяет chart; получение модельных receipts используется только для чтения.

## Что исключено как ошибка теста

- Старые raster failures на nonfinite/слишком малой geometry или sample вне
  canvas не доказывают неверный цвет продукта.
- Счётчик цветов таблицы и model colorCells не заменяют видимый canvas.
- Цвет соседнего/system dataset, подписи или рамки не является цветом сегмента.
- Theme fill при OFF и смешанный градиент при одном fromTable не являются
  воспроизведением заявленного сценария с обоими источниками из файла.
- Пустой `contexts.spreadsheet.conditionFormats` после reopen не доказывает
  потерю правил: два правила сохранены в `dataLinks[0].conditionFormats`.

## Покрытие и границы вывода

Классы: one-match2/6, overlap5; домен priority×scope×value×два gradient stops;
границы равенства2 и6 проверены (операторы строгие),5 ниже6; позитивный импорт
и отображение; негативный контроль OFF не должен сам включать table fill.
Полная boundary triple1/2/3 и5/6/7 этим GUI-примером не закрыта. Обратный
порядок правил, unsupported conditions, blank/error, другой source scope,
clipboard/live Excel, все виды CF/диаграмм — NOT_RUN в этом отдельном verdict.

Применены карточки K-KANER-ORACLE-INDEPENDENT, K-COPELAND-BOUNDARY-TRIPLE,
K-TANG-STATE-INTEGRATION, K-TANG-E2E-USER-RESULT,
K-TANG-VISUAL-STABLE-PROPERTIES; conflicts пустой. Boundary gap сохранён явно;
референсный продукт дополнительно не требуется для установленного ожидания.

Р-7 этим новым результатом не проверен. Excel host — NOT_RUN. Старый Р-7
BUG-R7-CF-001 и весь объём28132 не закрываются одним PowerPoint PASS.

## Завершение проверки

| Чек-лист, Windows PowerPoint 12.0.0-rc.1 | Результат |
| --- | --- |
| Импорт закрытого XLSX, данные и priority1/2 | PASS |
| OFF сохраняет theme; native включение обоих gradient stops | PASS |
| GUI и9 валидных interior pixel probes:2blue/5blue/6red | PASS |
| SaveChart/CtrlS: независимый exact XML read-back | PASS |
| Полный restart, native Edit: exact model и видимые цвета | PASS |
| Остальные маршруты/условия/оригинальный Р-7 fixture | NOT_RUN здесь |
| Excel host и новый Р-7 GUI повтор | NOT_RUN здесь |

Нового product FAIL нет. Исходный priority конфликт на значении5 в проверенном
MS PowerPoint маршруте не воспроизведён. Полный объём28132 остаётся частичным;
расширение suite принадлежит MS-сеансу. Отдельный отчёт гонки импорта:
[cellUpdated](ms-office-import-race-verdict-2026-10-15.md).

## Проверки документов и среды

`git diff --check`, собственный CP codemap generator и `--check` PASS.
Pre-task/post-task hooks без FAIL. WARN относятся к совместным dirty trees,
чистым detached source feeds вместо ожидаемой hook ветки master и текущей
incremental индексации CP после правок документов. Source индексы GREEN,
watchers активны; проверки/конфигурации не отключались. Чужие изменения
сохранены. Отчёт локальный; общий Git commit выполняется согласованно с MS-сеансом.
