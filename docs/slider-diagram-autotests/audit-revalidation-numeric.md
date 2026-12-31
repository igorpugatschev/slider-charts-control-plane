# Повторный white-box аудит чисел, формул, цветов и дат

Актуализация второго аудита08.10: BAR015 ORACLE_REQUIRED, прежний широкий
expected восстановления unknown expression отозван. СУММ() вручную подтверждена
пользователем. [Текущий числовой аудит](second-audit-numeric-28554.md).
Исторические выводы ниже не переопределяют эту актуализацию.

08.10.2026. Все подтверждённые дефекты относятся к основной 28554, без новых
Bitrix tasks. Исследованы core dc11d699, desktop b3ad513d, framework 4ff9cf7.
Installed payload → source commit UNKNOWN. Исправление source не равно исправлению runtime.

SocratiCode health OK; core GREEN3462 chunks/1146files/4215edges, desktop2434/194/267,
framework2089/340/854. Watchers active; incremental framework завершён без изменений.
Context search выполнен для28132/28142/28200/28302; linked search — XLSX/CF/formulas
и changeLinksPath; symbols/flow — applyImportedConditionFormatsToData, formatDate,
HundredPercentChartSpreadsheetAdapter; graph — dateServices и hundredPercent adapter;
impact spreadsheetUtils depth1 —95files. Generic adapter methods — AST_EXTRACTION_GAP;
Luxon и host persistence — DYNAMIC_RUNTIME, точное чтение выполнено.
Карты имеют исторические locks CPb0d4cfd/framework311f00b; основной агент обновляет
обе собственные тройки после интеграции всех изменений сеанса.

## Атомарная классификация

| Кандидат | Класс | Actual receipt и независимый/scoped oracle |
| --- | --- | --- |
| CF-001/28132 original E4 | CONFIRMED_PRODUCT_DEFECT | Actual OOXML: E4=5, priority1 <6 blue5B9BD5; priority2 >2 red. Receipts1791358585015/1791358929010 дают actual chart red pixel254/9/3, C4red контроль верен; native fromTable восстановлен. Previewblue против chartred, не только внутреннее bg |
| CF below/on/above/reverse прочие цвета | INSUFFICIENT_EVIDENCE | Additional base-fill/segment sampling отдельно не исключены; не регистрировать четыре отдельных бага |
| BAR-031/28142 time-only | CONFIRMED_PRODUCT_DEFECT | Actual XLSX B2raw0.5242592593/custom164 hh:mm:ss, receipt1791351384480 import/restart1.524259270834591; ошибочно добавлены86400сек при верном виде12:34:56 |
| BAR-035 новый путь | INSUFFICIENT_EVIDENCE | Receipt1790057964084 runtime secondpath/disk+restart firstpath. Но savePresentation API AscDesktopEditor_Save+3s без mtime/exactmodel барьера; stale save не исключён |
| BAR-036 leading blanks | INSUFFICIENT_EVIDENCE | Receipts1790058243826/1791272295225 имеют только importnumeric11.25/22.5. Restart observation писалась после hard assertion; фактические restored значения отсутствуют |
| BAR-037 synthetic mm-dd-yy | DATA_ERROR | Старый fixture builtin14, ожидание буквального custom ошибочно. Custom164 receipt1791273432366 сохраняет код при import/restart; originalГант1 INSUFFICIENT_EVIDENCE. Exactrawdate в этом старом тесте не аттестована |
| FORMULA-001/28200 total100%= | EXPECTATION_ERROR / OUT_OF_SUPPORTED_DOMAIN | Новое прямое уточнение пользователя08.10 отменяет прежнее ожидание: строка100%= задаёт границу, что считать100%; формулы в ней не поддерживаются. Receipt1791350638409 сохраняет numeric8/15/15, отсутствие expression в этом служебном домене не является продуктовым дефектом. Обычные data rows имеют отдельный формульный контракт |
| BAR-024 arithmetic8→вид1 | CONFIRMED_PRODUCT_DEFECT, native entry/restart | Currentreceipt1791448832804: nativepointer/doubleclick/CtrlA/input/Enter; calculated8/expr/formulaBarверны; display1/rasterinitial1 вместоliteral8 послеentry и полногоrestart; nativeSave/exactSDK/disk/reopen подтверждены |
| BAR-024 SUM20→вид2 | CONFIRMED_PRODUCT_DEFECT, native entry/restart | Currentreceipt1791448884057: calculated20/expr/formulaBarверны; display2/rasterinitial2, неliteral20 послеentry/restart; полный lifecycle выполнен |
| BAR-024 unknown#NAME?→вид1 | CONFIRMED_PRODUCT_DEFECT, тот же stale-display класс | Currentreceipt1791448931231: nativeentry рассчитан#NAME?,expr/formulaBar сохранены, display1/rasterinitial1; restart такжеdisplay1. Отдельная потеряexpr классифицирована BAR015 |
| BAR-015 unknown expression lost | CONFIRMED_PRODUCT_DEFECT, native restore/rebuild | Receipt1791448931231: exactdisk/SDK послеnativeSave и restart хранитformulas.data[0][0]=НЕСУЩЕСТВУЕТexpr; editor послеnativeopen таблицы получаетnull, cell.f отсутствует, formulaBar#NAME?. Сохранение исходногоexpr доказывает, что ошибка относится к восстановлению, не записи |
| BAR-014 suggestions | INSUFFICIENT_EVIDENCE | broad[class*=formula] снят один раз через300ms после полного выражения; это не ввод prefix/аргумента. Старый сценарий отозван как доказательство missinghint |
| DATE-001/28302 weekday | CONFIRMED_PRODUCT_DEFECT | Root1040088 требует Пн; actualXML46300/customddd dd.mm.yyyy; receipt1791351439895 import/restartпн05.10.2026 |
| DATE-002 23:59:59 | CONFIRMED_PRODUCT_DEFECT | Root1040086 требует12hourAMPM; actualcustom164 h:mm:ss AM/PM. Receipt1791351500753 actual23:59:59 PM, expected11:59:59 PM |
| DATE-002 00:00:00 | CONFIRMED_PRODUCT_DEFECT | Тот же actual receipt0:00:00 AM, expected12:00:00 AM |
| DATE-002 00:00:01 | CONFIRMED_PRODUCT_DEFECT | Тот же actual receipt0:00:01 AM, expected12:00:01 AM; noonконтроли и quotedAM/PM PASS |

