# Platform parity — checkpoint точного инвентаря вариантов (30.10.2026)

Статус: **готов к независимой приёмке Codex**. Этап не принят, commit/push не выполняются.
Проверено на Windows-писателе: FW `charts-autotests` @ `d45d89c7`, CP `slider-charts-control-plane` @ `6d787b2`,
оба синхронны с `origin/main` (behind=0). Graphify `charts-autotests` READY (nodes 6721, edges 17119).

## 1. Текущее состояние манифеста

`node node_modules/tsx/dist/cli.mjs scripts/audit-platform-parity.ts --verify`

| Показатель | Значение |
| --- | --- |
| revision | `platform-parity-v2-6028c853dd6b` |
| contentDigest | `6028c853dd6b…` (группы: baseline, spec, cli, cli-deps, oracle, oracle-deps, shared, builder) |
| product cases (baseline ID) | 340 / 340 уникальных, 0 потеряно |
| framework prerequisites | 3 |
| CLI entrypoints | 81 (0 hash drift) |
| вариантов сценариев | 1065 |
| осей | 257 |
| потенциальных ячеек (вариант × профиль) | 14910 |
| invocation profiles | 107 |
| **gaps** | **0** |
| oracle | 90 контрактов, 96 подтверждённых вариантов, 0 uncovered, 0 absent, 0 mismatches |
| открытых осей (объявлены явно) | 3 |
| свежесть | FRESH (`--check` exit 0) |

`--completeness` → INCOMPLETE, exit 2. Причины (это отдельные следующие этапы, не блокеры инвентаря):
`OPEN_AXES_DECLARED`, `APPLICABILITY_PENDING`, `ORACLE_PENDING`, `VARIANT_ORACLE_PENDING`,
`MIGRATION_PENDING`, `CASE_AXIS_OVERLAP`.

## 2. Закрытые замечания Codex V4

### 2.1 Умолчания исходника больше не исчезают

`correlateVariants` больше не отбрасывает одноэлементные spec-оси и всегда добавляет базовую
инвокацию исходного spec (классы при незаданной переменной окружения). В варианты входят и
умолчание spec, и перекрытия CLI.

Проверка на данных Codex:

| Сценарий | Было | Стало |
| --- | --- | --- |
| `percent-axis-visibility-regression.spec.ts` (source:22, default `100percent`) | только `SLIDER_AXES_CHART_TYPE=groupedBar` | `…=100percent` (умолчание spec) + `…=groupedBar` (перекрытие CLI) |
| `bar-axis-label-layout.spec.ts` (source:36, default `bar`) | только `…=groupedBar` | `…=bar` + `…=groupedBar` |

Модель: `VariantAxis.values` — классы входа, `VariantAxis.baseline` — классы при незаданной
переменной, `VariantAxis.branch` — признак ветвления исходника.

### 2.2 Классы входа отделены от выходных подписей; учтено транзитивное чтение

* `parseVariantAxes` различает reset (`??`/`||` → умолчание) и сравнение (`===` → классы входа
  `V` и `false`). Строки результата тернарника (например `Ctrl+S`/`API` в
  `bar-opened-excel-workbook-link.spec.ts:168`) классами входа **не являются**.
* Релевантные чтения берутся из транзитивного замыкания импортов физической и legacy-спеки,
  поэтому `SLIDER_OPENED_WORKBOOK_CHART_TYPE` (объявлен в
  `shared-tests/windows/r7-desktop/bar-opened-excel-workbook-link.support.ts:9`) присутствует в осях.
* Булевы классы входа присутствуют: `SLIDER_R7_SAVE_WITH_KEYBOARD`, `SLIDER_R7_CLICK_SLIDE_BEFORE_SAVE`
  → `true|false`, baseline `false`.

### 2.3 Поштучная сверка инвентаря

В аудит добавлены два отчёта:

* `reconcileVariants` — сравнение проверенного манифеста с пересобранным: для каждого сценария
  перечислены удалённые и добавленные варианты **с причиной** (`умолчание spec` / `перекрытие CLI` /
  `ось не входит в релевантные чтения` / `слит с <id>`). Артефакт:
  `charts-autotests/.reports/platform-parity-reconciliation.json`, копия в
  `.reports/platform-parity-20261029/variant-reconciliation-2026-10-30.json`.
