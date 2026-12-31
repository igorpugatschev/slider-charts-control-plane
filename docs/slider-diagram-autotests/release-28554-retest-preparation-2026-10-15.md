# 28554 — анализ исправлений и подготовка ретеста 15.10.2026

## Версии и текущий вердикт

Core безопасно обновлён fast-forward с `36c00b5c` до `8270b9b2`
(`origin/build/v12`); desktop `2855c837` (`origin/dev-charts`) без обновлений.
Оба source tree чистые, detached HEAD штатный для этих source feeds.
Установленный ранее payload — Windows Р‑7 12.0.0-rc.1 из сообщения1043444;
связь payload→commit UNKNOWN. Новый пакет в этом этапе не установлен.
Следующие результаты — source review и test design, **не runtime PASS**.
Прежние два подтверждённых FAIL сохраняются для прежнего payload.

В чате28554 Кирилл15.10 сообщил об исправлении REFRESH-SAVE-001 и TEXT-HEIGHT-001,
а также попросил проверить новое уведомление в следующей сборке. Последний
прочитанный комментарий — Никита02:52 о будущих правках28834. В Bitrix не писать.

## Research evidence и ограничения графа

SocratiCode health OK. После update:18 changed files,120 new chunks,
3709 chunks, watcher active. Полное обновление графа завершено READY:
1189files/4373edges,5829symbols/31575call edges,61% unresolved.
Desktop green2434chunks,194/268, watcher active.
Context search CP нашёл прежние независимые ручные и raster доказательства.
Linked search нашёл CF import/evaluator; точечные semantic запросы новых
идентификаторов вернули NO_RESULTS даже после update. Поэтому exact diff и
точечное чтение применены как fallback: search не находит известный новый
идентификатор; freshness подтверждена отдельно. Устаревшие ответы до окончания
update не используются для утверждений о новых символах.

Symbols/flow: `buildRichTextLines` → toRawSegments → split/wrap →
toRichSegment/toRichFont/toRichLine/getFontLineMetrics. `addNewRanges` →
fillRange → applyRangeConditionalFormats; отдельный вызов
showUnsupportedFormulasWarning → locale. Наследуемые setSheetValues и callback
в vendor не полностью разрешаются AST: DYNAMIC_RUNTIME, подтверждены exact source.
Граф warningWindow → WarningWindow.svelte; consumers modals и warningWindow.test.
Graph spreadsheetController показывает6 consumers, хотя symbol impact сообщает0:
это ограничение impact, не отсутствие зависимостей.
RichText impact depth2:73files; прямые consumers — data labels, annotations,
scale labels, table cell/layout, templates и tests. Это определяет соседний smoke.
Refresh flow: updateR7Chart → updateDataFromLink → justGetImage → serialize →
createOleObject/host EditOleObject. Graph consumers: update-all, manager,
copyStyle/updateCharts, chartUtils.test. Host dirty/history — DYNAMIC_RUNTIME.

## Что изменено

### TEXT-HEIGHT-001

Коммит `ca78eb08`: richLabelTextUtils теперь передаёт lineHeight базового font
в toFont; разрешённую высоту в pixels переводит обратно в multiplier.
toRichLine учитывает базовые ascent/descent, даже если фрагмент меньше базы.
Это адресует доказанное расхождение HTML1 / canvas1.2 и уменьшенную вторую строку.
Добавлены unit cases mixed/unified/resolved lineHeight.
Обработка DIV/BR и trim rich parts в templatesUtils, а также LabelTemplateInput
в новой дельте не менялись. Исправление непреднамеренных пустых строк из этого
коммита **не доказано**; повторить native Enter обязательно.

### REFRESH-SAVE-001

Новая дельта не затрагивает `src/r7-specific/`, updateR7Chart/createOleObject,
update-all или host dirty; desktop также не изменился. Source-подтверждения
нового исправления именно refresh-only сохранения нет. Это не доказывает,
что разработчик ничего не исправил: возможны другая сборка/ветка/внешний host.
Нужна идентичность нового пакета и повтор прежнего независимого disk oracle.

