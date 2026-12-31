## Уточнение checkpoint после18:10 — Excel независимый новый процесс

Excel edges20fg+bg: native import A1:U4 → fromTable → SaveChart → F12 →
actual XLSX metadata → штатно завершён весь старый Excel31000 → новый
Excel9716 (18:04:56) → native Edit. **CF-TOP-PERCENT-001 FAIL** до/после:
D2=8/top10% и K2=2/bottom10% ожидаютсяred по независимому DisplayFormat,
остались#123456. ID86a133b0-1be2-4cc2-b844-bd3c1a9d17d0,20values/40zeros,
sourceSHA80F3680C2CE8982E3ACAE547298B3B71812955EADE8800AEF75B1D53AFF5A3AF
не менялся.57opaque pixels совпали с моделью; Q2zero MODEL_ONLY, R2#808080
vsnative#7F7F7F только ORACLE_ROUNDING_REVIEW. PP initial/diskFAIL независимо
подтверждён ранее; full restartPPedges ещё NOT_RUN.

В том же новом Excel9716 открыт сохранённый custom-scale файл: native Edit
IDda3131ba-8db7-4d33-bd18-46f8e2a33bdf, C2=4 вновь#00BF40 и3opaque pixels,
вместо native#00FF00. **CF-SCALE-ANCHORS-001 FAIL full restartExcel**.
B2alpha174 исключён; остальные default категории вне CFscope не меняют
expected точной опорной точки. PP padded scale отдельно fullrestartFAIL.

Receipts FW ignored: ms-cf-edges-20261015/root-excel-edge-audit.json,
excel-edges20-{initial,full-reopened}-readonly.json,excel-edges20-disk.json;
ms-cf-custom-scale-20261015/root-excel-scale-reopen-audit.json.
Ни один runtime verdict не перенесён между host. В Bitrix ничего не отправлено.

Важно: старый batch29 fg-only — ограниченный literal-transferPASS, а не
полное совпадение с native Excel DisplayFormat. Для полного equivalence
подготовлен отдельный fg+bgcandidate; он требует native квалификации/прогона.
Старые receipts не удалены; manager native edit→Save/reopenFAIL сохраняет силу.

# 28132 — оставшееся условное форматирование MS Office, 15.10.2026

Цель: самостоятельные вердикты PowerPoint/Excel по ещё не проверенным CF
случаям. Primary priority2/5/6+Save/restart уже PASS в обоих host; его повтор
для квалификации harness не считается новым feature coverage. В Bitrix не писать.

## Basis и версии

Core8270b9b2,desktop2855c837, payload12.0.0-rc.1; payload→commit UNKNOWN.
Позднее source-feed обновлён до10385a28027ec887f0071888a38fbe2d7b7e88e2:
уведомление для CF с формулами. Runtime пакет не обновлялся; предыдущие
supporting research привязаны к8270b9b2. Exact diff evaluator top% не меняет,
а utility по-прежнему не передаёт scalePoints. Новая source правка сама по
себе не закрывает runtime FAIL. Graph/symbols нового состояния доступны;
узкий semantic search не дал результатов, потому перепроверены symbols,
dependencies/flow и exact content. Это ограничение retrieval, не отсутствие MCP.
Office16.0.20430.20146. Health GREEN, core3709chunks/1189files4373edges,
desktop2434/194/268, watchers active, incrementals completed. Выполнены
context/linked searches, symbols/flows/impact/graph и точные чтения.
Два встроенных субагента независимо сверили oracles/fixtures и support/routes;
продуктовые исходники не менялись, внешние model API/OpenCode не использовались.

Четыре прежних fixture проверены по OOXML и hash:

| Fixture | Значения | Условие | Literal expected |
| --- | --- | --- | --- |
| no-match-reset |3/2/1|>2|red/base/base|
| not-equal |4/5/6|<>5|red/base/red|
| not-between-low |1/2/3|вне[2;6]|red/base/base|
| not-between-high |5/6/7|вне[2;6]|base/base/red|

