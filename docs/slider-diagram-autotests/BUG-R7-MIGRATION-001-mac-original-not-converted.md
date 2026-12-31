# BUG-R7-MIGRATION-001 — оригинальная Mac-диаграмма не конвертируется в Р‑7

Актуализация09.10: MIGRATION001: LEGACY_FORMAT_REQUIREMENT_GAP. Отсутствует поддержкаобязательногоMacshape-tagsформата; hatchнепроверен, не объявлятьbugштриховки.
[Пересмотр](release-28554-fail-reassessment-2026-10-09.md).

Подтверждён 07.10.2026 для обязательного пользовательского контракта задачи
28580: конвертация оригинального Mac-файла должна предшествовать проверке
штриховки. [Исследование и версии](task-28580-mac-conversion-research.md).

Оригинал `Downloads/ОП_ЛЯ.pptx` содержит один waterfall-график на одном
слайде: модель editor10.1.0/schema14 хранится в `ppt/tags/tag1.xml`,
`SLIDER_CHART_DATA`; `cNvPr.title` отсутствует. Работа выполнялась с копией;
SHA256 оригинала до/после совпал. Коммерческие подписи и значения не публикуются.

Воспроизведение: открыть рабочую копию в Р‑7, открыть вкладку Slider Diagram,
нажать штатную кнопку «Конвертировать диаграммы из MS Office» и дождаться
завершения. Expected — одна редактируемая OLE-диаграмма, сохраняющая исходные
данные. Actual — окно конвертации закрывается, OLE остаётся **0**, включая
60 секунд ожидания. Проверка штриховки исходного графика недоступна.

В контрольном настоящем Windows-файле с JSON в `cNvPr.title` та же команда
создала **1 OLE в памяти**. Это подтверждает доступность конвертера, но не
полный PASS контрольного пути: native Ctrl+S не дал OLE на диске в этом
прогоне; причина сохранения пока UNKNOWN, restart не выполнен.

Source `getAllMSOfficeCharts` требует непустой `title`, что согласуется с
наблюдением; точная runtime-причина и соответствие payload source commit
UNKNOWN. Нельзя объявлять изменение source установленным исправлением.

Evidence в `charts-autotests/artifacts/`:
`release-28554-original-migration-20261007.json`,
`original-migration-mac-tags-1791352446761.json` и failure PNG;
контроль `original-migration-windows-title-1791352527564.json`.
Тест: `tests/r7-desktop/mac-original-migration-release.spec.ts`.
