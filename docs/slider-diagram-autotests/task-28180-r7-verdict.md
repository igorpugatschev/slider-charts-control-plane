# 28180 — PASS: копирование стиля в Р‑7

Точное название: «Диаграммы. Инструмент "Копировать стиль диаграммы"».
Релиз28554, установленный Р‑7; **PASS в подтверждённом Wiki/карточкой scope**.
12 актуальных native cases: bar1/2 visible/hidden (4), рост bar/groupedBar/line
до3/4 категорий (6), mixed multiple (1), incompatible (1). Продуктовых дефектов
в этих проверках не обнаружено. Это не полный перебор каждого числового формата
и всех существующих renderer/style комбинаций.

Основание: [research](task-28180-release-research.md), карточка28180/Wiki
«Копирование стиля», сообщения1026354/1038550/1039330. Переносится применимое
оформление; данные, тип, структура и привязки получателя сохраняются;
несовместимые настройки игнорируются. Payload→commit UNKNOWN. Исследованы
core eb5c5c51 и desktop8a987e15; последующая CF delta dc11d699 не доказывает
изменения установленного payload. Прогоны07–08.10.2026 направлены на проверку
релиза12.0.0; наблюдения относятся к фактически установленному payload Р‑7.

| Чек-лист | Результат / summary в charts-autotests/artifacts |
| --- | --- |
| Полный выбранный стиль2→1 visible | PASS: release-28554-copy-style-custom-paint-smoke-20261007.json |
| 2→1 hidden | PASS: release-28554-copy-style-hidden-sdk-font-smoke-20261008.json |
| 2→2 visible/hidden | 2 PASS: release-28554-copy-style-equal-two-20261008.json |
| Line3 visible | PASS58.547s: release-28554-copy-line-three-native-20261008.json |
| bar3/4, groupedBar3/4, Line4 visible | 5 PASS265.188s: release-28554-copy-growth-five-safe-restart-20261008.json |
| Mixed multiple: empty clipboard/cancel/два получателя/контроль | PASS55.965s: release-28554-copy-multiple-host-diagnostic-20261008.json |
| Doughnut cutout20/80→Line2, смена clipboard, cancel | PASS58.440s: release-28554-copy-incompatible-normalized-line-20261008.json |
| Native Copy/RepeatCopy/Paste; glyph/font, legend/grid/axes, применимые custom fill/border | PASS текущих assertions |
| Manual позиции/version, новые точки без наследования; данные/link/source/SHA | PASS |
| Exact disk/mtime/OLE count и restart | PASS: full2OLE; multiple/incompatible4OLE, все модели exact |

## Пять обязательных техник

| Техника | Проверки и независимый oracle |
| --- | --- |
| Эквивалентность | Same/different compatible renderer, visible/hidden, совместимость cutout с Line; оформление переносится только где применимо |
| Доменное | Source3series×2categories→target1/2/3/4, bar/groupedBar/line; mixed выбранные и невыбранные OLE, Doughnut20/80→Line2 |
| Граничное | Уменьшение/равенство/рост2→1/2/3/4; крайняя manual позиция и новые точки; empty clipboard |
| Позитивное | Native Copy/RepeatCopy/Paste, реальные glyph/font ratios и custom pixels/strokes; сохранение и восстановление |
| Негативное | Empty clipboard и cancel не меняют четыре модели; несовместимый cutout не превращает Line в arc и не меняет относительные позиции точек |

Fixture API создаёт данные/оформление и разносит OLE; бизнес Copy/Paste,
выделение, подтверждение/отмена, открытие конкретного Line и Ctrl+S — native.
SDK reads/readiness подтверждают filename/load/slide/OLE/model identity; они
не подменяют пользовательские операции. JSON отдельных empty/cancel flags
не содержит: evidence — завершённый нескipped test и проверенные assertions.

Incompatible per-case `copy-style-incompatible-1791434106225.json`: source
hole44.53/222.65=.2 и178.12/222.65=.8; actual Line canvas934→933 при одинаковой
высоте, normalized point positions(0,.5),(1,0), arc0; exact4modelrestart.
Размеры в CSSpixels зависят от host layout. Не заявляется exact absolute radius
между открытиями; raw radius/options защищены моделью, actual radius положителен.
Line final labels используют индивидуальные raw values и выбранные22/24 через
font ratios к legend16, без ожидания агрегатных сумм категории.

Устранённые ошибки наблюдателя: outer-ring ratio вместо общей дырки Doughnut,
generic opener последнего BAR вместо выбранного Line, абсолютные pixels при
responsive layout, ephemeral SDK IDs после restart. Они не оформлены как баги
продукта. Segment prefix rendering и полный перебор gradient/pattern/форматов
вне доказанного scope. Старые precondition failures не считаются product FAIL.