### Уведомление о формулах

Коммит `8270b9b2`: preview.addSheet после init проверяет cell.f через
luckysheet.isFormulaSupportedForImport; одно предупреждение на экземпляр preview.
addNewRanges собирает callback неподдерживаемых формул по диапазонам и показывает
одно окно на операцию. Путь из preview передаёт false, подавляя повтор при placement.
Vendor setFormulaCell вызывает callback только при импортном fallbackCell;
неизвестная функция без fallback в обычном редактировании остаётся #NAME?.
Cached value/formula/format сохраняются, хотя текст окна обещает импорт
«текущих вычисленных значений (числа)» — проверить отображение и сохранность,
не требовать удаления f только по этому тексту.
Окно WarningWindow использует native dialog.showModal, «Хорошо», крестик,
native close/Escape и backdrop close. Есть локализованные ru/en строки.

Проверка preview сканирует **cell.f**, не conditionFormats. Применение CF идёт
другим путём applyImportedConditionalFormats без нового warning callback.
По source не подтверждено предупреждение для файла с формулой только в CF.
Это **риск невыполненного требования разработчика**, пока не runtime баг.
Calculation error =1/0 и слово функции внутри string literal не равны
неподдерживаемой функции; не использовать их как положительный триггер.

## Модель и независимые oracles

Риски: persistence, canvas geometry, import fallback, modal lifecycle,
false positive, duplicate warning. Карточки методологии: K-TANG-STATE-INTEGRATION,
VISUAL-STABLE-PROPERTIES, MOCK-LIMIT, E2E-USER-RESULT, ASYNC-CONVERGENCE
(у всех префикс K-TANG-). Taxonomy проверена, conflicts пустой.
think-cell extension прочитано; сравнительные expectations здесь NOT_APPLICABLE.

Пять техник применяются ко всем трём блокам: классы и домены приведены ниже;
границы —0/1/2 изменённых объектов, строк или неподдерживаемых формул;
позитивные изменения и негативные/no-op/recovery отделены.
Primary layer каждой строки — E2E, кроме T01 (integration). Ручное выполнение
E2E допустимо и не превращает неподготовленный locator в product FAIL.

## Матрица ретеста (всё NOT_RUN на новой сборке)

