# 28552 — Диаграммы. Не работает обновление привязки (Эфес)

Дата:08.10.2026. **PASS:19/19 пользовательских типов кроме Ганта**.
Вердикт относится к контракту независимого обновления категорий и сохранения
числовых данных. Scope — установленный Slider Diagram12.0.0 в Р‑7; lineage
payload→source commit UNKNOWN. Source coreeb5c5c51/desktop8a987e15.

## Независимый контракт и проверенный путь

Карточка28552, сообщение1029680: любая диаграмма кроме Ганта; отдельно
привязать категории и числовые данные, изменить категории в источнике,
обновить. Expected — новые имена категорий, прежние числа и независимый
числовой источник. Full task context/source/flow/impact:
[research](task-category-data-links-release-research.md).

Тест categories-data-links-release.spec.ts использует API только для
подготовки диаграммы/двух связей и канонических default-style массивов.
Создание host/plugin выполняется штатными действиями driver. Business
обновление — trusted CDP hover/click кнопки обновления; если открыт штатный
менеджер «Привязки», нажимается его «Обновить». Cancel, missing source и
restore проходят через native UI. Oracle задаёт имена/числа константами;
контролирует числовой source SHA, позиции и диапазоны связей, raw model,
exact one-OLE disk/новый mtime и полный restart. Отдельная проверка actual
renderer labels есть только для circular типов; для остальных проверяются
семантические labels/values и сериализованная модель, не все paint outputs.

Категории horizontal семейств — верхняя строка; circular и XY — собственные
имена сегментов/точек первой колонки. X/Y/R/Group не выдаются за category
names. Butterfly использует собственный adapter side, два spreadsheet
листа; системные total/empty placeholder не выдаются за пользовательские
категории. Внутренние table/histogram/legend не входят в пользовательский
catalog20: denominator —19 типов, Gantt исключён постановкой.

## Покрытие и остаток

| Группа | Типы | Текущий результат |
|---|---|---|
| Bar/percent/waterfall/composite/butterfly | bar,100percent,waterfall,waterfallDesc,groupedBar,mekkoNonPercent,compositeBar,compositeGroupedBar,butterflyBar | PASS |
| Mekko | mekko, положительные7/9/0 | PASS99707 |
| Line/area | line,areaUnstacked,area,100percentArea | PASS |
| XY | bubble,scatter | PASS |
| Circular/radial | pie,doughnut,radar | PASS |

Эта таблица — union bounded receipts, не один зелёный all19 batch:
XY13858 —2PASS; remaining17/95027 —8PASS, из них7 сохраняются для текущего
набора входов после замены fixture Mekko; Desc12854 —1PASS;
nine75632 —8PASS/1Mekko preconditionFAIL; Mekko99707 —1fullPASS.
Уникальные типы таблицы составляют19; результаты не складываются как число
повторов одного типа. Mekko из раннего receipt на
7/−9/0 не заменяет новый положительный fixture7/9/0.

| Обязательная техника | Конкретная проверка |
|---|---|
| Классы эквивалентности | 19 user types; row/column category adapters; XY single point, circular3 segments, Butterfly side/two sheets; normal/optional100%= |
| Доменное | Независимые category/numeric диапазоны; normal signed numbers, circular/Mekko nonnegative, XY coordinates/radius/group; raw↔renderer↔disk↔restart |
| Границы | One-cell XY category range и three-category ranges; optional row offset; numeric zero сохраняется; blank placeholder исключается только при all-null data proof |
| Позитивное | Source rename→native refresh/apply→новые категории/прежние числа; restore и durable restart |
| Негативное | Native cancel сохраняет модель; missing category source не стирает numeric data/source; restore возвращает ожидаемые категории |

Проверено покрытие конкретного бага обновления категорий и соседних
переходов. Общая правильность геометрии всех chart types и произвольных
Excel диапазонов не выводится из этого regression.

## Ограничения и завершение

Mekko прежний FAIL произошёл до business action: trusted cursor на canvas,
button:hover отсутствует, refresh tooltip оставался реально видимым.
Это TESTABILITY_GAP, а не доказанный дефект категорий. Native recovery
re-enter предыдущей exact tooltip button→leave использует пассивную trusted
mouseenter/mouseleave telemetry; DOM hide/forced events/handler API запрещены.

SDK readiness требует loadComplete, exact filename/slide1/OLE type+stable
key-order SHA, затем полного model equality. Startup TCPState0 repair
проверен отдельным native copy-style hiddenbar1: manifest
release-28554-copy-style-hidden-sdk-font-smoke-20261008.json,
expected1/unexpected0/skipped0/flaky0,82195ms. Это подтверждает новый discovery
на start/save/restart данного сценария, не закрывает Mekko или task28552.

Receipt99707 независимо проверен:
`release-28554-category-mekko-native-reenter-20261008.json`, expected1,
unexpected/skipped/flaky0,115320ms (1,9min); per-case
`category-links-mekko-1791426314899.json` status passed. Native recovery,
rename/cancel/missing/restore, точный disk и полный restart завершились.
Ledger/status меняет основной. Это PASS28552, не общий PASS релиза.
