# 28554 — независимое выполнение MS Office, 15.10.2026

## Правило приёмки

Это отдельная Windows проверка PowerPoint и Excel. PASS/FAIL Р‑7 не переносится;
совпадение core или исторический результат не заменяет MS runtime. Общий релиз
MS Office **не принят**: ниже основной объём остаётся NOT_RUN. Существующие
узкие MS доказательства сохраняются в своих границах. В Bitrix ничего не писать.

Исследования: [host controllers и MS-only задачи](ms-office-independent-research-2026-10-15.md),
[три маршрута данных и отдельные oracles](ms-office-input-routes-research-2026-10-15.md).
[Пакет, hashes, версии и предыдущий частичный MS прогон](release-28554-ms-office-retest-2026-10-15.md).
MS MSI12.0.0 из28554, runtime12.0.0-rc.1; Office16.0.20430.20146.
Core8270b9b2, desktop2855c837; payload→commit UNKNOWN.

Применяются EP, домены, границы, позитивные и негативные случаи. Карточки
K-TANG-STATE-INTEGRATION/E2E-USER-RESULT/MOCK-LIMIT/ASYNC-CONVERGENCE/
KEYBOARD-FOCUS-PATH/VISUAL-STABLE-PROPERTIES прочитаны, techniques сверены с taxonomy,
conflicts пуст. Исследование для пяти MS-only задач и18 input-route строк
завершено; это test design, не полное runtime покрытие.

## Выполнено основным агентом на реальных hosts

| Сценарий | Фактический результат | Граница вердикта |
| --- | --- | --- |
| 28122 PowerPoint: редактор A, несохранённый69→70, через exe открыть B; закрыть B; сохранить A | PASS: A editor сохранён,70 осталось в A, B на диске69 | Основной open/close B, не весь lifecycle1/2/multiple editors |
| 28122 Excel: editor A, несохранённый69→70, открыть отдельную B99/98/97; закрыть B; сохранить A | PASS: A editor не закрыт,70 записано в A; B закрыта отдельно | Независимый Excel run, не вывод из PP |
| Excel current-file COM import | PASS: native создать bar → выделить A1:D2 → «Из текущего файла» → native placement Save → native SaveChart/CtrlS; disk shape model10/20/30, link path local | Реальная COM ветвь, не XLSX preview |
| Excel local refresh с несохранённой ячейкой | PASS: B2 native10→11, disk cell ещё10; native select chart/ribbon refresh показывает11. CtrlS, close/reopen workbook показывает11/20/30 | Workbook reopen, не полный restart Excel process; другие данные не изменены |
| 28440 current-file/new chart: удалить chart И frame; Save/reopen | PASS: workbook XML charts[], names[]; после открытия рамки нет, исходные ячейки11/20/30 сохранены | External-open source/legacy diagram/соседняя связь NOT_RUN |
| 28506 native PP shape font72pt → открыть Slider table | PASS primary: COM подтверждает font72 до open, editor открывается без ошибки, тексты6cell прежние, shape301.5×114pt | Нижняя граница/повторы/весь lifecycle пока отдельно; runtime normalize18pt, source сейчас описывает1pt — payload mapping UNKNOWN |
| 28770 table+rectangle group → два resize → выделить Slider внутри → edit/save | PASS table pilot:6текстов, group2children, rectangle и геометрия сохранены после полного restart PID14896 и native reopen editor | Не полный verdict по всем типам/вложенности/performance |

Native Excel создание использует новый ExcelJS-produced XLSX без chart metadata,
потом все chart/link действия настоящие UI. A1:D2: пусто/A/B/C и Ряд10/20/30.
Default chart оставляет другие категории и ряды; проверка не утверждает, что
весь chart состоит только из этих трёх значений.

## 28440: снятый ложный кандидат

