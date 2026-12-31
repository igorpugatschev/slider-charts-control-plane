# BUG-R7-FORMULA-001 — строка 100%= теряет выражения

**СНЯТ08.10.2026 — EXPECTATION_ERROR.** Последнее уточнение пользователя:
строка100%= задаёт числовую границу нормализации, формулы в ней НЕ поддерживаются.
Оно отменяет прежний ответ06.10. Числовое хранение этой строки не является
дефектом; нижеследующая репродукция сохранена только как историческое наблюдение.
Не публиковать и не учитывать этот ID как блокирующий релиз баг.

Р‑7, установленный релизный payload. Severity: Major.
Задача 28200; пользователь явно подтвердил обязательность сохранения формул
в строке 100%= 06.10.2026.

1. Создать 100% гистограмму, оставить строку 100%= включённой.
2. Через штатный XLSX preview импортировать Формулы!A1:E4 из
   charts-autotests/data/common/xlsx/bar-xlsx-formulas.xlsx.
3. Проверить B2/C2/D2 и затем native Ctrl+S → полный restart.

Expected: =10+5-7 / =SUM(B3:C3) (локализованная эквивалентная запись допустима)
/ =B3+C3 сохраняются выражениями, значения 8/15/15.
Actual: формульная строка содержит только 8/15/15 уже после импорта и restart.
Два повтора: release-28554-formulas-preview.json и
release-28554-formulas-percent-repeat.json. Контроль total-row-off PASS:
release-28554-formulas-percent-data-row.json; bar/groupedBar также PASS.

Source supporting: HundredPercentChartSpreadsheetAdapter обрабатывает
CATEGORY_TOTAL отдельно, записывает только stacksSum и восстанавливает
getCellObject(value, String(value)); base adapter сохраняет f в contexts.formulas.
Это кандидат причины, соответствие source/payload commit UNKNOWN.
Source feeds не изменялись. Старый BUG-R7-BAR-027 относится к total-row-off
и не используется как идентификатор данного дефекта.
