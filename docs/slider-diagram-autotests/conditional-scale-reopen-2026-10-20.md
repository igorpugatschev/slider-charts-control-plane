# CF-SCALE-ANCHORS-001: повторное открытие PowerPoint, 20.10.2026

**FAIL, Windows PowerPoint и Excel, Slider Diagram12.0.0-rc.3.**
После штатного обновления заливка использует заданные границы,
сохранённая модель правильная, но открытие редактора после полного перезапуска
PowerPoint пересчитывает её с другими границами. Это ограниченный вердикт по
28132 «Диаграммы. Подтягивание цвета ячеек», релиз28554; не итог всей задачи.

## Данные и результат

Диаграмма `9a37b8ea-95df-4da8-bc18-d3c8a71acf03`, ряд2/4/8 и четыре
контрольных нуля. CF scope B2:D2, числовые anchors0/4/10, blue/green/red.
Контрольные нули вне правила. Источник имеет независимо проверенную native
Excel интерполяцию; крайние значения2 и8 находятся внутри anchors, поэтому
не должны становиться чистыми blue/red.

Native Links → ChangeFile → Refresh дал `#008080/#00FF00/#AA5500`.
Native SaveChart → SaveAs сохранил полный previous model без изменений,
включая эти цвета и scalePoints0/4/10. После полного PowerPoint restart
PID18460→26736 и native doubleclick/Edit получены
`#0000FF/#00BF40/#FF0000`; значения и scalePoints в ссылке сохранились.
Точка4 перестала быть зелёной: это существенное изменение, не1LSB.

Root дополнительно подтвердил native File → Сведения: имя
`pp-scale-refresh-durable`, каталог
`C:/home/qa/slider/charts-autotests/artifacts/retest-ms-20261020`.
После CancelEditor документ не имел несохранённых изменений. Поэтому
несоответствие модели на диске и модели редактора здесь является наблюдаемым
симптомом, а не основанием считать, что открыт другой файл.

## Evidence

Все пути относительно `charts-autotests/artifacts/retest-ms-20261020/`:

- `pp-scale-native-refresh.json/.png` — правильное состояние после refresh;
- `pp-scale-refresh-durable.pptx` — сохранённый собственный документ;
- `pp-scale-full-reopened.json/.png` — фактическое состояние после restart/Edit;
- `pp-scale-reopened-qualified-verifier.json` — before/disk равны, after отличается;
- `pp-scale-full-reopened-verdict.json` — первоначальный результат comparator.

Автоматический comparator оставил TEST_PRECONDITION из-за disk/snapshot
mismatch; он сам не доказывает native ownership. Ручная проверка пути root
устранила именно эту неопределённость. Вердикт основан на совокупности native
identity, полного disk comparison, неизменных входов и фактического renderer.
Разница native Excel127/169 и Slider128/170 в отдельных каналах после refresh
остаётся отдельным ORACLE_ROUNDING_REVIEW; не включена в этот FAIL.

## Исходники, граф и алгоритм

Source core `c9cee597` (`build/v12`), desktop
`21ec720a8b67ef0bbbf0917a00dfb4489d073b49` (`dev-charts`).
Соответствие установленного payload конкретному source commit **UNKNOWN**.
Health Docker/Qdrant/Ollama/model OK; core green3725chunks, watcher активен,
граф1190files/4382edges обновлён. Source-derived механизм согласуется с runtime,
но не означает побайтового доказательства source→payload.

SocratiCode query: `scalePoints conditionFormats restore usedRange color scale`
с includeLinked=true. Найдены evaluator и правила; exact source проверен после
поиска. Flow `rebuildCurrentSheetConditionalFormats`, depth3, подтвердил путь:

`onAfterInit → rebuildCurrentSheetConditionalFormats → applyStoredConditionalFormats /
applyRangeConditionalFormats → applyImportedConditionalFormats`.

- `src/controllers/spreadsheet/chartSpreadsheetController.ts:609` — после init
  восстанавливает данные и пересобирает CF;712 — обход сохранённых правил и links.
