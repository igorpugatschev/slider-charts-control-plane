# 28302 — форматы дат

Oracle: описание и сообщение результата карточки — исправить «мая2026» на
«май.2026», добавить MM.yyyy и MMMyy. Source dcbd0ebb/77c4e687;
payload→commit UNKNOWN. Health/index green, watchers active.

SocratiCode context requirements подтверждены карточкой; linked search нашёл
SelectLabelDateFormatOption и dateServices. symbol formatDate 225–297;
callers menu preview и Gantt date; flow — leaf, внешние Luxon вызовы unresolved.
File impact depth1 — 14 файлов (adapters, label services, Gantt, spreadsheet);
graph подтверждает consumers. Exact source formatDate выбирает standalone
monthShort, точку и год; это supporting evidence, expected взят из карточки.

Путь: XLSX numeric date+numFmt → linked cell/itDate label → меню текущего
формата → editScaleTick → dateFormat state → formatter → tick text → OLE → restart.
Старое имя «Формат даты» больше не является locator: меню показывает текущее
значение. Изменение locator не меняет независимые expected отображения.

## Модель до реализации

- Эквивалентность: словесный месяц+полный/короткий год, цифровой месяц+год.
- Домен: три формата × даты 1/2/31 мая × импорт → меню → сохранение/restart.
- Границы: первый/последний день мая; категории 3, дата в первом/последнем столбце.
- Позитивные: май.2026 / 05.2026 / май.26; не «мая2026», точка присутствует.
- Негативные: отмена без выбора/возврат к прежнему формату — ещё NOT_RUN;
  input с неправильной датой/смешанное выделение — отдельная следующая строка.

Первичный слой E2E; fixture создаётся из независимых Excel serial дат и
действительных numFmt, выбирается настоящее меню. Достаточность пока не достигнута:
нет смешанных/недатированных меток и всех мест применения (Гант, кольцевая).
Результат трёх базовых форматов не является полным PASS задачи.
