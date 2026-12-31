# 28440: голубые рамки Excel — применимость к Р‑7

Задача «Диаграммы. Голубые рамки остаются в файле после удаления (Х5)».
Вердикт **NOT_APPLICABLE_TO_R7_CHANGE** для конкретного MS Excel изменения.
Уточнение15.10:1025394 требует удаления **диаграммы и самой рамки**; frame-only при живом владельце не является тем же сценарием. [Независимый MS аудит](ms-office-independent-execution-2026-10-15.md). Текст постановки пуст; основное нормативное описание — сообщение 1025394:
Setup_SliderMS_x64.exe, голубая рамка нативной привязки Excel должна удаляться
и не восстанавливаться после открытия, для current/opened source и старых
диаграмм. Исторический PASS 1025468 не считается свежим runtime результатом.

Desktop 77c4e687, индекс complete, health OK. Semantic search C# нашёл
ChartRangeShapeFactory и ExcelLinksManager. Graph фабрики: ChartRangeShape,
CustomChartUtils; imports из WorkbookChartRangesService/WorkbookChartsService
и CustomChartController. GetOrCreateShape/CreateShape: NO_SYMBOL; fallback
exact-content после запросов. Impact=0 — ограничение AST, не отсутствие callers.
Фабрика использует Microsoft.Office.Interop.Excel, создаёт Shapes.AddShape
с цветом (23,180,240), tag linked range id и shadow. WorkbookChartRangesService
вызывает Create в двух местах (45,74); восстановление — через NamedRange/COM.
R7 host plugin не исполняет ExcelAddIn1 ChartRangeShapeFactory.

## Чек-лист

- Определён нормативный сценарий и MS-пакет: PASS.
- Найден компонент голубых рамок и подтверждены COM/callers: PASS.
- Пять техник MS-host изменения (старый/новый chart, current/opened source,
  0/1/несколько links, delete/reopen, отсутствие ghost frame): N/A в текущем
  Р‑7 запуске, не PASS продукта.
- Автотесты MS Excel и реальный X5 workbook: NOT_RUN, вне текущего host scope.

Конвертация старых MS файлов в Р‑7 проверяется отдельно задачами 28684/28686;
она не объявлена прошедшей этим выводом. При расширении контракта рамок до
Р‑7 пересмотреть применимость и проверить его собственный lifecycle.