- `src/utils/conditionalFormattingRules.ts:43` — offset копирует rule spread,
  поэтому scalePoints в link сохраняются.
- `src/utils/luckysheetConditionalFormatting.ts:70` — colorGradation передаёт
  vendor только format/cellrange/order/priority/stopIfTrue, **без scalePoints**.
- `src/controllers/spreadsheet/chartSpreadsheetController.ts:737` — evaluator
  получает текущие vendor rules;628 и654 — пересчёт данных/формульная синхронизация.
- `src/utils/importedConditionalFormattingEvaluator.ts:96` — если scalePoints
  отсутствуют, три цвета используют `[min, avg, max]`. На2/4/8 это2/4.6667/8:
  точный алгоритмический результат blue/#00BF40/red совпадает с reopen.
- Там же:62 — явные точки0/4/10 дают наблюдаемый правильный refresh результат.

Vendor вызов и событийная доставка — DYNAMIC_RUNTIME; точный произошедший callback
между init и capture не трассировался. File graph/flow подтверждают алгоритмический
маршрут, но лишние полиморфные Gantt/Map edges из flow не приняты как реальные связи.
UsedRange не требуется для объяснения: scope B2:D2 и fallback среднего достаточны.

Impact `src/utils/luckysheetConditionalFormatting.ts`, depth2:3 прямых consumers
(ChartSpreadsheetController, SpreadsheetController, conditionalFormatting tests)
и6 на следующем уровне (editor controllers, chartSpreadsheetController tests,
ChartSpreadsheet/DataMerger/SheetSelection views). Следующий ретест должен
разделять import/refresh/reopen и PP/Excel, включая сохранение после повторного
Edit. Исправление продукта этим отчётом не подтверждается.

## Независимый Excel ретест rc.3

Root создал новый собственный chart `5af17bc8-a433-4847-8bcc-284446069924`
в `excel-scale-retest.xlsx`. Native import: picker → проверенный padded XLSX
SHA256 `C34FB5A11F1C771AD75379008B98D1D192224E9CBE9FB646141CA6808728AB77`
→ drag A1:H4 → placement A1 → Save. Данные:2/4/8/0/0/0/0 и два ряда
контрольных нулей. Затем легенда «Основной» → «Цвет» → палитра →
«Использовать заливку из таблицы» для всего primary ряда.

- **Initial FAIL:** blue/#00BF40/red, в link rule отсутствуют scalePoints.
- **Refresh bounded PASS:** native ChangeFile на тот же источник → Refresh
  дал #008080/#00FF00/#AA5500 и scalePoints0/4/10. Отдельный1LSB review остаётся.
- **Save bounded PASS:** SaveChart → CtrlS; datasets, links и colors на диске
  точны. Full model отличается только contexts; это не объявлено save-багом.
- **Full restart FAIL:** Excel24472 закрыт, новый PID29512, start12:45:07;
  native AX shape172 с тем же новым собственным ID → ribbon Edit → qualified
  capture снова blue/#00BF40/red.

Ownership подтверждён root запуском собственного файла и уникальным новым
chart ID. Дополнительно native File → Сведения подтвердил excel-scale-retest,
каталог charts-autotests/artifacts/retest-ms-20261020, изменение12:44 и отсутствие
несохранённых изменений после CancelEditor. Запись — excel-reopened-file-info.txt.
Результат не переносится на другую книгу или платформу.

Evidence в том же `artifacts/retest-ms-20261020/`:
`excel-scale-initial.json/.png`, `excel-scale-refreshed.json/.png`,
`excel-scale-reopened.json/.png`, соответствующие verdict JSON,
`excel-scale-disk.json`, `excel-scale-save-audit.json`.
Сохранение после повторного Edit ещё NOT_RUN. Excel initial import и reopen
выделены как два наблюдения одного CF-SCALE-ANCHORS-001, а не два новых бага.