| ID | Подготовка и действия | Независимый expected / evidence |
| --- | --- | --- |
| R01 | Bar, один slide, настоящий import XLSX10/20/30; Save/restart baseline; XLSX11/21/31; native ribbon refresh → CtrlS → restart | UI/SDK и disk OLE11/21/31; новый документ modified после refresh, CtrlS сохраняет без стороннего действия |
| R02 | Повторить refresh без изменения файла | Данные/форматы прежние; не требовать нового mtime для semantic no-op |
| R03 | Два linked chart на двух slides, изменить только второй источник | Первый неизменен, второй обновлён и записан после CtrlS/restart; один/два объекта — граница |
| R04 | Убрать исходный XLSX, выполнить refresh, восстановить файл и повторить | Нет потери baseline; понятная ошибка; recovery11/21/31 и durable Save |
| T01 | Existing integration spec: plain4, rich uniform20, mixed20/18/20/20, HHHH×4 | Plain control PASS; равные glyph пары DOM/raster gap различаются ≤1CSSpx, прежний фиксированный допуск |
| T02 | Native literal296/eg/wegi/gi: ровно3 Enter без последнего;20/18/20/20; close/open; unify20; Save/restart | Ровно4 строки во всех фазах, нет лишних; модель на диске совпадает, WYSIWYG leading |
| T03 | 1/2/4 строки; в2строках intentional blank line между текстами, затем mixed→uniform | Намеренная пустая строка сохранена; безнамеренная не добавлена;0 Enter/1 Enter — граница |
| T04 | Rich меньше/равно/больше base:18/20/22pt, затем унификация; narrow/wide label | Нет обрезки/исчезновения; перенос зависит от ширины, не от лишних DIV; фактические строки записаны |
| T05 | Соседние scale label, annotation, table cell; обычная numeric label | Smoke от blast radius: текст/значения/позиция сохранны; protected numeric не подменён literal |
| F01 | XLSX Data: A1=10,A2=20,A3=SUM(A1:A2), cached30; import A1:A3 | Нет предупреждения о неподдержке; результат30, арифметика корректна |
| F02 | XLSX A1=UNKNOWN_FUNCTION(1), cached42, format0.00; import | Одно предупреждение; после «Хорошо»42.00, baseline источника неизменен; Save/restart42 |
| F03 | Две unsupported cell на двух листах, первый лист supported; открыть preview, выбрать диапазон | Предупреждение и для позднего листа, одно на preview; при placement повторного окна нет |
| F04 | Закрыть preview, заново импортировать; затем путь из открытого workbook | Повторная новая операция предупреждает; данные доступны, окно не блокирует дальнейший ввод |
| F05 | XLSX только числовые ячейки; затем =1/0 с cached error; string formula CONCATENATE("UNKNOWN_FUNCTION(1)","text") | Нет ложного unsupported warning; ошибка вычисления не классифицирована как неизвестная функция |
| F06 | XLSX B2=5; CF expression =$B$2>2, красный fill; никаких cell formulas; import с заливкой | По сообщению разработчика предупреждение о формулах CF; failure фиксировать отдельно от cell formulas |
| F07 | То же CF только на втором листе; отдельно CF cellIs greaterThan2 без формул | Поздний лист не обходится; обычный numeric CF не даёт ложного warning |
| F08 | На трёх отдельных import закрыть окно кнопкой, крестиком, Esc; затем взаимодействовать с таблицей | Нет зависшего backdrop, импорт не теряется; каждая операция продолжает работу |
| F09 | Вручную ввести неизвестную формулу; исправить на =SUM(5,5) в en либо =СУММ(5;5) в ru | Обычная formula validation, #NAME?→10; import-warning не выдаётся при обычном вводе |
| F10 | Unsupported formula без cached value; отдельно cached0 и отрицательное−1 | Нет выдуманного числа/тихой потери:0 и−1 сохраняются. Для отсутствующего cache exact UX ORACLE_REQUIRED; characterization без продуктового FAIL |

Для F02/F03 fixture должен содержать настоящее OOXML f и cached v, а не текст
с ведущим апострофом; если Excel отвергает неизвестную функцию, использовать
контролируемый XLSX producer. До запуска inspect XML: f=UNKNOWN_FUNCTION(1),
v=42. Не использовать manual typing для доказательства import fallback.
F06 — настоящее CF expression в OOXML cfRule/formula; не формула в B2.
Эталонные числа30/42/0/−1 заданы test data, не вычисляются проверяемым engine.

## Исполнение и достаточность

1. Получить новую сборку; записать SHA256 MSI, ProductVersion/ProductCode,
   install result, payload file hashes и host version. Не определять свежесть
   только по12.0.0-rc.1. До замены сохранить идентичность прежнего payload.
2. Сопоставить наличие новых warning strings и rich fix с payload; если commit
   неизвестен, оставить UNKNOWN. Сначала R01 и T01/T02, затем вся матрица.
3. Existing automation: `tests/r7-desktop/refresh-imported-link-durability-release.spec.ts`,
   `multiline-label-layout-integration-release.spec.ts`,
   `multiline-label-editor-height-release.spec.ts`. Последний native spec
   пока TESTABILITY_GAP, его precondition timeout не баг продукта.
4. Из charts-autotests предварительная discovery без запуска GUI:
   `npx playwright test tests/r7-desktop/multiline-label-layout-integration-release.spec.ts tests/r7-desktop/refresh-imported-link-durability-release.spec.ts --list`.
   Для runtime убрать --list только после штатного desktop preflight.