Base=#123456, red=#FF0000. Статический no-match не доказывает очистку прежнего
цвета: для reset требуется один source cell3→2→3, red→base→red после native refresh.
`conditionalCellValue.ts32–56` подтверждает строгие наружные границы;
evaluator7 восстанавливает original перед повторным вычислением,
applyDefaultRule140→matches159→setCellBackground304. Desktop ExcelAdapter
CreateCellValueRule/MatchesCellValueRule сохраняет notEqual/notBetween и оба
операнда. Это implementation evidence; expected заданы независимо.

## Batch29 для реального GUI

Ignored генератор: `charts-autotests/artifacts/build-cf-remaining-batch.py`.
Файлы/manifest: `artifacts/ms-cf-remaining-20261015/` в том же репозитории.
Первоначальная рабочая копия `cf-remaining-batch-source.xlsx` равна baseline;
`reset-value2.xlsx` отличается толькоB2:3→2. Формул ячеек нет.
Импорт листа «Данные», **A1:AD4**,29чисел и два дополнительных числовых нулевых
ряда. Это устраняет старую причину микросегментов на шкале450; actual geometry
и выбор рядов всё равно проверяются, пригодность не предполагается.

Независимый повторный XML/style audit:120ячеек,58настоящих нулей,base style1,
dxfs blue/red,11уникальных priorities,9непересекающихся CF scopes;T:U вне CF.
Expected29 проверены без product evaluator; все SHA256 совпадают с manifest.
Дополнительный независимый ExcelJS read-back: лист «Данные»,4строки/30колонок,
29чисел и58нулей,9CF блоков. Это подтверждает совместимость структуры с другой
библиотекой, но не подменяет native чтение установленным продуктом.

| Группа | Ячейки | Значения | Expected |
| --- | --- | --- | --- |
| no-match |B2:D2|3/2/1|red/base/base|
| notEqual |E2:G2|4/5/6|red/base/red|
| notBetween low |H2:J2|1/2/3|red/base/base|
| notBetween high |K2:M2|5/6/7|base/base/red|
| reverse priority |N2:P2|2/5/6|blue/red/red|
| дополнительные priority boundaries |Q2:S2|1/3/7|blue/blue/red|
| вне CF scope |T2:U2|5/5|base/base|
| colorScale anchors |V2:X2|2/5/8|blue/green/red|
| top1 |Y2:AA2|2/5/8|base/base/red|
| duplicates |AB2:AD2|5/5/8|red/red/base|

Reverse rule физически bluepriority60 идёт перед redpriority50 — это проверка
логического приоритета, а не порядка XML. Normal priorities70/80. ColorScale
имеет явные numeric anchors, top10 rank1/percent0/bottom0, duplicates scoped.

## Runtime матрица

| Объём | PowerPoint | Excel |
| --- | --- | --- |
| Batch29 native import, exact values/rules/colors, actual GUI pixels |PASS29/29,87RGBA|PASS29/29,87exactRGB probes|
| Native Save, disk read-back, полный новый PID/reopen |PASS29/29,87повторныхRGBA|PASS29/29,87повторныхRGBA|
| SourceB2 3→2, Ribbon refresh, CtrlS, новый процесс, base |PASS29values/colors,87RGBA|PASS29values/colors,87RGBA|
| Возврат SourceB2 2→3, GUI и disk восстановление red |PASS; новый процесс при3 NOT_RUN|PASS; новый процесс при3 NOT_RUN|
| Manager: move→Cancel / move→Confirm |Cancel NOT_RUN; Confirm PASS_TRANSIENT_GUI|Оба PASS_TRANSIENT_GUI|
| Manager: Confirm→SaveChart→CtrlS→полный restart→Edit |FAIL CF-MANAGER-PERSIST-001|FAIL CF-MANAGER-PERSIST-001|
| Пользовательская шкала0/4/10, значение4 |FAIL initial/disk/full restart|FAIL initial/disk; restart NOT_RUN|
| Верхние/нижние10% при трёх числах |FAIL initial/disk CF-TOP-PERCENT-001; restart NOT_RUN|NOT_RUN|
| Live selection/COM CF |NOT_RUN|NOT_RUN|
| Clipboard CF |NOT_RUN|NOT_RUN|
| Отложенные/неподдержанные CF: безопасный fallback |NOT_RUN|NOT_RUN|