## Source пути, состояние и побочные эффекты

- CF: OOXML sqref/dxf/priority → parser:190 сортирует asc → preview adapter:29
  сортирует отдельно → importedConditionalFormattingEvaluator:5–40 последовательно
  применяет правила → setCellBackground:309 перезаписывает bg → chart color.
  Callers chartEditor:196, chartSpreadsheetController:503/612/638,
  spreadsheetLinkService:169. Expected взят из оригинального XML и приоритета,
  actual из raster; четыре внутренних entries не считаются дублированием без анализа.
- XLSX: XLSXController:33 cellDatestrue/:82 mapper → luckysheetDataMapper:24–36
  → spreadsheetUtils:720–840 xlsxToCellObject/:750 Date→serial.
  Numeric/numFmt → cell v/m/ct → linked cells/model → OLE → restart.
- DATE: spreadsheetUtils:383–475 exact date formatter, :402 weekday capitalization,
  :404–405 unquoted AM/PM detection и12hour, :465–470 hour output. Текущий source
  содержит нужное поведение; его наличие не отменяет установленный runtime actual.
- FORMULA: XLSX f/v → preview/merge → adapter → contexts.formulas → OLE → cell.f.
  HundredPercentChartSpreadsheetAdapter:21–39 CATEGORY_TOTAL пишет толькоstacksSum;
  :53–56 возвращает value/String(value). Baseadapter:291–348 сохраняет обычные
  formulas, :502–503 получает любоеcell.f, :571–577 восстанавливаетcell.f.
  У неизвестной введённой функции useroracle — expression+#NAME?, импорт unsupported
  cached-only является другим классом и не подменяет его.
  Актуальный explicit user contract: «строка100%= нужна для установления границы:
  что принимать за100%, формулы в ней НЕ поддерживаются». Он supersedes прежнее
  утверждение06.10 о сохранении выражений. Source total numeric branch соответствует
  текущему поддерживаемому домену; FORMULA-001 снят с продуктовых кандидатов.
  Total-on assertions formulas-preview-release.spec.ts исправлены: только для
  chartType100percent+SLIDER_FORMULA_TOTAL_ROW=on expected literal8/15/15 в строке
  формул и calculatedvalue, cell.f отсутствует. Эти проверки выполняются после
  import/afterManual/restart; обычные data-row выражения и ручной ввод вне
  строки100%= не изменены. Исправленный total-on runtime повтор NOT_RUN;
  старые FAIL receipts не переименованы в PASS.
