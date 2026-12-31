# Второй независимый аудит числовых кандидатов 28554

08.10.2026. Только Р‑7. Перепроверены восемь атомарных кандидатов после
снятия LINE-001 и FORMULA-001. Публикация в Bitrix запрещена; документ локальный.
Новых GUI-прогонов этот аудитор не выполнял. Повторно прочитаны существующие
JSON квитанции и точные участки исходников. Это переоценка классификации,
а не заявление, что на ПК установлен новый исправленный payload.

## Итог

**Семь кандидатов остаются подтверждёнными в указанном объёме. BAR-015 следует
понизить до ORACLE_REQUIRED / CONTRACT_AMBIGUITY.** Потеря неизвестного
выражения фактически доказана, но прежнее ожидание обязательного сохранения
такого выражения после восстановления не доказано. Ни PASS, ни новый
подтверждённый продуктовый баг из этого наблюдения не следуют.

| Кандидат | Классификация | Проверка сценария, данных и expected | Остаточная неопределённость / следующая обычная проверка |
| --- | --- | --- | --- |
| CF-001 /28132 | CONFIRMED_PRODUCT_DEFECT, конфликт заливки приоритетов | Оригинал: E4=5 подходит двум условиям; priority1 `<6` blue5B9BD5, priority2 `>2` red. XML, preview blue и chart red различаются. C4=3 red является позитивным контролем. Квитанция conditional-chart-original-1791358929010.json фиксирует red254/9/3 вместо blue91/155/213. Source сортирует asc и затем перезаписывает bg каждым подходящим правилом: это объясняет нарушение импортированного приоритета, а не узаконивает его. | Preview/refresh использовали integration seam; native checkbox и chart raster доказаны. Не утверждать полный native импорт/restart. Обычным GUI импортировать оригинал, включить заливку из файла и сверить E4 в preview/таблице/диаграмме. |
| CF-002 /28904 | CONFIRMED_PRODUCT_DEFECT установленного runtime | notEqual5/4.999 и notBetween4..6/3.999 — конечные числовые значения в валидном B2, красная условная заливка над зелёной базовой. Exact OOXML/dxf/sqref проверены. Positive lessThan с тем же пакетом импортирует правило и красит; отрицательные правила дают rawrules0 и GREEN. Квитанции1791449561775/1791449601556. Ошибка enum библиотеки не oracle: итоговый XML проверен отдельно. | Current source уже содержит оба оператора. Lineage payload→commit UNKNOWN, поэтому sourcefix не закрывает actual. Native повтор на идентифицируемой сборке; пределы4/6 и equality5 после первичного исправления — пока NOT_RUN. |
| CF-003 /28904 | CONFIRMED_PRODUCT_DEFECT установленного runtime | lessThan5: начальное4.999 даёт RED; native ввод5 действительно меняет model на5, но table/chart остаются RED. Исходный XLSX не изменён; действует сохранённое правило на локально редактируемой ячейке. Deferred update штатно завершён pointer действием и повторным открытием таблицы. Квитанция1791449521103. Дубликаты двух одинаковых внутренних правил и chart alpha232 не объявлены багами. | Current evaluator восстанавливает original bg перед повторной оценкой. Не атрибутировать это бинарному payload. Native проверить4.999→5→4.999; обратный переход после первого FAIL пока NOT_RUN. |
| BAR-031 /28142 | CONFIRMED_PRODUCT_DEFECT, изменение числовых данных при импорте | Валидное raw XLSX0.5242592593/custom hh:mm:ss. После импорта/restart actual1.524259270834591, отображение12:34:56. Форматирование может менять вид, но добавление целых суток меняет само числовое значение; для числового ряда это не эквивалентная нормализация. XML time-only, без даты/1904, исключает неверный исходный serial. Квитанция1791351384480. | Date conversion source `getTime()/86400000+25569` и SheetJS cellDates=true объясняют путь; точный установленный виновник не доказан. Обычным GUI импортировать два time-only значения и проверить сырой General и соотношение столбцов; не ограничиваться красивым hh:mm:ss. |
| BAR-024 /28200 | CONFIRMED_PRODUCT_DEFECT; СУММ дополнительно подтверждена пользователем | Native arithmetic=10+5-7 и ru СУММ вычисляют8/20, f и formulaBar верны, но cell.m/actual raster остаются1/2. Literal8/20 — независимые контроли; General/ru-RU/raw1/2 проверены. Native save/exactdisk/restart выполнены; computed и expression сохраняются. Квитанции1791448832804/1791448884057. Прямой ручной ответ пользователя в текущем сеансе подтверждает баг СУММ(); новых runtime чисел из этого ответа не выводим. | Подтверждён прежде всего вид ячейки/raster таблицы; не расширять автоматически на неправильную геометрию диаграммы. Не смешивать с100%=. Повтор ordinary supported arithmetic/SUM на новой сборке. |
| BAR-015 /28200 | ORACLE_REQUIRED / CONTRACT_AMBIGUITY; снять признак CONFIRMED | Typed НЕСУЩЕСТВУЕТ(1) первоначально сохраняет f и #NAME?. Disk/restartSDK содержат выражение, editor rebuild удаляет его: actual достоверен. Но basis28200 требует поддерживаемые формулы и #NAME? для неизвестной введённой функции; отдельного принятого требования сохранять unsupported expression после restart не найдено. Current controller намеренно передаёт fallbackCell при restore; vendor Ou при unknown/error вызывает Mi→delete f. Это явный алгоритмический fallback, совпадающий с actual. Старый expected «любое введённое выражение обязательно доступно для исправления после restart» был более широким, чем подтверждённый контракт. | Нет достаточного основания объявить fallback явно нелогичным: unsupported/error класс может быть cached-only. Это не распространяется на поддерживаемые формулы; их выражения сохраняются в положительных контролях. Сначала установить локальный контракт для unsupported restore; до этого обычный повтор лишь подтвердит наблюдение, но не решит дефектность. |
| DATE-001 /28302 | CONFIRMED_PRODUCT_DEFECT по явному регистру | Serial46300/custom ddd dd.mm.yyyy даёт пн05.10.2026 при import/restart вместо принятого Пн05.10.2026. Receipt1791351439895 подтверждает serial/format. Регистр здесь не произвольное стилистическое предпочтение аудитора: basis основной карточки1040088 требует Пн; current formatter явно capitalize ru weekday. | Не объявлять любой locale lower-case багом вне этой договорённости. Native импорт данного custom164 и дата/регистр после reopen. |
| DATE-002 /28302 | CONFIRMED_PRODUCT_DEFECT по AM/PM clock | Custom h:mm:ss AM/PM не quoted. При23:59:59/00:00:00/00:00:01 actual23:59:59PM/0:00:00AM/0:00:01AM вместо11:59:59PM/12:00:00AM/12:00:01AM; receipt1791351500753. Noon и quoted literal AM/PM служат контролями. Basis1040086 и current formatter hour%12||12 согласованы. | Не применять 12hour к формату без AM/PM или quoted literal. Native сравнить полночь, полдень и23:59:59 на идентифицируемом payload. |

