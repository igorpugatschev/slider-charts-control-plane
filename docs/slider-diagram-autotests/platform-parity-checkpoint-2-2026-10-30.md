# Platform parity — корректирующий checkpoint по замечаниям D1–D4, N1–N2 (30.10.2026)

Статус: **готов к повторной независимой приёмке**. Этап не принят, commit/push не выполняются.
Исполнитель: OpenCode (сессия `ses_e8326c9b3ffe1v0213U9UWWnl5`). FW `charts-autotests` @ `d45d89c7`,
CP `slider-charts-control-plane` @ `6d787b2`, оба синхронны с `origin/main` (behind=0).
Приёмка предыдущего checkpoint: CHANGES_REQUIRED_NOT_ACCEPTED
(`.reports/platform-parity-20261029/supervisor/verdict-2026-10-30.md`).
`product-tests/**` и `tests/r7-desktop/**` не изменялись.

## 1. Итог текущего состояния

`node node_modules/tsx/dist/cli.mjs scripts/audit-platform-parity.ts --verify` → FRESH, 0 gaps, exit 2 (INCOMPLETE).

| Показатель | Значение |
| --- | --- |
| revision | `platform-parity-v2-a0569fdd1029` |
| product cases (baseline ID) | 340 / 340, 0 missing, 0 duplicated |
| CLI entrypoints | 81 (0 hash drift) |
| вариантов сценариев | **518** (было 1065 в состоянии, принятом к проверке D1) |
| осей | 256 |
| потенциальных ячеек (вариант × профиль) | 7252 |
| invocation profiles | 106 |
| **gaps** | **0** |
| oracle | 90 контрактов, 96 подтверждённых вариантов, 0 uncovered / 0 absent / 0 mismatch |
| provenance контрактов | 66 `requirement`, 13 `implementation-coupled`, 2 точки входа без контракта (нативные) |
| reconciliation | previous 1065 → next 518: removed 547, added 0, kept 518 (невакуумный) |

Completeness: INCOMPLETE, exit 2 — причины `OPEN_AXES_DECLARED`, `APPLICABILITY_PENDING`,
`ORACLE_PENDING`, `VARIANT_ORACLE_PENDING`, `MIGRATION_PENDING` (следующие отдельные этапы).

## 2. D1 — знаменатель больше не считает произведение осей файла на каждый кейс

**Решение контролёра применено буквально:** кейс baseline — единица сценария; параметры, которыми
файл порождает кейсы (циклы по `TYPES`/`COUNTS`/`MODES`), — идентичность кейса, а не его варианты.
Варианты кейса — классы входа, с которыми тот же кейс может быть исполнен дополнительно:
default-инвокация (умолчание spec) и внешние перекрытия (CLI/env/argv).

Реализация:

* `src/config/platform-parity.ts`: `parseCaseGenerations` разбирает цепочки `for (... of X)`,
  порождающие `test(\`...\`)`; `resolveLoop` связывает коллекцию цикла с осью окружения или
  литеральным измерением; `renderCaseTitle` подставляет значения цикла в шаблон названия кейса;
  `resolveTemplateConstants` достраивает константы шаблона.
* Идентичность кейса устанавливается **точным совпадением отрендеренного названия** с названием
  кейса baseline: **50 кейсов 9 файлов** сопоставлены, без догадок (47 кейсов восьми файлов с
  изменённым набором вариантов + 3 кейса `table-alignment-release.spec.ts`, где литеральная ось
  `count` выделена в идентичность, а набор вариантов не изменился: 3 → 3).
* Значение оси, закреплённое литералом в шаблоне (например `waterfall` в
  `categories-data-links-release.spec.ts:67`), также входит в идентичность кейса.
* Оси идентичности исключаются из вариантов кейса; остальные оси сохраняют классы входа.
* Идентичность публикуется в манифесте: `scenario.caseIdentity`.
* Несопоставленный кейс не угадывается: фиксируется gap `CASE_IDENTITY_UNRESOLVED`.
* Самопроверка сборщика: значение оси идентичности обязано присутствовать в названии кейса,
  иначе gap `CASE_IDENTITY_INCONSISTENT` (проверено 107 значений, 0 расхождений, 0 дублей названий).

