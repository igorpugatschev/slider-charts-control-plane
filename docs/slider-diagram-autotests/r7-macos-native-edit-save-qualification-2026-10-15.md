# Р-7 Mac: полное выделение текста и наблюдение записи Save

15.10.2026. Runtime qualification: **4/4 PASS**. Framework0dc99cb плюс
отдельно фиксируемый delta. Plugin11.0.1/R7 2026.1.2/macOS27.2arm64,
source core8270b9b2/desktop2855c837 read-only. Payload→source UNKNOWN.

## Research и context_gate_v1

SocratiCode-first предыдущего блока: health OK, framework green3906chunks,
watcher active, graph412/1007; indexed SHA UNKNOWN. Новые graph_query для
native-save-write-barrier/native-text-select-all подтвердили только unit
consumers до integration. Полная тройка карты обновлена до existing runtime
edit:17nodes/30edges,2mapPASS590ms. SHA поля lock само по себе не доказывает
stale; сравниваются fingerprints/generator check. CLI runtime relationships
не подменяются AST edge. Existing application source и CDP исследованы агентом:
CdpClient.call<TResult>; evaluate вызывает this.call(Runtime.evaluate).

Save source points: Mac callback r7-application:266/288/292, shared capability
slider-diagram-driver:8277; исходный conditional-formatting test:131–134/229–240
снимает PPTX mtime до callback и ждёт15s после него. Реальные SDK getters
isDocumentModified/isDocumentCanSave в corpus fixture; History.Have_Changes
не эквивалентен признаку modified. Conversion modified=false/Save disabled
остаётся отрицательным продуктовым контролем.

Keyboard seam обнаружен в шести native helpers:
bar-xlsx-datetime:142,bar-xlsx-cell-edit:122,developer-focus-formula:64,
conditional-rule-transitions:171,formula-entry-native-revalidation:145,
linked-formula-move-state:173. Точные события: keyDown/keyUp,KeyA,vk65,
modifiers2,без commands/text. Mac formula-display:114 уже использует
Meta4+commands[selectAll] на native rich-text editor. Date-axis menu не Ctrl+A;
clipboard C/V относится к диапазонам, отдельно. Эти действия не переписываются.

## Алгоритм и независимые ожидания

Путь ввода: seeded numeric B2 → native cell double-click → actual focused
Luckysheet rich-text editor → исходная Ctrl+A пара → Mac Meta+selectAll →
полное выделение внутри этого же input → реальный insertText → Enter → cell
value/formula и chart data → native host Save → файл → новый PID → reopen.
Observer только регистрирует trusted events. Не выполняются DOM focus(),
присваивание value, изменение Range/Selection или SDK flags.

Независимые expected:35,-7.25,=5-5→0 вместо старого123456789; новая строка
заменяет прежнюю целиком. Точный expected задаётся literal/арифметикой,
а не алгоритмом parser. Отдельные исходные Windows assertions сохраняются.
Табличное отображение результата формулы не входит в этот input PASS:
MAC-R7-FORMULA-DISPLAY-001 остаётся подтверждённым дефектом.

| Условие | Ожидание |
|---|---|
| Owned native input, полная Ctrl+A пара | Meta+selectAll; trusted events; полная selection |
| Canvas/range/неизвестный non-native фокус | Shortcut не преобразуется; NOT_APPLICABLE |
| Изменился owner/focus/node, неполная selection | Отказ, insertText не выполняется |
| Неизвестные commands/text, duplicate/missing pair | Отказ без скрытого fallback |
| Runtime/Page и параллельные чтения | Прежний CDP transport, без блокировки |
| Host modified=true, native Save подтверждён | До60s наблюдать изменение owned file |
| Host modified=false/unknown | NOT_APPLICABLE/UNKNOWN, не ожидать выдуманную запись |
| Save controls disabled или native action error | Исходный отказ; flags не меняются |
| Файл изменился | WRITE_OBSERVED, не semantic PASS; OLE/reopen проверяет тест |

