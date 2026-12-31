# 28904: negative CF operators и сброс фона

08.10.2026. Связанная с28554 задача28904 «ДИАГРАММЫ. Ошибка в условном
форматирвании» создана07.10 17:13 из root chat1040994. Сообщения разработчика
08.10 04:52/04:53 сообщают source исправление и обещают новую сборку в28554.
Source core `dc11d699`, desktop `b3ad513d`; installed payload→commit UNKNOWN.
Сообщение об исправлении не аттестует установленный payload.

## Research gate

В начале аудита SocratiCode health OK, core3462/desktop2434/framework2089
green, watchers active. Выполнены context, linked source search, symbols,
flow, impact и graph; exact source подтверждает следующие маршруты.
Context28904 не был ранее выделен отдельным документом; actual карточка/chat
получены основным агентом. Requirements являются test basis, не существующие
tests. Все runtime проверки нового spec до исполнения NOT_RUN.

Ноды и рёбра current core:

- `xlsxConditionalFormattingParser.ts:6–18`: OOXML cellIs/notEqual/notBetween
  → внутренние одноимённые conditions; between → betweenness. x14 >=/<=
  mapping существует, но в этой задаче не проверяется.
- `conditionalCellValue.ts:23–31`: negative condition → operand normalization
  → type-aware compare. notEqual: результат сравнения !=0; notBetween:
  значение строго с одной стороны обеих границ. Equality обеих границ
  не подходит; переставленные bounds допускаются. Error cells, malformed
  operands, text/blank имеют отдельные ветви, исключены из минимального
  numeric ретеста, не получают произвольный expected.
- `applyImportedConditionFormatsToData`,
  `importedConditionalFormattingEvaluator.ts:5–25`: сначала restore original
  bg, если current bg ещё равен applied; удалить conditional marker; затем
  применять актуальные правила. Явную изменённую пользователем fill сохраняет.
  `:143–157` использует matchesNegativeCellCondition; `:309–314` фиксирует
  original/applied и записывает bg.
- Parser graph imports conditionalFormattingRules/conditionalCellValue,
  consumers xlsxConditionalFormatting и conditionalFormatting.test.
  Evaluator impact depth2:10 files — chartEditor, chartSpreadsheetController,
  spreadsheetLinkService, SpreadsheetLinkController, chartEditorWithSpreadsheet,
  ChartSpreadsheet, DataMerger, SheetSelection и два тестовых файла.
  Flow applyImportedConditionFormatsToData → applyDefaultRule →
  matchesNegativeCellCondition → compare/normalize → setCellBackground.
  Generic map resolution в AST не использовать как точный runtime dispatch.
- Runtime импорт: native manager/add → controlled OS picker → XLSX parser →
  native range selection/apply → merge/apply → Luckysheet rules/cells →
  chart data/colors → actual raster. Native cell edit вызывает штатный
  Luckysheet input/commit и повторную оценку. Bridge — DYNAMIC_RUNTIME;
  installed атрибуция исправлению остаётся UNKNOWN.

## Oracle и минимальная модель

Независимый numeric oracle определяется literal OOXML, без вызова product
evaluator: direct fill00B050, CF redFF0000, один cellIs rule priority1/sqrefB2.
notEqual5:4.999 red,5 green,5.001 red; notBetween4/6:3.999 red,4/5/6 green,
6.001 red. Нативные повторные переходы true→false→true проверяют, что
исходный green восстанавливается и заново применяется red.

| Техника | Минимальный случай |
| --- | --- |
| Классы эквивалентности | matching/nonmatching каждого negative operator |
| Домен | OOXML operator/operand/sqref/dxf → import → native value → table+chart |
| Границы | notEqual5±0.001/5; notBetween4−0.001/4/interior/6/6+0.001 |
| Позитивные | Один valid rule сохраняется; numeric model и actual red raster |
| Негативные | equality/endpoints не красятся; false reset; C2/D2 вне sqref остаются green; sourceSHA неизменен |

Достаточность: подтверждает только две negative numeric операции и сброс
одного direct fill после native local edit. Text/blank/error, duplicate rules,
multi-style, priority conflict, refresh, persistence и restart — NOT_RUN.
28904 не создаёт новую пользовательскую задачу: evidence относится к main28554.

## Новый spec и ограничения

`charts-autotests/tests/r7-desktop/conditional-rule-transitions-release.spec.ts`.
Собственный XLSX строится ExcelJS; negative operators отсутствуют в его
type enumeration, поэтому exact CF XML/dxf добавлены напрямую, затем
проверяются type/operator/formula/sqref/цвета/число правил и значениеB2.
Built-in library не используется как скрытый oracle.