### 2.1 Поштучный mapping по затронутым файлам

Источник: `.reports/platform-parity-reconciliation.json` (reference `platform-parity-v2-6028c853dd6b`).

| файл | кейсов | было вариантов | стало | удалено | оси идентичности кейса |
| --- | --- | --- | --- | --- | --- |
| bar-xlsx-number-format-matrix.spec.ts | 1 | 5 | 4 | 1 | — |
| table-alignment-release.spec.ts | 3 | 3 | 3 | 0 | count (литеральное измерение, варианты не изменились) |
| formulas-preview-release.spec.ts | 3 | 12 | 3 | 9 | SLIDER_FORMULA_TYPES |
| line-arrows-release.spec.ts | 12 | 240 | 12 | 228 | SLIDER_ARROW_BLANKS, SLIDER_ARROW_MODES, SLIDER_ARROW_TYPES |
| categories-data-links-release.spec.ts | 7 | 35 | 7 | 28 | SLIDER_CATEGORY_TYPES, count |
| copy-style-full-release.spec.ts | 12 | 240 | 12 | 228 | SLIDER_COPY_FULL_COUNTS, SLIDER_COPY_FULL_TYPES, SLIDER_COPY_FULL_VISIBILITY |
| line-arrows-hide-release.spec.ts | 4 | 36 | 4 | 32 | SLIDER_ARROW_HIDE_COUNTS, SLIDER_ARROW_HIDE_TYPES |
| line-arrows-native-release.spec.ts | 2 | 6 | 2 | 4 | SLIDER_ARROW_NATIVE_BLANKS, SLIDER_ARROW_NATIVE_MODES, SLIDER_ARROW_NATIVE_STARTS, SLIDER_ARROW_NATIVE_TYPES, SLIDER_ARROW_NATIVE_VALUES |
| partial-label-text-release.spec.ts | 4 | 12 | 4 | 8 | SLIDER_PARTIAL_TYPES, count |
| source-rebind-width-release.spec.ts | 3 | 12 | 3 | 9 | SLIDER_REBIND_WIDTHS |

Метрики знаменателя (сопоставимо с проверкой контролёра):

| Метрика | Состояние, принятое к проверке (1065) | Сейчас (518) |
| --- | --- | --- |
| строк вариантов | 1065 | 518 |
| уникальных пар (сценарий, вариант) | — | 518 (дубликатов нет) |
| уникальных пар (файл, вариант) | 298 | 237 |
| раздутие строк над парами (файл, вариант) | ×3.57 | ×2.18 |

Остаточное раздутие объясняется тем, что кейсы одного файла различаются идентичностью, а не
вариантами: у 51 файла с несколькими кейсами набор вариантов одинаков, но у каждого кейса своя
идентичность (`scenario.caseIdentity`), поэтому пары (сценарий, вариант) уникальны.

Контрольные примеры контролёра:

* `copy-style-full-release.spec.ts` — 12 кейсов × 1 = **12** (было 240 при 20 комбинациях);
  кейс объявляет собственные `TYPES`/`COUNTS`/`VISIBILITY` (source:16–20).
* `bar-close-without-save-diagnostic.spec.ts` — 3 варианта: default + spec-default + CLI-перекрытие
  (совпадает с текущим, как указано контролёром).
* `bar-opened-excel-workbook-link.spec.ts` — 6 кейсов × 7 вариантов: кейсы различаются
  литеральным измерением (лист книги, `SOURCE_SHEETS`), а оси окружения
  (`SLIDER_OPENED_WORKBOOK_CHART_TYPE`, `SLIDER_R7_SAVE_WITH_KEYBOARD`,
  `SLIDER_R7_CLICK_SLIDE_BEFORE_SAVE`) остаются классами входа каждого кейса.

### 2.2 Сохранность assertions

Значения идентичности выведены из самого шаблона названия кейса и проверены точным совпадением
с названиями baseline; assertions spec-файлов не менялись (`product-tests/**` не изменялся —
это подтверждено `git status` и проверкой контролёра). Число 518 — сумма по 340 кейсам:
`Σ scenarios.variants.length`, каждый кейс имеет не менее одного варианта.

