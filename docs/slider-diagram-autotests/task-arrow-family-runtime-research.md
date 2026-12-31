# 28306 — native target и меню family-regression

08.10.2026. Эта заметка относится только к driver/testability отдельного `tests/r7-desktop/arrows-family-regression-release.spec.ts`. Числовые/source-derived oracles и общий verdict ведёт основной агент; task-line-arrows-release-research.md не изменён.

## Receipt и причина ложной предпосылки

Manifest `release-28554-arrows-family-nineteen-ready-20261008.json`: первый waterfallLEVEL остановлен до Cancel/создания стрелки;18случаев NOT_RUN. Per-case `arrow-family-waterfall-level-1791435231203.json`: nativeTooltip «Разница уровней» отсутствует; rawarrows=[]; собственные входы20/25/60 сохранены. PNG показывает выделенную подпись20 и radial menu «Удалить»/«В исходное место» — меню DataLabel вместо BarElement.

Геометрический центр BarElement совпал с подписью в середине столбца. canvas elementFromPoint и BarElement.inRange одновременно истинны для этой позиции; они не исключают labelhit внутри canvas. Поэтому прежняя проверка «видимое native radial действие существует» не доказывала правильный тип бизнес-меню. Это TEST_PRECONDITION_FAILURE, не дефект отсутствующей стрелки и не доказанная задержка tooltip.

## Source route и версии

Core `dc11d699ad34cb9ea553e546594891e882e8f7a3`; desktop `b3ad513d45a6eca8676d56affa06e5a3b46ea56a`; installedpayload→commit UNKNOWN. Health Docker/Qdrant/Ollamaexternal/nomic OK. Coregreen3462chunks, graph1146/4215, watchersactive; context/source linkedsearch дал LabelsSelectionController и datalabel events.

Symbols LabelsSelectionController8; flow getHovered13→handleEvent6→handleMoveEvents94/handleClickEvents114→toSelectionItem55. Graph labelsSelectionController importedbyChartJSSelectionController; impactdepth2=38, поэтому driver target guards защищают shared menu path, source не менялся. Exact source: ChartJSSelectionController controllers order помещает label перед element; LabelsSelectionController.getHovered возвращает handleEvent lookup; datalabels/events.ts использует layout.lookup; Label.getHitbox/visible читает текущую геометрию; HitBox.contains проверяет повернутый rectangle с threshold. ElementsSelectionController/LineSelectionController различают попадание в PointElement и сегмент линии. Tooltip useTooltip.ts привязан к trustedmouseenter/leave, hidden включается/выключается синхронно, placement асинхронный; нет необходимости менять hidden вручную.

## Исправление QA-driver

point() рассматривает только конечную фактическую геометрию целевого элемента. Для bar используются ограниченные точки внутри actualbase→edge и actualwidth/height; для PointElement — малые offsets, допускаемые его inRange. Каждая точка обязана попасть в actualcanvas, находиться внутри целевого элемента и вне всех visible Label.getHitbox().contains. Ни styles/labels/модель, ни tooltipDOM не меняются. Если такой target недоступен, TESTABILITY_GAP сохраняется.

Перед RMB required nativehover selection.type=element и item identity равно нужному meta element; после RMB тот же guard проверяет selection/mainItem. Таким образом DataLabel/lineSegment/соседнее меню не может быть принято за нужное. Tooltip action выбирается по прежнему точному тексту; guessclick другой иконки, DOMhide, forcedselection и APIarrowcreation не применяются.

В failure receipt добавлена bounded nativeMenu диагностика: выбранный target/actualgeometry, максимум15bar candidates/7Point candidates иlabelhit, hovered/selected scalar type/extras, activeMenuclass, последние30trusted events, максимум30меню/tooltiptext+visibility/hover/rect, host/pluginframes иactiveElement. Circularobjects/locals/model dumps через новую диагностику не выводятся. Existing fullmodel/arrows diagnostic относится только к собственной fixture.

Typecheck и targeted eslint PASS. CDP expression syntax для point()/nativeMenuDiagnostic отдельно разобран без исполненияGUI:2PASS. Runtime исправленногоfirstWaterfall и остальных18случаев **NOT_RUN**; на основе static gates задача28306 не закрывается. Следующий шаг основного агента: узкий waterfallLEVEL, проверить новоеmenuidentity, затем продолжитьrisk-based family19 с независимыми/source-contract caption oracles и fullSave/restart.

## LEVEL anchor oracle: точный край столбца вместо центра

