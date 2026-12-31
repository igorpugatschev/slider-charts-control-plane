# 28122: применимость изменения к Р‑7

Задача: «Диаграммы. Закрывается окно диаграмм».
Вердикт: **NOT_APPLICABLE_TO_R7_CHANGE**.

## Основание

Постановка описывает открытие второй презентации через PowerPoint при
открытом окне диаграмм первой. Сообщение 1010962 от 14.07.2026: приложен
Setup_SliderMS_x64.exe, исправлено в PP и Excel. Сообщение 1013892 —
историческая проверка 21.07; она не используется как свежий runtime PASS.
Р‑7 пользователь ограничил область автоматизации текущей задачи.

## Исследование

Desktop 77c4e687; индекс 2430 chunks, graph 194/267, health OK. Context search
не дал отдельной карточки: NO_CONTEXT_HIT; exact-content снимок Битрикс
подтверждает platform contract. Source search нашёл ExtendedApplication
PowerPoint и Excel, CustomChartController. Symbols/flow:
OnWindowActivated → DisposeClosedPresentations → OnPresentationClosed;
OnWorkbookActivated → DisposeClosedWorkbooks/UpdateActiveWorkbook.
Graph PowerPoint ExtendedApplication содержит PowerPointExtensions,
ActionExtensions и Logger. Impact depth2=0: ограничение AST по COM/event
callbacks, не отсутствие потребителей (DYNAMIC_RUNTIME).

Exact-content PowerPoint: активация окна проверяет только действительно
закрытые COM-презентации; CustomChartController.OnPresentationClosed
закрывает редакторы по presentation.Guid. Это C#/COM host lifecycle,
который не исполняется в браузерном плагине Р‑7.

## Чек-лист

- Точная постановка и сообщение о платформе исправления: PASS.
- Актуальные sources, symbols/flow и зависимости: PASS.
- Применимость конкретного MS-host изменения к текущему Р‑7 запуску: N/A.
- Эквивалентность (1/2 документов), домен (PP/Excel × активное окно),
  границы (создание/активация/закрытие), позитивные и негативные сценарии
  MS-host: NOT_APPLICABLE в текущей области, не PASS.
- MS Office автотесты: NOT_RUN, вне текущей автоматизации.

Остаточный риск: собственное переключение документов Р‑7 можно проверять
общим regression charter; этот документ не объявляет его проверенным.
