# BUG-R7-DATE-001 — импорт даты теряет заглавную букву дня недели

Подтверждён07.10.2026 в Р‑7, bar, штатный closed-XLSX Preview.
Независимый oracle: root28554 сообщение1040088 требует сохранять заглавный
короткий день недели исходного Excel. Современная дата05.10.2026 — понедельник;
формат `ddd dd.mm.yyyy`, raw serial46300 проверен по XML.

## Воспроизведение

1. Создать bar и импортировать созданный тестом XLSX «Даты», A1:B3.
2. B2 содержит число46300 и действительный custom `ddd dd.mm.yyyy`;
   B3 — контрольное General20. Открыть редактор данных.
3. Проверить B2; сохранить native Ctrl+S, закрыть Р‑7, открыть PPTX и диаграмму.

Expected: `Пн 05.10.2026`. Actual до и после restart: `пн 05.10.2026`.
Число46300 и код формата сохранены; отклонение относится к отображению.
Число и отображение контрольного General20 и SHA исходного XLSX не менялись.

Evidence: `charts-autotests/artifacts/date-time-import-weekday-1791351439895.json`;
сводка `release-28554-date-time-import-20261007.json`.
Тест `tests/r7-desktop/date-time-import-release.spec.ts`, сценарий `weekday`.

Source exact formatter использует капитализацию weekdayShort; это кандидат
исправления, не подтверждение наличия его в установленном bundle.
eb5c5c51 / 8a987e15, payload→commit UNKNOWN. Причинная runtime атрибуция UNKNOWN.
Ранние даты1900, длинный день недели, другие локали и открытый источник NOT_RUN.
Пять техник и общий scope: [28302](task-28302-r7-verdict.md).