5. Source unit разработчика (richLabelTextUtils, preview/controller,
   warningWindow, luckysheetFormula) прочитаны, **не запускались**: source feed
   не содержит node_modules/.bin/rstest; зависимости в source не устанавливались.
6. Приёмка возможна после primary cases, пяти техник, disk/restart и отсутствия
   открытых противоречий. Количество PASS не заменяет покрытие. Остаточные риски:
   host history, CF-only trigger, intentional blank lines, native opening seam,
   exact UX без cached value. Ни один из них не объявлен исправленным заранее.

## Проверки подготовки

Playwright --list PASS:4tests/2files, без GUI запуска. Product unit NOT_RUN.
CP codemap generator/check PASS292files/10primary, git diff --check PASS.
В текущем shell вывод Python по умолчанию cp1252 завершился UnicodeEncodeError;
повтор `./.venv/Scripts/python.exe -X utf8 tools/codemap/generate.py --model slider-charts-control-plane`
и та же команда с `--check` успешны. Это исправление режима вывода процесса,
без изменения глобального Python/config.
Post-task exit0 с WARN: подготовленные docs dirty и штатные source detached HEAD;
локальный hook сообщил неактивные watchers/индексацию CP. Прямой MCP status
после hook подтверждает все5индексов green и watchers active (часть принадлежит
другому процессу). Конфигурации/watchers не менялись; расхождение диагностик
сохранено, общий поиск текущего сеанса ответил успешно. Полную квалификацию
one-shot hook как доказательства watchers не заявлять.


## Дополнение source10385a28 —15.10.2026, без новой установленной сборки

Core fast-forward10385a28027ec887f0071888a38fbe2d7b7e88e2; desktop2855c837
без изменений. SocratiCode update completed12files/96chunks332.7s, GREEN3720,
graph1189/4376; symbols/flow addSheet/addNewRanges/fillRange/
applyImportedConditionalFormats и impact3consumers подтверждены; generated
vendor проверен exact sourcemap как fallback после controller research.
Нормализованные CF evaluator/parser/vendor conditionformat не изменились.

Новый CF callback: preview.addSheet → applyImportedConditionalFormats →
vendor logInvalidConditionValue → warning; отдельно addNewRanges агрегирует
callback по ranges. Два флага: cell и CF, максимум одно окно каждого типа
на preview; в live placement — на вызов. Закрытие warning не отменяет импорт;
Cancel preview отдельно должен сохранить baseline. Порядок двух окон не задан.

Два SOURCE_ONLY кандидата для существующих19строк:

- F06/F07 expression CF conditionName=formula отвергается vendor whitelist
  до callback. Не заменять этот случай cellIs+SUM: второй достигает нового
  callback и проверяется как другая подветвь того жеF06. Независимый expected —
  developer требование предупреждать о CFформулах, не поведение evaluator.
- F02/F03/F04 закрытый XLSX: public export isFormulaSupportedForImport удалён
  в generatedvendor, preview optionalcall===false может пропустить warning.
  Live placement иной путь; не переносить между ними результат. Числовой
  fallback этим sourceнаблюдением не признан повреждённым.

NegativeCF: numericoperand2, quotedtext и одиночнаяreference; BVA0/1/2rules
и1/2sheets. CF-only/cell-only/both — EP; routes/operator/operand — domain.
Проверять поддерживаемые значения/цвета и Save/restart независимо отwarning.
Новая дельта не доказывает исправление manager/scale/toppercent.

В FW ignored artifacts/ms-warning-retest-20261015/ подготовлены5controlled
XLSX с manifests/SHA: cell cached42, latecell, lateexpressionCF, cellIs+SUM,
numericcontrol. Все A1:H4,7categories/1primary+2zero rows. Root повторил
stdlibZIP/XML/f-v/CF/hashqualification:5/5PASS_STRUCTURAL_ONLY. Office их
не пересохранял; nativevalidity/runtime/newpayload по-прежнемуNOT_RUN.
R/T/F ID не расширены, matrix остаётся19сценариев с уточнёнными подвариантами.