* `variantInventory` — **поштучный** инвентарь всех 1065 вариантов: для каждого — измерения,
  источник каждого измерения (`умолчание spec` / `перекрытие CLI` / `класс ветвления spec`),
  аттестация и каноническое соответствие случаям baseline. Сводка источников:
  1176 умолчаний spec, 91 класс ветвления, 60 перекрытий CLI.
  Артефакт: `.reports/platform-parity-20261029/variant-inventory-2026-10-30.json`.
* `reconcileBaseline` — сверка инвентаря с матрицей случаев baseline: 136 файлов, **0 missing,
  0 duplicated**. По каждому файлу отношение матрицы случаев и матрицы вариантов:
  * 6 файлов `pinned` (случаи baseline совпадают с комбинациями осей) — например
    `copy-style-full-release.spec.ts`: 12 случаев = 12 комбинаций;
  * 2 файла `cross-cutting` (оси пересекают случаи): `categories-data-links-release.spec.ts`
    (7 случаев, 4 комбинации), `partial-label-text-release.spec.ts` (4 случая, 2 комбинации).

### 2.4 Независимые negative controls на matcher

Логика сопоставления вынесена в контракт `src/config/platform-parity.ts`
(`matchOracleObservation`, `matchOracleSequence`) и используется аудитом без дублирования.
Контроли в `tests/unit/async-platform-parity.spec.ts`:

* изменённое значение окружения → `REJECTED`, причина называет конкретный ключ;
* неизвестный селектор → `REJECTED`, причина называет селектор;
* переставленный порядок наблюдений → `order: 'VIOLATION'`;
* наблюдение без объяснения → `REJECTED`; narrower-наблюдение → `EXPLAINED` (не новый вариант);
* положительный контроль: корректное наблюдение → `CONFIRMED` с `coveringId`.

Все контроли построены на валидном manifest v2; отрицательные проверяют **конкретную** причину,
а не «хоть что-то бросило» — ложные контроли из-за несоответствия версии устранены.

### 2.5 Независимый oracle расширен до всех 81 точек входа

* Контрактов в `tests/unit/async-portable-cli.spec.ts`: 49 → **90** (+3 декларативных).
* Наблюдение идёт через runtime (stub playwright CLI), статический разбор в сравнении не участвует.
* Декларативные контракты: динамический выбор спецификаций (`tests/r7-desktop/*.spec.ts`,
  133 файла) и инвентарь конфигураций (`MAC_CANDIDATE_CONFIGURATIONS`, 18 записей) и каталог
  типов диаграмм (`USER_CHART_TYPE_CATALOG`, 20 записей) — подтверждаются наблюдением каталога
  и импортом модуля.
* Нативные точки входа (`run-r7-linux-chart-types.ts`, `run-r7-macos-windows-candidates.ts`)
  не удалены: их покрытие объявлено декларативно (`inventory`), инвентарь сохранён в манифесте и
  сверяется с независимым наблюдением.

## 3. Исправления, найденные по ходу

* Разбор окружения: значение, привязанное к литералу (`SLIDER_*_CHART_NAME: name`), больше не
  терялось; env-сборки вне блока `env:` (`env: {...}`-объект, передаваемый в вызов) тоже учитываются.
* Предусловия запуска (`if (phase === "arm" && process.env.SLIDER_R7_ALLOW_EXPIRY_ARM !== "true")`)
  разбираются и попадают в профиль инвокации.
* Stub oracle эмулирует документированный побочный эффект product-spec (файл подтверждения
  активации), благодаря чему наблюдается arm-фаза session-CLI.
* Сопоставление вариантов по **проекции** измерений: дочерний запуск без части измерений
  объясняет объявленный вариант и не создаёт лишний; подтверждение объявленного варианта требует
  полного совпадения измерений.
* Исправлена потеря экземпляров открытых осей при нескольких контрактах одной точки входа
  (было присваивание вместо объединения) — 36 вариантов были потеряны, теперь присутствуют
  (например `SLIDER_SCALE_BREAK_CHART_TYPE=line`, подтверждён независимым наблюдением).

