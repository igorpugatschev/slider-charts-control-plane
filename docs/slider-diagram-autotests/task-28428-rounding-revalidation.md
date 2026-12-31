# 28428 — повторная сверка геометрического предела скругления

08.10.2026. Уточнение пользователя: скругление не обязано иметь полный радиус;
оно зависит от ширины и высоты верхнего участка гистограммы, алгоритм — в source.
**Малый видимый радиус сам по себе не является багом.** Текущие rounding expected
не требуют полукруга по всей ширине и не нуждаются в изменении фреймворка.

Source basis core `dc11d699ad34cb9ea553e546594891e882e8f7a3`, desktop `b3ad513d`,
framework basis `4ff9cf7`; installed payload→source commit UNKNOWN. Worker GUI/unit/Git
не выполнял. ROOT позже получил nativeOLE PASS58.4s: disk3unique и fullrestart
native editor3models, receipt1791448400922. OLE риск не выводится из радиуса.

## Исследование и freshness

SocratiCode health OK: DockerQdrant/nativeexternalOllama/nomic доступны.
Core GREEN3462 chunks, graph1146files/4215edges, watcheractive, возраст графа18417s.
Context search найден прежний отозванный BAR018 и подтверждённые all/min,
subset/max правила; linked search нашёл `barChartUtils.ts`, rounding-oracle и
его unit examples. Запрос symbolsRadius завершился ошибкой approval-review
deadline, без вывода об unsafe. `fallback_reason=TOOL_TIMEOUT` для точечной
сверки symbols/flow/impact/dependencies; это не overallTOOL_UNAVAILABLE.
Новые массовые MCP запросы не запускались: очередь была перегружена.
Существующий общий graph metadata GREEN; приведённые ниже конкретные связи
подтверждены exact import/call чтением, не выдуманным Markdown AST.

## Input → размеры сегмента → предел → состояние → вид

1. Numeric datasets и размеры chart/scale формируют настоящий BarElement
   `width,height`. Это пиксельная геометрия **сегмента**, а не полная сумма
   столбца; source `src/utils/chartjs/barChartUtils.ts:289–299` возвращает
   `min(abs(width),abs(height))/2`.
2. Target определяется `barChartUtils.ts:255–261`: Element для отдельных
   элементов, Stack для внешних концов стека, Edge для внешних краёв.
   `:309–331` получает применимые boundary datasets и для shared выбирает
   минимум их пределов, для independent максимум. `:481–502` проверяет
   roundUpper/roundLower по stacktop/bottom; внутренние непригодные сегменты
   не задают радиус. Source учитывает и другой внешний конец стека;
   уточнение о верхнем участке не трактуется как запрет этого существующего
   алгоритма или новый top-only контракт.
3. UI `src/menus/options/bar/selectRoundedBarOption.ts:11–17` имеет range0..100,
   step0.1; это процент допустимого предела, не пиксельный радиус и не обещание
   полного полукруга. `barContextMenu.ts:329–333` выбирает selectionreference:
   all→min(sharedMaxRadius), subset/single→max(independentMaxRadius).
4. `barContextMenu.ts:684–735`: actualRadius=reference×percent/100;
   all пишет shared style/percent; partial пишет каждому столбцу собственный
   percent=(actualRadius/independentMaxRadius)×100 с clamp0..100.
   Неизменённые столбцы при переходе из shared сохраняют прежний actualradius.
5. `barChartDataServiceBase.ts:270–285` config→useRoundedBars→
   resolveRoundedBarForRender; `barChartUtils.ts:427–479` runtime sharedmin или
   индивидуальный columnmax→requestedradius; `:506–583` маска физических углов
   зависит от horizontal/reverse/roundUpper/roundLower/Edge.
   `optionsUtils.ts:5–13` ограничивает углы; `borderDashDrawer.ts:375` и
   `helpers.barConnector.ts:65–66` используют min(width,height)/2.
   Конкретный final Chart.js renderer clamp — внешний dependency; независимый
   expected теста ограничивает каждый применимый элемент его геометрией.
6. OLE сохраняет style/dataset percents; после reopen геометрия может быть
   пересчитана. Изменение пиксельного радиуса без нарушения актуального процента,
   маски/геометрии не считается дефектом. `roundedBarShared` сам по себе не oracle.

Иллюстративные **пиксельные** входы renderer, не прямой пересчёт raw4 в4px:

| width / верхний height | Верхний максимум | Expected при100% independent |
| --- | --- | --- |
| 40 / 4 | 2px | Верхние углы не больше2px, даже если столбец целиком очень высокий |
| 40 / 24 | 12px | Не больше12px |
| 40 / 80 | 20px | Насыщение шириной; здесь возможен полукруг по ширине |

All с sharedlimits2/12/20 даёт reference2 и одинаковый допустимый requested2.
Subset с independentlimits10/20 даёт reference20; меньший столбец clamp10,
каждый его верхний элемент дополнительно clamp своим2/12/etc.
Ожидать радиус20 во всех верхних участках в таком subset неправильно.

## Проверка существующих expected

- `src/scenarios/bar/rounding-oracle.ts:50–55`: собственный literal геометрический
  предел minabswidth/height/2; `:109–131` считает sharedmin/independentmax;
  `:133–187` allmin/subsetmax и индивидуальный clamp; `applicableRoundingCorners`
  исключает внутренние углы/неподходящие элементы, учитывает orientation/reverse.
  Он не вызывает production barChartUtils для expected.
- `bar-rounded-selection-regression.spec.ts:36–40` явно закрепляет allmin,
  singlelarger, subsetmax+geometryclamp. Исходная zeroGeometry задаёт размеры,
  applied UI percent — фактический вход; expected сравнивает допустимые углы,
  а не полукруг всей ширины. Наличие маленького верхнего сегмента учитывается.
- `bar-rounded-percent-regression.spec.ts:442–476` использует тот же expected;
  `:695–710` fullRadius означает значение приUI100%, проверяет finite/zero/
  growth; **не требует width/2 независимо от height**. Strictgrowth относится
  к фиксированной применимой fixture/percent sweep, не к смене геометрии.
- `tests/unit/scenarios/rounding-oracle.spec.ts:130–153` уже имеет literalexamples:
  upperheight4→radius2, увеличение внутреннегоheight20→80 радиус не меняет,
  upperheight24→radius12. Unit не запускался, проверена структура expected.
- Shared fixture `ROUNDING_DEPENDENCY_DATA`: upper4/4/24/24, lower totals20/70/
  20/70, full totals24/74/44/94 — независимо варьирует верх/низ/полную сумму.
  Ее raw числа не приравниваются к pixel heights; измеряется initialgeometry.

Классификация: **малый radius — EXPECTED_SUPPORTED_BEHAVIOR** при выполнении
геометрического clamp; fullcircleassumption отсутствует. Framework/source не
изменялись. Runtime конкретной новой сборки и OLE restart этим source аудитом
не объявлены PASS. Остаток ROOT: native lifecycle готовых OLE моделей, не новый
radius regression и не отдельная Bitrix задача.
