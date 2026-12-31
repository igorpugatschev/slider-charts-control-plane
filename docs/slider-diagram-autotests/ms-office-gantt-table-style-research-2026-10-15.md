# MS Office: Гант, таблицы и копирование стиля — 15.10.2026

## Область и основание

Независимый MS test design для28304/28486/28662/28536/28180.
PowerPoint и Excel выполняются отдельно; прежние Р‑7 PASS не evidence MS.
Runtime всех описанных здесь сценариев NOT_RUN автором исследования.
В Битрикс ничего не отправлять. Источники продукта read-only.

Basis: [контекст релиза](task-28554-context.md),
[Навигация исследований28304](README.md),
[28486](task-28486-release-research.md),
[28662](task-28662-release-research.md),
[28180 и прочитанная Wiki](task-28180-release-research.md).
Исторические внешние reviewer/model записи в старых документах не разрешают
сейчас external API; используются только подтверждённые контракты/source.

Core8270b9b2ae181bb92824be79118b83e2f4cc76ed; desktop2855c8374574c6d5cff44056a25d521ee457d851.
Installedpayload→commit UNKNOWN. Fresh SocratiCodehealthGREEN,
core3709chunks/graph1189files4373edges/watcheractive.
КонтекстCP перед исследованием найден запросом
`28180 28304 28486 28662 28536 gantt table style`.
Linkedquery `openEditor chartType gantt milestone hideDate bulk dates table alignment rich text copy style snapshot`
нашёл actual Gantt menus/adapter и supporting framework docs.

## Исполняемые actual API и native границы

MS actual instance в root сеансе `window.__qaEditor` получен из реального
SliderChartEditor через runtimequeryObjects. Это integration seam,
не замена нативного создания/открытия и не R7registry/mock.

```javascript
const e=window.__qaEditor;
const c=e.chartEditor.getChartController();
const before=e.getSerializedData();
```

getSerializedData/getEditor — public facade. `openEditor` и `handleChartData`
private в source; не использовать их как public restore. Создание типа — штатный
Native NewChart диалог. Для table также отдельная native ribbonbutton.
Public e.requestChartTypeChange открывает настоящий диалог, но его список
исключает gantt; не переключать существующийchart наГант приватным вызовом.
Безопасный restore — собственный документ/копия, закрыть безсохранения и открыть
baseline. Локальный JSONsnapshot — только evidence; он сам не восстанавливает
native shape/editor bindings. Нельзя сохранять syntheticfixture в клиентский файл.

Gantt public baseline API:

```javascript
const rowId=c.currentChartData.rows[0].id;
c.setDefaults('milestone',{dateVisible:true});
c.addMilestone({id:'qa-ms-1',date:Date.UTC(2026,9,15,12),rowId,label:'MS1',dateVisible:true,showLine:false});
c.removeMilestone('qa-ms-1');
// Аналогично addTask({id,rowId,from:ms,to:ms,label}), updateTask(model), removeTask(id).
```

Перед тестом выбрать даты в видимом диапазоне actualchart, не требовать DOM у
внеэкранной задачи. API fixture создаётся до baseline. Проверяемые действия
hide/dateformat/multiselect выполняются native по реальным DOM/hit targets.

Table public fixture/style API:

```javascript
const cells=[{row:0,column:0}];
c.service.updateCells(cells,'label.templates',[{before:'ABC DEF',after:'',hideValue:true}]);
c.service.updateCells(cells,'label.align','left'); // left / center / right
c.service.updateCells(cells,'label.vAlign','top'); // top / center / bottom
```

Эти методы реализуют actual productservice, но их прямой вызов — integration,
не UI acceptance. Native CellContextMenu setters вызывают ровно эти методы.
Partialrichtext необходимо выделить внутри actualcontenteditable и менять
fragment через меню. Wholecell label.font не проверяет partialformat.

Style public static API actualloadedconstructor:

```javascript
const snapshot=SliderChartEditor.createChartStyleSnapshot(sourceData);
const applied=SliderChartEditor.applyChartStyleSnapshot(targetData,snapshot);
```

В minifiedpayload globalconstructor необходимо подтвердить, не предполагать.
Это integrationtransform. Native acceptance — ribboncopy→actualdialog→paste.
Returntrue недостаточно: проверяются visualstyle и recipientdata invariants.
Guard совместимости требует chartOptions+datasets; standaloneTable/Gantt нельзя
объявлять совместимыми только потому, что они визуально являются диаграммами.

## Минимальные независимые runtime сценарии