Следующий узкий receipt `release-28554-arrow-waterfall-level-element-hit-20261008.json`, per-case `arrow-family-waterfall-level-1791437344633.json`, дошёл до правильного nativepoint menu, Cancel, создания и numeric+85. Rawfrom0/to2, visiblearrow1,finite4points/labelArea1043.74; остановка attached с79.213 была ложным centre oracle, не productFAIL. Геометрия canvas после создания стрелки переразмечается: первоначальная beforeRMB ширина167.36 не должна служить anchor послеupdate.

Exact source currentdc: diffArrow.js/getVerticalDiffArrowPoints584, getIndexPixel620/getValuePixel675. Для numericborderRadius0/defaultcentre customscale выбирает index-coordinate BarElementcentre+половинаactualsize и uppervalueedge; это пользовательский source contract согласно принятой политике. BarScale.getMetaForDatasetAndIndex62 возвращает точный meta target. У smooth top anchor indexcentre; ownfixture поддерживает эту ветвь только при независимомguard singlebar на целевойscale, без прочих barpeers. Explicitcentre/неподтверждённыеscale/roundedmultistack остаются TESTABILITY_GAP, не подгоняются толерансом. Sourceflow getVerticalDiffArrowPoints→getIndexPixel/getValuePixel проверен SocratiCode; предыдущиеhealth/statusgreen3462/1146/4215, source/update diffArrow не изменялся.

attached() теперь проверяет текущую actualmeta геометрию послеupdate: BarLEVEL positiveedge (либо guarded smoothsingle-topcentre), BarTOTAL только indexcentre как sourcecontract; Line/Area сохраняютXYpoint. Допуск остаётся3pixels. Numericcaption/raw/data/fullmodelSave/restart не менялись. Beforethrow в boundedreceipt записываются actual/expected/target/meta/kind/distances. Недостающая visible/edgegeometry не превращается вPASS. Typecheck/targetedeslintPASS; синтаксис CDP expressions отдельно проверен безGUI дляLEVEL/TOTAL/Area. Исправленнаяattachment runtime **NOT_RUN**.

## Waterfall neutral slots и exact restart —86928

`release-28554-waterfall-level-current-anchor-20261008.json`, per-case `arrow-family-waterfall-level-1791438405778.json`: correctnativepoint menu/Cancel/creation/+85/currentedgeanchor прошли. Последний strictmodelpoll послеrestart остановился. Независимое чтение собственной diskOLE и receipt.actual.model подтверждает **только** три изменения: x.ticks.colors/fonts/templates8→7, все элементыnull; остальные model fields совпали. Это не разрешение удалять различия из fullmodel oracle.

Exact WaterfallBarDataContextService65–94: сохранённыеcategory ticks отделены от totalBar.index; setContext при длине большеcategorycount переносит/вынимает slot totalbar, при меньшей/равной длине resolveIndexTicks работает с cachedcopy. Socrat setContext65→getIndexAxis185/resolveIndexTicks99; coregreen3462, graph1146/4215 и factory dependency ранее подтверждены. Legacy caches после начальногоresize могли оставлять лишние полностьюпустые slots; конкретный neutral rawdiff доказан runtime/diskreceipt, причинный весьcachepath не объявлен установленнымrootcause.

Добавлен local canonicalWaterfallTicks только для waterfall/waterfallDesc перед seedSave и finalSave. Публичный contextService.setContext приводит только полностьюnull/undefinedcolors/fonts/templates к actualdataLabels.length; meaningful styles не меняются. Полный serializedbefore→предварительно построенныйexpected допускает только эти три массива; rawdiffArrows/numericdata/links/прочиеstyles защищены этим exact equality и отдельным protectedInput. Полная SDK/disk/restart model equality остаётся безprojection/ignoredfields. Никакой product source не менялся. Comment family19 исправлен с14 на19. Typecheck/targetedeslintPASS; GUI новогоneutralfixture guard **NOT_RUN**.

## 08.10: строгий numeric oracle 19 ветвей

Политика пользователя: для недокументированной 28306 исходники служат контрактом, кроме явно нелогичного поведения. Runtime lineage установленного payload остаётся UNKNOWN; source feed core dc11d699, desktop b3ad513d. Этот test-design не утверждает успешный GUI прогон.

Независимые константы fixture проверяются до бизнеса: raw значения 20/25/60; для Mekko 20/40/180; Butterfly secondary 10/15/30. Строка 100%= для 100percent/100percentArea равна 100/120/200; для Mekko 100/200/300. Для процентных столбцов дополнительно проверяются actual y bounds [0,20]/[0,25]/[0,60] (Mekko 20/40/180), scaled values 20/30/120 (Mekko20/80/540) и actual stack value/sum. Area проверяет actual уровни20/25/60. Проверки используют публичный fixture seam и read-only state; числовые expected заданы константами, production formatter не вызывается как oracle.

