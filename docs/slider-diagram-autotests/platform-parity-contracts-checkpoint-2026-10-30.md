> **SUPERSEDED.** Этот документ заменён авторитетным checkpoint этапа 2:
> [platform-parity-contracts-fix-checkpoint-2026-10-30.md](platform-parity-contracts-fix-checkpoint-2026-10-30.md).
> Причина: документ описывал промежуточное состояние (до исправлений D6/D7/D8 и приёмки).

# Platform parity — этап 2 «contracts»: negative controls полноты (30.10.2026)

Статус: **готов к независимой приёмке**. Этап contracts по
[platform-parity-plan.md §6](platform-parity-plan.md) — техническая часть; предыдущие
checkpoint-2 и приёмка к ним сохранены (verdict-2 — ACCEPTED_WITH_DOC_CONDITIONS).
Commit/push выполняются после проверок; публикация в Bitrix — **только после отдельного
одобрения пользователя**.

Исполнитель: OpenCode (`ses_e8326c9b3ffe1v0213U9UWWnl5`). FW `charts-autotests` @ `4411748`,
CP `slider-charts-control-plane` @ `90a4ad7` (состояние на момент начала блока; новых коммитов
в `origin/main` не было). `product-tests/**` и `tests/r7-desktop/**` не изменялись.

## 1. Что требовал этап

§6 плана, этап 2 «contracts»: «Negative controls: потерянный ID, variant, N/A без evidence,
skip, неверный payload, stale receipt и cleanup FAIL **блокируют полноту**».

До этого блока полнота выражалась пятью глобальными причинами (`OPEN_AXES_DECLARED`,
`APPLICABILITY_PENDING`, `ORACLE_PENDING`, `VARIANT_ORACLE_PENDING`, `MIGRATION_PENDING`) без
указания сценария; счётчик «0 gaps» не доказывал, что ни один сценарий не выпал.

## 2. Что сделано

### 2.1 Per-scenario слой оценки

`src/config/platform-parity.ts`:

* `evaluateScenarios(manifest, receipts)` → `ScenarioEvaluation` со сценарием, ожидаемыми,
  выполненными и прошедшими ячейками и списком **конкретных** причин (`ScenarioIssue`:
  код, `scenarioId`, `variantId`, `profileId`, описание).
* `reconcileBaselineIds(manifest, baselineIds)` → потерянные и продублированные идентификаторы
  baseline (счётчик gaps не заменяет сверку идентификаторов).
* Сообщения разбора манифеста и receipt называют сценарий:
  `PARITY_NA_UNEVIDENCED:<scenarioId>`, `PARITY_PAYLOAD_TARGET_MISMATCH:<scenarioId>`.

`scripts/audit-platform-parity.ts`:

* полнота теперь структурная: `{code, count, scenarios[], detail}` — затронутые сценарии названы
  (первые 12 плюс полный список в артефакте), а не только код;
* `--receipts <file>` — приём receipts фактических прогонов: оценка полноты по сценариям;
  отклонённый receipt даёт причину с указанием сценария, а не падение без контекста;
* артефакт `.reports/platform-parity-scenarios.json` — поштучные вердикты всех сценариев.

### 2.2 Семь negative controls

`tests/unit/async-platform-parity.spec.ts` — по контролю на каждый негативный сценарий; каждый
строится из **валидного** manifest v2 и проверяет код причины **и** идентификатор сценария:

| # | Негативный сценарий | Механизм | Что утверждается |
| --- | --- | --- | --- |
| 1 | потерянный baseline ID | `reconcileBaselineIds` | `missing = ['stable-2']`, без дублей; идентификатор назван |
| 2 | потерянный/неучтённый вариант | `evaluateScenarios` | `VARIANT_LOST`, `scenarioId='r7-desktop:stable-1'`, `variantId='SLIDER_R7_ROLE=FREE'`, `profileId` назван |
| 3 | NOT_APPLICABLE без source/contract evidence | разбор манифеста | отказ `PARITY_NA_UNEVIDENCED` **с** `r7-desktop:stable-1` в сообщении |
| 4 | skip/xfail в прогоне | `evaluateScenarios` | `SKIP`, сценарий и вариант названы, статус INCOMPLETE |
| 5 | неверный payload | разбор receipt | отказ `PARITY_PAYLOAD_TARGET_MISMATCH` **с** сценарием |
| 5b | неподтверждённый payload | `evaluateScenarios` | `PAYLOAD_UNBOUND`, сценарий назван |
| 6 | stale receipt | `evaluateScenarios` + разбор receipt | `STALE_RECEIPT`, сценарий назван, статус INCOMPLETE |
| 7 | cleanup FAIL | `evaluateScenarios` | `CLEANUP_FAILED`, сценарий и вариант названы |
| 8 | D5: ложный DRIFT / вечно устаревший receipt | `manifestContentKey`, `parseParityReceipt`, `changedContentGroups` | см. §2.3 |

Положительный контроль: полный receipt по готовому сценарию (14 применимых профилей) даёт
`COMPLETE`, `issues = []`, `expected = passed = 14`.

### 2.3 D5 — контроль свежести и устаревания receipt

Приёмка выявила: коммит манифеста меняет HEAD, а `frameworkSha` — базовый коммит исходников
на момент сборки; сравнение всего JSON давало ложный DRIFT при неизменённом содержимом, а
receipt, привязанный к `frameworkSha`, считался устаревшим всегда.

Исправлено:

* проверка равенства свежести сравнивает **содержимое** манифеста (`manifestContentKey`):
  `frameworkSha` исключён и выводится отдельным информационным полем с документированным
  смыслом «базовый коммит исходников на момент сборки», а не «коммит, содержащий манифест»;
* устаревание receipt определяется **ревизией** манифеста (производной от дайджеста содержимого);
  `frameworkSha` в receipt сохранён как информационное поле;
* `changedContentGroups(previous, next)` возвращает имена изменившихся групп входов — это и есть
  содержательная часть проверки;
* эталон `configs/platform-parity-variant-reference-2026-10-30.json` **включён в contentInputs**
  (группа `reference`): правка эталона теперь меняет свежесть манифеста, от которого зависят
  причины сверки;
* `frameworkSha` выводится отдельным информационным полем отчёта (`frameworkShaBase`,
  `frameworkShaNote`) с документированным смыслом «базовый коммит исходников на момент сборки».

Восьмой negative control (D5) и регрессионные контроли обоих направлений —
`tests/unit/async-platform-parity-freshness.spec.ts` (5 контролей):

| Контроль | Ожидание |
| --- | --- |
| направление (a): на чистом дереве `--check` | `FRESH`, `changedGroups = []`, exit 0 |
| направление (b): изменение входного файла (`tests/fixtures/…`) | `DRIFT`, `changedGroups` содержит `shared`, exit 1; после удаления — снова `FRESH` |
| receipt с чужим `frameworkSha` и той же ревизией | принимается (устаревание определяется ревизией) |
| receipt с чужой ревизией | `PARITY_RECEIPT_STALE` |
| смена `frameworkSha` манифеста | ключ содержимого не меняется, `changedContentGroups = []` |
| изменение группы `spec` | `changedContentGroups = ['spec']` |

### 2.4 Сквозная проверка на реальном манифесте

`audit-platform-parity.ts --check --receipts <file>` на собранном манифесте (340 сценариев,
81 CLI, 518 вариантов):

```
scenarioIssues: {"status":"INCOMPLETE","byCode":{"SKIP":1,"ORACLE_NOT_CONFIRMED":340,
  "MIGRATION_INCOMPLETE":340,"APPLICABILITY_UNRESOLVED":340,"STALE_RECEIPT":1},"total":1022}
SKIP      → scenarioId r7-desktop:01f70b36…, variantId SLIDER_CLOSE_CHART_TYPE=bar,
            profileId linux-debian12-r7-presentations
STALE     → scenarioId r7-desktop:01f70b36…, «receipt отклонён: PARITY_RECEIPT_STALE»
```