Creation/data preparation — существующий fixture seam. Проверяемая бизнес
цепочка import/range/apply и cell editing — trusted CDP. Только OS filename
picker возвращает свой fixture path; замена восстановлена в finally.
Маркировка HYBRID_NATIVE_BUSINESS_PICKER_FIXTURE обязательна; OS dialog не
аттестован. Прямые openXLSXSpreadsheetPreview/setRangeShow/evaluator вызовы
не используются. Background/model поля не являются единственным oracle:
сравниваются реальные table canvas RGB и chart segment RGB, с CSS→bitmap
scaling, данные, правила и соседние сегменты.
После изменения значения штатный native pointerdown на chart закрывает панель
и исполняет deferred update; затем native повторно открываются данные. Панель
не закрывается искусственным API или toggle button. Это исключает известный
stale-chart тестовый сценарий, подтверждённый исследованием28604.

Настройка fromTable включается native UI и восстанавливается через UI.
Использованы exact-content native helper patterns из source-rebind-width,
conditional-chart-colors и linked-formula-move-state; исходные spec не менялись.

Запуск основным агентом из charts-autotests:

```powershell
$env:SLIDER_R7_RUNNER_ENABLED='true'
npx playwright test --project=r7-desktop tests/r7-desktop/conditional-rule-transitions-release.spec.ts --workers=1
```

Import отказ фиксируется со stage native-import как наблюдение бизнес пути;
без actual rule/chart paint он не доказывает неверный reset. TESTABILITY_GAP
target/geometry/focus отделять от продукта. Runtime verdict до запуска NOT_RUN.
Подготовительные typecheck и точечный eslint PASS. JS runtime template syntax
проверен отдельно:36 выражений PASS; обнаруженная коллизия локального имени
canvas c с context controller c исправлена до GUI.

## Первый native результат и дополнительный контроль

Прогоны основного агента:
`conditional-rule-transitions-notEqual-1791448544317.json` и
`conditional-rule-transitions-notBetween-1791448583790.json` остановились на
initial-import. Значения получены правильные:4.999 и3.999 соответственно;
rules=[]; table RGB00B050; chart RGB[0,176,78] для всех трёх сегментов.
Expected initial CF red не получен. **Reset НЕ проверен:** выполнение не дошло
до false перехода, отсутствует первое применённое правило. Это observation
negative operators missing, до независимого positive packaging control не
исключена проблема fixture/parser compatibility.

В тот же spec добавлен положительный lessThan5 control с тем же XML/dxf/sqref
и hybrid import workflow:4.999 red→5 green→5.001 green. Первый matching red
отделяет valid import packaging от общего игнорирования правил.
Теперь snapshot rules/pixels/values пишется в observations BEFORE assertions,
а failureState остаётся в receipt. Positive control до запуска NOT_RUN.
Небольшое отличие renderer green78 vs OOXML blue-component80 отдельно
фиксировать как raster discrepancy; оно не доказывает неправильный reset и
не заменяет отсутствие импортированных правил.
По решению основного агента сравнение интериора canvas использует допуск
±3 на каждый RGB канал и alpha>=250. Это ограниченная raster точность,
обоснованная наблюдённым отклонением2; independent literal XML цвета не
изменены. Red/green различие255/176 существенно больше допуска. Raw RGBA
сохраняются в receipt, ruleCount=1 и значения сравниваются точно; допуска
для отсутствующего правила или неверных data нет. Такой же pixel gate
применяется к table и соседним сегментам.

## Positive control: исправление ошибочного expected

lessThan control получил initial RED в table и chart: fixture/operator путь
действителен. Raw rules содержит два структурно идентичных lessThan объекта
с conditionValue5, priority1, cellrange row1/column1, cellColorFF0000.
Два одинаковых storage objects не интерпретируются как два разных правила
или самостоятельный баг. Gate сравнивает exact structural unique rules=1
и полный literal объект; raw rules остаётся в receipt, raw0 по-прежнему FAIL.

Chart alpha232 соответствует полупрозрачной текущей теме. Current core
colorSchemeUtils:212–221 сохраняет color/default alpha при fromTable;
colorUtils:11–15 применяет alpha/100, поэтому требование alpha>=250 для
такого fixture было ошибкой тестового expected. Задача28904 не проверяет
opacity: chart сравнивается RGB±3 и alpha>0, table RGB±3/alpha255±3;
raw RGBA сохраняется. Значение232 не подставляется как guessed независимый
контракт opacity; баг прозрачности этим тестом не аттестуется.
