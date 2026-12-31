# 28132 «Диаграммы. Подтягивание цвета ячеек»: Excel Windows, 15.10.2026

**PASS** в проверенном native маршруте Excel Windows, Slider Diagram
12.0.0-rc.1: импорт → заливка обоих цветов градиента из файла → SaveChart/Save
workbook → полный новый процесс Excel → native Edit. Ошибка заливки не
воспроизведена. Это самостоятельный Excel результат, не перенос PowerPoint
PASS. В Битрикс ничего не отправлено.

## Версии и test basis

Slider Diagram MSI12.0.0, редактор12.0.0-rc.1; Office16.0.20430.20146.
Installed editor.js SHA256:
`631775820A1C2A9A3F82BBE1B226E94E087CC6A05908E1E8875572ECEFBDFCD3`.
Core `8270b9b2ae181bb92824be79118b83e2f4cc76ed`, desktop
`2855c8374574c6d5cff44056a25d521ee457d851`; mapping payload→commit UNKNOWN.
Source read-only. Свежие удалённые статусы CP/FW и новые Mac commits изучены;
Mac runtime и Windows PowerPoint не являются результатами этого Excel-прогона.

Собственная новая тестовая книга Excel; external closed XLSX fixture
`charts-autotests/artifacts/ms-file-import-independent-20261015/cf-priority-boundaries.xlsx`.
Его SHA256 `032ba594be2958f6affe529850b138924ebd1e2eec67531544a9860c0e308748`
независимо сверена с manifest. OOXML: B2=2,C2=5,D2=6, диапазон A1:D2 листа
«Данные»; priority1 `<6` blue, priority2 `>2` red. Literal expected:
2→blue,5→blue,6→red. Expected не вычисляется product CF evaluator.

## Исходники и связи SocratiCode

Health GREEN. Core3709chunks, graph1189/4373; desktop2434,194/268;
incremental completed, watchers active. Выполнены context search и linked search,
symbol/flow/graph/impact, затем exact-content reading.

Общий цветовой путь проверен отдельно:
[исследование file fill](ms-office-file-fill-verdict-2026-10-15.md).
`XLSXController.getFileSheetsData` → workbook/sheet data → placement →
`applyImportedConditionFormatsToData` (priority asc, нижний приоритет не
перезаписывает условную заливку) → spreadsheet adapter `cell.bg` →
`contexts.colorCells` → `resolvedDatasetsColor` → `toResolvedColorsFill` →
`toResolvedExtendedColor` (fromTable) → gradient canvas. Оба gradient stops
имеют собственный fromTable; яркость меняет RGB, но не приоритет правила.

Отдельный Excel host путь:

- Ribbon → `CustomChartController.OpenEditor` получает данные из Excel shape
  либо создаёт default info. `GetControllerExcel` создаёт
  `ChartEditorControllerExcel`, наследующий общий controller без override,
  затем Initialize/SetupController. COM/WebView boundary — DYNAMIC_RUNTIME.
- Native SaveChart → Excel `PasteChart`: существующий chart.Update либо
  AddNewChart → WorkbookChartsService.Create → ChartShapeFactory.Create.
  `ChartShape.Update` обновляет preview, данные и link status.
- `ChartShape.GetData/UpdateData` читает/пишет **Shape.Title**;
  `ChartShapeFactory.CreateShape` также устанавливает `shape.Title=data.Data`.
  `Shape.Fill.UserPicture` обновляет preview. Поэтому независимый disk oracle
  — `xl/drawings/*.xml` title в собственной XLSX, не PPTX tags и не Р-7 OLE.
- Workbook Save записывает эти данные; полный новый процесс и native Edit
  должны восстановить и настройки, и фактическую цветную диаграмму.

Symbol OpenEditor159–219, PasteChart298–341 и UpdateData69–76 найдены.
Flow ChartShape.Update→UpdateImage/UpdateData→CacheLinks поддерживает путь.
Graph Excel CustomChartController:8 imports/6 consumers (включая tests).
Граф ошибочно разрешает PasteChart.Update как ChartRangeShape.Update;
exact source подтверждает Model.ChartShape.Update. Нулевые callers/impact для
ChartShape — ограничение графа, а не отсутствие вызовов; ложный цикл
SetLinkSyncStatus→Update также не принимается как runtime edge.

## Методика и исключение ошибок автотеста

GUI/Sky/CDP9335 принадлежат MS-сеансу; независимый анализ не изменяет его окна,
процессы, тесты и живую модель. Mutation выполняется штатными GUI-действиями;
CDP применяется только для read-only evidence.

Чек-лист квалификации: уникальный editor нужного Excel процесса; первичный
видимый несистемный dataset; fromTable обоих stops; literal values/rules;
пробы внутри фактических сегментов и canvas с учётом CSS/device размеров;
проверка изображения отдельно от модели; Save и чтение XLSX; закрытие своего
Excel с сохранением других документов, новый PID и повторное открытие.

Theme fill до включения fromTable не является ошибкой продукта. Exact blue255
не требуется в любой точке градиента с затемнением. Сэмплы подписи, рамки,
system/соседнего ряда или вне canvas не дают product FAIL. Пустой runtime
spreadsheet CF context не доказывает потерю правил, если они сохранены в link.
Ошибка до подтверждения commit ввода не равна потере сохранённых данных.

## Текущее выполнение