Первоначально удалена **только рамка**, chart и local dataLink оставались.
После CtrlS names[]; при reopen frame восстанавливалась2/2. Поиск алгоритмов
и точное сообщение1025394 показали неверную постановку сценария:
«после удаления диаграммы и самой рамки». ChartShape startup CacheLinks из модели
вновь публикует link → ChartLinksService UpdateLink(Add) → NamedRangeUtils → frame.
Frame-only восстановление — characterization, **не product FAIL**.

Решающая проверка удаляет chart+frame: charts[]/names[] и отсутствие рамки
после reopen. Она прошла. Нельзя передавать предыдущий кандидат разработчикам.
Историческое короткое описание28440 без условия удаления владельца было
недостаточно точным; exact developer message имеет приоритет.

## Ошибки/ограничения тестового инструмента

- Первый CtrlS Excel после SaveChart пришёл до завершения асинхронной вставки:
  disk ещё69 при последующем UI70. После ожидания завершения actual insertion
  и CtrlS disk70. Это неквалифицированная ранняя попытка, не product FAIL.
- Первый ввод размера font72 не применился: actual COM18. Чистый повтор
  подтвердил72 до OpenEditor; именно он использован для verdict28506.
- Таблица после edit/save нормализует пустые row sizes в50.2222 и columns200→200.3333.
  Полная модель не exact-equal; тексты/шрифты неизменны, native geometry та же.
  Нельзя объявлять ни полную exact сохранность, ни data-loss по этой нормализации.
- FW MS native launcher пока placeholder. Выполнение в этом этапе ручное через
  Sky с независимым read-only OOXML/COM inspection; это не квалифицированный CI suite.

## Evidence

Локальные ignored пути относительно `C:/home/qa/slider/charts-autotests`:

- `artifacts/ms-lifecycle-28122-pp.json`: A70/B69.
- `artifacts/ms-excel-host-a-baseline.json`, `ms-excel-host-a-updated.json`:
 10→11, real local link, namedrange.
- `artifacts/ms-lifecycle-28122-excel.json`: A chart70 после Bclose.
- `artifacts/ms-excel-frame-deleted.json`, `ms-excel-frame-restored.json`,
 `ms-excel-frame-deleted-repeat.json`: frame-only characterization.
- `artifacts/ms-excel-chart-frame-deleted.json`: charts[] и names[].
- `artifacts/ms-excel-lifecycle-passed-20261015.xlsx`: native-produced chart до
 decisive deletion. Рабочий `ms-excel-host-a-20261015.xlsx` теперь без chart/frame.
- `artifacts/ms-xlsx-inspect.py`: stdlib ZIP/XML shape.title reader;
 запуск `C:/home/qa/slider/slider-charts-control-plane/.venv/Scripts/python.exe -X utf8 artifacts/ms-xlsx-inspect.py <xlsx> <receipt.json>` из FW.
- `artifacts/ms-table-native-font72-applied.json`, `ms-table-native-font-after-open.json`,
 `ms-table-native-font-28506.json` и `ms-table-font-before-20261015.pptx`.
- `artifacts/ms-group-28770-before.json`, `ms-group-28770-after.json`, `ms-group-28770-restarted.json`.
- `artifacts/ms-refresh-20261015.pptx` изменён: теперь3слайда, tablegroup на2,
 прежний второй bar сдвинут на3. Старые two-slide receipts — исторический этап,
 а не описание текущего числа слайдов. Первый bar имеет lifecycle контроль70.

## Полный MS реестр релиза — непройденное не скрывать

Тридцать текущих дочерних карточек из intake14.10 и дополнительные связи
рассматриваются независимо. Статусы ниже означают MS покрытие, не Р‑7 verdict.

