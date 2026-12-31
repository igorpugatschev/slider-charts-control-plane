# 28142: ретест форматов на payload релиза 28554

Основание: [требования 28142](task-28142.md), [контекст релиза](task-28554-context.md).
Oracle пользовательского контракта: исходные raw value и числовой формат
должны сохраниться в редакторе данных; подписи диаграммы могут использовать
собственное оформление. Исторические результаты сентября не являются PASS
нынешней сборки. Поздние замечания 5 октября о локальных датах/AM-PM учитываются
отдельно от обычного импорта закрытого XLSX.

## Актуальный research gate

Core dcbd0ebb, desktop 77c4e687; health OK и обе индексации завершены.
Context search в control-plane нашёл требование, независимый oracle, старые
результаты и переклассифицированную гипотезу BUG-009 (не баг подписи).
У charts-autotests отдельные context artifacts не настроены; применён
подключённый artifact через control-plane, новый проект не добавлялся.
Linked source search нашёл spreadsheetUtils.ts и dateServices.ts.

Symbols/flow `xlsxToCellObject`: raw cell -> type/number-format resolution ->
date/percent/localization ветви -> CellObject. Date путь включает
formatImportedDateDisplay/formatExactExcelDate; error/text/blank получают
отдельную обработку. Graph подтвердил adapters, XLSXController,
SpreadsheetLinkController, mapper и conditional evaluators. Impact depth2
176 файлов, поэтому соседние проверки: дата оси, условные форматы, формулы,
пустые строки/колонки и обновление источника. AST-кандидаты getDate неоднозначны,
а CanvasGradient.toString не доказанным runtime вызовом этого сценария.
Exact-content проверено spreadsheetUtils.ts:717–779 и существующие fixtures/tests.

Состояние проходит через source XLSX -> импорт/привязку -> Luckysheet ->
contexts.numberFormats/linkedDataCells -> OLE -> reopen. Драйвер проверяет
редактор, fixture/XML являются независимым ожидаемым результатом. Ошибка
парсера/драйвера отдельно от нарушения display/value/format.

## Пять техник и первичные проверки

| Техника | Случаи и expected |
| --- | --- |
| Эквивалентность | General, decimal/grouping, currency/accounting, percentage, scientific/fraction, custom date/time, text/blank/error; сохраняются значение и нужное исходное отображение |
| Домен | тип × формат × место в диапазоне × открытый/закрытый источник × locale × reopen/refresh; не переносить результат закрытого XLSX на открытый источник автоматически |
| Границы | знак/ноль; разные точности; переход текстовой секции 4-section; пустая первая строка/колонка; 0/1/несколько ячеек; конец суток и AM/PM — отдельный поздний риск |
| Позитивные | импорт fixture, редактор, OLE reopen, полный restart, обновление формата |
| Негативные | текст/error/пустые ячейки; отмена изменения; недоступный источник; данные не теряются и ошибка не применяется частично |

Baseline к запуску: bar-xlsx-number-formats, number-format-matrix,
number-format-boundaries, datetime, custom-date-format, date-axis,
spreadsheet-number-menu, empty-rows-columns и leading-empty. Внешние привязки
и clipboard покрываются соседними задачами и отдельными входными каналами.
Ретесты по данному документу ещё не завершены: В РАБОТЕ.
