# 28234 «Диаграммы. Проблема с пипеткой»

07.10.2026. **PASS в подтверждённом объёме Р‑7**.
Core eb5c5c51, desktop 8a987e15; installed payload→commit UNKNOWN.

| Проверка | Статус |
| --- | --- |
| Чёрный/белый, тёмный/светлый custom RGB и цвет темы | PASS, 5 сценариев |
| Preview и выбор без затемнения исходного цвета | PASS |
| Градиент, alpha50, штриховка и фон: фактический пиксель как независимый oracle | Sampling/ESC PASS; apply/restart этих доменов не проверены |
| Край растрового сегмента: актуальный backing pixel до/во время picker; ESC | PASS; применение на краю не проверено |
| DOM Table и Gantt: выбор, отмена, применение, видимый RGB получателя | PASS, 2 сценария |
| Источник, соседние цвета и числовые данные сохраняются | PASS |
| Native сохранение, фактическая OLE и полный restart | PASS для основных raster и DOM сценариев |
| Alpha0 и область вне диаграммы | Инварианты/characterization PASS; контракт выбранного цвета не определён |

Квитанции в `charts-autotests/artifacts/`:
`release-28554-eyedropper-coordinates-20261007.json` (5 PASS),
`release-28554-eyedropper-edge-verified-20261007.json` (1 PASS),
`release-28554-eyedropper-domains-20261007.json` (градиент/alpha50),
`release-28554-eyedropper-domains-corrected-20261007.json` (3 контрактных PASS),
`release-28554-eyedropper-dom-canonical-20261007.json` (Table/Gantt 2 PASS).

Пять техник: классы custom/theme/прозрачность/градиент/штриховка;
домен ChartJS raster и DOM Table/Gantt; границы RGB0/255 и край сегмента;
позитивные выбор/применение/восстановление; негативные ESC и сохранность соседей.
Expected опирается на известные RGB fixture и независимо прочитанные пиксели,
а не на копию функции picker. Theme→HEX с тем же видимым RGB не объявляется дефектом.

Все 35 найденных потребителей общего resolver не проходили отдельный GUI-прогон:
оси/легенда и каждый receiver widget остаются ограничением shared-mechanism coverage.
Нормативный цвет outside/alpha0 — ORACLE_REQUIRED.
[Research, зависимости и классификация прежних fixture failures](task-28234-release-research.md).
