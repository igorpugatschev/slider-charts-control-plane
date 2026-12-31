# BAR-015: восстановление ошибочной введённой формулы теряет выражение

08.10.2026. Относится к основной28554, функционал28200. Р‑7 2025.4.1.1604,
plugin11.0.1; core dc11d699/desktop b3ad513d, payload→commit UNKNOWN.
Текущий статус: ORACLE_REQUIRED / CONTRACT_AMBIGUITY, исключён из подтверждённых.
Второй аудит08.10: controller/vendor намеренно восстанавливает неизвестную/error
формулу через fallback без f. Требование сохранить такое выражение не установлено.
Пользователь уточнил: редактор проверяет формулы аналогично Excel; ошибка проверки
сама по себе не баг. Исторический expected ниже отозван, actual сохранён.
[Второй аудит](second-audit-numeric-28554.md).

1. В обычной ячейке bar с начальным1 через мышь/клавиатуру ввести
   `=НЕСУЩЕСТВУЕТ(1)`. Это негативный класс неизвестного имени функции.
2. Проверить cell.f и строку формул: выражение есть, результат `#NAME?`.
3. Native Save, host Ctrl+S, новый mtime, exact PPTX/SDK full model.
4. Полный restart, native выбор/двойной клик OLE, открыть таблицу, выбрать ячейку.

Expected: ошибка расчёта не превращает сохранённую формулу в литерал;
выражение остаётся доступным для исправления имени функции. Инвариант
восстановления сохранённого пользовательского ввода; source adapter хранит
contexts.formulas.data и поддерживает cell.f отдельно от value.

Actual: формула есть в SDK и на диске перед закрытием и в restart SDK,
но восстановленная ячейка не имеет cell.f; строка формул показывает только
`#NAME?`. Это ошибка восстановления, не запись испорченного PPTX.
Receipt formula-entry-native-BAR-015-unknown-1791448931231.json.
Source supporting: spreadsheetController setSheetValues/applyFormulaCells
передаёт fallbackCell и для восстановления; vendor unknown/error ветвь
setFormulaCell удаляет f. Точная installed root attribution UNKNOWN.
Подробный flow/source и контроль поддерживаемых формул —
[числовой аудит](audit-revalidation-numeric.md).

BAR-024 stale display1 при calculated#NAME? — отдельный уже подтверждённый
класс отображения. Null padding пустых label formula arrays не является
новым дефектом и не смешивается с потерей data expression.