| ID | Что требуется отдельно в MS | Статус |
| --- | --- | --- |
| 27740 | Разница уровня, пустые/скрытые первые ряды line/area | PARTIAL_PASS PP line:0/1/2 пустых ряда, hide/restore; native Save/full restart; area/Excel NOT_RUN |
| 28528 | Windows connectivity smoke; Mac установка у пользователя | NOT_RUN Windows |
| 28304 | Gantt milestone show/hide date, Save/reopen | PARTIAL_PASS PP actual menu integration; native hide/Save/new process/reopen PASS; Excel NOT_RUN |
| 28074 | Line/segment selection and style isolation | PARTIAL_PASS PP actual menu single/multiple, native Save/full restart; native Ctrl selection/Excel NOT_RUN |
| 28486 | Gantt date multiselect, legacy, persistence | PARTIAL_PASS PP actual handlers0/1/2 selections, subset/all visibility; native multiselect/legacy/Excel NOT_RUN |
| 28440 | current/opened sources × new/legacy delete owner/frame | PARTIAL_PASS current/new |
| 28770 | grouped chart/shape, selection resize, performance | PARTIAL_PASS table pilot/restart |
| 28662 | Table9alignment states, selection, Save/reopen | PARTIAL_PASS PP9states/2cells/neighbor, native Right+Bottom Save/full restart/reopen; Excel existing table NOT_RUN |
| 28812 | Actual embedded font load/glyphs/Save/reopen | PARTIAL_PASS Pacifico regular/full, native Save/full restart/editor reopen |
| 28428 | Rounding geometry/domain and mixed group bounds | PARTIAL_PASS PP actual0/50/100/all-min/subset-max/clamp,852samples; native save/restart и Excel NOT_RUN |
| 28122 | Separate PP/Excel document lifecycle | PARTIAL_PASS primary both |
| 28180 | Copy style preserving target data/type/links | PARTIAL_PASS PP actual same/crossbar-line/restored; native clipboard/full Wiki/Excel NOT_RUN |
| 28684 | Native MS creation/conversion structural pipeline | User conversion acceptance retained; independent new regression NOT_RUN |
| 28686 | Table conversion sizes/fit | User conversion acceptance retained; independent new regression NOT_RUN |
| 28580 | Hatch/theme portability | NOT_RUN independent MS hatch |
| 28552 | Update links all chart types through actual PP/Excel paths | PARTIAL primary PP external/Excel local |
| 26926 | Cell fills→line segments with palette/raster oracle | NOT_RUN |
| 28802 | Removed worksheet path and recovery | NOT_RUN MS |
| 28434 | Fifth+line legend colour changes | NOT_RUN MS |
| 28132 | Live/file/clipboard CF priorities, supported/fallback | FAIL PP/Excel manager persistence, custom scale; top10% PP initial/disk и Excel fullrestartFAIL; extra/cross/live/clipboard выполняются отдельно. Batch29 fg-only не full Excel-equivalence |
| 28484 | Relink sources, Cancel, lost file recovery | NOT_RUN MS relink |
| 28234 | Eyedropper native visible colour/hover | NOT_RUN |
| 28604 | Formulas, range relocation/relative/absolute links | NOT_RUN MS |
| 28200 | Formula editor/input/import/persistence | PARTIAL preview/input only |
| 28066 | Drag labels/callout/reset, refresh/persistence | NOT_RUN |
| 28142 | Number/date formats native clipboard/live/file routes | NOT_RUN full MS |
| 28306 | Line total difference sign/zero/source/UI | PARTIAL_PASS PP +30/-30/+0, actual renderer; native Save/full restart +25/-8; Excel NOT_RUN |
| 28506 | Native shape font then table editor | PARTIAL_PASS72pt |
| 28302 | Date formats/selection/native workbook1900/1904 | PARTIAL_PASS 1904 Calendar current Excel Save/full restart/reopen; остальные NOT_RUN |
| 28536 | Fragment formatting text/table, retain selection/drag | NOT_RUN MS |

Дополнительные28622/28556/28420/28904 не исключать из MS regression.
Текущий TEXT-HEIGHT MS FAIL подтверждён отдельно actual renderer/native input;
новых подтверждённых MS-only багов в этом checkpoint нет.

## Последовательность продолжения

