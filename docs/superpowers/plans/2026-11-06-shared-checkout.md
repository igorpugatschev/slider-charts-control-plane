# Совместный checkout — план реализации

> Исполнение: назначенные пользователем существующие сессии; оркестратор
> ses_e50c44beeffe4IyFHNobHQw6W9 принимает каждый блок. Commit/push только после
> приёмки. Новые ветки/worktree/сессии и model overrides не создаются.

**Цель:** параллельные сессии одного checkout/main без lost update и repo-wide
блокировки на время задачи.

**Архитектура:** локальный task registry, per-file CAS и scoped leases;
защищённые проектные CLI/tools; отдельные guards Git и test provenance.

**Стек:** существующий Node.js, filesystem, node:test, project OpenCode V2 plugin.

**Спецификация:** [согласованный дизайн](../specs/2026-11-06-shared-checkout-design.md).

## Общие ограничения

- Основной план EU1–EU7 и ADR памяти не переписывать.
- Один общий checkout/main; только фикстуры тестов изолированы внутри ignored .reports.
- Не менять product/framework source, runtime, global configs/permissions/auth.
- EU1 владеет scripts/env; EU6 — Graphify lifecycle; shared checkout — своим новым модулем.
- Targeted suites можно выполнять с собственными output/fixtures. Общий suite
  координирует оркестратор, чтобы параллельные writers не испортили evidence.

## Особое внимание при ревью

1. Alias/symlink/case-sensitive путь не должен обойти scope или secret guard.
2. Два CAS writers и crash owner проверяются child processes, не mock boolean.
3. Неполные/непроверенные владельцы не разрешают автоматическую кражу lease.
4. Git commit не подхватывает concurrent bytes после проверки expected revision.
5. Изменившиеся входы теста и uncontrolled shell не получают ложную гарантию.

## SC1. Ядро реестра и CAS (исполнитель ses_e50acf1ddffejn1Sscr6v3dDEH)

Файлы: новые `scripts/shared-checkout/`, `scripts/tests/shared-checkout/`,
`docs/shared-checkout.md`. Точки входа: `scripts/shared-checkout/cli.mjs` и
`scripts/shared-checkout/workspace.mjs`; публичный модуль используется CLI и
будущим plugin, не создаётся исключительно ради тестов.

Интерфейс: workspace определяется root/sessionID/taskID. CLI `status`, `register`,
`read`, `write`, `delete` выводит versioned JSON. Read возвращает revision bytes;
write/delete требуют expected revision (новый файл ABSENT). Формы аргументов,
коды выхода и typed statuses фиксируются в руководстве и отчёте до интеграции SC2.

- [x] RED: CLI/race regressions для разных файлов, третьего reader до commit,
  stale writer, error/crash/recovery, scope/secret/alias и malformed input.
- [x] Проверить RED на отсутствующем поведении, без production test-only seam.
- [x] Реализовать registry и per-file CAS без общего task lock.
- [x] Owner suite: `node --test scripts/tests/shared-checkout/*.test.mjs` → 0 FAIL.
- [x] Оркестратор перечитывает diff, повторяет race-tests и реальный CLI smoke;
  проверяет отсутствие правок EU1/EU6/global. После ACCEPTED публикует SC1.

## SC2. Git и provenance (та же сессия после SC1)

Файлы: новые модули/тесты внутри `scripts/shared-checkout/` и
`scripts/tests/shared-checkout/`, руководство. Потребляет принятый registry/CAS.

- [x] RED: foreign staged, concurrent working-file change, HEAD change,
  два cooperative commit; вход теста меняется при exit 0.
- [x] Реализовать exact-path commit wrapper с Git lease и защитой выбранных bytes;
  не использовать add -A/reset/clean/autostash и не снимать чужой staged.
- [x] Реализовать test receipt с уникальным run-dir и проверкой input revisions.
- [x] Owner suite 0 FAIL; оркестратор повторяет commands в Git fixture и принимает.

Приёмка SC1/SC2 на Windows 06.11: SC1 опубликован `f8428f0`; SC2 независимо
проверен вместе с принятым EU6 в полном Node-прогоне: 286 PASS / 0 FAIL / 17 SKIP.
Mac не квалифицирован; coordinator crash/manual recovery, Git/filter ожидание
и границы explicit-input provenance отражены в руководстве и PROJECT_STATUS.

## SC3. OpenCode tools и осведомлённость (после SC1/SC2)

Файлы: `.opencode/plugins/charts-qa.js`, `scripts/opencode/plugin-compat.mjs`,
`scripts/tests/opencode/`, принятые shared-checkout модули и руководство.

- [ ] RED: future tool snapshot содержит guarded tools вместо file-mutators;
  path guards сохраняются; context digest сообщает актуальные owner/revisions.
- [ ] Подключить guarded tools/session context через фактический V2 API;
  существующий auth/model/provider и global permissions не менять.
- [ ] Сначала проверить plugin в fixture; не выключать tools пишущих EU1 сессий.
- [ ] После стабильной точки активировать project shared-mode и проверить
  в назначенных сессиях: два independent writes, третий read, stale conflict.
- [ ] 0 FAIL targeted/full Node; отсутствие новых tracked чужих правок;
  оркестратор оформляет scoped ACCEPTED. Mac qualification — отдельно.

## Зависимость EU6

EU6 устраняет зависающий refresh/owned process cleanup и долгий prompt admission.
SC1/SC2 не импортируют Graphify и не создают второй механизм recovery его locks.
После приёмки EU6 проверяются конкурентный refresh и admission третьей сессии.

## Журнал

Исполнитель пишет собственные отчёты в ignored orchestration-каталог.
Оркестратор ведёт состояния/вердикты в
`.reports/environment-unification-orchestration/progress.md`, не полагаясь
на один текстовый ответ. При трёх неуспешных итерациях — эскалация пользователю.
