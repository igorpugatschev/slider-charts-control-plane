# Формулы и привязки — research gate 28200/28604

Р‑7, core dcbd0ebb / desktop 77c4e687; payload→commit UNKNOWN.
28200: знак =, подсказки, поддерживаемые формулы XLSX и сохранение после
закрытия редактора. 1023590: ru СУММ/;/запятая, en SUM/,/точка; unsupported
импорт — cached value, неизвестная введённая функция — #NAME?; =10+5-7 допустима.
28604/1031800/1031804: первичный импорт не заменяет формулу ссылкой B2;
перенос диапазона обновляет внутренние зависимости. 1032218: старый метод
восстановления формул исключён. Полный список функций во вложении ещё не
подтверждён: несколько функций не дают полного PASS.

## Evidence и поток

06.10 MCP health OK, core green 3437 chunks/1143 files/4201 edges, watcher active.
Context search: прежний BUG-R7-BAR-033 и root; linked source search:
importedFormulaUtils, SpreadsheetLinkController, spreadsheetLinkService.
Symbols/flow remapImportedFormulaCells → parser refs, membership, offsets,
localization; AST map → spreadsheetUtils.map — ложный кандидат (Array.map).
Graph remap: 2 imports/2 consumers; impact depth2 8 файлов.
Symbols/flow ChartSpreadsheetController.moveRange: remap, clear/fill,
applyChanges, visibility/CF. Mapper.fromXLSXData → xlsxToCellObject;
graph mapper 1 import/2 consumers. Точные участки прочитаны.

Input XLSX f/v → mapper добавляет = → source/target remap → DataMerger apply
→ spreadsheet adapter → contexts.formulas (data/category/datasetLabels),
значения/форматы → OLE serialize → reopen восстанавливает cell.f.
Перенос сохраняет исходные пользовательские данные под старым диапазоном,
обновляет новые адреса, скрытия/CF и вызывает applyChanges. Побочные эффекты:
пересчёт, новые серии/категории, linked ranges, видимость и условные правила.
ChartJSChartSpreadsheetAdapterBase сохраняет f отдельно от v и восстанавливает
через applyStoredFormulaToCell. File symbols извлёк только data/columnsCount:
**NO_SYMBOL/AST_EXTRACTION_GAP** для методов generic abstract adapter.
Graph 9 imports/5 consumers доступен; polymorphic update — DYNAMIC_RUNTIME,
вызовы проверены точным чтением. Это ограничение AST, не отсутствие реализации.

## Пять техник и независимые oracles

| Техника | Модель |
| --- | --- |
| Эквивалентность | arithmetic/reference/function; manual/import; ru/en; bar/groupedBar/100percent |
| Домен | expression×locale×position×chart type×reopen |
| Границы | начало/конец диапазона, 0/1 результат, zero/negative/decimal, смещение 0/1 |
| Позитивное | 10+5−7=8, 5+10=15, 1.5+2.5=4; текст = и зависимости сохраняются |
| Негативное | неизвестная функция #NAME?, неизменные соседи/источник, cancel |

Ручная арифметика и явные адреса исходных/целевых ячеек — независимый oracle;
production remap не используется для expected. Формула и результат проверяются
раздельно: верное cached число не доказывает сохранение формулы.
Unsupported список, внешние ссылки, другие листы и absolute refs при копировании
— ORACLE_REQUIRED; source fallback не является требованием.
Baseline: bar-xlsx-formulas/datetime/formula-language-matrix. Старый helper
importBarDataLinkFromXlsx — иной маршрут; целевые проверки идут XlsxPreviewDriver
и штатными apply handlers. Системный file dialog исключён. Native Ctrl+S,
restart и неизменный SHA исходного XLSX защищают persistence/side effects.

## Штатный preview — 06.10.2026

bar/groupedBar PASS; 100percent с отключённой 100%= строкой PASS: арифметика,
ссылки и SUM, неизвестная введённая функция #NAME?, ручной ввод, неизменный
SHA исходного XLSX и native Ctrl+S/restart. Полный 3-case manifest дал 2 PASS
и 100percent FAIL из-за неверной предпосылки total-row-on; отдельный корректный
percent ретест PASS. Старый BUG-R7-BAR-027 в его сценарии data-row пока
NOT_REPRODUCED. Не подтверждать повтор по импорту в служебную total row.
Служебная 100%= строка сохраняет число без f отдельной веткой адаптера;
её формульный контракт требует уточнения, source не используется как oracle.
Артефакты: release-28554-formulas-preview.json,
release-28554-formulas-percent-repeat.json (total-on),
release-28554-formulas-percent-data-row.json (PASS).
Русский native ввод, помощь функций, десятичные разделители, перенос диапазона
и полная матрица функций пока не закрыты. Обе задачи остаются в работе.

