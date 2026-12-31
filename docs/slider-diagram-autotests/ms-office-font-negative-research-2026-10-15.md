# MS Office — 28812: отрицательные условия внедрённых шрифтов

Дата: 15.10.2026. Это независимый MS test-design и подготовка данных, **runtime NOT_RUN** до записей основного агента. Результаты Р‑7 не используются как доказательство MS. Основной regular/full positive с сохранением и полным restart описан в [реестре выполнения](ms-office-independent-execution-2026-10-15.md).

## Версии и исследование

Desktop source `2855c8374574c6d5cff44056a25d521ee457d851`, core `8270b9b2ae181bb92824be79118b83e2f4cc76ed`. Установленный MS MSI12.0.0 от14.10.2026, runtime12.0.0-rc.1; точное соответствие payload→commit UNKNOWN. Эти версии не доказывают наличие каждой source ветви в установленном payload.

SocratiCode health: Docker/Qdrant/Ollama доступны; desktop status GREEN2434chunks, watcher active, graph194files/268edges. Linked search `EmbeddedFontsReader ReadEmbeddedFonts saveSubsetFonts` вернул C#reader, core bootstrap и отдельный R7loader. Context search вернул прежний FontAwesome fixture protocol; он не годится независимым glyph oracle, потому что FontAwesome уже загружается vendor editor. Symbol `EmbeddedFontsReader` найден как class12–194. Flow по `Read` дал NO_SYMBOL; impact(readerfile)0 и graph только2imports (ButterflyChartData/Logger) — ограничение C#graph, **не доказательство отсутствия callers**. Exact-content `CustomChartController.cs:606` подтверждает вызов. Дополнительная динамическая WebView callback связь — DYNAMIC_RUNTIME.

Поток: native PP OpenEditor → `EmbeddedFontsReader.Read(ActivePresentation.FullName)` → saved ZIP presentation flags/list/relationship → filter full EOT → `SetEmbeddedFonts`/`InitializeFonts` → core `embeddedFontsBootstrap.ts` → `loadEmbeddedFonts` → `convertEmbeddedFont` → actual FontFace.load → document.fonts.add → ответ embeddedFontsLoaded. Root проверяет этот deployed маршрут через native открытие, а не подменяет reader или FontFace.

Exact source: `PowerPointAddIn4/Service/Presentation/EmbeddedFontsReader.cs`; core `src/ms-office-specific/embeddedFonts.ts`. Reader требует embedTrueTypeFonts=true и saveSubsetFonts=false, пропускает отсутствующую family/relation/part, dedup family+style+weight case-insensitive, проверяет длину≥16, totalSize≤actualLength, 0<fontDataSize<totalSize, subset flag=0. Browser отдельно парсит/конвертирует EOT и проверяет реальный SFNT через FontFace.load; ошибка одного face ловится, редактор должен оставаться рабочим.

## Данные и независимый oracle

Ignored каталог FW: `artifacts/ms-office-retest-20261015/font-negative/`; полный абсолютный путь: `C:\work\slider\charts-autotests\artifacts\ms-office-retest-20261015\font-negative`.

Генератор: `artifacts/ms-office-retest-20261015/prepare-font-negative.py`, запуск из FW через CP `.venv/Scripts/python.exe`. `manifest.json` содержит SHA256 каждого PPTX/font payload, режим и ожидаемое количество actual Pacifico faces. Все17ZIP прошли CRC и XML parsing. Данные программно создают OPC domain fixtures; это **не презентации, пересохранённые Microsoft Office**. Дефект документа/repair host отделяется от дефекта надстройки.

Реальный Pacifico-Regular.ttf взят без изменений из core `plugin/vendor/luckysheet/assets/iconfont/`; SIL OFL1.1. TTF229996bytes SHA256`5e8c9c1d067ebc5f79edb7fc8e1656ef7ac637f85fec51b167cf51fd79e3161a`; full EOT230184bytes SHA256`bd9522c0069103ccba394b3b94ddcbcada7212c26b900ac935f9611085260bb0`. Предыдущая независимая проверка подтвердила18SFNTchecksums и whole checksum0xb1b0afba. Pacifico отсутствовал в259system families и в actual document.fonts ordinary editor. Шрифты не устанавливались, fake bold/italic headers не создавались.

Пользовательский positive oracle: поддерживаемый полный шрифт из презентации доступен и отображается в диаграмме. Отрицательный invariant: неподдерживаемый/повреждённый font input не ломает открытие/редактирование диаграммы и не объявляется успешно загруженным face. Source фильтрация служит дополнительным branch evidence, а не единственным основанием продуктового FAIL. Для subset/флагов отсутствие загрузки — characterization supported-domain boundary; требование поддерживать subset не подтверждено. Для отсутствующего embed наличие Pacifico из предыдущего документа означает загрязнённый control, сначала изолировать процесс.

## Матрица

Для каждой строки primary layer — deployed host integration; native UI используется для открытия и NewChart. Значение — количество `family=Pacifico, style=normal, weight=400, status=loaded` в actual editor document.fonts. Везде дополнительно: редактор открывается и доступен для работы.