## 3. D2 — matcher: покрытие требует полного совпадения измерений

* `coversVariant` требует **полного совпадения** набора измерений; `default` (пустые измерения)
  больше не покрывает наблюдение с измерениями.
* Проекция наблюдения определяется набором осей **объявленных вариантов**, а не эвристикой по
  имени переменной (`observedDimensions`): наблюдение `A=one` больше не выглядит как `default`.
* Проверка порядка (`ordinal`) теперь работает и при наличии `default` в наборе.

Новые независимые контроли (`tests/unit/async-platform-parity.spec.ts`):

| Контроль | Ожидание |
| --- | --- |
| `default` не покрывает наблюдение с измерениями и не подменяет `coveringId` | `CONFIRMED`, `coveringId='A=one'`, не `default` |
| проекция при наличии `default` даёт `EXPLAINED`, а не `CONFIRMED` | `EXPLAINED`, `coveringId='A=one\|B=two'`, `ordinal` отсутствует |
| `default` в наборе не отключает проверку порядка | `[A=one, A=two]` → `OK`, ordinals `[1,2]`; `[A=two, A=one]` → `VIOLATION` |

Контроль контролёра воспроизведён: `declared=[default, A=one, A=two]`, наблюдения `[A=two, A=one]`
→ теперь `order='VIOLATION'`, ordinals `[2,1]` (было `OK`, `[0,0]`).

## 4. D3 — настоящий reconciliation

* Эталон принятого состояния зафиксирован **в репозитории**:
  `configs/platform-parity-variant-reference-2026-10-30.json` (reference `platform-parity-v2-6028c853dd6b`,
  1065 вариантов, с измерениями каждого варианта). Сверка больше не вакуумна: 1065 → 518,
  removed 547, added 0, kept 518, с причиной по каждому варианту.
* Причины удаления: 546 «измерение закреплено за идентичностью кейса: …», 1 «слит с
  `SLIDER_XLSX_CHART_TYPE=bar`» — поштучно в `.reports/platform-parity-reconciliation.json`.
* Исторический шаг 765 → 580/1065 поштучно **не воспроизводим**: промежуточные манифесты были
  неотслеживаемыми артефактами сборки и перезаписывались при каждой пересборке — именно поэтому
  прежняя сверка была пустой. Причина роста 765 → 1065 — восстановление умолчаний исходника и
  классов ветвления (V4 п.2.1/2.2); текущий шаг 1065 → 518 — D1. Чтобы состояние больше не
  терялось, эталон теперь отслеживается в репозитории.

### 4.1 Закрытие прежних gap-кодов

| Код | Где возник | Причина | Чем закрыт | Evidence |
| --- | --- | --- | --- | --- |
| `CLI_ORACLE_ABSENT` | V3, 3 CLI | у точки входа не было контракта oracle | контракты session-CLI (arm/verify) и декларативные контракты выбора/инвентаря | audit: `absentFiles 0`; контрактов 90 |
| `CLI_ORACLE_MISMATCH` | V3, 2 | предусловие `SLIDER_R7_ALLOW_EXPIRY_ARM` не разбиралось | разбор предусловий, связанных с argv | audit: `mismatches 0` |
| `CLI_ORACLE_UNCOVERED` | V3, 2 | arm-фаза session-CLI не наблюдалась под stub | stub эмулирует документированный побочный эффект product-spec (файл подтверждения активации) | audit: `uncovered 0` |
| `CLI_ORACLE_UNDECLARED` | V3, 1 | узкое наблюдение считалось новым вариантом | сопоставление по проекции измерений: узкое наблюдение → `EXPLAINED` | unit: контроль «проекция при наличии default → EXPLAINED» |
| `CLI_UNRESOLVED` (DYNAMIC_SPEC_SELECTION, TRANSITIVE_PROFILES, NON_PLAYWRIGHT_RUNNER, DYNAMIC_ENV_VALUE) | V3, 5 | динамический выбор, инвентарь и argv-производное значение не были объявлены | декларативные контракты: правило выбора (133 файла), инвентарь (18 конфигураций, 20 типов диаграмм), открытые оси (3) | manifest: `openAxes 3`, `dynamicSelectors`/`inventory` в CLI-записях |
| Временные 167 (промежуточное состояние рефакторинга сопоставления) | внутри блока | при объединении контрактов одной точки входа множества заменялись вместо объединения; `default` покрывал всё | объединение множеств + полное совпадение измерений | audit: `uncovered 0`, `mismatches 0`; unit: 3 контроля порядка/покрытия |

