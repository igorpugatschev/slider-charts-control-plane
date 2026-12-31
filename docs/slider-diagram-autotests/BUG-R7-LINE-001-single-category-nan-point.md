# BUG-R7-LINE-001: одна категория линии скрывает точку и метку

Текущий статус: OUT_OF_RELEASE_DOMAIN / NOT_A_BUG_BY_ACCEPTED_CONTRACT.
08.10.2026 пользователь определил рабочий домен line ≥2 точек по принципу
рациональности. Одна точка у левой границы — принятая особенность.
Прежний expected ниже отменён; техническое наблюдение сохранено как история.

Исторический статус: CONFIRMED_RUNTIME; приоритет P2. Связано с задачей 28066 и
одно-категорийной границей из обсуждения релиза 28554 (1039380).

## Независимый expected

Корректная числовая точка с включённым маркером ненулевого радиуса и включённой
меткой должна отображаться в конечной позиции; включённую метку можно выбрать
и переместить. Ожидаемую координату не вычисляем реализацией шкалы. Проверяем
видимость и конечность координат — это инвариант допустимой геометрии.
Одна категория не отклоняется редактором как запрещённый ввод.

## Воспроизведение

1. В редакторе презентаций Р‑7 создать линейную диаграмму.
2. Оставить одну категорию «Категория 1», ряд «Серия» со значением 10.
3. Включить метки значений. Маркер в проверенной модели имеет radius 6.
4. Посмотреть точку и попытаться выбрать её метку.

Автоматизация использует integration seam `setData` для fixture и штатный
`toggleLabelsVisibility` для видимости; дальнейшие drag/click/ESC идут нативными
CDP событиями. Это ограничение способа подготовки отдельно от продукта.

Actual: данные содержат x=0/y=10/value=10; options.label.isHidden=false,
displayValue=["10"], marker radius=6. Элемент точки имеет x=NaN (JSON null),
y=37.3333, skip=true. Runtime labels пусты, выбрать метку невозможно.
Шкала категорий min=max=0. Повторено несколькими отдельными запусками.
С двумя категориями тот же сценарий показывает метки, переносит и восстанавливает
их после restart.

## Версии и evidence

Р‑7 2025.4.1.1604, plugin config 11.0.1, установленный payload восстановлен
пользователем. Tree SHA-256:
4D3DDF839CDD57A827605DB96A36B7E7353C8C174745A43FA511C9CA27520ECA.
Сопоставление payload с source commit UNKNOWN.

Постоянный тест: charts-autotests/tests/r7-desktop/free-label-position-regression.spec.ts,
case line/1. Отчёт: artifacts/release-28554-free-label-line.json;
JSON free-label-line-1-* содержит lineSetup/model/points/scales/elements.
Повторный запуск получил screenshot free-label-line-1-1791271644152.png:
на canvas нет точки и метки, видна только легенда ряда. Изображение проверено.

## Предполагаемая причина и регрессия

Source core dcbd0ebb: `LineScale.getParts` вычитает последние две части из суммы.
Для одной категории получается длина 0; `getPixelForValue` делит на
partsLengthSum. Это согласуется с NaN runtime, но не доказывает побайтовую
связь установленного bundle с source. Product source не исправлялся.

SocratiCode index complete/health OK. Symbols/flow LineScale.getPixelForValue
найдены; graph CustomCategoryScale подтверждает LineScale; impact LineScale
depth2: 8 файлов, включая barsService, mekkoController, gap create/resize,
customAnnotationsPlugin и trend helpers. Проверить после исправления:
0/1/2/3 категории, скрытые/пустые точки, reverse/resize, метки и стрелки,
одно-категорийный Mekko. Не приравнивать отсутствие AST caller к отсутствию
runtime связи.