## Границы и достаточность

Pure guards:20 Save unit (delayed20.5s,60s boundary,owner/path/symlink,
immutable baseline,atomic rename ENOENT,clock/error) и13 keyboard unit
(exact pair,partial/foreign focus,unrelated commands,Runtime concurrency,
wrapped readFocus,nested input). Trusted evidence unit mocks не создают.

Четыре отдельных GUI случая реально прошли replacement/commit и
Save→disk→newPID→reopen с теми же числом/формулой. Защищённые исходные поля
сравниваются точно; существующий qualifier пустых category formula slots
допустим только в уже квалифицированном объёме. Cleanup обязателен.
mtime observation не доказывает содержание; повтор после полного закрытия
не доказывает, что Save завершился до close. Поэтому barrier измеряется раньше.

Методики: K-KULIKOV-EXPECTED-RESULT, K-COPELAND-BOUNDARY-TRIPLE,
K-COPELAND-DECISION-TABLE, K-KULIKOV-INVALID-CLASS, K-KULIKOV-REGRESSION-RISK.

## Исполнение на Mac

Число35 через insertText —1PASS38.0s. Число35 отдельными Digit3/Digit5
keyDown/keyUp, отрицательное-7.25 и формула=5-5 —3PASS1.6min.
Для всех четырёх проверены trusted Meta selection, отсутствие Ctrl,
полная замена старого123456789, commit, точные cell/model данные,
сохранение, disk OLE и повторное открытие в новом PID.
Save WRITE_OBSERVED до закрытия:5.53/5.66/4.50/4.42s соответственно.
Проверки display результата формулы остаются отдельными и не объявлены PASS.

Evidence framework artifacts/r7-macos/: native-cell-replacement-literal-console.log,
native-cell-replacement-key-negative-formula-console.log; четыре
Mac-native-cell-replacement-*.pptx.receipt.json и *.native-save-write.json.
Source receipts native-edit-save-qualification-source.json и source-v2.json:
между двумя сериями изменился только E2E spec, runtime hashes совпали.
18 дополнительных unit проверяют integration/cross-realm/owned document guards.

Официальный [протокол CDP Input](https://raw.githubusercontent.com/ChromeDevTools/devtools-protocol/master/json/browser_protocol.json)
различает insertText (ввод наподобие IME) и dispatchKeyEvent. Поэтому отдельный
кейс Digit3/Digit5 проверяет именно последовательность клавиш, а не расширяет
результаты insertText на весь клавиатурный ввод.

Итог статических gates:702/702unit PASS17.2s, TypeScript/lint PASS,2mapguards PASS.
Повтор bar-xlsx-conditional-formatting прошёл Save/restart, но strict FAIL
на списке9 unsupported import/ole-reopen/restart для трёх CF fixtures.
Console: artifacts/r7-macos/native-save-cf-requalification-console.log.
Это отдельный продуктовый/contract разбор; полный сценарий не объявлен PASS.

Публикация: FW a3f0b23, безопасный merge Windows96b196c →6950546.
После merge новые MS CF unit и mapguards PASS, TypeScript PASS.
Продолжение234 начато на6950546: remaining-234-20261015-v9-console.log.

### Разбор CF ретеста

Save WRITE_OBSERVED5967ms (action2744ms,13probes),44251→953093bytes,
3OLE; все три сценария достигли restartedState. Это подтверждает устранение
прежнего ограничения ожидания Save на данном проходе.
9unsupported —3fixtures×3стадии, не9независимых дефектов.
Текущий oracle читает только cell.bg, без rendered pixel/conditional display.
У21numeric cells Excel bgFFFFFF, у Р-7 bg отсутствует на всех стадиях.
Поэтому итог остаётся raw FAIL + ORACLE_QUALIFICATION_GAP; дефект Mac
условного форматирования по этому списку не объявляется. Нужны независимые
Excel DisplayFormat и фактические пиксели Р-7. Authored known-defect в JSON
не заменяет независимое доказательство.