| ID/задача | Действия и данные | Независимый oracle |
| --- | --- | --- |
| G1/28304 | Две вехиM1/M2 с разными датами. Native markerM1 → «Скрыть дату»; затем «Добавить дату»; снова через самтекст даты → «Скрыть» | Исчезает только datetextM1, marker/имя/числоваядата иM2 прежние. После show текст соответствует входной Gregoriandate; Save/reopen сохраняет состояние |
| G2/28304 | После скрытия/изменения цветаM1 создать первую новуювеху штатно; отдельно cancelmenu | Наследуются принятые lastmodifieddefaults; cancellation не меняетпредыдущие. Проверять первую новую, не заменять её второй |
| G3/28486 | Три задачи с различными датами. Ctrl выбрать даты1/3; toggle3off/on; Native menu top, start, yyyy; Escapeбезвыбора | Точные selectedIDs1/3; новыйгодтекст соответствует from.year, позиции DOM надbar; задача2, всеfrom/to иduration прежние; Save/reopen |
| G4/28486 | All3 → режимend/start-end/hide; затем открыть старый nativeMS Gantt на рабочейкопии | Allselectedstyles изменены, интервалы не изменены; legacyrendersиSave/reopen. Нет старого файла — BLOCKED_ORIGINAL, не полныйPASS |
| T1/28662 | Собственная2×3таблица, строка1 короткийASCII/многострочный/пустой. Native9комбинаций horizontal×vertical; размерcells достаточен дляvisiblegap | DOMRangeglyphbound относительно contentboxleft/center/right иtop/center/bottom, не толькоmodelprops. Текст/числа/соседи неизменны |
| T2/28662 | Select2/3cellsincludingempty→align; Escapeбезвыбора; Save/reopen right/bottom | Меняются тольковыбранные, emptyнепортится, cancelledstate неизменён; restoredgeometry соответствует alignment |
| T3/28536 | Literal'ABC DEF', выделитьтолькоDEF, nativefont18/colorred, deselect/reselectfragment, Save/reopen; отдельноtablecell иbarlabel | ТолькоDEF изменён;ABC text/font/color прежние; toolbar показываетselectedfragmentstyle; текст/выделение/размернеобрезаны |
| T4/28536 | Дляmixed18/20fragment сверитьtoolbar«Различные шрифты», затемунифицировать до20; сдвинутьметку; nativecancelиSave/reopen | Richruns сохраняются, перенос/позициябезпотери; GUIотзывчивостьпроверятьнезависимымheartbeat, неCDPtimeoutодногосокета |
| S1/28180 | Sourcebar2points/colorsblue-red,font18; recipientbar3points[7,-9,0],2series,сlink. Nativecopy→paste→confirm | Получательполучаетsupportedvisualstyle; егоtype/id/данные/количествоточекиряда/linkpath/range неизменны; Save/reopen |
| S2/28180 | Copybar→lineсдругимчисломточек; повторpaste; cancel; пустойclipboard/нетselectedsource | Совместимаячастьстиляперенесена, несовместимаяигнорируется; no-opcancelнепишетчастичныйстиль; повтордетерминирован |
| S3/28180 | Sourceпоследняяметкаmanualposition+finalstyle; recipientбольшеpoints | Позициякрайнейметкинераспространяетсянановыеточки; оформлениеfinalметкипереносится, егочисло/составнеизменён |

Все строки повторить native для PP и Excel там, гдеhostдаётэтукоманду.
Отсутствие команды/типанеN/Aбезподтвержденияcontract; TESTABILITY_GAP отдельно.
Синтетические firstcases не принимают legacy/client-specificфайлы.

## Обязательные техники и достаточность

- EP: milestonevisible/hidden, single/subset/alltasks, plain/rich/tablelabel,
  compatible/incompatiblestyle, empty/nonemptyclipboard, new/legacy.
- Domain: host×charttype×selection×data/styles×save/reopen; Ganttdateformat
  отделён от taskinterval, alignment от cellvalues, style от recipientstructure.
- BVA:0/1/2/3selected, first/last,1/2/3points, one/twoseries,emptycell,
  строка/фрагмент/границавыделения,month/yearboundary и перваянаследующаявеха.
- Positive: actualnativeaction→видимыйнезависимыйoutput→disk→restart/reopen.
- Negative: Escape/cancel/нетsource/unsupportedstyle; unselectedneighbors,
  даты/данные/link invariants; partialformat не затрагивает соседнийrun.

Минимум G1–G4/T1–T4/S1–S3 закрывает указанныеветви, но не всеfamilycombinations.
Еслиlegacy/clientfixtureнет, readonlyoriginalriskостаётсяотдельно. Дляfulltask
PASS нужнаатомарнаятрассировкакдействительномуcontractиhost evidence;
integrationAPIPASS не заменяетnativecommand/persistence. Nooracle→ORACLE_REQUIRED.

## Source узлы/рёбра и ограничения

GanttChartController symbols setDefaults138, getDefaults142, updateTask364,
addTask368, addMilestone415, updateMilestone428. GanttMilestoneMenu getContext112,
getCreateMenuConfig188. GanttTaskTimeStampMenu.getContext106 берёт
selectionManager.selection.items→activeTasks; settersloop обновляют task.model.dateLabel,
controller.updateTask и defaults. Это отличает subset от wholechart.
Flow getContext далfindFirstParentWithAttribute/getCommonValue; Array.map оказался
неверным ASTcandidate spreadsheetUtils.map, recursioncandidateотброшен exactsource.
NativeSelection→menudispatch—DYNAMIC_RUNTIME.

TableChartController.service — actualTableChartService; updateCells539→modifyCell,
cache.gridundefined→grid.changed→actualview. CellContextMenu setAlign265,
setVerticalAlign271; graph23imports/1dependentmenus/tableChart/index.
TableService impactdepth2=41files:6direct (controller/menu/view/selection/webutils)
и35transitive, включаяMSeditor иSaveOnly. Это impactдлярегресса, не41проверенныйслучай.

Styleflow applyChartStyleSnapshot91→isChartStyleCompatibleData219→beginChange→
mapScalesByRole→applyDatasetStyle154→endChange. Sourcecopies theme/customPalette,
style/scales/chartoptions иdatasetstyle, неnumericvalues. Graph3imports,
4dependents(publicindex,MSserver,R7clipboard,R7plugin). Полиморфныеbegin/end AST
показываетButterflyChartData: недоказательствоtypeлюбогореципиента. MSnativepath
вCustomChartControllercopy/paste сbackgroundserver; Excelимеетсобственныйcontroller.

Snapshot invariant сравнивает исходныйrecipientsemanticpayload, неwholeJSON:
разрешёнstyle delta, запрещеныvalues/links/type/structure delta. Нельзяexpected
полностьюпересчитать темжепродуктовымapplySnapshot иназватьэто независимымoracle.
Старыеtests — источникиfixturepattern/coveragegaps, неMS runtime evidence.
