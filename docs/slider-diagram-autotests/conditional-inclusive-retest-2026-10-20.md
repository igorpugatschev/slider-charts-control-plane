# Условная заливка: inclusive average, повторная проверка20.10.2026

## Вердикт и границы

**FAIL — Windows Excel и PowerPoint, Slider Diagram12.0.0-rc.3**, задача28132
«Диаграммы. Подтягивание цвета ячеек», основной релиз28554.
Для значения5 на границе inclusive average правило заливки не применяется.
Из12 проверенных цветов11 соответствуют oracle; одна ошибка воспроизводится
после повторного открытия редактора и полного перезапуска Excel.
PowerPoint existing/save/full restart также воспроизвёл ошибку I2.
Это не итог всей задачи28132 и не полностью автоматический GUI E2E:
operator native действия дополняются TS read-only capture/verification.

### Дополнение PowerPoint

Собственная копия `artifacts/retest-pp-cf-20261020/pp-edges-extra-rc3.pptx`,
слайд3, chart `4cb39717-ac1a-495c-b3df-44bc80349587`.
Источник тот же qualified extra12 SHA8db4dc0ebe32dda329dea907ee2624bae67cafc5ded7d400e0048874ea318215,
«Данные» A1:M4. Existing fixture → native SaveChart/CtrlS → полный restart
PowerPoint31284→20556 → Edit того же ID: stored/raster I2 остаётся base.
Fresh initial PP import NOT_RUN; результат нельзя переносить на этот маршрут.

Raw evidence: `artifacts/retest-pp-cf-20261020/pp-extra-existing-open.json/.png`,
`pp-extra-full-restarted.json/.png`. `pp-extra-saved-verdict.json` подтверждает
FAIL только index7 и savedDocument=MATCH. Дополнительный
`pp-extra-full-restarted-verdict.json` также проверен: FAIL stored/raster7,
savedDocument=MATCH. Raw restart и native lifecycle проверены root отдельно.
`pp-restarted-file-info.txt` подтверждает правильный каталог/имя,
3слайда и отсутствие несохранённых изменений. Folder prefix в UI title
не подменяет native File → Сведения проверку пути.

## Версии и владение

Установленный MS DLL12.0.0.0; editor12.0.0-rc.3 зафиксирован в raw receipt.
Пакет19октября: Setup_SliderMS_x64 (3).exe,
SHA256 CAF0DF6E8887F63146413F0521C984576E2C1EE2F3CD718F5ADB3E1605C217A2.
Source feed core:c9cee597, desktop:21ec720; соответствие source commit
установленному payload: UNKNOWN. Source используется как supporting evidence,
а не замена runtime oracle. Продуктовые исходники не изменялись.

Оператор основного Windows-сеанса создал собственный blank workbook через
native Ctrl+N и SaveAs:
`C:/home/qa/slider/charts-autotests/artifacts/retest-ms-extra12-20261020/excel-extra12-rc3.xlsx`.
Chart ID:f90b5c17-cb28-4c4b-950b-50fd52c963cc.
Полный restart: Excel PID2984 →21984; повторно проверены тот же файл и ID.

## Данные и воспроизведение

Источник — квалифицированный XLSX:
`artifacts/ms-cf-extra-20261015/cf-extra-boundaries-fg-bg-candidate.xlsx`
в framework. SHA256:
8db4dc0ebe32dda329dea907ee2624bae67cafc5ded7d400e0048874ea318215.
Лист «Данные», полный диапазон A1:M4: заголовки, основной ряд12значений
5/5/8/2/5/8/2/5/8/15/25/12 и два контрольных нулевых ряда.
Диапазон не сокращён до старого A1:H4.

1. Создать в собственном Excel blank workbook обычную bar-диаграмму;
   выключить градиент.
2. Native привязка из указанного файла: выделить полный A1:M4,
   включить заливку из таблицы для всего primary ряда.
3. Native SaveChart и Ctrl+S.
4. Повторно открыть редактор и снять read-only model/raster snapshot.
5. Полностью закрыть/запустить Excel, открыть тот же собственный workbook
   и диаграмму, повторить snapshot и сопоставление с сохранённой моделью.

