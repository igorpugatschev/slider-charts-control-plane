# Async subprocess: исследование пилота21.10.2026

База FW85fe974, CP759526c; fetch без новых commits. Health OK, FW4379chunks,
493graphfiles/1157edges, watcher active, indexed SHA UNKNOWN. Search нашёл
fast-runner и Mac JSON helper. Graph/impact fast-runner: CLI и unit consumers.
CLI percent-grid не имеет graph edges; exact source подтверждает spawnSync
локального Playwright CLI без внутренних imports. Новый helper не заменяет
специализированный Mac JSON transport или Windows host lifecycle.

Контракт пилота: executable+args без shell; immutable env; bounded captured
stdout/stderr и текущий output callback; close barrier; spawn error отдельно
от nonzero exit; optional timeout/AbortSignal только для непосредственно
созданного child, без обещания process-tree cleanup. CLI Office/R7 не получают
автоматическое убийство descendants. GUI/установка остаются на паузе.

Состояния: до старта → running → output → close; abort до старта не создаёт PID;
timeout/cancel/observer error не могут дать PASS. Лимиты0/invalid отвергаются,
output0 и bounded/truncated проверяются; событие ошибки spawn не даёт
unhandled rejection. После завершения listeners/timers удаляются.

Независимый oracle: node child с literal stdout/stderr/exit и marker файлом;
медленный child не закрывается до получения первого output; heartbeat показывает
живой event loop. Fast orchestration тестируется барьерами: быстрый group-end
наблюдается до разрешения медленной группы. Fake Playwright CLI фиксирует args/env
и код завершения без открытия native host. Потеря отчёта/ошибка progress stream
не принимаются за PASS. Проверять конкурентные UUID outputs и завершение siblings.

Первые5wrappers: percent-grid, percent-axis-visibility, percent-legend,
percent-legend-item, percent-data-table. Их функциональные GUI проверки NOT_RUN;
проверяется лишь CLI forwarding через безопасный temporary stub.

## Фактическая реализация и проверки

runSubprocess добавлен в существующий src/config, новый primary module не нужен.
Fast-runner использует его без автоматической отмены Playwright descendants;
сохраняет bounded output1MiB/group, текущие output events и group-end независимо
от результата siblings. Callback/append errors дают общий exit1. Progress
сохраняется в per-run NDJSON; structured test-end пока нет, видны строки
Playwright line reporter. Итоговый JSON остаётся после всех групп.

Mac21.10: typecheck и scoped ESLint PASS;23focused tests×3=69PASS6.1s;
итоговый полный unit949/949PASS11.5s. Tests используют node children и stub CLI,
без браузера/Office/Р7. Проверены literal args/env, nonzero, missing executable,
stdout/stderr drain, UTF8, bounded capture, pre-abort, direct PID cleanup,
SIGTERM→SIGKILL, ранний вывод, независимые группы и ошибка progress записи.
Initial unit failures относились к test oracle realpath alias и гонке fixture
rm→mkdir; исправлены canonical paths и явным барьером до fault injection.
Логи: FW artifacts/async-pilot-review/unit.log и repeat.log, ignored.

Windows native и пять реальных GUI wrappers NOT_RUN; Mac release verdict прежний.
Нет benchmark утверждения об ускорении полного регресса. Реальный editor
headless pipeline и process-tree timeout остаются следующими отдельными задачами.