- BAR035: r7-specific/plugins/data-links-manager/plugin.ts:391–430
  changeLinksPath → linksController.update → updateChartDataFromLink → rollback
  old path при error; host save остаётся DYNAMIC_RUNTIME.
- BAR036: baseadapter:213–243 coordinate label/total/data discrimination,
  :448–468 numeric conversion; source сам по себе не подтверждает restoredstrings.

## Новый native повтор 28200

`charts-autotests/tests/r7-desktop/formula-entry-native-revalidation.spec.ts` содержит
три независимых случая: arithmetic8, ruSUM20, unknown#NAME?/exprpersist.
Input fixture API setData допустим; business entry — actual pointer/doubleclick,
Ctrl+A/insertText/Enter. Нет setRangeShow/enterEditMode/DOMfocus/RangeSelection.
Readonly cell/formula bar и raster проверяются раздельно; General/raw1/2,
literal8/20 и source-derived locale storage/defaultru являются preconditions.
Native buttonSave → readonly SDK exacttitle/load/oneOLE/fullmodel → nativehostCtrlS
→ mtime+exactdiskmodel → fullrestartmodel+expr/value/raster. BAR014 не включён:
source подтверждает RU locale, но не конкретный supportedprefix oracle.

Эквивалентность: арифметика/локальная функция/unknown; домен input×value/display/
expression×entry/save/restart; границы первая/вторая data-cell и единичная формула;
позитивное computed8/20 и expression; негативное #NAME? со сохранённымexpr,
неизменныеliteralконтроли и точная OLE. Первые три currentnative receipts
подтвердили entry display дефект с validpreconditions; BAR015 persistence
был INSUFFICIENT_EVIDENCE до нового полногоnativeповтора. Не считать ранний entryFAIL доказательством
потери выражений или полного lifecycleFAIL.

Запуск основным агентом из корня charts-autotests:

```powershell
$env:SLIDER_R7_RUNNER_ENABLED='true'
npx playwright test --project=r7-desktop tests/r7-desktop/formula-entry-native-revalidation.spec.ts --workers=1
```

Другие остатки: native/exactsave BAR035; actualrestart-beforeassert BAR036;
originalГант1 XML builtin/custom; CFcontrolledraster; installedfix→payloadlineage.
Повторы source fixes без новой runtime квитанции дефекты не закрывают.

Статические проверки нового spec: TypeScript noEmit PASS; CDP syntax11 inline
expressions PASS. Targeted ESLint после исправления prefer-const PASS.
Pre-edit hook для обоих файлов PASS. GUI/unit/Git не выполнялись субагентом.
Restart открывает OLE настоящим doubleclick по SDK readonly координатам с обратной
проверкой mm→cursor→mm; это не вызов SDK edit/doubleclick handler.

## Current native evidence и delta helper после прогона ROOT

Прочитаны actualJSON `formula-entry-native-BAR-024-arithmetic-1791447258237.json`,
`formula-entry-native-BAR-024-ru-sum-1791447285645.json`,
`formula-entry-native-BAR-015-unknown-1791447364354.json` и entry raster hashes.
Во всех initialraw1/2, General и ru-RU PASS; computedvalue, cell.f и видимая
formulaBar после native entry правильны. Arithmeticfingerprint557346... равен
initial1, SUM52ca99... равенinitial2, unknown557346... равенinitial1; независимые
literal8/20 fingerprints4cb111.../0bc5bc... отличаются. Source/expression не
подменяли expected, локаль/вход/координаты неверного сценария исключены.