| Семейство | LEVEL | TOTAL |
| --- | --- | --- |
| Waterfall | +85 | +40 |
| WaterfallDesc | -45 | +40 |
| CompositeBar | +40 | +40 |
| CompositeGroupedBar | +40 | +40 |
| Butterfly | +40 main | +20 secondary |
| 100percent | +40% | +40% |
| Mekko | +160% | NOT_RUN |
| MekkoNonPercent | +40 | +40 |
| 100percentArea | +40 | NOT_RUN |
| Area | NOT_RUN | +40 |
| AreaUnstacked | +40 | +40 |

Exact verification: src/controllers/chart/base/hundredPercentBarChartControllerBase.ts69–133, src/charts/chartjs/bar/hundredPercentBarChartDataService.ts38–56, src/charts/chartjs/line/hundredPercentAreaChartDataService.ts38–69, src/chartjs/chartjs-plugin-customannotations/src/helpers/helpers.chart.ts434. Supporting ранее проверенные BarBase443, LineBase229, Waterfall139, DiffArrow297 и diffLabelTypeFormatService6: default General/labelType0, signFormat always. TOTAL percentage берёт stack.value/stack.sum*100, поэтому эта fixture даёт20→60 и +40%, а не ZERO. Старый characterization branch 100percent TOTAL superseded: он снят только после добавления строгих actual-stack/geometry предпосылок. Native positive/Cancel, origins, source-backed attachment, protected data, full SDK/disk/restart barriers сохранены. Подпись теперь сравнивается целиком массивом строк: знак и % обязательны; 140, -40 или +40 без % не проходят.

Предел: 19 представителей не являются Cartesian all-types×all-modes покрытием. Новые fixture guards требуют runtime подтверждения: несоответствие до native действия — FIXTURE_INVALID, не product defect. Типизация и lint проверяются отдельно; GUI запускает основной агент.

### 08.10: исправление синтаксиса canonicalWaterfallTicks

Первый новый GUI прогон остановился до бизнеса: общее CDP context уже объявляет controller, helper повторял const controller в том же scope. Удалено только повторное объявление; нейтральная нормализация и exact full-model guard не изменены. Syntax-only AST проверка всех24 cdp.evaluate выражений файла через new Function —24 PASS,0 failures; GUI не запускался субагентом. Требуется основной повтор и обновление framework codemap fingerprint.

### 08.10: receipt family19 и три исправления own fixture

release-28554-family-nineteen-source-contract-20261008 текущего завершённого run72219:9 PASS/10 fixture FAIL. PASS:WaterfallLEVEL/TOTAL, DescLEVEL/TOTAL, ButterflymainLEVEL/secondaryTOTAL, AreaTOTAL, AreaUnstackedLEVEL/TOTAL; все с точнымsignedliteral и полнымSDK/disk/restart. Ten affected: CompositeBarLEVEL/TOTAL, CompositeGroupedBarLEVEL/TOTAL;100percentLEVEL/TOTAL,MekkoLEVEL,100percentAreaLEVEL;MekkoNonPercentLEVEL/TOTAL. Ни один из десяти не доказывает caption defect.

1. Composite guard требовал explicit d.type/yAxisID. Source CompositeChartController95–128/Grouped108–135 задаёт y2 столбцам при barsIsSecondCompositeScale, а линия с isFirstCompositeScale сохраняет implicit defaulty; тип столбца может наследоваться от chartconfig. Новый read-only oracle проверяет effective Chart.js meta.type=line/bar и meta.yScale.id=y/y2, exact runtime point origins dataset0/1×0/1/2, visibley2 и прежниеraw строки5/7/11 и20/25/60. Проверка не снята.
2. Процентные seed имели лишние100 totals после собственных первых3 значений. Exact ChartJSChartDataBase.changeDataPointsCount130–146 не resize stacksSum; HundredPercentChartSpreadsheetAdapter26–35 обновляет лишь указанныеCATEGORY_TOTAL indices. Owned fixture seam допускает trimming только подтверждённого default100 tail, при длине≥3. Expected full serialized model меняет только stacksSum.slice(0,3); whole-model equality доказывает отсутствие других изменений. Active totals, actual y/scaledvalues/stacks и full сохранение остаются строгими; meaningful tail запрещён, это не product migration/cleanup действие.
3. NP Cancel вызывал BarContextMenu138 getContext(datasetOptions), материализуя neutral defaultfalse. ChartJSDataContextService74–79 создаёт {barsIsSecondCompositeScale:false} и setContextsilenttrue. Теперь publicgetContext вызывается при own fixture preparation до protected baseline. Допустим только этот exact default singleton; fullserializedbefore/expected/actual guard разрешает единственное добавление этого контекста. Cancel обязан сохранить уже материализованное состояние полностью.