## State seam: технические ограничения первого выполнения 07.10

`linked-formula-state-cancel-1791352604258.json`: fullscreen Apply уже в DOM,
но overlay закрыт loading screen, visibledatacolumn ещё undefined. Это ошибка
предпосылки теста, не дефект переноса. `edited-1791352680406` остановился на
строгом activeElement id после warningOK, хотя screenshot показывает открытый
редактор D2. Исправлено ожидание layout/canvas/overlay hit-test и native click
в видимый contenteditable; ввод Ctrl+A/insertText/Enter остаётся native.
Нет DOM focus/Range/selection записи, getRangeShow/enterEditMode обхода.

`release-28554-linked-formula-state-corrected-20261007.json`: cancel/return
прошли; edited `linked-formula-state-edited-1791353380627.json` прошёл проверки
выражений и результата22, но получил
две сохранённые OLE вместо одной. До регистрации продуктового бага тесту
добавлена естественная persisted fixture: saveChart/native Ctrl+S → одна OLE
→ openExistingChart/openDataEditor **до** изменения формулы. Записываются host
shapes до edited, после Apply и до/после final save. Expected22 и одна OLE не
ослаблены. Повтор этой новой предпосылки NOT_RUN на момент изменения;
причина второго объекта UNKNOWN. Технические падения не дают FAIL28604.


## Ожидание записи фактической модели, 07.10

Повтор `linked-formula-state-edited-1791354929506.json` с существующей OLE
прошёл формулы и результат 22 до сохранения: `beforeSave.position={row:1,column:1}`.
Однако единственная OLE непосредственно после final save всё ещё содержала
старое `dataLinks.position={row:0,column:0}`; restart восстановил эту старую
позицию. Проверка одного объекта не доказывала завершение записи нового payload.
Причина продуктового поведения пока UNKNOWN: нужен повтор с корректным барьером
сохранения, прежнее падение не объявляется продуктовым дефектом.

В тесте seed save и final save теперь ожидают до 30 секунд одновременно одну
OLE, продвижение mtime относительно момента перед сохранением и точное совпадение
с дисковой моделью: позиция первой привязки и значения всех datasets сравниваются
с фактическим состоянием редактора перед сохранением. Evidence сохраняет исходный,
последний и итоговый дисковые snapshots, ожидаемые position/values и mtime.
После restart отдельный poll до 30 секунд ждёт именно записанные position/values,
затем проверяются исходные независимые выражения и результат 22. Expected позиции
1/1 и количества OLE=1 сохранены. Барьер final save применяется также cancel/return;
их прежний PASS не заменяет повтор текущей версии теста.

Статические проверки изменённого теста: ESLint и `npm run typecheck` PASS.
GUI-повтор после добавления барьера NOT_RUN; следующий шаг — edited отдельно,
затем cancel/return для подтверждения общей предпосылки сохранения.

## Повтор и оригинальное вложение 28604, 07.10

`release-28554-formula-state-durable-20261007.json`: edited с усиленным
барьером записи — 1 PASS; выражение `=C4+D4+F5+1`, результат 22 и позиция
1/1 сохранены в единственной OLE и восстановлены после полного restart.
Cancel/return требуют повторного выполнения текущей версии с этим барьером.

Оригинальное изображение карточки, fileId 94244, скачано штатным просмотрщиком
Битрикс и прочитано визуально: выделена C4, строка формул `=B4`, в B4 и C4
число 10. Это независимый конкретный пример дополнительно к уже проверенным
SUM/арифметике и переносу внутренних ссылок. Точный пример первого применения
привязки ещё нужно повторить; до этого 28604 остаётся открытой.

## Итог повторов 07.10 — 28604 PASS

`release-28554-formula-state-cancel-return-durable-20261007.json`: текущие
cancel/return с exact disk payload+mtime и restart2/2 PASS.
`release-28554-formula-original-panel-flow-20261007.json`: bar/groupedBar2/2 PASS,
первый импорт оригинального эквивалента C4=`=B4`, числа10/0/−1/11, сосед99,
сохранённое выражение, исходный SHA, actualmodel и полный restart.

Прежние stale10 при sourceB4=0 были ограничением открытой панели: её очередь
deferredUpdate исполняется при следующем display transition. Штатный native
pointerdown на `[data-is-chart]` закрывает панель, затем refresh и native
повторное открытие показывают обновлённую модель. Panel_button не является
toggle-close. Это подтверждено sourcePanel38–46/Editor78 и runtime model/render
before/after; expected числа и выражение не ослаблены. Прежние результаты
не объявляются ни сбросом формулы, ни отсутствием чтения файла: refreshReturn
прочитал source0 и не имел error. [Полный вердикт/ограничения](task-28604-r7-verdict.md).
