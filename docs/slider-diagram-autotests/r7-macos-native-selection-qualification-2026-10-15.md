# Р-7 Mac: квалификация выбора столбцов

15.10.2026. Статус: INPUT_QUALIFIED / GROUPED_MODEL_DELTA_OBSERVED.
Framework beeb8a8 плюс отдельно фиксируемый adapter delta; core8270b9b2,
установленный plugin11.0.1 / R7 2026.1.2 / macOS27.2arm64.
Payload→source commit UNKNOWN. Это квалификация адаптера, не приёмка скругления.

## context_gate_v1 и путь

MCP health Docker/Qdrant/Ollama/model OK. Framework green3906chunks,
Incremental completed, watcher active, graph412files/1007edges; indexed SHA
не раскрывается. MacCase conceptual fileFilter search RESULT_MISSING;
graph и symbol дали точный mac-test-support.ts и4consumers. Symbol MacCase
42–117,11callers. Flow selectBarColumnsForRounding→clearBarSelection→
реальные CDP clicks→readBarRoundedSelectionState→visible control; graph
не видит dynamic native DOM event dispatch. Чтение точных найденных фрагментов
подтвердило маску2 для single/subset, fastpath0 только для all. Shared алгоритм
не переписывается. Новый Mac subclass меняет лишь semantic selection scope.

Путь: native create bar/groupedBar → существующая геометрия/rendered columns →
выбор заданного набора через actual pointer → trusted mousedown в plugin canvas →
точный selectedColumnKeys и видимый control. Наблюдатель событий только пишет
диагностические флаги; он не создаёт events и не меняет выбор/данные.

## Независимые ожидания и границы

- single выделяет ровно запрошенный один столбец;
- subset выделяет ровно два разных запрошенных столбца, без соседей;
- all выделяет все доступные столбцы;
- операции выбора не меняют сериализованную модель диаграммы;
- для selective clicks на Apple получены trusted left-button events с
  metaKey=true и ctrlKey=false; это input qualification, не source oracle модели;
- по завершении scope исходный dispatchMouseClick descriptor восстановлен;
- helper11unit: нулевой/Alt/Shift masks, Ctrl→Meta, unknown/ambiguous masks,
  чужой/поддельный platform proof, nested/concurrent, exception/restore failure.

Oracle выбора — фактически выбранное множество равно явно запрошенному;
исходные данные и оформление остаются прежними. Маска платформы определяет
способ ввода, а не ожидаемое selected state. Не проверяем геометрию скругления
этим тестом и не увеличиваем её допуски. Native Save/restart здесь NOT_APPLICABLE:
документ не редактируется и закрывается без сохранения. Shared legacy preparation
clearBarSelection/закрытие context menus квалифицируется отдельно от полного
user-only native E2E; сам выбор подтверждается trusted events.

Методики: K-KULIKOV-EXPECTED-RESULT, K-COPELAND-BOUNDARY-TRIPLE,
K-COPELAND-DECISION-TABLE, K-KULIKOV-INVALID-CLASS, K-KULIKOV-REGRESSION-RISK.
Критерий: оба типа проходят single/subset/all, модель неизменна, receipts и
cleanup PASS. Любая неуспешная точная выборка — adapter gap до отдельного
исследования продукта, не повод ослабить selected keys assertion.


## Результаты двух полных повторов

Первый1PASS/1FAIL38.6s, повтор1PASS/1FAIL1.1min. Cleanup обоих типов PASS.
Обычный bar: single1/subset2/all7 — точные ключи; Meta-click trusted1/3/0;
Ctrl canvas events0; модель неизменна, исходный dispatch восстановлен.
GroupedBar: single1/subset2/all15 — точные ключи, Meta trusted1/3/120;
Ctrl canvas events0; dispatch восстановлен. All использует shared replay,
поэтому число pointer events не равно числу выбранных столбцов.

Grouped строгий invariant FAIL во всех трёх состояниях: только добавление
contexts.datasetOptions={barsIsSecondCompositeScale:false}. Ожидаемая модель
не менялась и не округлялась. Soft assertion оставляет итог FAIL, позволяя
дойти до subset/all; это не ожидаемое падение test.fail и не PASS annotation.
Core source8270b9b2 chartJSDataContextService.resolveContext:71–78 лениво
добавляет этот default при getContext; graph2imports/11consumers, getContext
NO_SYMBOL в derived файле. Это supporting source evidence, payload binding
UNKNOWN. Потеря пользовательских данных/визуальное нарушение не доказаны.

Evidence в charts-autotests/artifacts/r7-macos:
- native-selection-qualification-complete-console.log;
- Mac_semantic_selection_bar__single_subset_all-1792057068111.pptx.receipt.json;
- Mac_semantic_selection_groupedBar__single_subset_all-1792057089579.pptx.receipt.json.

Решение: узкий input seam квалифицирован для bar/groupedBar; Mac driver
подключается к следующему candidate resume, Windows assertions и алгоритм
не меняются. Скругление, model delta и остальные типы требуют своих результатов.
6успешных selection states не добавляются в denominator336 Windows cases.
