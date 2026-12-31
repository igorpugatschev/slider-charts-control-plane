# 28066: ручная проверка и принятый домен линии

08.10.2026. Последнее решение пользователя имеет приоритет:
единственная точка/метка на крайней левой границе — допустимая особенность;
линейный график используется от2точек, проверка1точки исключается по принципу
рациональности. Итог LINE001: **OUT_OF_RELEASE_DOMAIN / NOT_A_BUG_BY_ACCEPTED_CONTRACT**.
Это не releaseFAIL. Прежние CONFIRMED и промежуточный INCONCLUSIVE superseded.
В Битрикс ничего не отправлять: материал пользователь передаёт после ручного просмотра.

## Ручное evidence и источник различия

Пользователь подтвердил native перенос label46 у линии с рядом
23/35/19/46/22/48, затем finitepoint23/visiblelabel после очистки остальных
значений. Одно видимое значение не доказывает одну логическую категорию,
но дальше принудительно сводить модели не требуется:1точка вне принятого домена.
Разница23vs10 не объясняет denominator0; числовое значение не определяет ширину шкалы.

Физический Excel-likegrid не надо сокращать. Driver.setData
(charts-autotests/src/r7/slider/slider-diagram-driver.ts:7712–7790) не удаляет
столбцы и не напрямую заменяет model: luckysheet.clearRange старой заполненной
области→setRangeValue нового прямоугольника. Для1категории это2×2cells.

Nativeclear/delete и spreadsheet APIchange сходятся через
chartSpreadsheetController.ts468–512→adapter.updateFromSpreadsheetData.
SpreadsheetController316–334 и spreadsheetUtils1002–1004/1227–1250 находят
последнюю meaningfulcell: value/header/formula/mergedanchor.
ChartJSChartSpreadsheetAdapterBase65–113 trimusedrange→getCellDataSource→
changeDataPointsCount; обычные offsets1/1 задаёт ChartJSChartSpreadsheetAdapter10–16.
ChartJSChartDataBase130–143 resize dataLabels/datasetvalues;
adjustDataSize157–175 также учитывает headers.

Поэтому6сохранённыхheaders с одним числом остаются6logicalslots;
очищенные unusedheaders+values дают1logicalcategory в той же физическойgrid.
Hiddencolumns — отдельный домен, не замена clear. Contexts.spreadsheet.sizes
(types/contexts.d.ts25–32) задаёт visualrow/colsizes, не usedrange.

LineChartDataService54–83 фильтрует hiddenrows/cols, pointsCount берёт из
visibledataLabels;163–186 добавляет datasetPoint для каждой позиции,
включая null. LineChartController57 задаёт linescale.
LineScale116–142 получает2parts на каждый datasetpoint:6slots даютlength1000,
1slot даёт200−100−100=0; getPixelForValue37–52 делит наpartsLengthSum.
Это **referenceonly source observation технической1categoryветви**, не дефект
в принятом пользовательском домене. Chart.js callbacks/renderer — DYNAMIC_RUNTIME.

Старая receiptfree-label-line-1-1791271644152.json/png:
modelversion16,dataLabels=[Категория1],values=[10],runtimeonepoint/radius6,
min=max0,element.xnull/NaN,skiptrue,labels[]. Это конкретное техническое
наблюдение fixture, не releaseFAIL и не актуальный nativeproductcontract.
ignoreLineScaleFactor=true присутствует в receipt; текущий source содержит
только migrationwrite приversion<11 (chartJSChartDataBase670–672) и type,
reader точным поиском не найден. Payload→source UNKNOWN; дальнейшее расследование
flag не нужно для принятого scope.

## Домен актуального checklist

Рабочий linecount>=2. Проверять finitepoints, включённые метки, nativeclick/drag,
ESC/повторный выбор, соседние точки/данные, сохранение/restart.
Для получения нужной logicalwidth очищать **unusedheaders+values**, включая
остаточные rows/formulas/mergedanchors при их наличии; не требовать физического
удаления конечной/бесконечной Excel-likegrid. Onepoint оставить referenceonly,
без блокировки релиза и без требования отдельной bugпубликации.

## Evidence/process

Core dc11d699; desktop b3ad513d; frameworkbasis4ff9cf7.
Installedpayload→source UNKNOWN. Новые MCPresults получены после задержки:
healthOK/core3462/framework2101green/watchersactive; coregraph1146/4215,
frameworkgraph343/872. Context/linkedsearch выполнены. Flow
getDataRangeWithValues→hasSpreadsheetCellData→value/formula/merged подтверждён.
Impactadapterdepth1: chartSpreadsheetController. GraphLineChartDataService:
11imports/6consumers, включая line/area/100percentArea/compositecontrollers.
Symbolsrequest вернул автоматический approvalreview deadline, поэтому
TOOL_UNAVAILABLE для этого отдельного результата; опасность действия не заявлена,
новый symbolretry не требуется для исключённого домена. Во время ожидания
fallback_reason=MCP_RESPONSE_PENDING использован для точечного exactsource.
MarkdownAST не выдуман; новых MCPmassqueries после принятияscope нет.
Preedithookallowed ownpaths. FW/карты/Git не менялись, GUI/unit/attach не выполнялись.
Изменение frameworkdomain/checklist/ledger выполняет основной агент.