1. Расширить grouped table pilot на bar/остальные типы; расширить font28812 с подтверждённого Pacifico regular/full на отрицательные случаи и начертания.
2. Закрыть28440 external/open+legacy и соседний link/0–1–2owners; расширить28122
 multiple editors и закрытие владельца. Не подменять эту часть primary PASS.
3. Выполнить18 независимых input-route rows (live vs file vs clipboard), с
 отдельным Excel local/external и PP. Date1904 риск приоритетный.
4. Пройти общий chart/table/Gantt функционал из реестра на установленном MS,
 переиспользуя проверенный test design, но получая новые MS runtime/disk evidence.
5. Квалифицировать постоянный MS host driver; перенести доказанные проверки в FW.
6. Новое уведомление о формулах — на следующем MSI с подтверждённым payload.

Дополнительный отрицательный контроль28812: actual редактор обычной презентации
без внедрённого шрифта уже содержит FontAwesome400 loaded. Receipt:
artifacts/ms-font-no-embedded-runtime.json. Поэтому FontAwesome fixture не
доказывает загрузку или glyph fidelity из PPTX; нужно уникальное семейство.
Проверка только отсутствия в системных шрифтах недостаточна. Это ошибка выбора
контрольных данных, не баг продукта. Контроль FontAwesome отклонён; основной runtime-сценарий ниже выполнен с Pacifico.


## 28812: независимый Pacifico — основной сценарий PASS

Pacifico отсутствовал в системном списке и actual document.fonts обычного
редактора. Полный EOT получен без изменения настоящего TTF Pacifico Regular;
контроль SFNT/checksums и извлечённого TTF выполнен. FontFace не подменялся.
Native PowerPoint открыл PPTX, actual MS editor загрузил Pacifico. Выбор
семейства через пользовательское меню проверен отдельно. В контрольной модели
метка Pacifico32 CSSpx подготовлена через actual controller integration.
После SaveChart, ожидания завершения вставки и CtrlS, полного выхода PowerPoint,
нового процесса и native Edit метка сохранила семейство/размер и рукописные
глифы; actual document.fonts содержит Pacifico loaded.

Точный файл: `artifacts/ms-office-retest-20261015/font-pacifico-native-text-source.pptx`.
В нём обычный текстовый объект PowerPoint также использует Pacifico. Это важно:
из первой презентации, где семейство использовалось только в картинке диаграммы,
сам PowerPoint при сохранении удалил неиспользуемый embedded font. Это
не доказательство ошибки Slider; первый файл не годится для persistent oracle.
В корректном файле после native Save сохранён EOT230184 bytes с SHA256
`bd9522c0069103ccba394b3b94ddcbcada7212c26b900ac935f9611085260bb0`.
Evidence: `ms-pacifico-native-text-disk-fonts.json`,
`ms-pacifico-native-text-before-save.json/.png`,
`ms-pacifico-native-text-reopened.json/.png` в ignored artifacts.
Последний reopen выполнен новым POWERPNT PID1976.
Это primary regular/full PASS, не вся задача: subset, повреждения, несколько
начертаний, дубликаты и Excel applicability ещё не проверены.

## Постоянный MS TEXT-HEIGHT integration — фактический запуск

Добавлены `tests/desktop-office/multiline-label-layout-integration.spec.ts`,
`tests/unit/ms-office-layout-evaluate-syntax.spec.ts` и
`docs/ms-office-layout-integration.md` в charts-autotests.
Транспорт CDP общий, actual MS installed file-target проверяется строго;
R7 driver/mock не используется. Только собственная несвязанная bar-модель,
opt-in и exact SHA256; native E2E этим тестом не заявляется.

