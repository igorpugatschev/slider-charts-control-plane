# 28770: вердикт применимости к текущему запуску Р‑7

Задача: «Диаграммы. Группировка диаграммы с элементом на слайде (Melon Fashion Group)».
Вердикт: **NOT_APPLICABLE_TO_R7_CHANGE**. Это не PASS функционального теста
PowerPoint и не заявление об отсутствии багов группирования Р‑7.

## Независимое основание

Карточка 28770, сообщение 1037096 от 24 сентября: в Р‑7 сгруппированные
диаграммы работают, проблема была только в MS Office. Сообщение 1039372
от 2 октября: новые проверки запускаются при выделении диаграммы в группе
PowerPoint; Excel этим изменением не затронут. Пользователь ограничил
автоматизацию текущего релиза Р‑7. Поэтому MS-host контракт исключён из
runtime текущего запуска, а не признан прошедшим по истории чата.

## Проверка исходников

Desktop 77c4e6872129d27cd75d6f6b71988896ff3e343d; SocratiCode health OK,
2430 chunks, update complete, graph 194 files / 267 edges. Linked semantic
search нашёл PowerPointAddIn4/Service/ChartResizeCoordinator.cs.
Symbols: Start, OnSelectionChanged, RefreshSelection, EnsureTimer.
Graph: ChartShape, ChartShapeFactory, Logger. Impact depth2 вернул 0:
это ограничение AST, не доказательство отсутствия runtime caller.
Exact-content: using Microsoft.Office.Interop.PowerPoint; Start подписывает
WindowSelectionChange, WindowActivate, AfterShapeSizeChange. Путь:
PowerPoint selection -> RefreshSelection -> grouped resize tracker ->
стабильный размер -> обновление диаграммы; callbacks DYNAMIC_RUNTIME.
Этот C#/COM-компонент не исполняется браузерным R7 plugin.

## Чек-лист и статус

- Сверены точные требования и позднее уточнение платформы: PASS.
- Проверены актуальность индекса, symbols, flow, impact и зависимости: PASS.
- Сверено отсутствие R‑7 в контракте конкретного изменения: PASS.
- Эквивалентность, домен, границы, позитивные и негативные runtime-случаи
  MS-host изменения: NOT_APPLICABLE в текущем Р‑7 запуске, не PASS.
- Новые автотесты PowerPoint и фоновой производительности: NOT_RUN,
  вне разрешённой области автоматизации текущей задачи.

Остаточный риск: регрессия самого R‑7 при группировании и изменении размера
может проверяться отдельным общим charter, но не подменяет вердикт MS-host
изменения. Если объём 28770 расширят до Р‑7, вердикт применимости пересмотреть.
