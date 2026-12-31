# Platform parity — этап 2 «contracts»: авторитетный checkpoint (30.10.2026)

> **Авторитетный документ этапа 2 «contracts».** Предыдущие документы этапа
> (contracts-checkpoint-2026-10-30.md и …-2026-10-30b.md) помечены superseded.
>
> **Приёмка:** ACCEPTED_WITH_DOC_CLEANUP, 30.10.2026 —
> `.reports/platform-parity-20261029/supervisor/verdict-7-stage2-accepted-2026-10-30.json`.
>
> **Коммиты этапа 2 (в origin/main):** FW `220ac04` (исправления D6/D7/D8), `cb507b6` (пересборка
> манифеста), `8e77fcb` (статус); CP `a4f587a` (checkpoint), `556bfe3` (статус).
> Принятые значения манифеста: revision `platform-parity-v2-68583212b82f`, SHA256
> `E134EC2B1D86A339E377B4930D39E1B6E6C117DF0249B5B00FE72C83A3C8DFD7`, 518 вариантов, 256 осей, 0 gaps.
>
> **N9 закрыт:** один авторитетный документ этапа 2; промежуточные документы помечены superseded.


Статус: **готов к подтверждению контролёра**. Commit/push **не выполняются** до подтверждения.
Публикация в Bitrix — только после отдельного одобрения пользователя.

**Важно о состоянии проверки.** Правки D6/D7/D8 находятся в **рабочем дереве** `charts-autotests`
(коммит запрещён до подтверждения), поэтому проверка закоммиченного состояния `d877c1a`
показывает прежний код. Ниже указаны точные места правок и команды, проверяемые в рабочем дереве.

Исполнитель: OpenCode (`ses_e8326c9b3ffe1v0213U9UWWnl5`). FW `charts-autotests` @ `d877c1a`,
CP `slider-charts-control-plane` @ `af2e0e0`; оба = `origin/main`, behind 0. Новых коммитов в
`origin/main` не было. `product-tests/**` и `tests/r7-desktop/**` не изменялись.

Предыдущая приёмка этапа 2 «contracts»: CHANGES_REQUIRED_NOT_ACCEPTED
(`.reports/platform-parity-20261029/supervisor/verdict-5-stage2-2026-10-30.json`).

## 1. D6 — группы baseline и reference читались как MISSING

**Причина.** `digestGroup(root, role, files)` склеивает путь с `root` через `path.join` и в строку
дайджеста кладёт переданный путь. Точки вызова передавали **абсолютные** пути
(`baselinePath`, `variantReferencePath`), поэтому `readFile` не находил файл, а в дайджест попадало
`<абсолютный путь>:MISSING`. Следствия: правка baseline/эталона не меняла свежесть (N7 фактически не
выполнен), а `contentDigest` зависел от абсолютного пути checkout — Mac-писатель, CI и второй ПК
получали ложный DRIFT.

**Исправление.**

* `src/config/parity-digest.ts`: `digestGroup` читает абсолютные пути как есть (`path.isAbsolute`),
  относительные — от `root`, а в строке дайджеста всегда пишет путь **относительно корня
  checkout**. Дайджест стал переносимым между checkout.
* `scripts/audit-platform-parity.ts`: точки вызова передают относительные пути
  (`configs/platform-parity-baseline.json`, `configs/platform-parity-variant-reference-2026-10-30.json`).

**Факт после пересборки:** группа `baseline` = `f6646c44a85382ba…` (было `9eaf94bfcc96…` — дайджест
отсутствующего файла), группа `reference` = `9c62117815764ae0…` (было `082e3905fc20…`).

## 2. D7 — устаревание receipt снова было привязано к коммиту сборки

**Причина.** `parseParityReceipt` уже не сверял `frameworkSha`, но `evaluateScenarios` сравнивал
`receipt.frameworkSha` с `manifest.frameworkSha` и отбрасывал все ячейки как `STALE_RECEIPT`. В аудите
`validated`-манифест получает `frameworkSha` текущего HEAD, поэтому receipt из закоммиченного манифеста
устаревал после любого коммита: терялись SKIP/PASS-ячейки, полнота становилась недостижимой.

**Исправление.** Устаревание определяется **только** `manifestRevision` (производной от дайджеста
содержимого). `frameworkSha` — базовый коммит исходников на момент сборки, информационное поле.