## 4. Проверки (воспроизводимые)

```powershell
cd C:\work\slider\charts-autotests
npm run typecheck                                                     # чисто
npm run lint                                                          # чисто
npm run qa:quality:changed                                            # гейт пройден (crapper ≤ 15, dryer 0)
node node_modules/tsx/dist/cli.mjs scripts/audit-platform-parity.ts --verify         # FRESH, 0 gaps, exit 2 (INCOMPLETE)
node node_modules/tsx/dist/cli.mjs scripts/audit-platform-parity.ts --check          # FRESH, exit 0
node node_modules/tsx/dist/cli.mjs scripts/audit-platform-parity.ts --completeness   # INCOMPLETE, exit 2
node node_modules/@playwright/test/cli.js test tests/unit/async-platform-parity.spec.ts --project=unit --workers=1 --reporter=line
node node_modules/@playwright/test/cli.js test tests/unit/async-portable-cli.spec.ts --project=unit --workers=1 --reporter=line
```

Фактические результаты прогонов: `async-platform-parity.spec.ts` — **48/48 PASS** (1.0s);
`async-portable-cli.spec.ts` — **265/265 PASS** (1.6m); оба файла вместе — **313/313 PASS** (1.3m);
полный unit-проект `npm run test:unit` — **1720 passed, 5 skipped** (1.7m);
`npm run qa:quality:changed` — **гейт пройден** (crapper: 0 функций выше 15, dryer: 0 дубликатов);
`npm run lint` — **чисто**.

## 5. Открытые пункты (следующие отдельные этапы)

1. **APPLICABILITY_PENDING** — применимость каждого сценария по 14 целевым профилям не оценена.
2. **ORACLE_PENDING / VARIANT_ORACLE_PENDING** — oracle уровня сценария (product oracle по
   целевой платформе) не подтверждён; 949 из 1065 вариантов имеют аттестацию `SOURCE_DERIVED`
   (умолчания исходника spec, которые нельзя подтвердить без запуска самого spec на хосте).
   116 вариантов подтверждены независимым наблюдением.
3. **MIGRATION_PENDING** — перенос сценариев на целевые профили не начат.
4. **OPEN_AXES_DECLARED** — 3 оси с открытым пространством значений объявлены явно
   (внешнее переопределение/argv-производные), а не потеряны.
5. **CASE_AXIS_OVERLAP** — для 6 файлов (36 случаев) случаи baseline совпадают с комбинациями
   осей; варианты этих сценариев дублируют случаи. Требуется решение по разграничению
   «случай ↔ вариант» (закрепление комбинации за случаем по порядку/названию или явная
   декларация границы). Это отдельное решение, влияющее на знаменатель, поэтому не решалось
   молча.
6. **Реввизия инвалидируется и при изменении builder** — группа `builder` в дайджесте содержит
   `scripts/audit-platform-parity.ts`, поэтому изменение правил сборки обесценивает старые receipt.

## 6. Артефакты для приёмки

* `.reports/platform-parity-20261029/platform-parity-manifest-2026-10-30.json` — манифест v2 (revision 6028c853dd6b).
* `.reports/platform-parity-20261029/variant-inventory-2026-10-30.json` — поштучный инвентарь 1065 вариантов с источниками.
* `.reports/platform-parity-20261029/variant-reconciliation-2026-10-30.json` — сверка проверенного манифеста с пересобранным.
* `.reports/platform-parity-20261029/audit-check-2026-10-30.json` — отчёт `--check` (FRESH, 0 gaps).

## 7. Что не коммитится

Изменения не закоммичены и не запушены: этап не принят. Затрагиваемые файлы
`charts-autotests`: `src/config/platform-parity.ts`, `src/config/parity-digest.ts`,
`scripts/audit-platform-parity.ts`, `tests/unit/async-platform-parity.spec.ts`,
`tests/unit/async-portable-cli.spec.ts`, `configs/platform-parity-baseline.json`,
`configs/platform-parity-manifest.json`, `.gitignore`, `eslint.config.js`.
