# Windows opt-in для активного telemetry caller

Статус 09.11.2026: **SUPERSEDED** — политика изменена решением пользователя.

Прежний контракт («на Windows без process-scoped
`SLIDER_DIAGRAM_WINDOWS_TELEMETRY_OPT_IN` observer не вызывается даже при
`enabled:true`») отменён: пользователь прямо разрешил сбор, и `enabled:true`
признан достаточной записью согласия. Offline-модуль и кандидат удалены.

Действующая политика и её проверка:
[telemetry-consent-policy.mjs](../../../scripts/opencode/telemetry-consent-policy.mjs)
и `scripts/tests/opencode/telemetry-consent-policy.test.mjs`.

Неизменная часть исходного замысла: загружаемый код не меняет согласие сам —
ни включает сбор при загрузке, ни выключает его молча. Согласие ставится только
человеком через `node scripts/agent-telemetry/cli.mjs enable`; `disable`
устойчив; отсутствующий config означает «выключено».

## Историческая часть (до 09.11.2026)

Дизайн подтверждён пользователем 06.11.2026. Разрешена подготовка
offline-кандидата и инертных тестов; live-применение и включение не разрешались.

## Цель и границы

Пользователь разрешил подготовить защиту Windows от автоматического сбора при
старом `enabled:true`. Нельзя запускать memory/telemetry, читать локальные
stores/config или менять поведение Mac. QA/path gates сохраняются.

## Варианты

1. Ещё один persisted approval — отклонён: повторяет риск старого согласия.
2. Полностью отключённый Windows caller — безопасен, но требует новой правки
   для будущего разрешённого запуска.
3. Process-scoped opt-in плюс прежний persisted enabled — выбран как предложение
   в рамках согласованного пользователем подхода Windows opt-in.

## Предлагаемый контракт

На Windows observer создаётся и вызывается только при точном значении
`SLIDER_DIAGRAM_WINDOWS_TELEMETRY_OPT_IN=approved-v1`, заданном пользователем
для отдельно согласованного запуска процесса. Агент переменную не устанавливает
и не переносит в global env, profiles или конфиги. Старого `enabled:true`
недостаточно. Решение фиксируется для жизни caller; изменение env/hot reload
не объявляется новым согласием. Неизвестное наследование разрешающего flag —
ограничение rollout, не доказательство свежего approval.

Без opt-in не вызываются даже factory и injected observer, before/after/close:
нет чтения telemetry config, очереди, sqlite/store/network/flush. На Mac и
остальных не-Windows платформах сохраняется существующее поведение. Guard
защищает активный OpenCode caller, не произвольный прямой запуск telemetry CLI.

## Проверка и применение

Сначала только offline candidate и инертные tests: missing/invalid flag,
старый enabled, injected observer, dispose/error/cancel, изменение env,
положительная маршрутизация через double, неизменные Mac и QA-denial controls.
Реальные observer/SQLite/storage не импортируются и не запускаются.

Source guard, загрузка OFF и включение ON — разные решения. Внедрение не должно
временно загружать remote unguarded plugin при rebase. Перед изменением live
entry требуется проверенный операторский барьер/cold Git-only окно; сервисы
и клиенты агент сам не останавливает. Барьер сохраняется до проверки final
guard и отсутствия opt-in в окружении нового запуска. При UNKNOWN —
`ROLLOUT_BLOCKED`. Код Mac и записи обоих писателей сохраняются.

Подробное source-обоснование: ignored
`.reports/environment-unification-orchestration/windows-opt-in-design.md`.
