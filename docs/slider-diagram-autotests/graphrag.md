# Локальный GraphRAG Slider Diagram

Подготовьте соседние Git-копии трёх QA и пяти продуктовых проектов,
Git, Node 22+, Python 3.12 и [окружение Graphify](../graphify-mcp.md).
В корне control-plane: `python -m venv .venv`, затем Python из
`.venv/bin/python` (Windows: `.venv/Scripts/python.exe`) с аргументами
`-m pip install -r requirements-tools.txt`. Переопределения `workspace_root`
и `source_roots` задавайте только в ignored `configs/mcp/graphify.local.json`.
Не переносите окружение, registry, `.reports/`, токены и локальные настройки.
Проверка после установки: из того же Python выполните `-m pip check` и
`-c "import mcp.server.stdio"`. На Linux при офлайн-установке удалось получить
несовместимые mcp 1.10.1 и pydantic 2.14.4 даже при успешном `pip check`.
Поэтому в requirements-tools.txt закреплён проверенный mcp 2.3.0.

```text
node scripts/graphrag.mjs doctor
node scripts/graphrag.mjs bootstrap
node scripts/graphrag.mjs status
node scripts/graphrag.mjs ensure slider-charts-qa-docs
node scripts/tests/smoke-graphify-workspace-mcp.mjs
```

Doctor и status выводят один снимок. До bootstrap ожидается код 1 для
отсутствующих индексов. Bootstrap вызывает штатный ensure для каждого
проекта по очереди; запускать вне нативных прогонов. Можно перечислить
нужные проекты через пробел. Ошибка одного оставляет остальные в JSON.
При повреждении проверьте путь, версию и повторите ensure выбранного проекта.
CURRENT относится к входам. При PARTIAL проверьте counts, parser_errors
в локальном health_file реестра и прочитайте пропущенные файлы отдельно.
Только последняя команда требует MCP. [Исходные замеры](graphrag-audit.md).

## Поиск без MCP

```text
node scripts/graphrag.mjs search slider-charts-core "условное форматирование"
node scripts/graphrag.mjs search slider-charts-ms-office "ExcelAddIn1/ThisAddIn.cs::ThisAddIn_Startup"
node scripts/graphrag.mjs search charts-autotests 29168
node scripts/graphrag.mjs search charts-autotests R7-CF-01
```

Путь от корня чувствителен к регистру. Для свободного английского слова
добавьте `search:`. AMBIGUOUS требует уточнения пути. В ответе до десяти
узлов; для текстового поиска ранжирование ограничено 50 кандидатами.
При отказе проверки свежести поиск по старому графу исключён.

## Память из Git

```text
node scripts/graphrag.mjs task 29168
node scripts/graphrag.mjs task 29182
node scripts/graphrag.mjs feature conditional-formatting
node scripts/graphrag.mjs case CF-AVERAGE-INCLUSIVE-001
node scripts/graphrag.mjs task 29168 --manifest <путь-к-manifest.json>
```

Сначала синхронизируйте main. Команды читают Git-снимки даже без индексов.
Без доступа к GitLab свежесть удалённой версии UNVERIFIED. Для последней
команды получите снимок [штатным reader](bitrix-context.md); в выдаче только
ID и полнота, требования прочитайте через `get`. Пустая история этапов при
`context:UNAVAILABLE` не исключает отчётов из Git.

`wiki` содержит правила и наблюдения, только проверенные `accepted` могут
служить правилом. `cases` — ссылки на упоминания. `reports` находит и новые
файлы в `docs/qa`, `docs/bugs`, `docs/qa-tasks` по номеру в имени, включая
`WIN-29182-PICKER.md`. Для строки вида `**GRAPHRAG-MAC-20261221.**` поле
`reports[].protocolId` даёт ID документа. Проверяйте содержание через
`git -C ../charts-autotests show <sha>:<path>`: статус запуска по ID документа
не присваивается. `UNVERIFIED_LINK` означает, что проверить ссылку вики
на автотесты не удалось.