MS-сеанс владеет GUI/Sky/CDP9335 и tests. Этот сеанс готовит независимые
fixtures/oracles и проверяет evidence; GUI и Git mutations выполняются по
очередности. Окна/модель/тесты второго сеанса не изменяются.

Excel batch native applied: `ms-excel-cf-batch-native-applied.json/.png`,
`native-comparison.json`; независимая проверка29values,29storedcolors и58zeros
точно совпала с manifest.87/87RGBA samples точны,alpha255; screenshot отдельно
просмотрен. Native renderer domain: gradientOFF,roundingOFF,fromTable первого
solid цвета ON; второй stop не используется. Это допустимый отдельный domain,
первичный gradient ранее принят своим GUI-прогоном. Actual selected range
receipt подтверждает row0..3,col0..29. PP durability принят отдельно ниже.

Excel durability принят после отдельной проверки. Own
`artifacts/ms-excel-cf-remaining-20261015.xlsx`: ровно одна Slider shape
35e5539d-28fb-4f0c-8c03-60f3b2bde841 вxl/drawings/drawing1.xml;
независимый exact model read-back совпал с applied без различий.
Старый Excel9148 штатно закрыт, новый31680, старт15:26:10. Native Edit;
`ms-excel-cf-batch-native-reopened.json/.png` и comparison receipt прочитаны
независимо. Все29values/colors,11link rules сохранены.87/87 samples exact
RGBAalpha255; bounds дополнительно проверены с canvas1079×539,
CSS1079.4×539.7, primary origin0/nonSystem. Screenshot просмотрен отдельно.
Единственная model delta:11runtime spreadsheet CF cache entries→0;
11правил в link сохранены, это не потеря правил. Source baseline не менялся.
Полный CF, refresh, manager, live и clipboard этим PASS не объявляются.

PowerPoint native applied принят отдельно: chart72a3ed6a-ae4e-44ff-b40e-5c1c9a5e47c8,
`ms-pp-cf-batch-native-applied.json/.png` иcomparison. Root независимо сверил
29literalvalues/colors,11правил и87samples: exactRGBAalpha255, все координаты
в canvas и прямоугольниках нужного primary origin0/nonSystem сегмента.
Screenshot просмотрен. RangeA1:AD4 выбран native zoom37%/drag и подтверждён
readonly range receipt.

PowerPoint durability: в собственном `ms-pp-cf-remaining-20261015.pptx`
обе модели (slide1.xml и tags/tag1.xml) независимо прочитаны из ZIP и точно
совпали с applied. Старый PID24176 штатно завершён; новый PID15096,
старт15:49:19, затем native Edit. Независимо проверены
`ms-pp-cf-batch-native-reopened.json/.png` и comparison:29stored colors,
87exactRGBAalpha255, все пробы внутри canvas и сегментов. Canvas1079×539,
CSS1079.4×539.7; primary origin0/nonSystem. Все11link rules сохранены.
Это PASS указанной матрицы в Windows PowerPoint12.0.0-rc.1,
а не завершение refresh/manager/live/clipboard.

Reset3→2 проверен отдельно через native Ribbon, затем CtrlS **до** открытия
редактора и без SaveChart. Рабочий source заменён собственным variant2,
SHA70440FAC5D4B817F3845EBB9E123527A3134BABBC1DC972D52A9B9EB0EEA06C0,
mtime принудительно обновлён. Root прочитал sourceB2=2 и exact bytes variant.
Оба XML model payload в PPTX и own drawing model в XLSX независимо проверены:
первое значение2/base#123456, остальные28значений/цветов неизменны,11link rules.
После новых процессов Excel15512 (16:11:42), PowerPoint23048 восстановлены
все29значений/цветов,87RGBAalpha255 и bounds каждого host. Receipts:
`ms-{excel,pp}-cf-batch-refresh-to2-reopened.json`. Их model намеренно сокращена
до id/datasets:11rules в этих runtime receipts не наблюдались, подтверждены
именно в saved files. Независимый audit с SHA receipts сохранён в ignored
`artifacts/root-cf-independent-audit-20261015.json`.
Возврат2→3 выполнен native Ribbon в обоих host; root независимо прочитал
actual PPTX/XLSX:29values/colors вернулись к baseline,11link rules на месте.
GUI-восстановление red подтверждено MS-сеансом. Новый процесс именно после
возврата3 не выполнялся; полный restart при2 и исходном3 проверены отдельно.

