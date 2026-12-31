# Восстановление исполнителя OpenCode на Windows — 06.11.2026

## Результат

Подтверждена работа существующей сессии
`ses_e74ae3afaffeIN54gprrH7jJJh`: новое диагностическое сообщение принято,
PROJECT_STATUS прочитан, Graphify MCP выполнил graph_stats и query_graph,
получен ответ и idle. Новая сессия не создавалась. Исполнитель не менял файлы,
не возобновлял разработку, GUI/native, установки продукта или публикации.

Успешный ответ: `msg_1af473a87001ocBfFsDNATjoSn`, завершение:
`msg_1af475f6d001GRI3z3hVMirItw`. Graphify: 4917 узлов / 6933 ребра,
точный запрос `scripts/graphify-workspace.mjs` — OK, extraction PARTIAL.
Усечённый ответ не выдаётся за прочитанный полный подграф.

## Причина и область исправления

Коммит `8aef3af6` изменил pin с 0.9.94 на 0.9.102. Git синхронизировал код,
но не обновил локальную .venv. Новый receipt требует schema 2; refresh отказал
по версии. `checkGraphify` выдавал FAIL, plugin charts-qa выбрасывал исключение
до выполнения модели. Отказы указанной сессии: opencode.log строки
40944–40945, HTTP 500, `QA pre-task failed`.

В `scripts/codex-hooks/run-codex-hook.js` только ошибка Graphify теперь
даёт WARN/FALLBACK_REQUIRED с инструкцией scoped search/read. Остальные FAIL
и отклонение действительно неуспешного pre-task не изменены. Нельзя считать
неподтверждённый граф CURRENT или завершать context gate без доказательств.
MCP source-bound/freshness проверки не ослаблены.

Локально установлен закреплённый graphifyy[mcp]==0.9.102. Работающий старый
Graphify MCP удерживал exe (WinError32); адресный project-local disconnect,
повтор установки и connect устранили блокировку. Наличие metadata новой
версии после первого неуспешного pip не считалось успешной установкой.
`pip check` подтвердил зависимости. Глобальные настройки и site-packages
патч 0.9.94 не менялись. Продуктовые репозитории не редактировались.

## Проверки

- `node --test scripts/tests/codex-hooks/graphify-fallback.test.js`:
  до правки 4 FAIL по ожидаемой классификации/exit code; после правки 4 PASS.
- `node --test scripts/tests/codex-hooks/*.test.js scripts/tests/opencode/*.test.mjs`:
  47 PASS, 0 FAIL. Есть прежний Node warning MODULE_TYPELESS_PACKAGE_JSON.
- `node scripts/graphify-workspace.mjs --ensure slider-charts-control-plane`:
  реальная extraction на Windows, READY/CURRENT/PARTIAL.
- `node scripts/codex-hooks/run-codex-hook.js --phase pre-task`: exit 0,
  Graphify PASS; прежние WARN detached product branches остаются видимыми.
- `.venv/Scripts/python.exe -m pip check`: No broken requirements found.
- `node scripts/check-portable-paths.mjs`: exit 0, старые documentation WARN.
- `git diff --check`: exit 0.

## Ограничения общего тестового контура

Полный Node `node --test "scripts/tests/**/*.test.js" "scripts/tests/**/*.test.mjs"`:
221 PASS / 1 FAIL / 17 SKIP после интеграции нового Mac commit c23ba85
(до него 213 PASS / 1 FAIL / 17 SKIP). FAIL:
`каждый основной узел и каждая связь имеют строку подтверждения`
(`scripts/tests/codemap/markdown-graph.test.mjs`) — в verification нет основной
строки bitrix-context. Эти данные и тест не являются причиной prompt HTTP 500.

Первый прогон дополнительно дал 4 overlay ENOENT: fixture не создаёт родительский
ignored `.reports/graphify-parity`; после появления каталога отдельным Python
прогоном они проходят. Это зависимость подготовки тестов, не исправление overlay.

Python `.venv/Scripts/python.exe -X utf8 -m unittest discover
-s scripts/tests/graphify -p 'test_*.py'`: 47 tests, 1 FAIL / 1 ERROR:

- `ProductionBindings.test_svelte_parser_gap_is_not_complete_extraction`:
  health содержит AST_HAS_ERROR и PARTIAL для broken.svelte, но фильтр теста
  ожидает `/broken.svelte`, тогда как Windows отдаёт обратный разделитель.
- `LexicalOwnership.test_every_input_has_one_outcome_including_symlink_and_sensitive_path`:
  WinError1314 при создании symlink; системные права не изменялись.

Без `-X utf8` также возникает UnicodeDecodeError у read_text() health fixture.
Отдельное устранение этих platform/test-fixture проблем не входит в адресную
правку hook; полный suite PASS не заявляется, production extraction и MCP
подтверждены независимо. Артефакты запусков — локальные temp
`graphify-unblock-*-tests*.log`, не переносятся между ПК.

## Ревью и границы

Проверены callers hook (OpenCode plugin, CLI), общий report exit code,
секретные пути и обязательный контекст. Регрессии исполняют настоящий hook
и Graphify CLI в собственном Git fixture, без test-only production seam.
Codemap-модель не менялась: новых модулей и межмодульных связей нет.
Выполнено самостоятельное ревью; независимое agent review не проводилось
из-за проектного ограничения делегирования.

Принятое решение: не исправлять несвязанные baseline-тесты и не менять
системные symlink/encoding настройки ради зелёного suite. Цена ограничения —
общая Windows-квалификация Graphify остаётся частичной, хотя исполнитель
разблокирован. Mac PASS не переносится на Windows и обратно.

Перед публикацией принят новый Mac c23ba85 (source-aware manifest v2).
Единственный конфликт rebase — две новые верхние записи PROJECT_STATUS;
сохранены обе секции целиком. Код Mac и scope его следующего этапа не менялись.
