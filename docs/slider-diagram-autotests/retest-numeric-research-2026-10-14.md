# Числа, формулы и календарь: research gate ретеста 14.10.2026

Статус: DESIGN_READY, GUI и установщик выполняет только основной агент.
Основание: [контекст 14.10](task-28554-update-2026-10-14.md), сообщения 1042134
(исправление старых неисправностей),1043154 (намеренная совместимость Excel 1900).
Core 36c00b5c63e02a6f6a188bb069a2471e722a4423, desktop 2855c8374574c6d5cff44056a25d521ee457d851.
Installed payload→commit UNKNOWN до идентификации нового пакета. Product source readonly.

## Реальные запросы SocratiCode и карта

Health Docker/Qdrant/native Ollama/nomic OK. Core GREEN 3703 chunks, graph 1184 files/
4357 edges, watcher active; desktop GREEN 2434/194/268; FW GREEN 2122/350/894.
Context search CP вернул принятые прежние BAR/DATE ожидания и ограничения;
exact-content обновления 14.10 подтверждает приоритет раннего календарного контракта.
Linked search нашёл dateServices.getExcelDateParts, spreadsheetUtils.formatImportedDateDisplay,
product tests excelDates/luckysheetFormula и существующий date-time-import spec.

Symbols: formatImportedDateDisplay 237–247,10 callers/5 callees; getSheetDataArray 213–241.
Первое неверное имя getWorkbookSheetDataArray вернуло NO_SYMBOL; исправлено по flow.
Flow getFileSheetsData→getWorkbook→getWorkbookSheetData→getSheetDataArray→fromXLSXWorksheet.
Flow formatImportedDateDisplay→resolveImportedDateFormat→formatExactExcelDate→getExcelDateParts;
затем locale/tokens/weekday/AMPM. Ветвь elapsed-time остаётся SSF fallback.
Graph spreadsheetUtils11 imports/30 consumers. Impact dateServices depth 2=137 files:
прямые 15 включают spreadsheet adapters, Gantt/100%, doughnut, labels, trend/scale;
122 соседних требуют impact regression, а не автоматически считаются проверенными.
Внешние SSF и vendor runtime — DYNAMIC_RUNTIME/unresolved, не выдуманные AST узлы.

FW codemap.lock прочитан: abb35e8, dirty, generation09.10; root обновит карту после
этого изменения. Узлы r7-tests/r7-runtime/fixtures найдены; graph существующего
DEV04spec даёт 7 imports (config, inspector, blank, CDP, driver, preview, application),
impact0 для entry test не означает отсутствие runner. Новый isolated spec использует
те же публичные зависимости. Генератор карты и commit выполняет root.

## Существенный delta и пригодность тестов

| Область | Изменение к 09.10 | Oracle и решение |
| --- | --- | --- |
| BAR-031 | XLSXController cellDates:true→false; numeric dates сохраняются, workbook1904 нормализуется явно | Старый time-raw0.5242592593 должен оставаться тем же числом; показывать 12:34:56. Existing test пригоден |
| DATE-001/002 | Formatter использует Excel parts вместо нормализующего JSDate, weekday через parts.q, AMPM через parts.H | Современные 46300/Пн 05.10.2026 и 12h midnight/noon ожидания НЕ менять. Existing4 cases пригодны |
| BAR-024 | Vendor formula.js1635 больше не ранневыходит по совпадению вычисленного значения,1675 удаляет stale m перед обновлением;4460+ нормализует разделители формул независимо от UI locale | Native arithmetic8 и ru СУММ 20, literal/raster, сохранённые выражения и restart остаются обязательными. Existing formula-entry spec пригоден |
| DEV04 | Vendor keyboard2036 не вызывает formula handler, если inputbox не в edit; product regression воспроизводит copy/paste без dependency overlays | Existing relative/absolute/scalar native cases пригодны, expected не менять. Обновить только metadata source basis |
| Excel 1900 | getExcelDateParts сохраняет 0/60, день недели Excel; даты до 1900 возвращают false вместо 0, strictfalse не теряет serial0 | Новый isolated test необходим: existing date spec явно исключает ранние serial dates |