## CF-MANAGER-PERSIST-001: Excel и PowerPoint — подтверждённый дефект

Windows Excel/PowerPoint16.0.20430.20146, runtime12.0.0-rc.1.
Релизная задача28554, функциональная задача28132 «Диаграммы. Подтягивание цвета ячеек».
Связанная диаграмма35e5539d-28fb-4f0c-8c03-60f3b2bde841, source baseline
SHA F7D0C4B359A6D3C40091CA93843184D8C22162820FB73770E66E0DA69F60049F.
Значения N2/O2/P2=2/5/6, red>2 выше blue<6. Native manager: blue перемещён
выше red. Cancel сохраняет blue/red/red; Confirm даёт blue/blue/red.
Далее native SaveChart, CtrlS, полный Excel restart вPID31000
(16:33:29), native Edit без refresh и без изменения source: blue/RED/red.
Пользовательский выбор приоритета теряется после сохранения/повторного открытия.

Root независимо сверил три receipts `ms-excel-cf-manager-after-cancel.json`,
`after-confirm.json`, `full-reopened.json`:same chart id и29неизменных values.
Целевой O2/index13:3пробы×3состояния=9exact opaque RGBA, все bounds валидны.
Отдельно прочитан actual XLSX: stored color синий, local
spreadsheet.conditionFormats=[[]], link содержит прежние red priority50,
blue priority60. Значит сохранённый цвет не доказывает сохранение правила.
Source объясняет потерю: overlay identity исключает priority; sync/serialization
вычитает импортированное правило из local contexts, оставляя старое link rule.
Точная цепочка и границы графа описаны ниже; source/payload mapping UNKNOWN,
runtime FAIL установлен независимо на указанной сборке.

Ошибка измерения исключена из вердикта: до restart по одной пробе L2/index10
и P2/index14 пересекали светлую подпись на уменьшенном canvas873×436;
поэтому manager87/87 НЕ заявляется. Целевой O2 и его переход измерены чисто;
это не случай двух загрязнённых проб. Полный manager edit/delete/0/1rules
не закрыты этим FAIL. В Bitrix ничего не публиковалось.

PowerPoint проверен самостоятельно на связанной bar диаграмме
72a3ed6a-ae4e-44ff-b40e-5c1c9a5e47c8. Native Confirm→blue/blue/red,
SaveChart→CtrlS→обе actual PPTX модели одинаковы:цветblue, local[[]],
старые link priorities50/60. Полный restart PID32660 (16:43:45), native Edit
без refresh→blue/RED/red. Root независимо сверил Confirm/full-reopened receipts,
sameid/все29values, целевойO2:3×2состояния=6exact opaqueRGBA/validbounds.
SourceSHA неизменен. `ms-pp-cf-manager-after-confirm.json`, `confirm-disk.json`,
`full-reopened.json`. Cancel в PowerPoint отдельно NOT_RUN; Excel Cancel PASS
не переносится на другой host. Это один дефект с двумя независимыми host verdicts.

## CF-SCALE-ANCHORS-001: исходный импорт пользовательской шкалы

