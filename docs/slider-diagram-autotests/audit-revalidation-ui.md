# Независимая перепроверка LINE/GANTT/TEXT перед передачей релиза28554

Актуализация ROOT08.10: после исправления Escape code native4linesPASS58.1s,
5linesFAIL34.5s, selectedЛиния5/origin4, actualRGB68/114/196 вместо91/155/213,
TypeError undefined.forEach,dropped0. Receipt1791448733549 подтверждает LINE002.
Ранние TEST_ERROR ниже не являются дополнительными продуктовыми багами.

08.10.2026. Scope:28066,28434,28304,28536; Р‑7Desktop2025.4.1.1604.
Core dc11d699, desktop b3ad513d, framework basis4ff9cf7.
Installed payload→source commit UNKNOWN. GUI/unit в этой подзадаче не запускались.

Использованы skills qa-test-design, codebase-exploration и karpathy-guidelines.
SocratiCode healthOK; core3462/desktop2434/framework2089chunks, green,
watchers active. Context search28536/28304/28434/28066 и linked source search
выполнены. Symbols/flow/impact/graph дополнены exactsource; MarkdownAST не заявлен.

| Баг | Классификация до нового GUI | Evidence |
| --- | --- | --- |
| LINE001 | OUT_OF_RELEASE_DOMAIN / NOT_A_BUG_BY_ACCEPTED_CONTRACT; linecount>=2 | free-label-line-1-1791271644152.json/png: valid10, radius6, visible label; NaN x,skip,true; PNG пустой canvas с легендой |
| LINE002 | Подтверждён handler failure; native palette seam требует ретеста | line-legend-6-1791279560118.json: selected Линия5/origin4, unchangedRGB68/114/196 вместо91/155/213; TypeError undefined.forEach,dropped0 |
| GANTT001 | CONFIRMED_PRODUCT_DEFECT | milestone-creation-1791354822577.json: первая новая веха accent1/RGB91/155/213 вместо native changed accent2/RGB237/125/49; restart сохраняет; карточка28304/1013958 требует все настройки |
| TEXT001 | INSUFFICIENT_EVIDENCE для GUI freeze | partial-label-bar-1-1791369445294.json: CDP move2 timeout; все subsequent probes через тот же socket, нет независимого UI/IPC heartbeat |

LINE001 flow: setData→line dataset→LineScale.configure/recalculateParts→getParts→
getPixelForValue→Chart.js skip→нет datalabel. lineScale.ts116–142: одна точка
[100,100] даёт length0; строка52 делит на partsLengthSum. Это явная логическая
ошибка допустимой геометрии. Graph customCategoryScale→lineScale→scales/index;
Chart.js dispatch DYNAMIC_RUNTIME. Fixture API не аттестует полный ручной ввод.

LINE002 flow: native legend hit→origin4→palette handler→LegendItemMenu.setColorFillProp
(src/menus/legend/legendItemMenu.ts83–95)→setDatasetOption/setSegmentOption→update→renderer.
Graph13imports/index consumer. Base controller716–739 содержит colors.forEach,
но runtime datasets.colors присутствуют: root attribution UNKNOWN.
Старый choosePalette выполнял DOM.click(), поэтому старый результат не называется
полностью native. Целевая правка только существующего spec заменяет три действия
на trusted CDP mouse; readonly координаты проверяют visible size, viewport,
local popup hit и обе iframe цепочки. Нет force/synthetic click/fallback.
Selectedorigin, RGB/pixel, Runtime.exceptionThrown/dropped0 и соседние данные сохранены.

GANTT001 flow: native marker menu→marker.color→updateMilestone→milestonesCRUD.update→store;
создание addMilestone→GanttService.createMilestoneModel→CRUD.create→SVG.
ganttMilestoneMenu.ts154–162; ganttChartController.ts416–429; Gantt.svelte530–538;
ganttService.ts106–130 клонирует defaults, затем перезаписывает marker цветом
model.marker/color/getDefaultColor. Runtime menu/Svelte edges DYNAMIC_RUNTIME;
impactmenu0 не означает отсутствия использования. Первая новая веха исключает
двусмысленность «последней изменённой» после повторного создания.

TEXT001 flow: selectionchange→adjustSelection→expandSelectionToProtectedRanges→
notifySelectionChange→menu (templatesUtils.ts96,411–479; impact46files).
Changedguard есть; literal receipt не содержит protectedanchors. Reentrancy/root UNKNOWN.
Driverpartial-label-text-release.spec.ts94–106 измеряет glyphRange и отправляет
press/move/release. PNG проверен: АБВГ видна, меню справа; local endpoints внутриinput.
Глобальная iframe трансляция отдельно не аттестована. CdpClient93–109 timeout означает
отсутствие ответа requestid на общем socket. Потеря CDP не доказывает GUI зависание.
Keyboard control PASS не снимает drag observation; heartbeat не добавлялся.

## Целевой native ретест основным агентом

Из charts-autotests, одна GUIlane:

```powershell
$env:SLIDER_R7_RUNNER_ENABLED='true'
npx playwright test --project=r7-desktop tests/r7-desktop/line-legend-color-release.spec.ts --grep '4 линий|5 линий' --workers=1
```

Static проверки: `npx tsc --noEmit` и
`npx eslint tests/r7-desktop/line-legend-color-release.spec.ts`.
Pre-edit hook allowed оба точных пути. Первая ошибочная передача параметров через
PowerShellwrapper дала ENOENT, исправленный direct hook успешен; продукт не затронут.
Карты прочитаны: CP targetb0d4cfd/dirty, frameworktarget311f00b/dirty; их ревизии
не совпадают с текущим basis. Own генераторы/lock сверяет основной агент последовательно
после объединения правок. Новых модульных зависимостей не вводится.