SocratiCode health/status coregreen3462chunks graph1146/4215 watcheractive; linkedsearch CompositeBarChartDataService/yAxisID/valueScaleId подтвердил обаcontroller/service. Exact-content verification путей выше; установленныйpayload lineageUNKNOWN. Изменения не затронули positive/Cancel бизнес, data/numericliteral/attachment/durable guards. НовыйGUI rerun только десятиaffectedcase необходим; прежние9PASS сохраняются отдельнымreceipt.

Команда выбора десятиaffectedcases: `npx playwright test tests/r7-desktop/arrows-family-regression-release.spec.ts --grep "native family (compositeBar|compositeGroupedBar|100percent |mekko |mekkoNonPercent|100percentArea)" --workers=1`. ОкружениеR7/artifact/launcher задаёт основной агент по текущему runbook; команда не запускает GUI сама в этой research-сессии.

### 08.10: второй rerun10 —6 PASS/4 остановки и уточнение source anchor

Прогон84220: успешно CompositeGroupedBarTOTAL,100percentLEVEL/TOTAL (точно+40%),NPLEVEL/TOTAL (+40),100percentAreaLEVEL (+40), со всеми durable guards. CompositeBarLEVEL/TOTAL остановились до бизнеса на дополнительной системной aggregate dataset; MekkoLEVEL — на lazydefaultcontext послеCancel; CompositeGroupedBarLEVEL — после nativecreate и точной+40, при проверке attachment (actual x280.715548, expectedcenter177.776144, разница102.9394045 при верномvalueaxis y323.418127).

BarChartDataServiceBase111–159 создаёт дополнительную stackBar dataset приstackValues,219–230 делает её прозрачной/ origin.isSystem,344–356 задаёт system origin точкам. Новый Composite guard отдельно проверяет exactONE bar/y2 systemdataset с тремя explicitlysystem points0/1/2 и независимыми aggregatevalues20/25/60; rawline/bar2series и всеorigins остаются строгими. Grouped имеет stackValuesfalse и требует systems[]. Generic origins.length filtering не используется.

Mekko получает тот же подтверждённый neutral datasetOptions false черезpublicgetContext до protectedbaseline, что NP; fullnormalizedserialized expected допускает только известныйdefault100tail и этот singletonконтекст.

Exact diffArrow.js620–648: isSmoothed означает typeof borderRadius!='number' ИЛИ radius!=0; undefined radius первого Line meta не является доказательством roundedbar. В customgetMetaForDatasetAndIndex branch halfwidth снимается лишь при segmentTop===relativeStackTop. При ownbarsecondary y2 и primaryliney, source dataset.yScaleID undefined (effectiveyAxisIDy2), relativeStackTop преобразуется изsecondary в primaryaxis. Новый LEVEL oracle обоих Composite строго требует firstmetaLine/primaryy, selectedmetaBary2, undefined source-radius/yScaleID, ownpositive segment20/60, publicscale conversion y.getValueForPixel(y2.getPixelForValue(ownValue)) finite и unequal ownValue. Тогда independentanchor=currentbarindexcenter+halfactualbarwidth, valueaxis=currentbar.y. Ни tolerance3, ни coordinates не расширены; не вызывается productiongetStackTop как oracle. Неподтверждённый режим выдаётTESTABILITY_GAP. Attachment послеrestart проверяется тем же строгимsourcebranch.

Rerun необходим только4 оставшихся: `--grep "native family (compositeBar |compositeGroupedBar level|mekko level)"`. Новые условия покаGUI_NOT_RUN; существующие15PASS не превращаются в all combinations claim.

### Финальный runtime результат08.10

Предыдущие GUI_NOT_RUN выше являются историческими состояниями. Четыре оставшихся
сценария завершились PASS в `release-28554-family-four-system-axis-fixtures-20261008.json`
(4PASS, skipped/unexpected/flaky0,3.5min). Общая независимая сверка трёх manifests
дала ровно19 уникальных completedPASS по ключу type/mode/side:9 первого run,
6 повторного и4 финального. Failed старые попытки и двойной счёт исключены.
Во всех19 exact signed/unit captions, native Cancel/create, protected raw input,
source attachment, full SDK/disk/newmtime/единственный OLE/restart прошли.

В частности100percentTOTAL даёт+40%, MekkoLEVEL+160%; утверждение ZERO для этой
100percentTOTAL fixture снято. Исследование effective meta/system aggregate и
cross-axis branch подтверждено runtime, допуск геометрии не расширялся.
Это19 представителей ветвей, не все combinations/modes/formats.
[Итоговый вердикт28306](task-28306-r7-verdict.md).