Windows Excel12.0.0-rc.1 — **FAIL**, полный restart Excel этого случая
пока **NOT_RUN**. PowerPoint независимо **FAIL initial/disk/full restart**.
Данные2/4/8; правило строгоB2:D2, числовые anchors0/4/10,
цвета blue/green/red. Независимый native Excel DisplayFormat показывает
C2=4 как#00FF00; Slider сохраняет и рисует#00BF40. Три пробы целевого
сегмента непрозрачны и находятся внутри его границ. Actual сохранённая
XLSX модель da3131ba-8db7-4d33-bd18-46f8e2a33bdf содержит тот же неверный цвет.

Это проверенный частичный импортA1:D4: четыре default категории остались
за его пределами. Они влияют на масштаб оси, но не на CF rangeB2:D2:
выбор чисел в алгоритме ограничен cellrange. Тонкая полупрозрачная пробаB2
исключена; девять корректных pixel probes не заявляются. Разница округления
интерполяции на1LSB отдельно не считается багом. Опорная точкаC2 отличается
на64 по компоненте и не зависит от округления.

Source core8270b9b2: XLSXController передаёт scalePoints в preview,
но applyImportedConditionalFormats в luckysheetConditionalFormatting.ts
не включает их в vendor options. Preview Confirm читает уже vendor rules;
связь получает шкалу без anchors. Путь refresh через XLSXController читает
anchors напрямую. Desktop ExcelAdapter и DTO scalePoints поддерживают.
Это supporting source evidence, mapping installed payload→commit UNKNOWN.

Ignored evidence: artifacts/ms-cf-custom-scale-20261015/native-excel-oracle-root.json,
root-native-oracle-audit.json, root-excel-initial-audit.json,
excel-native-applied.json и excel-native-custom-scale.xlsx.
Исходный SHA6EE63E711144C7671817515C9D6976F7D3667FC319CEE862E200028EC6B96E4A
не изменён. Контрольный paddedA1:H4 fixture выполнен независимо в PowerPoint:
chart9a37b8ea-95df-4da8-bc18-d3c8a71acf03,7 категорий/18 настоящих нулей,
fromTable ON. Все9 проб ненулевых сегментов корректны/opaque;
нулевые4 не оцениваются raster. Actual PPTX slide1/tag1 сохраняют неверныйC2.
Полный новый PP7892 (17:31:13), native Edit, без refresh: тот же ID/values,
неверныйC2 и9 повторных pixels. Receipts в padded artifact directory:
pp-final-readonly и pp-aligned-full-reopened-readonly. Direct serialize
не менялся; facade getSerializedData не вызывался.

Первый restart PP10704 без согласованного process-only CDP9335 не загрузил
WebView2: HRESULT0x8007139F. Повтор с прежними штатными аргументами9335
восстановил renderer. Это TEST_ENVIRONMENT, не CF regression; профиль и
системные настройки не менялись.

## CF-TOP-PERCENT-001 и квалификация edge20

Windows PowerPoint12.0.0-rc.1 — **FAIL initial/disk**, полный restart edge20
и Excel **NOT_RUN**. Native Excel reference для трёх чисел2/5/8:
верхние10% выделяют8, нижние10% —2. Slider оставляет обоим базовый#123456
вместо#FF0000. Core8270b9b2 evaluator189–225 вычисляет count через floor;
для3×10% получается0. Источник объясняет наблюдение, native Excel задаёт oracle.

Fixture квалифицирован отдельно: cf-edge-boundaries-fg-bg-candidate.xlsx,
SHA80F3680C2CE8982E3ACAE547298B3B71812955EADE8800AEF75B1D53AFF5A3AF.
Native raw DisplayFormat/Value2/правила, Saved=true, calculation0 и SHA до/после
зафиксированы в ms-cf-edges-20261015/native-excel-fg-bg-reference.json.
Исходный fg-only вариант Excel не применял красные DXF; его наблюдения не
использованы для product FAIL. Контрольный вариант меняет только styles.xml,
добавляя согласованный bgColor; worksheet/rules/scope byte-identical.