Граничная ячейка I2: значение5 равно среднему5; inclusive правило требует
красную заливку. Фактически модель и raster сегмента оставляют base #123456.
Zero-based index7 в verifier соответствует I2. Три сообщения raster color7
означают три внутренние pixel-пробы одного сегмента, а не три разных бага.

## Evidence и проверка oracle

Все перечисленные файлы находятся в framework
`artifacts/retest-ms-extra12-20261020/`:

- excel-basis.json — exact chart/source SHA/range/values/color oracle;
- qualified-source.manifest.json — квалифицированные данные extra12;
- excel-initial-disk-model.json — первоначальная сохранённая модель;
- excel-editor-reopened.json/.png — editor reopen;
- excel-full-restarted.json/.png — после полного restart;
- excel-editor-reopened-verdict.json и excel-full-restarted-verdict.json.

Оба verdict: FAIL; issues только stored color7 и raster color7(3пробы);
coverage RASTER; savedDocument MATCH. Таким образом, ошибка существует уже
в сохранённой модели и переживает restart; это не только stale предпросмотр.
Остальные11цветов совпадают, fullrange/values/нулевые контрольные ряды
прошли проверку. Уменьшения диапазона и изменения исходного файла не было.

Capture использует direct serialize и actual canvas, exact installed editor
file и loopback9335 guard; facade cache-sync/setters не вызываются.
Snapshot verifier сам указывает nativeExecution:NOT_PROVEN_BY_REPLAY:
нативные действия и владение документом подтверждены отдельным GUI прогоном
основного оператора. Snapshot/replay отдельно не доказывает эти действия.
Source-аудит текущего c9cee597 основного сеанса поддерживает pipeline импорта
CF/вычисления заливки; mapping к установленному bundle остаётся UNKNOWN.
[Контекст source delta](source-delta-2026-10-20.md).

## Исключённый неверный сценарий

Предыдущий пробный ChangeFile выполнялся на старой привязке A1:H4 и усекал
новые данные. Этот trial отменён без сохранения и исключён из вердикта.
Он не используется как доказательство ошибки конвертации или импорта.

## Повторяемые TypeScript-команды

Запускать из `C:/home/qa/slider/charts-autotests`, после самостоятельного
native GUI воспроизведения, при принадлежащем оператору GUI slot. Новые output
имена обязательны: команды не перезаписывают существующие evidence.

```powershell
npx tsx src/desktop-office/ms-cf-capture.ts --endpoint http://127.0.0.1:9335 --editor-file "C:/Program Files/Slider/Slider Diagram/Source/ChartEditorWeb/editor.html" --chart-id f90b5c17-cb28-4c4b-950b-50fd52c963cc --source "C:/home/qa/slider/charts-autotests/artifacts/ms-cf-extra-20261015/cf-extra-boundaries-fg-bg-candidate.xlsx" --basis "C:/home/qa/slider/charts-autotests/artifacts/retest-ms-extra12-20261020/excel-basis.json" --output "C:/home/qa/slider/charts-autotests/artifacts/retest-ms-extra12-20261020/excel-new-capture.json" --gui-slot-owned true

npx tsx src/desktop-office/ms-cf-artifact-verifier.ts verify --manifest artifacts/retest-ms-extra12-20261020/qualified-source.manifest.json --source artifacts/ms-cf-extra-20261015/cf-extra-boundaries-fg-bg-candidate.xlsx --chart-id f90b5c17-cb28-4c4b-950b-50fd52c963cc --receipt artifacts/retest-ms-extra12-20261020/excel-full-restarted.json --document artifacts/retest-ms-extra12-20261020/excel-extra12-rc3.xlsx --output artifacts/retest-ms-extra12-20261020/excel-new-verdict.json
```

Capture/verifier написаны на TypeScript и выполняются асинхронно.
Полный native GUI workflow здесь выполнял оператор; автономная автоматизация
Ctrl+N/SaveAs/import/Save/restart этими командами не заявляется.
Для устранения бага нужен последующий ретест исправленного payload по тому
же qualified source, range и независимому Excel oracle. В Bitrix не писали.