## 5. D4 — provenance контрактов

В контракт добавлено поле `provenance` (манифест: CLI-запись → `provenance`):

* `requirement` — контракт запускает один spec-файл без меток runner-а; основание — исполняемая
  форма продуктового требования (путь spec-файла). **66 точек входа.**
* `implementation-coupled` — контракт фиксирует оркестрацию CLI (несколько запусков или метки
  runner-а); основание перечисляет spec-файлы, в которых выражено продуктовое требование.
  **13 точек входа**, в том числе названные контролёром: `enterprise-session`,
  `grouped-bar-label-style-layout`, `grouped-bar-labels-external-legend`.
* 2 нативные точки входа (`linux-chart-types`, `macos-windows-candidates`) контрактов запуска не
  имеют; их покрытие объявлено декларативно (инвентарь), provenance не присваивается.

## 6. N1 и N2

* **N1 — граница проекции объявлена явно.** Проекция matcher-а покрывает оси, объявленные точкой
  входа (24 оси в 81 CLI); классы ветвления исходника (174 вхождения по 7 осям:
  `SLIDER_R7_SAVE_WITH_KEYBOARD`, `SLIDER_R7_CLICK_SLIDE_BEFORE_SAVE`, `SLIDER_ROUNDING_SKIP_LEGACY`,
  `SLIDER_ROUNDING_SAVE`, `CF_RELEASE_PROFILE_RECOVERY`, `SLIDER_TEXT_NATIVE_ENTER`,
  `SLIDER_LINK_COUNT`) **не объявлены ни одной точкой входа**, поэтому в проекцию сопоставления
  не входят и подтверждаются только как `SOURCE_DERIVED` (402 из 518 вариантов; 116 —
  `INDEPENDENT_CONFIRMED`). Утверждение «0 uncovered» относится к осям, объявленным точками входа.
* **N2 — `CLI_ORACLE_UNDECLARED` подавляется только для наблюдений открытых осей.** Раньше
  подавление действовало при любом непустом `openAxes`; теперь оно проверяет, что наблюдение
  действительно относится к открытой оси (`matched.openInstances`).

## 7. Проверки

```powershell
cd C:\work\slider\charts-autotests
npm run typecheck                                                      # exit 0, чисто
npm run lint                                                           # exit 0, чисто
npm run qa:quality:changed                                             # гейт пройден: crapper 0 функций > 15, dryer 0 дубликатов
node node_modules/tsx/dist/cli.mjs scripts/audit-platform-parity.ts --check         # FRESH, exit 0
node node_modules/tsx/dist/cli.mjs scripts/audit-platform-parity.ts --completeness  # INCOMPLETE, exit 2
node node_modules/tsx/dist/cli.mjs scripts/audit-platform-parity.ts --verify        # FRESH, 0 gaps, exit 2
node node_modules/@playwright/test/cli.js test tests/unit/async-platform-parity.spec.ts tests/unit/async-portable-cli.spec.ts --project=unit --workers=1 --reporter=line
npm run test:unit
```

Фактические результаты: `async-platform-parity.spec.ts` — **52/52 PASS** (включая 3 контроля D2
и контроль ключа содержимого манифеста); `async-portable-cli.spec.ts` — **265/265 PASS**; оба вместе —
**317/317 PASS**; полный unit-проект `npm run test:unit` — **1724 passed, 5 skipped**;
`npm run qa:quality:changed` — **гейт пройден** (crapper 0 функций > 15, dryer 0 дубликатов);
typecheck и lint — **чисто**.

## 8. Артефакты