Native PP A1:U4, chart8d8b52a2-2b61-4b8f-a400-0c9a9696f26a,
ровно20 чисел и40 нулей, fromTable ON. Все57 проб19 ненулевых сегментов
точно совпали со stored colors; Q2=0 проверен только по модели. Native
SaveChart/CtrlS: actual slide2/tag2 сохраняют неверныеD2/K2.
Receipt padded/pp-edges20-initial-readonly.json; независимый аудит
ms-cf-edges-20261015/root-pp-edge-audit.json. Getter cache-sync не вызывался.

По остальным условиям edge20: top34%, top100%, top1 ties9/9/7 и font-only
stopIfTrue true/false соответствуют native Excel по заливке — PASS initial/disk
в указанном объёме. ДляT2/U2 Excel применяет нижнюю красную заливку в обоих
случаях: прежнее ожидание base дляT2 было ошибкой oracle, не багом Slider.
Шкала black/white: anchors по модели совпали; midpoint Slider128 противExcel127
оставлен ORACLE_ROUNDING_REVIEW, отдельный дефект не заявлен.

## Границы и защита от ложных FAIL

- Actual facade integration и native E2E различаются явно; restoration equality
  недостаточна без здоровья runtime. Старые callbacks до cleanup не объяснять
  только finally. После quarantine не продолжать загрязнённый host.
- File/live/clipboard — разные source routes. Открытый source не доказывает COM:
  file links могут читать parser. Нужны selection и route receipts.
- COM DisplayFormat.Interior может дать displayed fill даже без переносимого
  live rule. DataBar не равен сплошной заливке сегмента, iconSet не означает
  обязательную раскраску; отсутствие неподдержанного оформления само по себе
  не product FAIL. Сложные формульные CF отложены developer contract1042702.
- ColorScale anchors не закрывают интерполяцию, top1 не закрывает ties/top%,
  numeric duplicates не закрывают text/unique; stopIfTrue здесь не установлен.
- Native source overwrite выполняется только для собственной рабочей копии,
  последовательно между host и с записью before/after hashes. Reimport не
  подменяет refresh того же link.
- Exact model color и видимый canvas сверяются отдельно. В градиенте яркость
  меняет RGB; сравнивать literal cell colors и допустимые hue/градиентные
  свойства. Samples должны быть внутри нужных сегментов, вне labels/borders.

Документы предыдущих самостоятельных verdict:
[PowerPoint](ms-office-file-fill-verdict-2026-10-15.md),
[Excel](ms-excel-file-fill-verdict-2026-10-15.md).

## Очередь после batch29: manager и прочие source routes

Manager source: vendor `.rulePriorityButtons button` меняет соседей в clone,
переустанавливает priority=index+1 и data-item; края массива защищены.
Confirm переносит clone в live rules; Cancel не применяет его. Timer1ms
dispatches `luckysheet.conditionFormat.updated`; ChartSpreadsheetController603–625
sync→evaluate→adapter update, listener657. Vendor callback — NO_SYMBOL/
DYNAMIC_RUNTIME, проверен exact content. Source tests289–365 подтверждают
дизайн, не GUI installed PASS.

Native charter: overlapping rules, first↑/last↓disabled; move→Cancel unchanged;
move→Confirm new color; edit/delete moved rule изменяют именно его; 1/0rules
безопасны; Save/restart сохраняет metadata и цвет. Лишние cache entries
не являются самостоятельным oracle rule loss.

Дополнительный source risk: getLuckysheetConditionFormatKey57–67 исключает
priority/stopIfTrue/scalePoints из ключа, getEditableSheetConditionalFormats
исключает совпавшие link overlays. Поэтому перемещение только priority может
не оставить локальную override. Первоначальная гипотеза подтверждена native
Excel и PowerPoint опытами выше.
Точный минимальный oracle на batchN:P: поменять red50 иblue60 местами — O2=5
должна перейти red→blue, N2=2 остаётсяblue,P2=6 остаётсяred. После Confirm
проверить повторное открытие data editor, затем Save/full restart; временного
цветового изменения недостаточно. replaceStoredConditionFormats в link
controller169 также использует тот же ключ для обновления старого source.