MS-сеанс выполнил native загрузку закрытого файла и выбор диапазона:
предпросмотр blue/blue/red, данные применились. Через GUI включены оба источника
градиента. Независимо прочитан `ms-excel-native-cf-file-fill-before-save.json`:
chart `e41cd1cf-1b6b-4510-9cfa-b99a968cebeb`, values2/5/6/69/82/79/81,
оба fromTable=true, colorCells blue/blue/red,2правила в link. Screenshot
`ms-excel-native-cf-file-fill-before-save.png` отдельно просмотрен: сегменты
2/5 синие,6 красный; другие категории/ряды сохраняют свою theme.
Native SaveChart/F12 создал `ms-excel-native-cf-file-fill-20261015.xlsx`.
Независимый ZIP/XML-разбор обнаружил ровно одну Slider shape в
`xl/drawings/drawing1.xml`; JSON title точно равна before-save модели,
различий top-level keys нет. Значения, оба fromTable и2rules записаны.
Старый ExcelPID22648 штатно закрыт, отсутствие процесса проверено;
новый PID9148, старт14:53:46. Собственная XLSX открыта вновь, выполнен native
Edit. `ms-excel-native-cf-file-fill-reopened.json/.png` независимо прочитаны
и просмотрены: 2/5blue,6red, оба fromTable, данные и2правила в link сохранились.

Полные модели before/disk и reopened различаются только
`contexts.spreadsheet.conditionFormats[0]`:2→0. Все остальные поля совпали.
Это не потеря двух правил: они сохранены в file link. Source
`rebuildCurrentSheetConditionalFormats`693–721 сочетает stored formats и
overlay правил диапазонов из links; `getEditableSheetConditionalFormats`
730–732 исключает overlay, а sync может отдельно включать overlay.
Поэтому равенство дублирующего списка не является oracle сохранности правил.
Редактирование самих CF rules этим наблюдением не аттестуется.

Независимо сверены `ms-excel-native-cf-file-fill-geometry.json` и `pixels.json`
после restart: один видимый несистемный origin.datasetIndex0, canvas1079×539,
CSS1079.4×539.7.9/9 проб лежат внутри canvas и прямоугольников нужных сегментов,
не на текстах/соседних рядах. Высоты1.9735/4.9337/5.9204CSSpx. Для2 получены
blue224…234,alpha231 (3 пробы): это поддержка hue на сглаженном тонком сегменте,
не утверждение9opaque interiors. Для5 blue223…233 и6 red224…233 alpha255
(6 непрозрачных проб). Снимок отдельно подтверждает видимый цвет всех трёх.
Ожидание alpha255 для всех9 было бы ошибкой теста, а не дефектом продукта.

Отдельное наблюдение: EventLog22648/13602 в14:50:24.2276353 содержит
WorkbookNotOpen при COM-синхронизации связанного диапазона закрытого source.
Stack: ChartLinksService.ApplyLinkedRangeChangesSafely → ComAutomationService
→ ExcelRangeResolver.ResolveOpenWorkbookRange. Exact source запрещает
openIfMissing и сообщает WorkbookNotOpen для закрытого workbook; wrapper
перехватывает ExcelBridgeException, пишет журнал и не пробрасывает её.
Пользовательский Save/disk read-back успешен. Это не доказательство неверной
заливки, не cellUpdated и не «все ошибки отсутствуют». Обновление связи и
поведение источника за пределами этого Save/reopen требуют своего oracle.

Первый запуск Python-инспектора без UTF-8 дал ошибку stdout кодировки уже
после записи JSON; повтор `python -X utf8` успешен. Независимый XML-разбор
выше также выполнен с UTF-8. Ошибка консольного helper не является потерей
данных продукта.

## Границы покрытия

Эквивалентность: one-match2/6, overlap5. Домен: priority×scope×value×два
gradient stops×Excel host×Save/reopen. Строгие границы2 и6 проверяются;
полные тройки1/2/3 и5/6/7 не заявлены. Позитивный маршрут — импорт/цвет/Save;
негативный контроль — OFF не включает file fill автоматически, соседние ряды
не должны окрашиваться от чужих ячеек. Все прочие условия CF, clipboard/live
range, другие диаграммы, обратный порядок, blank/error — NOT_RUN здесь.

Методология наследует тот же исследованный набор oracle/boundary/state/E2E/
visual карточек, что и отдельная PowerPoint-проверка. Частичный PASS не равен
приёмке всей28132, Р-7 или всех сценариев Excel.

## Итоговый чек-лист

| Проверка, Windows Excel12.0.0-rc.1 | Вердикт |
| --- | --- |
| Native closed file import A1:D2, values2/5/6 | PASS |
| Native включение обоих fromTable, GUI blue/blue/red | PASS |
| SaveChart и сохранение XLSX, независимый XML read-back | PASS |
| Полный новый ExcelPID, native Edit, значения/настройки/правила | PASS |
| После restart GUI и9валидных hue probes, из них6opaque | PASS |
| Все вариантыCF, clipboard/live, остальные диаграммы/Р-7 | NOT_RUN здесь |

Новый product FAIL не найден в этом объёме. Error WorkbookNotOpen выше остаётся
отдельной диагностикой синхронизации закрытой книги, а не ложным filefill FAIL.

Проверки артефактов: собственный CP codemap generator и `--check`, diff check
PASS; pre-task/post-task hooks без FAIL. WARN: совместные dirty trees,
чистые detached source feeds вместо ожидаемого master и incremental CP после
правок docs. Source индексы GREEN, watchers активны, проверки не отключались.
Отчёт локальный; тесты/окна/Git MS-сеанса не менялись, общая публикация согласуется
с ним. Независимый результат PowerPoint:
[file fill](ms-office-file-fill-verdict-2026-10-15.md).