На coredc11d699 `chartSpreadsheetController.ts:580` hookupdated→onCellsUpdated
`:463–513`; при наличииf `:498–501` scheduleFormulaRecalcSync `:623–648`
после0ms читает livev/f и вызывает adapterupdate, не пересчитывает m в этой
функции. Baseadapter`:337–348` отдельно переноситvalue иexpr в модель.
SocratiCode symbol/flow повторены; runtime/vendor происхождение stale m UNKNOWN,
но пользовательское расхождениеcomputed8/20/#NAME? vs raster1/2/1 подтверждено.

Первый Save guard был синхронным и не сохранял load/title/count перед ошибкой.
Он заменён bounded30s readonlypoll fullSDKsnapshot; readiness требует точный
title, loadtrue, одинslide/одинOLE, полныеmodels записываются доhardfail.
Unknown/arithmetic прежний fail не является продуктовым save defect.
Для restart nativeopen добавлена реальная перваяclick1 пара перед второйclick2
и snapshots SDKselection/coords; SDK edit/select handlers не вызываются.
Это исправление предпосылки pointer sequence, а не fallback или ослаблениеoracle.
На предыдущемcheckpoint correctedlifecycle был NOT_RUN; следующий раздел
заменяет этот прежний TESTABILITY_GAP фактическими новыми lifecyclereceipts.

## Полный native lifecycle: подтверждение восстановления и узкая нормализация

Новые actualreceipts1791448832804/1791448884057/1791448931231 выполнили
nativeSave→exactSDK→mtime/exactdisk→restartSDK→nativeSliderTab/OLEopen→таблицу.
Arithmetic/SUM выражения и computed8/20 сохранились; stale1/2 display/raster
повторились послеrestart. Unknownexpr есть в disk/sdkformulas.data[0][0], но
editor после открытия таблицы содержитnull; actualcell.f отсутствует,
formulaBar#NAME?. Это подтверждает BAR015 на восстановлении native-введённого
выражения. Внешний unsupportedXLSX cached-only oracle не применим к typedunknown.

Sourcecoredc11d699 `chartJSChartSpreadsheetAdapterBase.ts:426–442` добавляет
сохранённыйf к любому значению, включаяerror; `spreadsheetController.ts:353–387`
снимаетf с промежуточной plaincell и `:397–417` вызываетsetFormulaCell сfallbackCell.
В actualsourcevendor `plugin/vendor/luckysheet/luckysheet.umd.js:2192`, экспорт
setFormulaCell→Ou: неизвестная функцияYf илиerrorQf/Wf вызываетMi, гдеfallback
клонируется иf удаляется. Одинаковый fallback используется для импортов и
rebuildrestore. Это подтверждённый source кандидат происхождения потери;
installedpayload→commit по-прежнемуUNKNOWN, прямой source runtimeidentityне заявлен.

Нефункциональная fullmodelразница у обычных формул: categoryLabels[]→четыреnull,
datasetLabels[]→одинnull при открытии таблицы. Baseadapter:312/327 выполняет
индексные присваивания newFormula(undefined) для всехlabels, serialize переводит
undefinedarray slots вnull. Это не потеряlabel/data. Expected новогоspec
нормализует **только исходные пустые label массивы** к длинамdataLabels/datasets.
Все прочие поля, существующиеlabelexpressions и **formulas.data** сравниваются
строго; actualunknownexprloss не маскируется. Исправленный expected повтор ещё
NOT_RUN; priorcurrentreceipts сохраняют original softfullmodel assertionfailure,
но содержат завершённую lifecycle evidence.
File-filtered SocratiCode поиск по error/labelrestore вернул NO_RESULTS;
использованы уже исследованные indexed adapter/controller узлы и exactsource
verification, без нового initialindex. Pre-edit/TypeScript/targetedESLint PASS
после узкой expectedlabelнормализации; GUI/unit/Git не запускались.