## Source и SocratiCode evidence

Basis из PROJECT_STATUS и ранее проверенного основным агентом Git:
core dc11d699ad34cb9ea553e546594891e882e8f7a3,
desktop b3ad513d45a6eca8676d56affa06e5a3b46ea56a,
framework4ff9cf7. Собственный sandbox Git source read дал Permission denied;
новая независимая Git проверка ревизий этим аудитором не заявляется.
Installed Р‑7 2025.4.1.1604/plugin11.0.1→source commit UNKNOWN.

Реальные MCP health/status: Docker/Qdrant/native Ollama/model OK; core GREEN3462
chunks/1146files4215edges, desktop2434/194/267, framework2101/343/872;
incremental завершены без изменений, все проверенные watchers активны.
Новых index reset/rebuild/watch stop не было.

Маршрут повторного исследования:

- context_search для28132/28142/28200/28302 завершён:5совпадений; linked search
  по evaluator/date/formula завершён и вернул, в частности,
  luckysheetConditionalFormatting/XLSXController/dateServices. Запросы были
  медленными, но TOOL_UNAVAILABLE не назначался. Для точных известных путей —
  exact-content verification на уже исследованных узлах; семантическая полнота
  одного широкого запроса не заявляется.
- symbols evaluator:23 узла; flow applyImportedConditionFormatsToData→
  applyDefaultRule→matchesNegativeCellCondition/setCellBackground. Graph evaluator:
  imports spreadsheetUtils/conditionalFormattingRules/conditionalCellValue,
  consumers chartEditor/chartSpreadsheetController/spreadsheetLinkService и два
  тестовых файла. Impact spreadsheetUtils depth1:95файлов.