Actual запуск15.10 на установленном MS payload: **1 PASS, 2 FAIL_LAYOUT**.
plain4 PASS; richuniform4 и richmixed4 FAIL. Для равных по размеру соседних
строк DOM/raster ошибка5.3689413 CSSpx при независимом допуске1 CSSpx.
Все три evidence.json подтверждают restored=true, cleanup ошибок нет.
Предусловия font sizes, четыре literal строки и отсутствие width-wrap прошли.
Падение соответствует TEXT-HEIGHT-001 продукта на старой сборке, а не
ошибке подготовленного сценария. Новую source-правку этим не отвергаем:
соответствие installed payload новому core commit не подтверждено.
Результаты лежат в ignored test-results; переносить их в tracked repo нельзя.
Команда и обязательные переменные приведены в FW runbook.


## DATE1904: не переносить предположение source в FAIL

Подготовлены Calendar/DateTime/TimeOnly/General fixtures в ignored
`artifacts/ms-office-retest-20261015/date1904/`, rawXML receipt подтверждает
эквивалентный календарь и delta1462 только для дат. Native Excel показывает
1904-01-01/2024-02-29/2026-10-15. В PowerPoint выполнено «из открытого Excel»,
placement UI показывает те же даты; actual LS raw1462/45351/46310,
exact yyyy-mm-dd сохранён в contexts.numberFormats; placement Save выполнен.
Receipts `ms-date1904-live-placement.json`, `ms-date1904-live-model.json`.
Отдельный native SaveAs `artifacts/ms-date1904-live-20261015.pptx` выполнен;
название live историческое, НЕ доказывает COM-only путь. Файл содержит два
перекрывающихся контрольных графика на одном слайде: это подготовка fixture,
не ошибка размещения продукта. Исходный Pacifico-файл не перезаписан.

Source delta: updatable file link может быть file-first даже после native
getSelection. Поэтому этот результат подтверждает полученный календарь,
но не снимает source-риск currentExcel/local COM. `formats:'d'` — тип даты,
не точный шаблон; numeric segment labels без настройки не объявляются багом.
Полный DATE MS verdict остаётся NOT_RUN/partial до current-file, closed-file,
clipboard, Save/restart и time/General отрицательных контролей.

Current-file контроль начат в own `artifacts/ms-date1904-excel-host.xlsx`.
Два запуска Excel editor пока белые. Windows Application event sourceSlider_AI:
EnsureCoreWebView2Async, HRESULT0x8007139F, runtime156.0.4314.23.
Source generic catch показывает «требуется WebView2» при любом init exception;
это не доказательство отсутствия runtime. Общий UDF PP/Excel и разные
process-only CDP args — возможная ошибка подготовки стенда, не product FAIL.
Профиль/cache/реестр не менялись, own Excel закрыт штатно; повтор с теми же
аргументами9335, что у PP, начат. Outcome необходимо проверить.

## Технические gates текущего checkpoint

Typecheck, scoped ESLint, generatedJS unit1/1 и diff-check PASS.
MS actual integration повторён с теми же1PASS/2FAIL_LAYOUT и restored=true.
Evidence скопирован в ignored `artifacts/ms-layout-qualified-20261015/`,
чтобы последующие Playwright запуски не затёрли receipts.
Обе карты перегенерированы собственными генераторами; CP --check PASS.
FW первая генерация выявила изолированный новый runbook: добавлена явная
ссылка README, повтор PASS. CP Python stdout требовал -X utf8; повтор PASS.
post-task hook FAIL: search SocratiCode timeout60s при green индексе/health;
успешное закрытие этапа этим не подтверждено. Системные настройки не менялись.


### Current Excel Calendar: выполнен до полного restart

Выравнивание process-only WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS с PP
(--remote-debugging-port=9335) восстановило Excel renderer. Native NewChart
успешно открылся; профиль и системные параметры не менялись. Предыдущие white
init относятся к test setup, новый баг продукта не заявлен.

Native Excel «из текущего файла» для Calendar A1:D2: placement показывает
1904-01-01/2024-02-29/2026-10-15, фактические значения0/43889/44848 с точным
yyyy-mm-dd. Placement Save → SaveChart → ожидание native shape → CtrlS.
Disk XLSX сохраняет эти значения и link.path=local. Excel полностью завершён,
повтор открыт новым PID22648 (10:31:28); native Edit и таблица снова показывают
те же правильные даты. Primary current-file Calendar PASS по пользовательскому
календарному oracle. Внутренние raw отличаются от external-file пути на1462;
само это не пользовательский дефект. Гипотеза возможного влияния на вычисления,
форматированные подписи или detachment остаётся непроверенной.

