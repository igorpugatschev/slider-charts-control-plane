# План offline-защиты Windows telemetry caller

> **Статус 09.11.2026: SUPERSEDED.** Пользователь разрешил сбор телеметрии;
> `enabled:true` признан достаточным согласием. Offline-модуль и кандидат
> удалены, действующая политика — `scripts/opencode/telemetry-consent-policy.mjs`
> (загружаемый код не переключает согласие сам) и её тест
> `scripts/tests/opencode/telemetry-consent-policy.test.mjs`.
> Ниже сохранён исходный план как история решения.

> Для исполнителя: выполнять task-by-task через `executing-plans`; независимое
> review и публикация — у оркестратора, в существующих назначенных сессиях.

**Цель:** прежний `enabled:true` не активирует Windows observer без нового opt-in.
**Архитектура:** чистое решение доступа плюс offline candidate caller. Решение
фиксируется для жизни caller до factory/injected observer; live wiring не меняется.
**Стек:** существующие Node.js ES modules и `node:test`, без новых зависимостей.
**Дизайн:** `docs/superpowers/specs/2026-11-06-windows-telemetry-opt-in-design.md`.

## Общие ограничения

- Только offline: active `.opencode`, config/env/auth/model и процессы не менять.
- Не импортировать реальные observer/storage/SQLite/memory даже в tests.
- Exact opt-in: `SLIDER_DIAGRAM_WINDOWS_TELEMETRY_OPT_IN=approved-v1`;
  агент не устанавливает его в текущий процесс, дочерние процессы или конфиги.
- Mac и QA/path denial сохраняются; runtime и rollout — отдельные решения.
- Один checkout/main, без branch/worktree; артефакты только ignored `.reports`.

## Фокус review

- Default argument не вызывает factory раньше deny.
- Injected observer не обходит Windows deny.
- Dispose/error/cancel не вызывают collector при deny.
- Изменение env после OFF не активирует существующий caller.
- Mac и QA-denial controls проходят с теми же исходными ожиданиями.

## Задача 1: чистый guard и offline caller

Файлы: новый `scripts/opencode/windows-telemetry-opt-in.mjs`, новый
`scripts/opencode/candidates/charts-qa-windows-opt-in.mjs`, новый
`scripts/tests/opencode/windows-telemetry-opt-in.test.mjs`.

Интерфейс: `isTelemetryCallerAllowed(platform, env): boolean`; env передаётся
как объект данных, без чтения config. Candidate factory получает прежние
observer/factory и QA gates явно как dependencies; exact signature фиксируется
в отчёте до review. Конечный live entry не создаётся и не применяется.

- [x] Написать RED tests: win32 missing/invalid/old enabled/injection/dispose
  ⇒ factory/observer/config/store/network counters=0; точный flag+double даёт
  прежнюю маршрутизацию; darwin сохраняет factory и before/after/close.
- [x] Выполнить `node --test scripts/tests/opencode/windows-telemetry-opt-in.test.mjs`,
  убедиться в ожидаемой причине RED, не setup/dependency ошибке.
- [x] Реализовать минимальные guard/candidate, дополнить tests env-change,
  error/cancel/repeated dispose, path-gate denial и collector error isolation.
- [x] Повторить тот же тест ⇒ 0 FAIL; `node --check` новых modules,
  copy-only source-fixture без ignored prerequisites и проверка live hashes.
- [x] Независимый reviewer проверяет source/negative controls/Mac preservation.
  Оркестратор повторяет verification и коммитит только принятый scope.
- [x] Зафиксировать `ROLLOUT_BLOCKED` до отдельно подтверждённого безопасного
  окна применения; tests не превращать в telemetry/runtime PASS.

Самопроверка: все требования дизайна покрыты задачей1; изменение live plugin,
проверка локального enable и controlled OFF/ON-загрузка вне этого плана.

06.11: offline scope принят. Main22/22, reviewer22owner+7boundary,
четыре mutation controls отклонены. Mac data branch не является Mac runtime
PASS. Live rollout не начат; source-публикация не разрешает активацию.