- symbols formatExactExcelDate:383; flow xlsxToCellObject→getDateAndTime,
  resolveImportedDateFormat/formatImportedDateDisplay и locale mapping.
  AST getTime связывает одноимённые функции, не доказывает реальный Date dispatch.
- graph spreadsheetController:7imports/6consumers, включая generic adapter,
  chartSpreadsheetController и XLSXPreviewSpreadsheetController.
  Generic/controller/vendor/host переходы дополнены точным чтением;
  vendor minified функции не выдаются за полный AST symbol graph.

Exact source подтверждён:

1. `src/utils/xlsxConditionalFormattingParser.ts:6–18` — negative operator mapping;
   `src/utils/conditionalCellValue.ts:23–31` — числовые equality/bounds.
2. `src/utils/importedConditionalFormattingEvaluator.ts:5–40,130–193,309–314` —
   restore original fill, ordered application и запись applied bg.
3. `src/controllers/dataLinks/XLSXController.ts:29–39` — cellDates true;
   `src/services/luckysheetDataMapper.ts:24–35` — rawNumFmtId/forceLocale;
   `src/utils/spreadsheetUtils.ts:722–770` — Date→serial conversion.
4. `src/utils/spreadsheetUtils.ts:383–475` — ru weekday и unquoted AM/PM12hour.
5. `src/controllers/spreadsheet/spreadsheetController.ts:353–417` — снять f из
   plain values, применить формулу с fallbackCell. В
   `plugin/vendor/luckysheet/luckysheet.umd.js` exact functions Ou/Yf/Qf/Wf/Mi:
   unknown/error fallback намеренно удаляет f. Это главный новый контраргумент
   к дефектности BAR-015; не просто отсутствие документации.

## Рациональный домен и достаточность

Формулы supported arithmetic/SUM и обычные числовые data cells — рабочий домен;
100%= исключена последним решением пользователя. CF finite numeric values с
валидным dxf/sqref и одной применимой fill — рабочий домен. Custom date/time
с явными токенами — рабочий домен. Unsupported/error формула — отдельный
негативный класс, expected восстановления нельзя автоматически переносить
с supported expressions.

Пять техник сохранены: equivalence valid/invalid и supported/unsupported;
dependent domain raw×format×import×restore и rule×value×fill; boundary около5,
4/6 и midnight/noon; позитивные literal/SUM/lessThan; негативные false reset,
unknown и неизменные source/neighbours. State переходы import→edit→settle→
save→restart рассматриваются раздельно. Count8 не означает полного покрытия
декартова произведения. Новые runtime, all-functions coverage, CF restart и
полностью native date/CF-original import — NOT_RUN этим аудитом.

Основной агент интегрирует изменение BAR-015 в реестры и ручной чек-лист;
данный аудитор не менял ledger/status/FW/maps/Git. Pre-edit path hook PASS.