Clipboard exact path: `paste.luckysheetEvent` читает HTML либо plain text,
external `<th>/<td>` → typed v/ct/m и CSS background-color→cell.bg.
Это snapshot fill. Строгие проверки: actual Excel CtrlC/native paste, source
value/types/CSS или DisplayFormat, cell/chart fill, соседние данные, Save/restart.
Требование rule graph, file link или refresh исходного source ошибочно для
этого маршрута. Наличие HTML конкретного native Excel copy проверяется runtime.

DEV07 переиспользует `tests/r7-desktop/developer-cf-fixtures.ts` только как
генератор независимых XLSX, без R-7 adapter/model injection. Forward/backward
ссылка Sheet2 C3=5, C3 conditional snapshot; Sheet3 sentinel AFTER/12345,
независимое E2:E7=7 GREEN. Для source5→6 нужен именно disk overwrite/refresh,
не изменение временного Preview. Boolean/computed RGB diagnostic по developer
contract; safe typed data/sheets/independent control/save остаются строгими.

Первый batch импорт Excel не дошёл до Preview: OfficeBridge RequestTimeout
15:12:31.7813553, receipt `ms-excel-batch-first-import-events.json`. Это не CF
вердикт и не основание признать fixture неправильным. Source OfficeMediator
имеет общий30s request timeout, MSOfficeFileSystemAdapter.selectSheetFile
передаёт native.file.selectSpreadsheet без отдельного диалогового timeout.
Медленный выбор файла исследуется отдельно как возможная UX-ошибка; причина
не списывается автоматически на автотест. Повтор должен подтвердить native
чтение до анализа цветов.

## Дополнительные границы: ожидают native Excel reference

Ignored `artifacts/ms-cf-edges-20261015/`: generate.mjs,
cf-edge-boundaries.xlsx,manifest.json,ooxml-verification.json. SHA256
7A8D65F495EC2A9F3BA2B3CEC781C276CEE4B4462989DFA952C259357DFA9015.
A1:U4,20numeric cases и40реальных контрольных нулей,10unique rules.
Root независимо повторил XML/hash/font-only/stop1/0/zero/formula-free audit.
Это PASS_STRUCTURAL_ONLY, не GUI и не правильность expected процентов.

Случаи: top10/34/100%,bottom10% для2/5/8;ties top1 для9/9/7;
black-white scale0/5/10; font-only blue stopIfTrue true/false перед red fill.
Top100 allred,ties9/9red7base,scale endpoints black/white заданы буквально.
Top10/34,bottom10,midpointRGB и stop cases — ORACLE_REQUIRED до raw native
Excel DisplayFormat. Нельзя получать expected через product evaluator или
ExcelRangeSerializer, который также входит в тестируемый путь.

Выявлена и устранена ошибка тестовых данных: ExcelJS не сериализует stopIfTrue
для cellIs. Генератор явно записывает flags1/0 после write; font-only dxf
не имеет fill, что делает stop настоящим различителем (два fill-rule сами
по себе его не проверяют). В source есть TODO парсинга font-only predicate.
Процентный evaluator использует floor, но native Excel rounding пока не
установлен; это риск для проверки, а не уже готовый product FAIL.

## Дополнительные классы и уточнение oracle

Ignored `artifacts/ms-cf-extra-20261015/cf-extra-boundaries.xlsx`, SHA256
60037308B13F78B9DFA1CC925321F0AF9341212C76D834B280E6FBE4DDEAE497.
Лист «Данные», A1:M4:12чисел,24контрольных нуля. Root независимо проверил
четыре scopes/dxf, uniqueValues, strict/inclusive equalAverage0/1 и
containsText metadata/formula. Это PASS_STRUCTURAL_ONLY; native NOT_RUN.
ExcelJS read-back теряет equalAverage/text; пересохранение через него запрещено
без повторной OOXML-проверки. Unique5/5/8 → base/base/red; среднее2/5/8=5,
strict → base/base/red, inclusive → base/red/red. ContainsText для чисел
15/25/12 с operand5 требует raw native Excel reference перед вердиктом:
String.includes в продукте не доказывает трактовку чисел встроенным правилом Excel.