| Файл `.pptx` | Вход | Ожидаемый count | Runtime |
| --- | --- | --- | --- |
| 01-absent | Нет embeddedFontLst | 0 | NOT_RUN |
| 02-valid-full | Настоящий полный Pacifico | 1 | NOT_RUN |
| 03-presentation-subset | saveSubsetFonts=1 | 0 | NOT_RUN |
| 04-eot-subset-flag | EOTflags bit0=1 | 0 | NOT_RUN |
| 05-duplicate-regular | Две идентичные regular entries | 1 | NOT_RUN |
| 06-truncated-15 | Только15байт EOT | 0 | NOT_RUN |
| 07-empty-payload | Нулевая длина font part | 0 | NOT_RUN |
| 08-declared-size-too-large | totalSize=actualLength+1 | 0 | NOT_RUN |
| 09-zero-font-data-size | FontDataSize=0 | 0 | NOT_RUN |
| 10-font-data-equals-total | FontDataSize=totalSize | 0 | NOT_RUN |
| 11-embed-disabled | embedTrueTypeFonts=0 | 0 | NOT_RUN |
| 12-missing-font-part | Relationship есть, part отсутствует | 0 | NOT_RUN |
| 13-broken-sfnt-body | Полный EOTheader, нулевое SFNTbody | 0 | NOT_RUN |
| 14-size-header16 |16байт, размеры1/16, тела нет | 0 | NOT_RUN |
| 15-missing-family | Нет typeface attribute | 0 | NOT_RUN |
| 16-family-whitespace | Family из пробелов | 0 | NOT_RUN |
| 17-duplicate-first-broken | Первый duplicate invalid, второй valid | ORACLE_REQUIRED | NOT_RUN |

04 — намеренная мутация fullfont flag для отрицательной ветви, **не настоящий созданный Office subsetfont**. 14 проходит минимальный C#sizepredicate, но не является валидным EOT: проверяется граница между reader/headerfilter и browser validation. 17 характеризует dedup-before-validation: source ожидает0, но независимо согласованный контракт восстановления второго duplicate отсутствует; без него не объявлять продуктовый баг.

## Native выполнение и evidence

1. Сохранить работу только в собственном предыдущем fixture; закрыть собственные PPeditor/презентацию, для чистого контроля завершить собственный PowerPoint процесс штатно. Не закрывать пользовательские документы.
2. Открыть нужный PPTX штатным PowerPoint. **До наблюдения не сохранять**: Office может prune/repair/normalize font parts. Если предлагает repair, отдельно зафиксировать host сообщение и повторно проверить исходные ZIP hashes; не принимать repair за успешный тест исходного reader input.
3. Через native Slider ribbon создать столбчатую диаграмму. Найти actual установленный editor.html, дождаться font bootstrap, собрать document.fonts enumeration с family/style/weight/status и screenshot. Не использовать только `document.fonts.check()`: fallback может вернутьtrue без нужного face.
4. Для positive выбрать Pacifico нативным selector, применить различимый текст и убедиться в cursive rendering. Наличие family в списке само по себе не glyph oracle. Для negatives выбрать обычный системный font/изменить значение и убедиться, что editor остаётся рабочим; сохранение отрицательного fixture меняет вход и требует отдельного имени.
5. Записать PID, native исходный путь, исходный SHA, payload hashes/version, actual fontfaces, UI screenshot, errors и вердикт по каждой строке. Для17 только characterization. Глобальный loader cache между документами исключить fresh процессом.

## Достаточность и пробелы

Методики: EP valid/invalid (`K-COPELAND-EQUIVALENCE-VALID-INVALID`), boundary (`K-COPELAND-BOUNDARY-TRIPLE`), decision-table (`K-COPELAND-DECISION-TABLE`), состояния/изоляция (`K-COPELAND-STATE-INVALID`), наблюдаемость (`K-GOOGLE-TESTABILITY-EARLY`), слои (`K-GOOGLE-AUTOMATION-PYRAMID`). Taxonomy и conflicts сверены; conflicts пуст. `K-COPELAND-DEPENDENT-DOMAIN` рассмотрена, не выбрана: её geometry-specific applicability к font binary не относится. Domain model здесь составная: presentationflags × EOTmetadata × relation/family × actual fontpayload × lifecycle. Полное декартово произведение не нужно: одна ветвь за раз с validcontrol и отдельными duplicate interactions.

Закрыты подготовкой positive/negative классы, граничные15/16 и size0/equality/overactual. Не закрыты native runtime17строк, genuine Office subset, реальные bold/italic/boldItalic (в source feed найден только Pacifico Regular), case-insensitive family collision, relative-path normalization, множество разныхfamilies, Unicode/nonLatin glyphcoverage, смена нескольких documents без restart и corrupt ZIP wholefile. Excel embedded-font контракт UNKNOWN: этот PPмаршрут не доказывает поддержку внедрения шрифтов XLSX. Font-family spoof и synthesized header не заменяют отсутствующие реальные styles.