Решение о публикации/verdict принимает основной агент. Только GANTT001 можно
передавать по подтверждённым receipt; LINE002 native утверждать после нового GUI;
TEXT001 передавать только как CDP observation до независимого UI подтверждения.

## Native ретест08.10: ошибка драйвера легенды

Новые receipts line-legend-4-1791446975665.json и
line-legend-5-1791447006811.json остановились до цвета проблемной серии:
4серии index2 ожидал Линия3, выбрал Линия2;5серий index1 ожидал Линия2,
выбрал Линия1. Runtimeerrors пусты/dropped0. Классификация этого прогона:
TEST_ERROR; подтверждением LINE002 он не является.

Source legendSelectionController.ts21–51 использует текущие legendHitBoxes,
затем readonly _getLegendItemAt(event.x,event.y). SocratiCode symbol подтвердил
isPointInsideElement/isHorizontal/_getLegendItemAt; dispatch DYNAMIC_RUNTIME.
Точная причина смещения legacy click без сохранённой геометрии UNKNOWN:
возможны layout timing или CSS content box. Утверждение о stalehitboxes не доказано.

clickLegend теперь на каждой bounded poll читает текущий item по exacttext+origin,
его current hitbox и readonly _getLegendItemAt. Преобразование учитывает canvas
border/padding/client size и CSS scale, проверяет native canvas/top iframe hit.
До click выполняется native mousemove; exact hoveredlegendtext+origin должны
совпасть. Затем native click и bounded exact selection guard. API selection,
DOM.click, принудительных событий и fallback нет. Несовпадающий hover останавливает
подготовку, не считается дефектом продукта. Палитра остаётся native.

ROOT повторяет прежнюю GUIкоманду4/5. Static: tsc --noEmit/targeteslint.
GUI/unit в подзадаче не запускались. Решение о LINE002 остаётся за основным агентом.

## Вторая попытка native legend

line-legend-4-1791447518036.json и line-legend-5-1791447548982.json не прошли
native hover guard Линия1. Это TEST_ERROR/подготовка; нового подтверждения LINE002 нет.
Exactsource ChartJSSelectionController94–95/130–147 и
LegendSelectionController21–51 подтверждает правильную форму hovered.item.legendItem;
selection.mainItem — другая структура. Shape hypothesis отвергнута исходниками.

Координаты далее не адаптировались без evidence. После native mousemove добавлено
ожидание двух requestAnimationFrame для завершения throttled renderer event.
При неуспехе receipt сохраняет legendNativePoint и readonly legendHitFailure:
compact hovered/selection, chart._lastEvent coordinates/type, chartwidth/height/DPR,
canvas rect/client/offset/bitmap sizes, padding/border/boxSizing/transform,
current legend items/origins/hitboxes. APIselection и искусственные DOMevents нет.
Эта диагностика должна различить отсутствующий mousemove, layout/contentbox и
расхождение source/payload; текущая rootcauseUNKNOWN не превращена в productbug.

## Точная ошибка native Escape после третьего receipt

line-legend-4-1791448179359.json / line-legend-5-1791448210733.json:
legendNativePoint=null,hovered=null,lastEvent=null, selection всё ещё Линия1.
Следовательно locator не дошёл до native move; отсутствиеhover не доказывает
ошибочную hoveredshape либо отсутствующий renderer event.

Найден exactsource mismatch: contextMenuControllerBase.ts57 закрывает меню только
при KeyboardEvent.code==='Escape'. key() в spec передавал key/windowsVirtualKeyCode,
но не code. Теперь native keyDown/keyUp явно передают code:Escape;
послеcancel проверяется source selection.type==='none'. Затем trusted mousemove
за левую границу canvas (актуальные readonlybounds, внутриviewport) даёт естественный
mouseout, после чего выполняется существующий exact legend hit. Координаты самой
легенды не менялись. Диагностика сохранена. РетестROOT требуется;
старыеnativefails являются TEST_ERROR, не подтверждением LINE002.


## Последнее решение после manual counterevidence28066

LINE001 переведён ROOT в INCONCLUSIVE/INSUFFICIENT_EVIDENCE. Пользователь показал
finitepoint23/visiblelabel после очистки других данных; прежнее общее подтверждение
отозвано. 23vs10 не причина. Driver.setData очищает usedcells и пишет rectangularrange,
физическиеgridcolumns не удаляет; meaningfulheaders могут сохранять logical6categories
при1populatedpoint. См. task-28066-manual-countercheck-research.md с pairednativechecklist:
очистить unusedheaders+values, а не требовать физического удаления Excel-likecolumns.
Никакой отправки в Битрикс: пользователь сам передаёт после ручной проверки.


## Финальное принятое productdecision28066

Пользователь подтвердил: единственнаяточка/метка слева — допустимая особенность;
линия используется от2точек,1точка исключена по принципу рациональности.
**LINE001=OUT_OF_RELEASE_DOMAIN / NOT_A_BUG_BY_ACCEPTED_CONTRACT**; supersedes
все предыдущие CONFIRMED/INCONCLUSIVE записи. TechnicalNaN1category referenceonly,
неreleaseFAIL. Owncountercheckdoc обновлён; FWdomain/checklist/ledger меняетROOT.
