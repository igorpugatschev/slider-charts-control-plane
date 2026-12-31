# Пересмотр числовых FAIL после ответов разработчиков

09.10.2026, только Р‑7. PROJECT_STATUS и контекст1041592–1041924 прочитаны.
Это пересмотр определения семи прежних дефектов, без нового GUI или заявления
об исправлении установленного payload. В Bitrix ничего не отправлено.

## Вердикты и изменение сценариев

| Кандидат | Решение | Почему ответ не снимает дефект / уточнение повторной проверки |
| --- | --- | --- |
| CF-001 /28132 | Сохраняется в исходном объёме | Оригинальная E4=5: priority1 `<6` blue, priority2 `>2` red; preview blue/chart red. Низкое числовое значение priority означает высокий приоритет. Если разработчик описывает обратный порядок применения, это объясняет ошибку, а не новый ожидаемый цвет. Минимальный A1:B2 сценарий из сообщения не выдавать за отдельно воспроизведённый оригинал. |
| CF-002 /28904 | Сохраняется | Старый fixture имеет числовые operands5 и4/6, значения4.999 и3.999.1041840/42 про строку «0.5»,1041924 про ссылку на следующий лист — другие классы. Не заменять исходный numeric FAIL новым строковым/межлистовым сценарием. |
| CF-003 /28904 | Сохраняется | Числовое lessThan5, native4.999→5: правило перестаёт выполняться, исходный зелёный фон должен восстановиться. Приоритетный конфликт отсутствует: правило одно. Новые сообщения не задают иной expected для локального редактирования. |
| BAR-031 /28142 | Сохраняется | Импорт time-only0.5242592593→1.524259270834591 меняет raw число на сутки. Формат hh:mm:ss скрывает отличие, но не делает его правильным. Нового accepted expected в ответах нет. |
| BAR-024 /28200 | Сохраняется, СУММ подтверждена пользователем | Обычный native ввод поддерживаемого выражения вычисляет8/20, но отображает прежние1/2.1041834/36 относятся к Ctrl+C/Ctrl+V и подсветке зависимостей, не к stale отображению после ввода. Не использовать неизвестную функцию или100%= как альтернативный сценарий. |
| DATE-001 /28302 | Сохраняется в оговорённом формате | Expected Пн основан на сообщении1040088, а не общем требовании капитализировать любую локаль. Новые ответы этот контракт не отменяют. Ретест: serial46300, ddd dd.mm.yyyy, import/reopen. |
| DATE-002 /28302 | Сохраняется | h:mm:ss AM/PM требует12часовой вывод:23→11PM,0→12AM. Проверять unquoted токен; буквальный quoted AM/PM и формат без AM/PM — отдельные позитивные контроли. Нового expected нет. |

1041460 до отчёта: Никита сообщает об инверсии **визуального порядка диспетчера**
относительно Excel и о создании нового правила вверху с наивысшим приоритетом.
Точный текст передан основным агентом после DOM-чтения. Это предупреждение для
ручной подготовки: не определять priority только положением строки в Slider.
Оно не меняет смысл импортированного XML priority и не разрешает preview/chart
разные цвета. CF-001 проверять по priority XML и source fill, а не по списку UI.

BAR-015 остаётся исключённым ORACLE_REQUIRED: неизвестная формула и штатная
проверка #NAME? не являются BAR-024. LINE-001 и FORMULA-001 этим аудитом
не возвращаются в реестр. Снятых числовых FAIL по обновлённым ответам нет.

## Проверка данных и алгоритмов

Реальный MCP health: Docker/Qdrant/native Ollama OK. Core index GREEN3462chunks,
watcher active, incremental завершён0files; graph1146files/4215edges, age92116s.
Source basis dc11d699/desktopb3ad513d: основной агент подтвердил текущие hashes
и чистые деревья, собственная Git сверка этим аудитором не заявляется.
Installed payload→commit UNKNOWN. Graph age сам по себе не доказывает
дрейф, поэтому выводы сверены с exact содержимым известных найденных файлов.

Context search вернул три совпадения: original CF OOXML/oracle, preview control,
negative-rule runtime evidence. Linked search завершён: найден sortedRules в
luckysheetConditionalFormatting, передача priority в native vendor API,
R7 conditionalFormattingParser, conditionalFormatting.test и spreadsheetUtils.

SocratiCode symbols: evaluator23узла. Flow:
applyImportedConditionFormatsToData→applyDefaultRule→matchesNegativeCellCondition /
setCellBackground; отдельная colorGradation ветвь. Graph: imports spreadsheetUtils,
conditionalFormattingRules, conditionalCellValue; consumers chartEditor,
chartSpreadsheetController, spreadsheetLinkService и два тестовых файла.
Impact conditionalCellValue depth1: пять файлов, включая XLSX/R7 parsers,
luckysheetConditionalFormatting, evaluator и conditionalFormatting.test.ts.

Exact verification:

- `src/utils/importedConditionalFormattingEvaluator.ts:5`: восстановление original
  bg, затем последовательный обход rules и запись bg; отсутствие разрешения
  конфликтов приоритета не узаконивает red вместо source blue.
- `src/utils/xlsxConditionalFormattingParser.ts:190`: сортировка priority asc;
  `:552` numeric literal нормализуется в Number, quoted string остаётся строкой.
- `src/utils/conditionalCellValue.ts:23`: negative operators сравнивают типы,
  quoted operand обрабатывается отдельно;5 и4/6 — числовые классы.
- Framework `tests/r7-desktop/conditional-rule-transitions-release.spec.ts:229`:
  operands:number[], initial:number, worksheet числовые значения, OOXML
  `<formula>5</formula>` и `<formula>4</formula>/<formula>6</formula>` без кавычек,
  один sqrefB2/dxf/priority1; raw B2 отдельно проверен по XML. Ошибка нового
  string operand или forward-sheet loader не делает эти данные неверными.

Date/formula exact flow и receipts остаются в
[втором числовом аудите](second-audit-numeric-28554.md); повтор полной vendor
цепочки для ответа на нерелевантное copy/paste сообщение NOT_APPLICABLE.
Новая runtime связь сообщённых проблем — DYNAMIC_RUNTIME / NOT_RETESTED.

## Следующий ретест

Идентифицировать установленную исправленную сборку. Повторить исходные numeric
контроли отдельно от quoted strings и forward references. Сохранить пять техник:
numeric/string/blank/error equivalence, value×operator×format домены,
границы5/4/6 и midnight/noon, позитивные literal/SUM/lessThan, негативный false
reset и неизменность соседних данных. Покрытие всего произведения не заявлено.
Для CF-001 повторить исходный XLSX, затем минимальный двухправильный контроль
и перестановку приоритета. Для BAR-024 — обычные ячейки и проверка raster,
сохранение/restart. Тесты/реестры/карты/Git этим аудитором не изменены.

Pre-edit hook path-access-policy PASS. Новых тестовых прогонов нет.
