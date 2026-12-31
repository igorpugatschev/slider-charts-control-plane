# 28506 «Диаграммы. Таблица»: применимость к Р‑7

Вердикт **NOT_APPLICABLE_TO_R7_CHANGE**. Постановка требует сохранить таблицу
на слайд, увеличить шрифт в настройках PP и открыть редактор без ошибки.
Сообщение 1028818: Setup_SliderMS_x64.exe, большой шрифт PowerPoint должен
возвращаться обратно. Пользователь автоматизирует сейчас только Р‑7.
Это не сценарий изменения шрифта ячейки внутри Slider Diagram.

Desktop 77c4e687, index complete, health OK. Semantic source search/symbol/flow
нашёл NormalizeChartTextFrame (CustomChartController.cs:638–661): COM
Shape.TextFrame.TextRange.Font.Size=1 → DeleteText. Exact-content OpenEditor
вызывает нормализацию перед созданием C#/WebView editor. Graph содержит
ChartShape/ChartShapeFactory/ChartUtils, callers Ribbon1/ThisAddIn/LinksManager;
impact depth2 — 3 файла. Symbol не показывает caller, хотя exact source
подтверждает вызов: ограничение AST. Native PowerPoint selection — DYNAMIC_RUNTIME.

## Чек-лист

- Постановка PP и платформа пакета исправления: PASS.
- Актуальные source, symbol/flow/impact/graph, точная проверка вызова: PASS.
- Применимость сброса нативного PP-шрифта к Р‑7 plugin: N/A.
- EP (малый/большой шрифт PP), домен (PP shape×редактор таблицы), BVA,
  позитивные и негативные MS-host сценарии: NOT_APPLICABLE, не PASS.
- Runtime PowerPoint и белый экран клиента: NOT_RUN вне Р‑7 автоматизации.

Отдельный Р‑7 регресс шрифта ячеек 14/16/18/48 и перезапуска прошёл в
table-resize-regression, но не подменяет MS-host проверку этой задачи.