Повторный SocratiCode health GREEN; core3709chunks/1189files4373edges,
desktop2434chunks/194files268edges, watchers active. Flow evaluator7 показывает
gradation/default → numeric/rank/average/counts → background. Impact depth2:
16файлов, включая XLSXController, editor, spreadsheet controller, link service
и тесты. Graph xlsxConditionalFormatting:5imports, consumers XLSXController/test.
Flow subtractRange ошибочно связывает Math.min/max с одноимёнными локальными
символами другого файла; exact-content показывает встроенные Math-вызовы.
Эти рёбра не используются как подтверждённые межмодульные зависимости.

Cross-sheet source13–87 сначала вычисляет ссылки в полном workbook, сохраняет
явный bg, удаляет runtime marker и вычитает snapshot ranges из live rules.
Поэтому отсутствие соответствующего live rule допустимо. Source104 при missing
sheet возвращает NaN: требуется сохранность данных и независимого supported
контроля вне snapshot, а не произвольный FAIL за отсутствие цвета.
Минимальный refresh oracle: значения5/4/5, порог Sheet2!C3=5 → red/base/red;
поменять только порог4 в файле → base/red/base после native refresh.
Existing createDeveloperCfFixture переиспользуется как basis; его одиночная
cross-cell C3 и ориентация по строкам не равны готовому batch для сегментов.

Подготовлены отдельные ignored fixture, source batch29 не изменяют:

- `ms-cf-cross-20261015`:Sheet1 A1:G4,5/4/5/7/5/8 и12нулей;
  cross B:D равен Sheet2!$C$3, independent E=7green, missing F, sentinel G.
  Baseline/source SHA8C4CFEC5C796A5D3D0AE8F91070F5D38579326DC0DFED28610EC38E42AE096CD;
  threshold4 SHA12B27049BEF340ED13FFBCD806709DFF50D3297D5A39A611F22D14B97B1D1759.
  Root independently ZIP diff:меняется толькоSheet2C3. Baseline
  red/base/red/green/base/base; threshold4 base/red/base/green/base/base.
  Native NOT_RUN. Programmatic x14/missing требуют input qualification:
  отказ Excel открыть некорректную ссылку не считается автоматически Slider FAIL.
- `ms-cf-custom-scale-20261015`:A1:D4,2/4/8 и6нулей; явные numeric anchors0/4/10,
  blue/green/red. Initial SHA6EE63E711144C7671817515C9D6976F7D3667FC319CEE862E200028EC6B96E4A;
  variant B2=3 SHA B3B86526AC3983793FE7AD33E35A4989DF51F18D4DA89FB151F0032B8646C338.
  Root independently hashes/values/anchors/scopes/zeros PASS_STRUCTURAL_ONLY.
  Center4 exactgreen; interpolation ORACLE_REQUIRED до raw Excel DisplayFormat.
  Старые anchors2/5/8 совпадают с min/mid/max данных и не различают custom
  thresholds от default шкалы. Native NOT_RUN, это coverage gap, не готовый баг.

Уточнение scalePoints: в исходном reopened link поле отсутствовало,
после refresh-to2 оно ДОБАВИЛОСЬ как num2/5/8, а не исчезло. Desktop2855c837
ExcelAdapter1238/GetColorScalePoints1242 уже сохраняет критерии и значения,
DTO ExcelDataType60 содержит ScalePoints. Runtime absence нельзя объяснять
общей неподдержкой текущего COM source. Для route/payload нужен отдельный опыт.
SocratiCode exact query ColorScaleCriteria нашёл эти ветви; private helper
symbols=NO_SYMBOL, graph ExcelAdapter6imports. Источники не менялись.

Перенос batch29 в общий TypeScript fixture выполняет MS-сеанс. Root review
выявил и передал исправления OOXML dxfs order и защиты от overwrite live source;
повторный независимый unit run2/2 PASS (3.8s), ignored output
`artifacts/root-ms-cf-batch-unit-20261015`. Native GUI нового TS-generated файла
не подменяется прежним PASS Python-generated fixture.