То есть приём receipts прогонов даёт не «0 gaps», а перечень причин с указанием сценария,
варианта и профиля; полнота остаётся INCOMPLETE до устранения каждой причины.

## 3. Состояние манифеста

`--check` FRESH, exit 0; `--completeness` INCOMPLETE, exit 2; `--verify` FRESH, 0 gaps, exit 2.

| Показатель | Значение |
| --- | --- |
| revision | `platform-parity-v2-8cf59c26417a` |
| product cases (baseline ID) | 340 / 340; сверка идентификаторов: missing 0, duplicated 0 |
| CLI entrypoints | 81 (0 hash drift) |
| вариантов / осей / ячеек | 518 / 257 / 7252 |
| gaps | 0 |
| полнота по сценариям | 1022 причины: 340 `ORACLE_NOT_CONFIRMED`, 340 `MIGRATION_INCOMPLETE`, 340 `APPLICABILITY_UNRESOLVED` (receipts не подставлены) |

Полнота по сценариям (структурная): `APPLICABILITY_PENDING` 340, `ORACLE_PENDING` 340,
`VARIANT_ORACLE_PENDING` 308, `MIGRATION_PENDING` 340, `OPEN_AXES_DECLARED` 2 —
по каждой причине перечислены затронутые сценарии.

## 4. Проверки

```powershell
cd C:\work\slider\charts-autotests
npm run typecheck                                                      # exit 0, чисто
npm run lint                                                           # exit 0, чисто
npm run qa:quality:changed                                             # гейт пройден: crapper 0 функций > 15, CRAP > 10 — 0, dryer 0
node node_modules/tsx/dist/cli.mjs scripts/audit-platform-parity.ts --check          # FRESH, exit 0
node node_modules/tsx/dist/cli.mjs scripts/audit-platform-parity.ts --completeness   # INCOMPLETE, exit 2
node node_modules/tsx/dist/cli.mjs scripts/audit-platform-parity.ts --verify         # FRESH, 0 gaps, exit 2
node node_modules/@playwright/test/cli.js test tests/unit/async-platform-parity.spec.ts tests/unit/async-platform-parity-freshness.spec.ts --project=unit --workers=1 --reporter=line
npm run test:unit
```

Фактические результаты: `async-platform-parity.spec.ts` — **60/60 PASS** (52 прежних + 7 negative
controls + 1 positive control); `async-platform-parity-freshness.spec.ts` — **5/5 PASS** (D5 и оба
направления свежести); `async-portable-cli.spec.ts` — **265/265 PASS**; полный
`npm run test:unit` — **1737 passed, 5 skipped**, exit 0; typecheck, lint и
`qa:quality:changed` — **чисто/пройден**.

## 5. Что этап не закрывает

* **R3 сохраняется.** Применимость по 14 профилям — `UNKNOWN`; product oracle сценария —
  `ORACLE_REVIEW_REQUIRED`; миграция — `NOT_STARTED`; completeness INCOMPLETE.
  PORTABILITY_READY на этом этапе недостижим и не заявлен.
* Оценка receipt-части полноты (VARIANT_LOST, SKIP, CLEANUP_FAILED, PAYLOAD_UNBOUND,
  STALE_RECEIPT) работает на реальных receipts прогонов, но фактических прогонов этапа ещё нет:
  сейчас эти причины проверены negative controls и демонстрационным receipts.
* Приёмка относится к контракту паритета и инвентарю вариантов, а не к завершению переноса
  Р7-проверок.

## 6. Артефакты

* `.reports/platform-parity-scenarios.json` — поштучные вердикты сценариев и причины.
* `.reports/platform-parity-reconciliation.json` — поштучная сверка 1065 → 518 с причинами.
* `.reports/platform-parity-variant-inventory.json` — поштучный инвентарь вариантов.
* `configs/platform-parity-variant-reference-2026-10-30.json` — эталон принятого состояния (tracked).
* Контролёрские receipts: `.reports/platform-parity-20261029/supervisor/`.
