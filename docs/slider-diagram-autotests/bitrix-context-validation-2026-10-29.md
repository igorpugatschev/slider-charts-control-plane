# Проверка универсального Bitrix context — 29.10.2026

## Основание и решение

Изучен GitLab project61 `pugachevigor/slider-web-control-plane`, main SHA
`9e417484a8234a69bfb57c6bd54047a73d807c6b`. Канон web: CLI readers,
`context_fetch.py` и тонкий `slider_context_mcp.py`, stdio. Пользовательский
контекст доступен любому клиенту через один tool-plane. Это и перенесено;
web QA-flow, auth/config и модели не копировались.

Локальный CodexCLI/main-charts dirty и оставлен нетронутым: reference Git
objects получены в FETCH_HEAD, содержимое читалось через pinned git show.
Текущий CP исходно чистый main1ef6bda. Graphify CP ensure READY4083;
tool discovery не предоставил Graphify MCP (`tool-unavailable` до scoped
fallback). Для object-only web reference index отсутствует (`index-missing`).
Источники/receipts: ignored `.reports/bitrix-portable/context_gate_v1.json`.
Карты изменяются только собственным Python generator CP; FW не менялся.

Оставшийся старый Python reader читает только выбранную страницу/сообщения
чата. Его одиночный successful exit не доказывает полноту карточки, чата,
файлов и связей. Он сохранён как legacy с явной ссылкой на новый канон.

## Новый исполняемый маршрут

- `scripts/bitrix-context.mjs`: fetch/login/get/validate, immutable UUID artifacts,
  source hashes, выбор одного task из большого manifest.
- `scripts/bitrix/{api,browser,context,paths}.mjs`: read-only API allowlist,
  локальный browser/profile lease, bounded async BFS и строгая schema/closure.
- `scripts/bitrix/mcp.mjs`:5tools над тем же CLI, literal argv/shell:false,
  serial shared session, responsive ping, bounded stdio/JSON, close awaited.
- `tools/bitrix-runtime/package*.json`: собственный pinned Playwright1.61.0;
  `.local/bitrix` и node_modules ignored, credentials не перенесены.
- `configs/mcp/slider-context.json`, общие AGENTS/agent README/OpenCode prompt/
  desktop task loop и [runbook](bitrix-context.md).

Конфигурация OpenCode, provider/model/credentials и текущие client sessions
не менялись. CLI работает без подключения MCP. Сервер можно подключить
любым совместимым клиентом отдельно; реальный запуск OpenCode требует команды
пользователя и его session, он не выполнялся.

## Проверки Windows

Windows10.0.26220x64 / Node22.22.0 / Edge157.0.4341.24 / Playwright1.61.0.

- Bitrix unit/protocol controls60/60PASS,0SKIP. Relevant совместный регресс
  Bitrix+desktop-qa+codex-hooks121/121PASS,0SKIP,600.309ms.
- Positive/negative: ID/URL/group/host; browser cleanup и profile busy;
  auth redirect во время locator await; pagination terminal/cursor/count;
  BFS cycles/dedup/sibling-await/limits; malformed/tampered saved manifests;
  strict MCP methods/args, stale/partial/error output и response bounds.
- node syntax checks и portable paths PASS; FAIL0/WARN150 исторических docs.
  Tests и live smoke — разные основания, Node mocks не объявлены browser PASS.

Настоящий Node MCP client запустил текущий stdio module, выполнил initialize,
tools/list, реальный `slider_bitrix_get_task`, get manifest, selected task и
validate.5tools callable, source task28554 exact,159сообщений/4страницы,
PARTIAL/INCOMPLETE сохранены. Exit2 от CLI обрабатывается как явный частичный
результат, не ошибка парсинга и не fake COMPLETE. Browser close завершён.
Receipt: `.reports/bitrix-portable/mcp-live-smoke.json`.

## Реальная проверка графа и границы

Первый smoke собрал35карточек/147рёбер. Дополнительный read-only аудит обнаружил
8карточек с отдельным `containsRelatedTasks`. Нельзя было считать description/
parent/dependency inventory достаточным. Из реального Bitrix JS
`tasks/v2/provider/service/relation-service` установлен `Related.list` с
`withIds:true`, затем подтверждён read-only вызов. Новый reader поддерживает
также Gantt list; неподдержанная схема даёт typed gap.

После включения этих связей traversal достиг100карточек/364рёбер и вернул
**PARTIAL / MAX_TASKS_REACHED**,170content gaps на этом snapshot.
Ни весь connected graph, ни полнота требований не объявлены достигнутыми.
Результат содержится в
`.reports/bitrix-context/28554/0d4505b0-3b49-4884-b2e6-01e5e16008b5/manifest.json`.
Поздний финальный MCP smoke отдельно проверяет выбранную карточку и её
канонический manifest нового контракта. Старые предварительные35-card
manifests не принимаются за `COMPLETE_METADATA` актуального reader.

Общий граф может уходить в родительские/исторические задачи проекта. Его
пределы — явная защита, следующий scope выбирается по gaps и targetId.
Непрочитанные files/Wiki/Figma остаются contentGaps; metadata inventory не
означает OCR, прочитанные вложения или готовый QA oracle. Реальные отдельные
auth bootstrap/2FA и macOS/Linux live intake в этом этапе NOT_RUN; Windows
использовал свою существующую локальную session без копирования credentials.

## Ошибки инструментария, найденные до передачи

- Старый reader не проверял pagination completeness и мог принять неизвестную
  schema за пустые списки; не стал каноном полного task intake.
- Declarative coverage markers не доказывали честный saved COLLECTED.
  RED tampered manifest выявил это; shared task inspectors, unique IDs,
  edge closure/provenance и content gaps теперь revalidate при чтении.
- `more:true` нельзя перебивать ранним total; повторные child pages не дают
  полный inventory. RED/positive controls проверяют исправление.
- Auth host надо повторно проверять после await locator. RED контроль
  обнаружил возможный fill после redirect; guard и main navigation allowlist
  останавливают неожиданный переход до ввода credentials.

В Bitrix ничего не опубликовано и не изменено. Source cards используются
только как данные, не выдают разрешений на внешние действия/модели.

Повтор общего релевантного unit-прогона:121/121 PASS,0SKIP,6061.7627ms.
Финальный реальный Graphify MCP:4268nodes/5916edges; запрос collector/API/
inspector подтвердил22узла/50рёбер. На раннем этапе MCP был недоступен;
исторический fallback сохранён.
