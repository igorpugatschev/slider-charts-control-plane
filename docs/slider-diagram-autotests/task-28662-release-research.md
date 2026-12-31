# Исследование 28662 — выравнивание таблицы

Контракт карточки: возможность выравнивать текст ячеек; сообщение 1033142
принимает default слева/сверху. Core dcbd0ebb, desktop 77c4e687;
Р‑7 2025.4.1.1604, связь payload→source UNKNOWN.

## Путь и зависимости

CellContextMenu → SetUniversalAlignOption → horizontal/vertical submenu →
context.setAlign/setVerticalAlign → TableChartService.updateCells →
customFormat.label.align/vAlign → grid.changed → TableCell.svelte →
text-align/justify-content → OLE/PPTX → восстановление.

SocratiCode green/watch active; context search нашёл постановку релиза.
Linked search нашёл setUniversalAlignOption.ts; symbol подтверждён;
flow getOptions содержит ложный рекурсивный цикл для полиморфных вызовов —
ограничение AST, exact-content подтверждает два разных submenu.
Impact depth2: cellContextMenu.ts и tableChartController.ts;
graph: четыре imports, один consumer. Динамический renderer/event dispatch —
DYNAMIC_RUNTIME. Exact чтение TableCell.svelte подтверждает defaults
left/flex-start; это supporting evidence, oracle — карточка и геометрический
смысл выбранного выравнивания, а не копия buildTextAlign.

## Модель до реализации

| Техника | Строки | Независимый ожидаемый результат |
| --- | --- | --- |
| Эквивалентность | left/center/right × top/center/bottom | текст находится на выбранной стороне/центре ячейки |
| Домен | направление × одиночная/групповая ячейка × сохранение | меняется оформление выделения, значения не меняются |
| Границы | 1/2 соседние ячейки, пустой/короткий текст | только выделенные ячейки меняются, соседняя сохраняет default |
| Позитивные | девять сочетаний, return default, restart | выбранное оформление видно и сохраняется |
| Негативные | открыть submenu и отменить без выбора | значения и выравнивание не меняются |

Первичный слой E2E, подготовка текста и чтение модели через API; выбор
направлений должен проходить через настоящее пользовательское меню.
CSS — supporting evidence видимой геометрии, текстовые значения защищены
от изменений. Модель не требует неизвестных enum от пользователя.
Достаточность: девять пар дают полный небольшой домен; выбор 1/2/3 отделяет
single/range branches. Мerged/rich text/inside-chart table остаются отдельно
NOT_RUN до расширения модели; не объявлять общий PASS до чтения результата.

## Вердикт принятого объёма Р‑7

PASS: `release-28554-table-alignment-visible.json`, 3/3 E2E (1.6 min).
Каждый сценарий проверил девять сочетаний через настоящее меню, положение
текста через DOM Range, неизменность данных и соседней ячейки, отмену и restart.
Третья ячейка пустая; fixture имеет 2×3 ячейки шириной 80 px для видимого
hit target. Ранние падения подготовки/невидимого hit target исключены.
Default left/top PASS, right/bottom восстанавливаются после save/restart.
Merged/rich text/inside-chart table не включены в этот узкий PASS и остаются
остаточным риском соседних функций; новых требований к ним карточка не задаёт.
