# BUG-R7-LINE-002: ошибка цвета пятой линии через легенду

28434 «Диаграммы. Ошибка изменения цвета линии через легенду» — FAIL, P2.
Независимый oracle: последовательная смена цвета через легенду должна работать
для каждой линии, включая пятую; описание карточки и комментарий 1025810
требуют ретеста именно релизного payload.

## Воспроизведение

1. Создать line с четырьмя категориями и пятью либо шестью сериями.
2. По очереди выделять элементы легенды «Линия 1»…«Линия 5» и выбирать другой
   видимый цвет в настоящей палитре.
3. На пятой линии выбран rgb(91,155,213); цвет остаётся rgb(68,114,196).

CDP подтвердил выделение именно legend/«Линия 5», origin.datasetIndex=4.
Во время выбора произошло Runtime.exceptionThrown:
`TypeError: Cannot read properties of undefined (reading 'forEach')`.
Буфер dropped=0, одна ошибка. Фактический цвет и пиксель линии не изменились.
Первые четыре изменения прошли с независимым pixel oracle, неизменностью
соседних линий и данных; контроль с четырьмя сериями прошёл save/restart.

## Evidence

Р‑7 2025.4.1.1604, текущий восстановленный пользователем payload;
194 доступных MSI-хэша совпали. Source dcbd0ebb/77c4e687, commit→payload UNKNOWN.
Тест charts-autotests/tests/r7-desktop/line-legend-color-release.spec.ts.

- artifacts/release-28554-line-legend-colors.json: 1 PASS (4 серии),
  2 FAIL (5/6 серий), оба на пятой линии.
- release-28554-line-legend-diagnostics.json: повтор 6 серий FAIL,
  выбор нужного элемента легенды подтверждён.
- release-28554-line-legend-runtime.json: повтор 6 серий FAIL,
  TypeError и dropped=0; подробные manifests — artifacts/line-legend-6-*.json.

Первый диагностический mapper ошибочно ожидал params wrapper; исправлен на
params-only API буфера. Пустое сообщение раннего manifest не означает отсутствия
ошибки; последняя очищенная квитанция содержит className и первую строку ошибки.

## Локализация и остаток

[Исследование связей и пять техник](task-line-colors-release-research.md).
LegendItemMenu.getContext → setColorFillProp → setDatasetOption и цикл
setSegmentOption → update. Source setDatasetOption в base controller 716–739
содержит dataset.colors.forEach; это кандидат причины, не доказанная атрибуция
установленному bundle. Source symbol/flow этого generic метода — NO_SYMBOL,
точечное чтение подтвердило метод; динамический menu dispatch — DYNAMIC_RUNTIME.

Эквивалентность 4/5/6 серий, домен порядок×легенда×цвет×restart,
границы первая/пятая/последняя, позитивный пиксельный контроль,
негативная отмена и инварианты соседей реализованы. Save/restart 5/6,
градиент и другая ориентация данных ещё NOT_RUN.
Дополнительный доменный ретест 6 серий × 3/6 категорий тоже FAIL на пятой
линии: release-28554-line-three-categories.json и line-six-categories.json.
В runtime у всех шести исходных datasets массив colors существует и имеет
соответствующие 3/6 элементов. Это не подтверждает гипотезу отсутствующего
dataset.colors в текущем source setDatasetOption; точный виновник UNKNOWN.
FAIL не является полным покрытием 26926/28074; они остаются в работе.

```powershell
$env:SLIDER_R7_RUNNER_ENABLED='true'
npx playwright test --project=r7-desktop tests/r7-desktop/line-legend-color-release.spec.ts --workers=1
```