Exact vendor verification выполнена через JSON source map старого git9d4c1204 и
текущего plugin/vendor/luckysheet/luckysheet.umd.js.map, без product правок.
Formula runtime не имеет полноценных индексированных символов: fallback_reason
DYNAMIC_RUNTIME_BUNDLED_VENDOR_SOURCEMAP. Product unit tests дают supporting evidence,
не независимый expected и не доказательство исправленного installed payload.

## Независимый oracle и границы

Сообщение 1043154 принимает 00.01.1900, сдвиг weekday до конца февраля и 29.02.1900.
Это совместимость, а не Gregorian bug. Microsoft подтверждает [ошибочный високосный 1900
и weekday до 01.03.1900](https://learn.microsoft.com/en-US/office/troubleshoot/excel/wrongly-assumes-1900-is-leap-year).
[Две системы Excel](https://support.microsoft.com/en-us/excel/date-systems-in-excel)
различаются 1462 днями. Тест не вызывает SSF/formatter/JSDate продукта для expected.
Золотые литералы 1900:0→00.01,1→01.01,59→28.02,60→29.02,61→01.03;
English weekday Sat/Sun/Tue/Wed/Thu. В 1904 те же исходные serial дают 01.01,
02.01,29.02,01.03,02.03.1904 и Fri/Sat/Mon/Tue/Wed; target serial literals
1462/1463/1521/1522/1523. Идентичность физических дат и raw General — отдельные
инварианты; преобразование 1462 допустимо только датам 1904, не обычным числам.

## Test design и пять техник

Primary layer integration: закрытый XLSX→реальный Preview/import→UI данные;
supporting E2E native host Ctrl+S, точная SDK/disk модель, restart.
Fixture API — только создание/путь/расположение; вычисление ожидаемой даты не через API.

| Техника | Покрытие |
| --- | --- |
| Эквивалентности |1900/1904; numeric date/time; General negative control; quoted literal |
| Домен |date system×serial×format×import/restart;1904 offset не должен затрагивать General |
| Границы |0/1/59/60/61;11:59:59/12:00:00/12:00:01;23:59:59/00:00:00/00:00:01 |
| Позитив |фиксированные golden dates/weekday, AMPM, исходный SHA, save/restart |
| Негатив |не нормализовать fictional dates; не менять General-1; quotedAMPM не включает 12h режим |

Карточки: K-COPELAND-EQUIVALENCE-VALID-INVALID, K-COPELAND-BOUNDARY-TRIPLE,
K-TANG-KEYBOARD-FOCUS-PATH, K-TANG-STATE-INTEGRATION, K-SAVIN-REPRO-STEPS.
Taxonomy representative-per-equivalence-class/below-on-above/keyboard-focus-semantics/
persistence-reload-readback/minimal-counterexample-and-neighbors; conflicts пусты.
K-COPELAND-DEPENDENT-DOMAIN изучена, но geometry applicability здесь NOT_APPLICABLE.

Новый excel-1900-compatibility-release.spec.ts:4 cases — calendar/fractions×1900/1904.
Calendar содержит date-only и English weekday. Fractions содержит AMPM и quoted literal.
UI assertions читают фактическое размещение link; General-1 сосед, SHA и точный XML
защищают от неверного источника. Evidence сохраняется до assertions, screenshots и
ошибки в ignored artifacts. Precondition/непригодный native target не объявляется багом.

Residual: native ввод текстовых дат и календарь меток chart labels этими 4 cases не
аттестуются; source impact включает их, поэтому нужны отдельные соседние проверки.
Locale ru/en monthly и 1904 fractional fields не считаются PASS до реального исполнения.
Сборщик/линтер допустимы; GUI данным субагентом не запускается.

Проверки нового isolated spec и metadata DEV04: typecheck PASS, targeted ESLint PASS; GUI не запускался.
При symbols getSheetDataArray callers0, несмотря на явный вызов из getWorkbookSheetData в flow/source; это ограничение графа, не отсутствие runtime caller.

## Команды исполнения основным агентом

Из charts-autotests, только в единственной свободной GUI lane:

```powershell
$env:SLIDER_R7_RUNNER_ENABLED='true'
npx playwright test --project=r7-desktop tests/r7-desktop/formula-entry-native-revalidation.spec.ts tests/r7-desktop/date-time-import-release.spec.ts tests/r7-desktop/developer-focus-formula-comments-release.spec.ts --grep 'BAR-024|28142/28302:|DEV-04:' --workers=1 --retries=0 --reporter=list,json
npx playwright test --project=r7-desktop tests/r7-desktop/excel-1900-compatibility-release.spec.ts --workers=1 --retries=0 --reporter=list,json
```

Новый файл проверен `npm run typecheck` и targeted ESLint вместе с DEV04 spec.
Числа raw, золотые даты, физический calendar и неизменный General контроль
проверяются отдельно; successful source unit не подменяет runtime verdict.

## Дополнение: изоляция host при Excel1904 calendar

Первый runtime root: обе группы 1900 и 1904 fractions прошли import/save/restart.
В 1904 calendar все 10 импортированных serial/display/weekday проверок прошли;
сбой произошёл в SDK save gate ДО native Ctrl+S. В SDK 4 OLE, первый model —
default «Серия1/2» вместо импортированного. Final screenshot имеет 3 слайда и
наложенные диаграммы, а исходный disk PPTX ещё 1 пустой слайд, 0 OLE. Это не доказанный
баг календаря; источник лишних объектов UNKNOWN.

Минимальная защита теста: до create проверяются фактические SDK title/load,
1 slide / 0 OLE; JSON checkpoints фиксируют baseline, afterCreate/editorID,
beforeSave/sdk/editorID, afterSave и finalSDK, slides/currentPage/documentName.
Count 1 не ослабляется и лишние объекты не удаляются. R7 process isolation
проверяется существующим application lock; readonly изучение createChart и
readBarFormulaBar не обнаружило команды добавлять слайды в этих read путях.
Default третий ряд вне импортируемого диапазона встречается и в PASS: это
оставшиеся данные merger, не доказанная причина нескольких OLE.
Причина загрязнения host/fixture либо product save требует отдельного повтора.


## Bounded diagnosis content binding и блокировка окружения

Повтор1904 calendar1791969947003 остановился ДО create: новый input ZIP содержит
один пустой слайд0OLE/0embeddings (SHA256
01814ac7d80ed9aa2f6d12a7759efe254919b55893b51d6c152ce730cfa7f84a),
но SDK имел старую OLE ef387ebc-294d-426d-86cb-b62c0be7b999, editorVersion11.0.1,
данные A/B10/20. Тот же ID найден в собственном историческом receipt
unavailable-link-sheet-remove-1791282499269.json от06.10. Title и asc_getDocumentName
при этом совпали с новым filename. Это подтверждённое несоответствие baseline,
а не дефект календарного отображения. Ожидание одного пустого слайда не ослаблено.

SocratiCode FW GREEN2129chunks/352files907edges, health OK; linked search,
launch symbol/flow и graph process-backend подтвердили: openPresentation→launch→
preexisting process/port guards→freshspawn exact filename→CDP target с exact title→
waitForDocumentComplete (только top document.readyState). Подключения к произвольному
существующему PID не обнаружено. Owned close вызывает CDP close и taskkill /T /F,
а не graceful host close. Это сохраняет риск recover, но не доказывает причину.

Ограниченный readonly осмотр79 recover directories, изменённых14.10, обнаружил
DE_59B6 старого собственного unavailable-link fixture: asc_name.info и
params_from.xml ссылаются на старый cached PPTX→Editor.bin; mtime обоих файлов06.10.
Новая calendar fixture в соответствующих asc_name metadata не найдена.
Точный механизм выбора recovery/cache и причинность taskkill UNKNOWN.
Профиль, cache/recover и настройки пользователя не изменялись, файлы не удалялись.
В source/FW runbooks не найден подтверждённый isolated-profile CLI или graceful
host-close API; предположительный --user-data-dir не предлагается как supported.

Source подтверждает readonly Native API LocalFileGetSourcePath(): window.d.ts15,
loader/plugin.ts303 (parent.AscDesktopEditor), migration/plugin.ts167,
r7EmbeddedFonts.ts43. Это DYNAMIC_RUNTIME bridge. В isolated spec добавлен
one-shot guard: top/host native source paths должны совпасть с абсолютным owned
fixture path; unavailable getter либо неверная привязка не превращаются в PASS.
Наряду с path проверяется actual SDK1slide0OLE. Полные Native path probes и модели
фиксируются в JSON; общей runner реализации и host/userdata правок нет.
Этот новый guard ещё не выполнялся GUI и не устраняет неизвестную recovery причину.

14.10 около16:35 root при непосредственном просмотре GUI увидел системное окно
«Приложение не зарегистрировано. Вы не можете дальше использовать приложение».
Пользователь уточнил, что предупреждение не блокирует работу, и разрешил нажать
«ОК» и продолжить. После закрытия предупреждения root выполнил два ручных native
cancel-контроля: оба PASS, значения сохранены. Окончательная квалификация
ENVIRONMENT_BLOCKED снята. SAVE/persistence остаётся INCONCLUSIVE до выполнения
ручного положительного контроля сохранения. Причинная связь предупреждения
с сохранением или прежним несоответствием content binding не установлена (UNKNOWN).


### Уникальность metadata blank fixtures: ограниченный эксперимент

Исходные calendar-1791969947003 и manual-refresh-save-1791971334150 имеют
разные SHA256: 01814ac7d80ed9aa2f6d12a7759efe254919b55893b51d6c152ce730cfa7f84a
и 9870772ac098f7f3de7fa246c143e2704a1cd566dc1dca5ee8b6ab33d2b91c91.
Оба ZIP содержат один пустой slide и ноль OLE. Распакованные части совпадают,
кроме docProps/core.xml: created/modified 09:25:47Z и 09:48:54Z; прежний title
одинаковый Slider Diagram bar regression. Полная идентичность ZIP не подтверждается.
Гипотеза выбора recovery по общим metadata либо slide content остаётся UNKNOWN.

Gate: SocratiCode health OK, FW GREEN 2131 chunks, watcher active, graph
354 files / 913 edges; во время linked search начался incremental catch-up,
поэтому точное содержимое factory и unit проверено непосредственно.
Symbols/flow: createBlankPresentation, динамический import PptxGenJS не развёрнут
в AST (DYNAMIC_RUNTIME). Impact depth 1: 114 файлов; graph: 125 consumers,
включая desktop suites, synthetic migration fixture и unit presentation test.
Карта содержит factory и этот unit; изменения связей и интерфейса отсутствуют,
актуализацию общей карты ведёт root. Поиск точного старого title в src/tests
не обнаружил контрактных ожиданий. Поддерживаемый PptxGenJS title подтверждён
node_modules/pptxgenjs/types/index.d.ts:84; подтверждённого document identifier API
не найдено (NO_SYMBOL), вымышленные свойства не добавляются.

Минимальное изменение factory: title теперь basename(outputPath), без полного пути
машины в metadata. Slide, layout и API factory сохранены. Unit создаёт два owned
PPTX с разными именами, кириллицей и ampersand; независимо проверяет XML title,
различие core.xml и SHA, идентичность slide XML, один пустой slide и отсутствие OLE.
Это улучшение идентифицируемости тестового входа; устранение runtime binding
не заявляется до GUI проверки. Прочие profile/cache/runner изменения не выполнялись.

Команда локальной проверки: npx playwright test tests/unit/presentation/blank-presentation.spec.ts --project=unit --workers=1 --retries=0.
Результат: 2/2 PASS; npm run typecheck и targeted ESLint factory/unit также PASS.

### Итог после повторов

Предыдущие NOT_RUN/INCONCLUSIVE в хронологии выше не являются итоговым
статусом календаря. Guarded1904calendar в final-cf-calendar-table.json PASS;
1900calendar/fractions и1904fractions в focus-formula-excel1900.json PASS.
Выполнены фактический source-path guard, корректные значения/форматы,
disk/restart. Устранение причины чужого recovery не доказано: UNKNOWN.
Ручной положительный Save-контроль также выполнен: он подтвердил новый узкий
[REFRESH-SAVE-001](BUG-R7-REFRESH-SAVE-001-ribbon-update-not-dirty.md), а не
блокировку регистрации. Полный framework unit463/463 PASS.