Для результатов добавьте в `configs/graphrag/memory.json` ссылку
с точным фрагментом `basis`, датой, запуском, хостами, платформой, сборкой
и дистрибутивом Linux. В `blobs` группы укажите для каждого пути ID из
`git -C ../charts-autotests rev-parse <sha>:<path>` после сверки содержания.
Если документ изменился, `EVIDENCE_CHANGED` исключает его результаты до
повторной сверки. `facts` разделяет хосты; статус одной строки применим
только к её запуску. Пропуск записи отличается от явного NOT_RUN,
TESTABILITY_GAP, PASS или FAIL. `acceptance` извлекается отдельно из заголовков
статуса о приёмке. Для 29168 CF-29168-01 — критерий протокола, постоянный
сценарий по нему пока не подтверждён. 29182 принята, замечания 29482 открыты.

## Статические контракты

`node scripts/graphrag.mjs contracts` проверяет все пары; добавьте `webview
webview-response` для двух направлений WebView2. Переносимая спецификация
`configs/graphrag/contracts.json` заменяет необходимость добывать старую
локальную заморозку. Концы: проект, файл, метка узла, строка узла, строка
протокола, литерал. Для воспроизведения нужны указанные Git SHA на чистых
копиях и bootstrap. Отпечаток и хеш графа проверяются локально. Для другого
SHA сначала пересмотрите исходники обеих сторон, затем обновите спецификацию
и повторите проверку. При отказе пара попадает в rejected. Доступность
серверов, фактическая доставка IPC и состав пакета требуют отдельных проверок.

## Влияние

`node scripts/graphrag.mjs impact --task 29168` проверяет пару Git из
`configs/graphrag/impact.json`, добавленные строки реализации и теста, узел
текущего графа и протокол. Для первой приёмки добавьте `--first`: требуется
полное исследование, кандидаты дают лишь отправную точку. При ретесте
сначала приоритет 1, затем конкретный риск 2. Сценарии не запускаются.
Без доказанной пары выводится UNKNOWN_REVISION_PAIR. Для следующей задачи
добавляйте запись только после проверки diff и связи с протоколом. Для
98846 версия исходников сборки неизвестна: сравнивается исправление,
не весь состав MSI. Отсутствие кандидата не исключает риска.

## Квалификация

Если при холодной сборке `last-attempt.json` показывает GRAPHIFY_REFRESH_TIMEOUT
в фазе extract и подтверждённую очистку, увеличьте `GRAPHIFY_REFRESH_TIMEOUT_MS`
до `480000` только в процессе запуска и повторите bootstrap. Для WSL используйте
отдельные копии на файловой системе Linux. Сохраняйте `PATH` с местным Git
и `GRAPHIFY_PYTHON` для всех команд, если окружение вынесено из `.venv`.

После `bootstrap` выполните `node scripts/graphrag.mjs evaluate`. Контрольные
вопросы в `configs/graphrag/questions.json`: строка запроса, затем ожидаемые
ID документов (`проект:путь`) или статус. Для группы с `+` проекты идут
в порядке ожидаемых путей. Сравниваются исходный ранжировщик Charts без
предметных расширений и новый маршрут на одном снимке. Для запросов без
точного символа исходное сравнение использует лексический rank, а не сетевой
вызов MCP. Дубли одного пути учитываются один раз. Для составных вопросов
объединяются выдачи проектов по порядку. Это проверка поиска обеих сторон;
проверка самого контракта выполняется командой `contracts`.

`tune` исключён из `control`. Recall@5 — средняя доля обязательных файлов в
первой пятёрке, MRR@5 — средний обратный ранг первого релевантного файла,
`full` учитывает всю доступную подборку. Отказы считаются отдельно с точным
статусом. `ms` включает проверки индексов, `bytes` относится к сериализованным
спискам ID, `nodePeakKiB` — пик основного процесса без дочерних процессов.
Проверяйте `sources` (SHA, отпечаток, признак локальных изменений) и `misses`.
При смене снимка сравнение прерывается. Тесты: `node --test scripts/tests/graphify/*.test.mjs`
и Python из окружения с `-X utf8 -m unittest discover -s scripts/tests/graphify`.