Receipts: `artifacts/ms-date1904-local-placement.json`,
`ms-date1904-local-model.json`, `ms-date1904-local-disk.json`,
`ms-date1904-local-reopened.json`, `ms-date1904-local-reopened-ui.png`.
Свежая Excel-сессия и её редактор оставлены открытыми на собственном fixture.
Тест DateTime/TimeOnly/General, 1900 сравнительный контроль и native clipboard
этим не закрыты. Полный MS релиз по-прежнему не принят.

## MS PowerPoint: расширение 15.10, native persistence и actual integration

- 28662: actual integration9выравниваний,2cells и сосед прошёл в
  `artifacts/ms-table-runtime-20261015-v3/`. Native GUI Right/Bottom → SaveChart →
  SaveAs `ms-table-alignment-native-20261015.pptx` → полный restart/newPID11104 →
  native Edit: alignright/vAlignbottom и тексты сохранены.
- 28306/27740/28074:7actual integration cases PASS в
  `artifacts/ms-line-algorithms-20261015-v2/`, все restored=true. TOTAL+30/-30/+0,
  LEVEL0/1/2первых пустых рядов+hide/restore; single/multiplesegment styles,
  соседи/данные неизменны. Native Save/restartPID16700/reopen сохраняют
  +25/-8 и первый magenta6px dash[4,2]segment. Evidence
  `ms-line-persistence-before/reopened/disk.json`, соответствующиеPNG и PPTX.
- 28304/28486/GANTT-001: actual menu integration PASS в
  `artifacts/ms-gantt-runtime-20261015-v1/`, restored=true.0/1/2syntheticselections,
  subset/alltaskdates,marker/text hide/show, firstnewmilestoneinheritance.
  Native GUI hide date → Save/newprocess23284 → native Edit повторно:
  milestone id/date/dateVisible=false сохранены; подпись видна, дата скрыта.
  `ms-gantt-native-before-save/disk/reopened.json`, PNG,
  `ms-gantt-native-persistence-20261015.pptx`.

Первую попыткуGanttreopen исключили: собственный документ в памяти имел2слайда
при3в diskPPTX; источник изменения не установлен. Закрыли без перезаписи evidence,
повторное открытие показало3слайда и правильныйGantt. Productbug не заявлен.
Нормализация labelWidth67→66.98438 не меняет подпись/видимость/дату и не является
доказательством потери данных. Перекрывающиеся тестовые shapes на slide2 —
подготовкаfixture, не дефект рендеринга. Excel/area/legacy/nativeCtrlselection
не принимаются по этим PP проверкам.

Ошибки harness сняты до verdict: hidden LS contenteditable не значит activeedit;
минифицированное tablemenu не имеет staticid; getDatasets() включает finals;
hex/rgbэквивалентны. Bar roundingv2 сравнивал requestedrawradius с finalclamp и
не учитывал unsettledlayout: INCONCLUSIVE, не bug; rasterv3 ожидает actualrun.

## Дополнение MS: 15.10, закругление, стиль и чистый native импорт

28428 actual bar integrationv4 PASS/restoredtrue:0/50/100, all-min/subset-max,
clamp и852raster samples безрасхождений. V3samplingFAIL был quantizationgap,
не продукт. Offline81samplingchecks — отдельная квалификация измерения.
28180 actualpublic style same/crossbar-line PASS/restoredtrue в
`artifacts/ms-copy-style-20261015-v2/`; nativeclipboard/ribbonNOT_RUN. Первый
repeat тест создавал новыйsnapshot изtarget, вместо повторногоsource: oracle
исправлен, внутренниеfullmodelнормализацииневыдаютсязаdata/stylebug.
28812 ordinaryPPTX01-absent: loadedPacifico0, actualeditorusable,readonlymodel
unchanged PASS `artifacts/ms-font-01-absent-runtime-v2/`. Остальныеnegativecases
ещёNOT_RUN. ПервыйprobeбезCDPбылsetupECONNREFUSED, непродукт.