## 3. D8 — заявленный зелёный полный unit не воспроизводился

**Причина.** Контроль направления (b) писал probe-файл внутрь группы `shared`, а контроль
направления (a) параллельно ожидал FRESH; при дефолтной параллельности они мешали друг другу.
Дополнительно тест миграции раскладки временно подменяет каталог `framework-tests`, что тоже меняло
дайджест.

**Исправление.** Проверка свежести выполняется на **изолированной копии входов** (каталоги
`configs, scripts, src, tests, shared-tests, fixtures, test-data, framework-tests, product-tests`,
`package.json`, `tsconfig.json`; `node_modules` — ссылкой). Реальное дерево не мутируется, поэтому
параллельные тесты не влияют на проверку.

## 4. Три регрессии

### 4.0 Где находятся правки (рабочее дерево, без коммита)

| Дефект | Файл:строка | Было | Стало |
| --- | --- | --- | --- |
| D6 | `src/config/parity-digest.ts:40,42` | `path.join(root, file)` + абсолютный путь в строке дайджеста | `path.isAbsolute(file) ? file : path.join(root, file)`; в строке дайджеста — путь относительно корня |
| D6 | `scripts/audit-platform-parity.ts:31,33,101,102` | `digestGroup(root, 'baseline', [baselinePath])` (абсолютный путь) | `digestGroup(root, 'baseline', [baselineRelativePath])`, то же для `reference` |
| D7 | `src/config/platform-parity.ts:1639` | `receipt.manifestRevision !== manifest.revision \|\| receipt.frameworkSha !== manifest.frameworkSha` | `receipt.manifestRevision !== manifest.revision` |
| D8 | `tests/unit/async-platform-parity-freshness.spec.ts:44,65,72` | probe-файл в `tests/fixtures` реального дерева | изолированная копия входов (`withIsolatedInputs`), реальное дерево не мутируется |

### 4.0.1 Итог по дефектам (проверено в рабочем дереве)

| Дефект | Результат | Доказательство |
| --- | --- | --- |
| **D6** | **content-bound**: группа `baseline` = `f6646c44a853…` = digest(`configs/platform-parity-baseline.json:<sha256 содержимого>`), группа `reference` = `9c6211781576…` = то же; в строке дайджеста путь относительный → зависимости от корня checkout нет | контроль `DIGEST_PORTABLE` в `audit-platform-parity-negative.ts` (11/11) + `async-platform-parity-digest.spec.ts` (4/4) |
| **D7** | **SKIP 1 / STALE 0** для валидного receipt при сдвинутом `frameworkSha`; **STALE 1** для receipt со старой ревизией | контроль `STALE_BY_REVISION_ONLY` в `audit-platform-parity-negative.ts` + `async-platform-parity-digest.spec.ts` |
| **D8** | **зелёный дефолтный unit**: `npm run test:unit` без `--workers=1` — 1741 passed / 5 skipped, exit 0 (до изоляции тот же прогон был красным) | `async-platform-parity-freshness.spec.ts` — проверка на изолированной копии входов, реальное дерево не мутируется |

### 4.1 Регрессии в контроллере negative controls

`scripts/audit-platform-parity-negative.ts` дополнен двумя контролями (итого **11/11**, exit 0):

| Контроль | Что проверяет | Результат |
| --- | --- | --- |
| `DIGEST_PORTABLE` | дайджест `baseline` в двух разных checkout совпадает (`f6646c44a853…`) **и** равен дайджесту фактического содержимого файла; в дайджесте нет `MISSING` | PASS |
| `STALE_BY_REVISION_ONLY` | валидный receipt при сдвинутом `frameworkSha` → **SKIP 1 / STALE 0**; receipt со старой ревизией → **STALE 1 / SKIP 0** | PASS |

`tests/unit/async-platform-parity-digest.spec.ts` (новый) и
`tests/unit/async-platform-parity-freshness.spec.ts`:

| Регрессия | Что проверяет | Результат |
| --- | --- | --- |
| **D6 (переносимость digest)** | дайджест `baseline` и `reference` в исходном checkout и в его копии совпадает; группа равна дайджесту фактического содержимого | PASS |
| **D6 (фактическое содержимое)** | sha групп в манифесте равны дайджесту фактического содержимого файлов | PASS |
| **D6 (правка меняет свежесть)** | правка `baseline` → `changedGroups=['baseline']`; правка `reference` → `['reference']` | PASS |
| **D7 (устаревание по ревизии)** | receipt со сдвинутым `frameworkSha` оценивается: `STALE_RECEIPT` 0, `SKIP` 1 с указанием сценария; receipt с чужой ревизией → `STALE_RECEIPT` 1, `SKIP` 0, `parseParityReceipt` → `PARITY_RECEIPT_STALE` | PASS |
| **D8 (изоляция и зелёный дефолтный unit)** | оба направления свежести на изолированной копии: FRESH/exit 0 → probe → DRIFT с `changedGroups=['shared']` → FRESH; ревизия копии совпадает с ревизией исходного checkout | PASS |

Сквозной контроль: `scripts/audit-platform-parity-negative.ts` — **11/11 passed, exit 0** (восемь
negative controls этапа + регрессии D5, D6, D7); при ослаблении контроля скрипт даёт `FAIL` и exit 1.

## 5. Состояние манифеста

| Показатель | Значение |
| --- | --- |
| revision | `platform-parity-v2-68583212b82f` |
| SHA256 манифеста | `E134EC2B1D86A339E377B4930D39E1B6E6C117DF0249B5B00FE72C83A3C8DFD7` |
| product cases (baseline ID) | 340 / 340; missing 0, duplicated 0 |
| CLI entrypoints | 81 (0 hash drift) |
| вариантов / **осей** / ячеек | 518 / **256** / 7252 |
| gaps | 0 |
| группы входов | baseline 1 (`f6646c44…`), **reference 1 (`9c621178…`)**, spec 266, cli 81, cli-deps 47, oracle 1, shared 290, builder 2 |

**N8 исправлен:** в checkpoint этапа 2 указано 257 осей, в манифесте 256 — расхождение устранено,
в этом документе и в статусах указано 256.

## 6. Проверки

```powershell
cd C:\work\slider\charts-autotests
npm run typecheck                                                        # exit 0, чисто
npm run lint                                                             # exit 0, чисто
npm run qa:quality:changed                                               # гейт пройден: crapper 0 функций > 15, CRAP > 10 — 0, dryer 0
node node_modules/tsx/dist/cli.mjs scripts/audit-platform-parity-negative.ts   # 11/11 passed, exit 0
node node_modules/tsx/dist/cli.mjs scripts/audit-platform-parity.ts --check          # FRESH, exit 0
node node_modules/tsx/dist/cli.mjs scripts/audit-platform-parity.ts --completeness   # INCOMPLETE, exit 2
node node_modules/tsx/dist/cli.mjs scripts/audit-platform-parity.ts --verify         # FRESH, 0 gaps, exit 2
node node_modules/@playwright/test/cli.js test tests/unit/async-platform-parity-digest.spec.ts tests/unit/async-platform-parity-freshness.spec.ts --project=unit --reporter=line
npm run test:unit        # дефолтная параллельность, БЕЗ --workers=1
```

Фактические результаты: `async-platform-parity-digest.spec.ts` — **4/4 PASS**;
`async-platform-parity-freshness.spec.ts` — **5/5 PASS**; `async-platform-parity.spec.ts` — **60/60
PASS**; `async-portable-cli.spec.ts` — **265/265 PASS**; паритетные спеки вместе — **69/69 PASS**;
**`npm run test:unit` без `--workers=1` — 1741 passed / 5 skipped, exit 0** (дефолтный параллельный прогон
зелёный — D8 закрыт; до изоляции тот же прогон был красным);
typecheck, lint и `qa:quality:changed` — **чисто/пройден**.

## 7. Что остаётся открытым

* **R3 сохраняется.** Применимость по 14 профилям — `UNKNOWN`; product oracle сценария —
  `ORACLE_REVIEW_REQUIRED`; миграция — `NOT_STARTED`; completeness INCOMPLETE; PORTABILITY_READY
  недостижим и не заявлен.
* Фактических прогонов этапа ещё нет: receipt-часть полноты подтверждена negative controls на
  фиктивных receipts и мутациях копии манифеста; реальные receipts принимаются аудитом через
  `--receipts <file>` и дают те же причины по сценариям.
* Commit/push этих правок — **после подтверждения контролёра**; до этого правки лежат в рабочем
  дереве `charts-autotests`, и проверка закоммиченного состояния их не увидит.
