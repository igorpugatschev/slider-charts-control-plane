> **SUPERSEDED.** Этот документ заменён авторитетным checkpoint этапа 2:
> [platform-parity-contracts-fix-checkpoint-2026-10-30.md](platform-parity-contracts-fix-checkpoint-2026-10-30.md).
> Причина: документ описывал промежуточное состояние (до исправлений D6/D7/D8 и приёмки).

# Platform parity — этап 2 «contracts»: восемь negative controls полноты (30.10.2026)

Статус: **готов к независимой приёмке**. Этап contracts по
[platform-parity-plan.md §6](platform-parity-plan.md) в части negative controls; D5 (контроль
свежести) закрыт коммитом `0f20d8d`. Commit/push выполняются после проверок; публикация в Bitrix —
**только после отдельного одобрения пользователя**.

Исполнитель: OpenCode (`ses_e8326c9b3ffe1v0213U9UWWnl5`). FW `charts-autotests` @ `b403dd2`,
CP `slider-charts-control-plane` @ `532d8c6` (состояние на момент начала блока; новых коммитов в
`origin/main` не было). `product-tests/**` и `tests/r7-desktop/**` не изменялись.

## 1. Что требовал этап

§6 плана, этап 2 «contracts»: «Negative controls: потерянный ID, variant, N/A без evidence, skip,
неверный payload, stale receipt и cleanup FAIL **блокируют полноту**».

Требование приёмки: каждый контроль проверяется **негативным прогоном** — удалением или подменой
строки манифеста на копии, фиктивным receipt, фиктивным payload identity, подменой статуса
cleanup. Ослабление контроля, подмена вердикта на `EXPLAINED` или «0 gaps» при потерянном сценарии
считается дефектом приёмки.

## 2. Исполняемые negative controls

`scripts/audit-platform-parity-negative.ts` — контроллер восьми сценариев на **реальном** манифесте
(`configs/platform-parity-manifest.json`): каждый контроль мутирует копию манифеста или подсовывает
фиктивный receipt и обязан получить INCOMPLETE/FAIL **с указанием сценария**. Проверяется результат,
а не наличие текста: у каждого контроля явный флаг `ok`; при его сбросе скрипт завершается с
exit 1 и печатает `FAIL <код>`.

Запуск:

```powershell
cd C:\work\slider\charts-autotests
node node_modules/tsx/dist/cli.mjs scripts/audit-platform-parity-negative.ts
```

Фактический результат: **9/9 passed, exit 0** (восемь сценариев этапа + регрессия D5);
отчёт — `.reports/platform-parity-negative-controls.json`.

| # | Контроль | Мутация | Ожидаемый результат с указанием сценария | Факт |
| --- | --- | --- | --- | --- |
| 1 | потерянный baseline ID | сценарий удалён из копии манифеста | `BASELINE_ID_LOST`: назван legacyId `01f70b36…` | PASS |
| 2 | потерянный / неучтённый вариант | в копию добавлен вариант `CONTROL_UNACCOUNTED`, receipt его не закрывает | `VARIANT_LOST`: `scenarioId` + `variantId=CONTROL_UNACCOUNTED` + `profileId` | PASS |
| 3 | NOT_APPLICABLE без source/contract evidence | `applicability[profile] = {status:'NOT_APPLICABLE', reason:'хоста нет'}` (без evidence) | отказ `PARITY_NA_UNEVIDENCED:r7-desktop:01f70b36…` | PASS |
| 4 | skip/xfail в прогоне | фиктивный receipt со `status:'SKIP'` | `SKIP` + `scenarioId` + `variantId` + `profileId` | PASS |
| 5 | неверный payload identity | `payloadKind` подменён на payload другого профиля | отказ `PARITY_PAYLOAD_TARGET_MISMATCH:r7-desktop:01f70b36…` | PASS |
| 5b | неподтверждённый payload | `sourceRef:'PAYLOAD_UNBOUND'` | `PAYLOAD_UNBOUND` + `scenarioId` | PASS |
| 6 | stale receipt | фиктивный receipt с чужой `manifestRevision` | отказ `PARITY_RECEIPT_STALE` **и** `STALE_RECEIPT` + `scenarioId` | PASS |
| 7 | cleanup FAIL | фиктивный receipt с `cleanup.status:'FAIL'` | `CLEANUP_FAILED` **и** `CELL_FAILED` (исходная ошибка не заменяется) + `scenarioId` | PASS |
| 8 | свежесть: SHA сборки не влияет, содержимое влияет | `frameworkSha` подменён; затем `sha256` группы `spec` | `changedContentGroups` пуст при смене SHA, `['spec']` при смене содержимого | PASS |

Скрипт включён в состав unit-проекта: `tests/unit/async-platform-parity-freshness.spec.ts` —
контроль «исполняемые negative controls этапа contracts проходят на реальном манифесте» запускает
скрипт, требует exit 0, `failed = 0`, `passed = total = 9` и непустой `scenarioId` у каждого
контроля.

Доказательство чувствительности контроля: при ослаблении (подмене `payloadKind` на корректный) тот
же скрипт сообщил `FAIL PAYLOAD_MISMATCH` и завершился с **exit 1** — контроль действительно
проверяет результат, а не наличие текста.

## 3. Механизм, на который опираются контроли

`src/config/platform-parity.ts`:

* `evaluateScenarios(manifest, receipts)` — per-scenario вердикт: ожидаемые/выполненные/прошедшие
  ячейки и **конкретные** причины `ScenarioIssue` (`code`, `scenarioId`, `variantId`, `profileId`,
  описание). Наблюдённые ячейки разбираются отдельно от ожидаемых: skip, cleanup, payload и
  дубликат фиксируются независимо от применимости профиля, потерянная ячейка — только для
  применимых профилей.
* `reconcileBaselineIds(manifest, baselineIds)` — потерянные и продублированные идентификаторы
  baseline (счётчик gaps их не заменяет).
* `parseParityManifest` / `parseParityReceipt` — сообщения называют сценарий:
  `PARITY_NA_UNEVIDENCED:<scenarioId>`, `PARITY_PAYLOAD_TARGET_MISMATCH:<scenarioId>`.
* `changedContentGroups(previous, next)` — имена изменившихся групп входов.

`scripts/audit-platform-parity.ts`:

* полнота структурная: `{code, count, scenarios[], detail}` — затронутые сценарии названы;
* `--receipts <file>` — приём receipts прогонов; отклонённый receipt даёт причину с указанием
  сценария, а не падение без контекста;
* артефакты `.reports/platform-parity-scenarios.json` (поштучные вердикты) и
  `.reports/platform-parity-negative-controls.json` (результаты контролей).

## 4. Состояние манифеста

| Показатель | Значение |
| --- | --- |
| revision | `platform-parity-v2-db7a33122b99` |
| product cases (baseline ID) | 340 / 340; missing 0, duplicated 0 |
| CLI entrypoints | 81 (0 hash drift) |
| вариантов / осей / ячеек | 518 / 256 / 7252 |
| gaps | 0 |
| группы входов | baseline 1, **reference 1**, spec 266, cli 81, cli-deps 47, oracle 1, shared 290, builder 2 |
| полнота по сценариям (без receipts) | 1020 причин: 340 `ORACLE_NOT_CONFIRMED`, 340 `MIGRATION_INCOMPLETE`, 340 `APPLICABILITY_UNRESOLVED` |
| полнота (структурная) | `APPLICABILITY_PENDING` 340, `ORACLE_PENDING` 340, `VARIANT_ORACLE_PENDING` 308, `MIGRATION_PENDING` 340, `OPEN_AXES_DECLARED` 2 — по каждой причине перечислены затронутые сценарии |

**N7 закрыт**: эталон `configs/platform-parity-variant-reference-2026-10-30.json` включён в
contentInputs (группа `reference`), поэтому правка эталона меняет свежесть манифеста, от которого
зависят причины поштучной сверки. Коммит `0f20d8d`.

## 5. Проверки

```powershell
cd C:\work\slider\charts-autotests
npm run typecheck                                                       # exit 0, чисто
npm run lint                                                            # exit 0, чисто
npm run qa:quality:changed                                              # гейт пройден: crapper 0 функций > 15, CRAP > 10 — 0, dryer 0
node node_modules/tsx/dist/cli.mjs scripts/audit-platform-parity-negative.ts   # 9/9 passed, exit 0
node node_modules/tsx/dist/cli.mjs scripts/audit-platform-parity.ts --check          # FRESH, exit 0
node node_modules/tsx/dist/cli.mjs scripts/audit-platform-parity.ts --completeness   # INCOMPLETE, exit 2
node node_modules/tsx/dist/cli.mjs scripts/audit-platform-parity.ts --verify         # FRESH, 0 gaps, exit 2
node node_modules/@playwright/test/cli.js test tests/unit/async-platform-parity.spec.ts tests/unit/async-platform-parity-freshness.spec.ts --project=unit --workers=1 --reporter=line
npm run test:unit
```

**N8 (неблокирующее) исправлено:** в этом документе было указано 257 осей при фактических 256;
число приведено к фактическому, ревизия манифеста не меняется.

Фактические результаты: `async-platform-parity.spec.ts` — **60/60 PASS**;
`async-platform-parity-freshness.spec.ts` — **6/6 PASS** (оба направления свежести, D5 и исполняемые
negative controls); `async-portable-cli.spec.ts` — **265/265 PASS**; полный `npm run test:unit` —
**1738 passed, 5 skipped**, exit 0; typecheck, lint и `qa:quality:changed` — **чисто/пройден**.

## 6. Что этап не закрывает

* **R3 сохраняется.** Применимость по 14 профилям — `UNKNOWN`; product oracle сценария —
  `ORACLE_REVIEW_REQUIRED`; миграция — `NOT_STARTED`; completeness INCOMPLETE; PORTABILITY_READY
  недостижим и не заявлен.
* Фактических прогонов этапа ещё нет: receipt-часть полноты (VARIANT_LOST, SKIP, CLEANUP_FAILED,
  PAYLOAD_UNBOUND, STALE_RECEIPT) проверена восемью negative controls на фиктивных receipts и на
  копии реального манифеста; при появлении реальных receipts аудит примет их через
  `--receipts <file>` и выдаст те же причины по сценариям.
* Приёмка относится к контракту паритета и инвентарю вариантов, а не к завершению переноса
  Р7-проверок.

## 7. Артефакты

* `.reports/platform-parity-negative-controls.json` — результаты восьми negative controls.
* `.reports/platform-parity-scenarios.json` — поштучные вердикты сценариев и причины.
* `.reports/platform-parity-reconciliation.json` — поштучная сверка 1065 → 518 с причинами.
* `.reports/platform-parity-variant-inventory.json` — поштучный инвентарь вариантов.
* `configs/platform-parity-variant-reference-2026-10-30.json` — эталон принятого состояния (tracked).
* Контролёрские receipts: `.reports/platform-parity-20261029/supervisor/`.