Чистый nativePP импорт SUM: системныйpicker→A1:D2мышью→placementSave→tableD2
показываетСУММ(B2:C2)/30→SaveChart→F12/CtrlS→полныйrestartPID31760→nativeEdit.
10/20/30 и выражение сохранены. CF отдельныйfreshbar наslide2: previewCancel→
reopen→placementCancel→reopen→Save, новыхcellUpdatederrors0; отменыbaseline
сохранили. NativeE2 69→70 закоммиченонаSaveChart; disk/reopen70. Вreopen
правилаCF хранятсявdataLink.conditionFormats(2), пустойspreadsheetcontextне
доказываетпотерю. Pixelзаливкадо включенияfromTable не была CFverdict.
ПослеnativelegendmenuвключениятабличногопроисхожденияОБОИХцветовградиента
видныblue/blue/red для2/5/6.9pixelprobes: blueB223..235,redR223..233, прочие
каналы0. Brightness второгоцвета-40 сохранён, поэтомуoracle — hue/приоритет,
не ошибочноеexact#0000FFдляградиента. SaveChart/CtrlSзаписаны; последующий
fullrestartfilefillпроверяется отдельно.

Evidence FWignored: `ms-native-sum-import-20261015.pptx` теперь2слайда;
`ms-native-sum-import-applied/reopened.json`, `ms-native-sum-cf-import-disk.json`,
`ms-native-cf-original-model/after-preview-cancel/after-placement-cancel.json`,
`ms-native-cf-import-applied/reopened.json`, `ms-native-cf-file-fill-*.json/png`.

Fileintegrationv1/v2 НЕпродуктовыеFAILвердикты. Подтвержденыharnessошибки:
невидимыеDOMguards,малыйсегментна450шкале,русскаялокализацияSUM,staleCFпосле
model-onlyrestore. При этом cellUpdatederrorsбылиещёДОfinally, послеCancel→
reopen: нельзясписатьвсёнаcleanup. Смежныйсеанссверилtrace/EventLog; чистыеGUI
переходывышедалине воспроизведено. Vendorcallbackчитаетglobalflowdataпосле
setTimeoutбезepochguard — sourcerisk, неготовыйbug. НовыйsuiteпишетJS/EventLog
errors и quarantinesessionдажеприexactrestoredtrue. Полная12caseматрицаНЕпройдена.
ПервыйдолгийnativepickerдалотдельныйOfficeBridgeTimeout; быстрыйповторуспешен.
ДваstartupnoActiveWindow/noActivePresentationпослерестартанеcellUpdated.
НативныепроверкиPPнепринимаютExcel. ВБитриксничегонеписать.

## Native заливка: полное восстановление PowerPoint и независимый Excel

PowerPoint 31760 завершён штатно, новый процесс 24176 (14:41:58). Native Edit
сохранённого slide2 восстановил оба fromTable и фактические 2blue/5blue/6red;
полная модель до сохранения совпала с reopen. Primary 28132 PASS.

Excel проверен отдельно через GUI: новая книга → bar → внешний файл
cf-priority-boundaries.xlsx → A1:D2 → placement Save → legend Color → оба
gradient stops «Использовать заливку из таблицы» → SaveChart → F12 own XLSX.
После полного завершения 22648 создан новый Excel9148 (14:53:46), выполнен
native Edit. На диске xl/drawings/drawing1.xml cNvPr.title содержит модель.
Values 2/5/6/69/82/79/81, оба fromTable и две CF rules сохранились.
Из beforeSave/reopen удалены только две runtime cache записи
contexts.spreadsheet.conditionFormats[0]; dataLinks[0].conditionFormats сохранены.
GUI blue/blue/red подтверждён, 6 opaque probes плюс 3 hue probes тонкого
сегмента alpha231. Последние не считаются opaque interior samples.