* `configs/platform-parity-variant-reference-2026-10-30.json` — эталон принятого состояния (tracked).
* `configs/platform-parity-manifest.json` — манифест v2 (revision a0569fdd1029, 0 gaps).
* `.reports/platform-parity-reconciliation.json` — поштучная сверка 1065 → 518 с причинами.
* `.reports/platform-parity-variant-inventory.json` — поштучный инвентарь всех вариантов с
  источником каждого измерения и каноническим соответствием случаям baseline.
* Контролёрские артефакты: `.reports/platform-parity-20261029/supervisor/`.

## 8.1 Уточнение после приёмки: проверка свежести и SHA сборки

`frameworkSha` идентифицирует коммит, из которого собран манифест, и меняется при каждом
коммите, поэтому он не участвует в сравнении содержимого (`manifestContentKey` в
`src/config/platform-parity.ts`): идентичность обеспечивает дайджест содержимого, ревизия
производна от него. Без этого правила проверка `--check` после коммита давала DRIFT при
неизменённом содержимом. Контроль: `manifestContentKey` не зависит от `frameworkSha` и зависит
от `revision` и `contentDigest`. Изменение правила пересобрало манифест и сменило ревизию
(79581873c4e0 → a0569fdd1029) — это следствие изменения builder, а не содержимого вариантов:
число вариантов, gaps и реконструкция идентичности не изменились.

## 9. Открытые пункты (следующие отдельные этапы)

1. `APPLICABILITY_PENDING` — применимость каждого сценария по 14 целевым профилям не оценена.
2. `ORACLE_PENDING` / `VARIANT_ORACLE_PENDING` — product oracle сценария по целевой платформе не
   подтверждён; 402 из 518 вариантов имеют аттестацию `SOURCE_DERIVED` (умолчания spec и классы
   ветвления, которые нельзя подтвердить без запуска самого spec на хосте).
3. `MIGRATION_PENDING` — перенос сценариев на целевые профили не начат.
4. `OPEN_AXES_DECLARED` — 3 оси с открытым пространством значений объявлены явно.
5. **Потеря литеральных измерений при идентификации кейса (задокументировано, не скрыто).**
   Измерение публикуется, только если оно выводится из названия кейса. В двух случаях название
   содержит неразрешимую константу, поэтому литеральное измерение **не публикуется ни в
   `caseIdentity`, ни в `axes`**:
   * `bar-opened-excel-workbook-link.spec.ts` — измерение «лист книги» (`SOURCE_SHEETS`,
     `shared-tests/windows/r7-desktop/bar-opened-excel-workbook-link.support.ts:21`); название
     содержит `USER_CHART_NAME`, вычисляемое через тернарник по `CHART_TYPE`; кейсы различаются
     листом, а оси окружения (`SLIDER_OPENED_WORKBOOK_CHART_TYPE`,
     `SLIDER_R7_SAVE_WITH_KEYBOARD`, `SLIDER_R7_CLICK_SLIDE_BEFORE_SAVE`) остаются классами входа:
     6 кейсов × 7 вариантов;
   * `bar-xlsx-number-format-matrix.spec.ts` — слитое литеральное измерение
     `SLIDER_R7_FORMAT_MATRIX_CASES` (argv-производный выбор кейсов матрицы форматов): из него
     слился вариант `SLIDER_R7_FORMAT_MATRIX_CASES=literal ; value,case B` (счётчик удалённых
     вариантов — 1), в идентичности и осях измерение не значится; у кейса остаются ось
     `SLIDER_XLSX_CHART_TYPE` (3 класса) и `default`.
   На варианты это не влияет: оси идентичности там только env-оси, а литеральные измерения осей не
   порождают; влияет лишь на документирование идентичности кейса.

## 10. Что не коммитится

Commit/push не выполняются до повторного вердикта ACCEPTED. Затронутые файлы
`charts-autotests`: `src/config/platform-parity.ts`, `src/config/parity-digest.ts`,
`scripts/audit-platform-parity.ts`, `tests/unit/async-platform-parity.spec.ts`,
`tests/unit/async-portable-cli.spec.ts`, `configs/platform-parity-baseline.json`,
`configs/platform-parity-manifest.json`, `configs/platform-parity-variant-reference-2026-10-30.json`,
`.gitignore`, `eslint.config.js`, `PROJECT_STATUS.md`.