Primary Excel 28132 PASS. Это не полная приёмка всех CF источников/условий.
EventLog WorkbookNotOpen при COM linked-range sync отмечен отдельно и не
подменяет наблюдение корректной заливки; all-errors-zero не заявляется.
Первый disk inspector вывел UnicodeEncodeError в stdout cp1252 после записи
JSON; повтор python -X utf8 успешен. Это ошибка инструмента вывода.
Evidence FW ignored: ms-excel-native-cf-file-fill-{before-save,reopened}.json/png,
geometry.json, pixels.json, disk.json, reopen-diff.json и собственный XLSX.


## Сверка текущего остатка —15.10.2026 после18:10

Основные30строк сверены с поздними integration receipts; rounding/style/CF
выше обновлены, прежний NOT_RUN/preview-only был documentation drift.
Остальной PARTIAL не означает taskPASS. Следующие независимые Excel слои:
line7cases, Gantt/menu dates, rounding, copy style; затем native Save/newPID.
Имеющиеся host-neutral specs не подтверждают Excel PID/Workbook.FullName/
worksheet/shapeID: до запуска обязателен отдельный native ownership receipt.
Их finally восстанавливает baseline: нельзя сохранять её и объявлять
persistence синтетического intermediate state. Native persistence отдельно.

28834: карточка подтверждает Windows About/startup failure. Excel healthy
About двацикла/X/возврат к прежнемуID и даннымPASS, PP ещёNOT_RUN;
клиентский startup/license defect этим не закрыт. Protected View и
uninitialized background state не создавались изменением конфигурации.

Полный остаток: native label/line drag и multiselect, Area27740, richtext28536,
5+legend28434, nonTable grouping28770, data-link relink/missingworksheet и
formula range relocation, file/live/clipboard formats, fontnegative/styles,
existingTableExcel и multiple-owner lifecycle. Converter закрыт пользователем.
Новые Windows пакеты проверены в карточке18:16: по-прежнему MS14.10 14:45,
Р7 14.10 14:46. Source10385a28 не является установленным ретестом.


## Пауза15.10.2026: независимый Excel core завершён ограниченным PASS

Пользователь остановил работу до новой команды. Последний слот дал10/10
actualintegrationPASS/restoredtrue: line7, Gantt1, rounding1, copystyle1.
Никакого переноса PP verdict: каждый стартовал после nativeExcelсоздания
своегоXLSX, COMownership FullName/sheet/shapeID/modelID и exactserializedSHA.
NativePPautopastecheckboxOFF. Evidencehashlist:
FW ignored artifacts/ms-excel-core-20261015-checkpoint.json.

NativeSaveChart/CtrlS/newExcel31352/nativeEdit дополнительно PASS для
line+25/−8 иmagenta6/dash4,2, а также nativeHideDate вехи. Gantt milestones
иtasks exactнеизменны, visibledateотсутствует. Integrationsetupлинии
контролируемыйчерезactualcontroller/menu; nativecreate/dragнепроверены.
Ранее helperошибочноискалoriginнаlineelement; правильныйinputmeta point
options.origin. Stored6 иrender6.0001077 — разныеединицыобщегомасштаба:
точныеstoredstyle иотношениеprimary/control2сохранены, допускнерасширен.
Нативное копированиестиля/roundingpersistenceещёNOT_RUN.

CF-AVERAGE-INCLUSIVE-001 initial/diskFAILобоихhosts иfullrestartExcel31352
подтверждён: I2=5baseвместоnativeExcelred,36opaque/11остальныхPASS.
[Дефект](BUG-CF-AVERAGE-INCLUSIVE-001.md). PPfullrestartNOT_RUN.
Ниодна30карточкаполностьюне закрыта этимчастичнымслотом.
