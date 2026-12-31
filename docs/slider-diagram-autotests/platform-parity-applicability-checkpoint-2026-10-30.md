# Platform parity — единый критерий применимости, предложения по macOS, oracle и карта миграции (30.10.2026)

Статус: **готов к независимой приёмке**. Этап 2 «contracts» принят контролёром
(ACCEPTED_WITH_DOC_CLEANUP, `.reports/platform-parity-20261029/supervisor/verdict-7-stage2-accepted-2026-10-30.json`).
Настоящий документ закрывает замечания D9 и D10 предыдущей приёмки
(`verdict-8-applicability-2026-10-30.json`, CHANGES_REQUIRED_NOT_ACCEPTED) и неблокирующие N10/N11.

Исполнитель: OpenCode. FW `charts-autotests`, CP `slider-charts-control-plane`. Изменены только FW
(`src/config/`, `scripts/`, `configs/`, `tests/unit/`) и документы CP. `product-tests/**` и
`tests/r7-desktop/**` не изменялись. GUI-прогоны не выполнялись: пауза снимается только прямым
распоряжением пользователя. Bitrix не публикуется.

## 1. Что изменилось по замечаниям

| Замечание | Было | Стало |
| --- | --- | --- |
| **D9** | APPLICABLE выставлен по совпадению host; затем source contract (файл/экспорт) ошибочно повышался до operational capability, а декларация payload→host — до payload/source binding | Единый критерий разделяет source contract, runtime qualification и payload→source evidence. Пока runtime/source binding не подтверждены, host-matching решение остаётся DISCOVERY_REQUIRED с названной зависимостью |
| **D10** | Решения по macOS выданы Windows-писателем как окончательные; в первой правке host-mismatch всё ещё оставался финальным N/A | По всем macOS-профилям публикуется только **предложение** (автор `windows-proposed`) и host-mapping; любой окончательный статус — DISCOVERY_REQUIRED до подтверждения Mac-писателя (`mac-confirmed` + ссылка на подтверждение) |
| **N10** | revision «platform-parity-v2-<пересборка>», SHA256 испорчен | Фактические значения в §6 |
| **N11** | §7 говорил «3 оси», в OPEN_AXES_DECLARED — 2 | Формулировка приведена к факту (§6) |

Итог решений изменился с «1666 APPLICABLE / 68 pending» сначала на 348 APPLICABLE, а после
повторной проверки evidence — на **0 APPLICABLE / 2746 DISCOVERY_REQUIRED**. Ноль APPLICABLE честно
отражает отсутствие runtime qualification adapter и подтверждённой payload→source binding для
текущей ревизии. Наличие исходника, экспорта, verifier или строки payload→host само по себе PASS не даёт.

## 2. Единый критерий применимости

Критерий одинаков для всех профилей и состоит из трёх независимых классов
(`src/config/platform-parity.ts` → `decideApplicability`, оценка в `src/config/platform-portability.ts`).

| Класс | Что проверяется | Как проверяется |
| --- | --- | --- |
| **E1 `assertion-portability`** | утверждения и модули сценария не привязаны к чужой платформе | применяется **объявленная привязка исходников** (для macOS реально выполняется трансформ `transformWindowsCandidate`), затем в эффективном исходнике ищутся Windows-only API и модули чужих платформ |
| **E2 `adapter-capability`** | каждая требуемая capability имеет source contract и operational evidence для целевой платформы | файл/экспорт проверяются как source evidence отдельно; PASS требует `runtimeEvidence.status = QUALIFIED` и ссылку на qualification receipt |
| **E3 `payload-source-binding`** | payload обслуживает host и фактически привязан к точному source | декларация `payload → platform → hosts` — только contract; PASS требует `sourceBinding.status = CONFIRMED`, точный `sourceRef` и ссылку на evidence |

Правила решения:

* **N/A** — только host не входит в требуемые хосты сценария; evidence обязателен.
  UNKNOWN не превращается в N/A.
* **DISCOVERY_REQUIRED** — любой класс не прошёл; в `reason` перечислены **названные зависимости**
  (модуль, Windows-only API, capability без реализации, payload не для того host).
* **APPLICABLE** — все три класса PASS. В текущем манифесте таких строк нет. Разбор манифеста отклоняет строку APPLICABLE, если
  подтверждены не все три класса или в evidence нет `…=PASS` по каждому (`PARITY_APPLICABLE_CLASSES`,
  `PARITY_APPLICABLE_EVIDENCE`).
* **Без оценки переносимости** решение не выдаётся: `decideApplicability` без assessment даёт
  DISCOVERY_REQUIRED, а не APPLICABLE.

Объявления capability и payload — **tracked**-реестр `configs/platform-parity-capabilities.json`
(6 capability, 7 payload, 3 привязки платформ, 28 маркеров Windows-only API). Source contract,
runtime qualification и payload→source binding записываются раздельно. Реестр входит в
дайджест манифеста (группа `portability`), поэтому его изменение обесценивает старую ревизию.

### 2.1 Что считается переносимым

* Привязка модуля к платформе определяется структурой каталога (`windows/`, `macos/`, `linux/`),
  а не путём в строке.
* Типовые импорты (`import type`) не считаются зависимостью исполнения: они стираются
  компилятором. Именно поэтому `src/r7/macos/windows-candidate-application.ts` (импортирует
  `../windows/r7-application.js` **только типами**) не делает macOS-кандидат Windows-зависимым.
* Windows-only API определяется объявленным списком маркеров: `path.win32`, `win32`,
  `fromCharCode(92)`, `powershell`, `Program Files`, `.venv/Scripts/python.exe`, `APPDATA`,
  `HKCU/HKLM`, COM/pywin32/pywinauto и другие.

## 3. Таблица APPLICABLE по 14 профилям

Условные обозначения: **APPLICABLE** — три класса PASS; **N/A** — host не входит в требуемые хосты
(с evidence); **DR** — DISCOVERY_REQUIRED с названной зависимостью.

| Профиль | Host → приложение (payload) | APPLICABLE | NOT_APPLICABLE | DISCOVERY_REQUIRED | UNKNOWN |
| --- | --- | --- | --- | --- | --- |
| windows-r7-presentations | Р-7 Презентации (r7-windows-installer) | 0 | 11 | 329 | 0 |
| windows-r7-spreadsheets | Р-7 Таблицы (r7-windows-installer) | 0 | 323 | 17 | 0 |
| windows-powerpoint | Microsoft PowerPoint (ms-office-windows) | 0 | 340 | 0 | 0 |
| windows-excel | Microsoft Excel (ms-office-windows) | 0 | 338 | 2 | 0 |
| macos-r7-presentations | Р-7 Презентации (r7-macos-pkg) | 0 | 0 | 340 | 0 |
| macos-r7-spreadsheets | Р-7 Таблицы (r7-macos-pkg) | 0 | 0 | 340 | 0 |
| macos-powerpoint | Microsoft PowerPoint (ms-office-macos) | 0 | 0 | 340 | 0 |
| macos-excel | Microsoft Excel (ms-office-macos) | 0 | 0 | 340 | 0 |
| linux-debian12-r7-presentations | Р-7 Презентации (r7-linux-deb) | 0 | 11 | 329 | 0 |
| linux-debian12-r7-spreadsheets | Р-7 Таблицы (r7-linux-deb) | 0 | 323 | 17 | 0 |
| linux-alt11-p11-r7-presentations | Р-7 Презентации (r7-linux-rpm-alt) | 0 | 11 | 329 | 0 |
| linux-alt11-p11-r7-spreadsheets | Р-7 Таблицы (r7-linux-rpm-alt) | 0 | 323 | 17 | 0 |
| linux-redos8-r7-presentations | Р-7 Презентации (r7-linux-rpm-redos) | 0 | 11 | 329 | 0 |
| linux-redos8-r7-spreadsheets | Р-7 Таблицы (r7-linux-rpm-redos) | 0 | 323 | 17 | 0 |
| **Итого** | | **0** | **2014** | **2746** | **0** |

**APPLICABLE нет:** source analysis и contract declarations сохранены как supporting evidence, но
не повышены до runtime capability или payload/source binding.

**Что означает APPLICABLE:** для сценария и профиля одновременно доказаны переносимость assertions,
runtime capability адаптера (`QUALIFIED` со ссылкой на evidence) и связь фактического payload с точным
source (`CONFIRMED` с `sourceRef` и evidence). Статический source contract и объявленная привязка сами
по себе этого статуса не дают. В текущем checkpoint таких решений нет: **APPLICABLE 0**; product oracle,
runtime receipts и payload/source binding остаются pending.

## 4. macOS: предложение Windows-писателя и host-mapping (D10)

Решения по macOS-профилям — **предложения**, окончательный статус подтверждает Mac-писатель.

* Автор решения в манифесте: `windows-proposed`. Значение `mac-confirmed` допускается только вместе
  с `confirmation: { by, reference }`; без ссылки строка отклоняется (`PARITY_APPLICABILITY_UNCONFIRMED`).
* Окончательный статус по macOS — `DISCOVERY_REQUIRED`; любой иной финальный статус от
  Windows-писателя, включая N/A, отклоняется (`PARITY_MAC_VERDICT_CLAIMED`).
* Mac PASS и Mac-вердикты не присваиваются: ни одного статуса `APPLICABLE` по macOS в манифесте нет.

| macOS-профиль | host-mapping (host → приложение → payload) | предложение Windows-писателя | окончательный статус |
| --- | --- | --- | --- |
| macos-r7-presentations | r7-presentations → Р-7 Презентации → r7-macos-pkg | 329 DISCOVERY_REQUIRED, 11 N/A | DISCOVERY_REQUIRED |
| macos-r7-spreadsheets | r7-spreadsheets → Р-7 Таблицы → r7-macos-pkg | 0 APPLICABLE, 17 DISCOVERY_REQUIRED, 323 N/A | DISCOVERY_REQUIRED |
| macos-excel | excel → Microsoft Excel → ms-office-macos | 0 APPLICABLE, 2 DISCOVERY_REQUIRED, 338 N/A | DISCOVERY_REQUIRED |
| macos-powerpoint | powerpoint → Microsoft PowerPoint → ms-office-macos | 340 N/A | DISCOVERY_REQUIRED |

### 4.1 Названные зависимости macos-r7-presentations (60 сценариев)

| Зависимость | Сценариев | Доказательство |
| --- | --- | --- |
| Windows-only API: `.venv/Scripts/python.exe` (локальный venv control-plane) | 20 | `product-tests/component-integration/windows/r7-desktop/developer-cf-comments-release.spec.ts` |
| Windows-only API: `path.win32`, `win32`, `fromCharCode(92)` (семантика путей Windows) | 12 | `excel-1900-compatibility-release`, `multiline-label-editor-height-release`, `multiline-label-layout-integration-release` |
| Windows-only API: `powershell`, `Program Files` (COM к MS Excel) | 2 | `bar-microsoft-excel-copy-paste`, `bar-opened-microsoft-excel-workbook-link` |
| capability `windows-shared-support` не портирована (`shared-tests/windows/**` не remap-ится трансформом) | 26 | 6 support-модулей: `bar-license-expiry`, `bar-opened-excel-workbook-link`, `bar-rounded-percent-regression`, `cf-four-host-release`, `eyedropper-release`, `migration-size-release` |

Для остальных сценариев трансформ Windows→macOS применяется без ошибок, но это только source
evidence. Runtime qualification capability не подтверждена Mac-писателем, а `r7-macos-pkg` не
привязан к точному source; поэтому предложение остаётся DISCOVERY_REQUIRED.

### 4.2 Почему предложение по macOS не является вердиктом

Трансформ macOS-кандидата переносит **исходник** (импорты, `savePresentation`, `loadR7Options`,
`test.fail`, контекстное меню), но не подтверждает: идентичность установленного payload
(`verifyMacPayload` требует установленного payload и reference-файла), поведение приложения на
macOS, native-automation MS Office и лицензионные сценарии. Это остаётся за Mac-писателем.

## 5. Linux: названные зависимости (1038 решений)

| Зависимость | Где | Формулировка в манифесте |
| --- | --- | --- |
| Привязка исходников Windows→Linux не объявлена | `platformBindings.linux.kind = NONE` | «объявленного трансформа привязки Windows→Linux нет: `src/r7/linux/*` реализует только запуск и обнаружение цели по SSH» |
| capability `r7-native-application` для Linux отсутствует | реестр capability | «жизненный цикл приложения на Linux не реализован: без attach/save/close и без диалога регистрации» |
| capability `r7-options-loader` для Linux отсутствует | реестр capability | «опции прогона для Linux не объявлены» |
| capability `slider-editor-driver` для Linux отсутствует | реестр capability | «реализация для linux не объявлена» |
| host `r7-spreadsheets` на Linux не подтверждён | профиль | «профиль помечен DISCOVERY_REQUIRED (Табличный host подтверждается discovery до объявления применимости)» |

Платформа Linux не имеет ни трансформа исходников, ни адаптера жизненного цикла приложения;
перенос невозможно объявить, поэтому все 1038 host-matching решений остаются DR с названной
зависимостью.

## 6. N10 и N11 — исправленные значения

* **N10.** revision манифеста: `platform-parity-v2-3795eef9748c`; SHA256 файла
  `configs/platform-parity-manifest.json`:
  `24B084AB38267D2C1F96BF1C45C39CA38DB4D7688C32FC10E862F15708697232`.
* **N11.** Открытых осей — **2**, а не 3: `OPEN_AXES_DECLARED: 2` в отчёте полноты. Формулировка
  приведена к фактическому числу; перечень осей остаётся в артефакте аудита.

## 7. План oracle и миграционная карта

* **План product/variant oracle** — [platform-parity-oracle-plan-2026-10-30.md](platform-parity-oracle-plan-2026-10-30.md):
  variant oracle доказывается без GUI (независимый oracle `tests/unit/async-portable-cli.spec.ts`,
  90 контрактов), product oracle требует реального хоста.
* **Миграционная карта** — `.reports/platform-parity-migration-map.json`: волны §7 плана
  1 → 7, 2 → 66, 3 → 43, 4 → 63, 5 → 50, 6 → 100, 7 → 11 (340 сценариев). `migration` каждого
  сценария остаётся `NOT_STARTED`.

## 8. Состояние манифеста и артефактов

| Показатель | Значение |
| --- | --- |
| revision | `platform-parity-v2-3795eef9748c` |
| SHA256 манифеста | `24B084AB38267D2C1F96BF1C45C39CA38DB4D7688C32FC10E862F15708697232` |
| сценарии (baseline ID) | 340 / 340; missing 0, duplicated 0 |
| CLI entrypoints | 81 (0 hash drift) |
| вариантов / осей / ячеек | 518 / 256 / 7252 |
| gaps | 0 |
| применимость | APPLICABLE 0 · NOT_APPLICABLE 2014 · DISCOVERY_REQUIRED 2746 · UNKNOWN 0 |
| предложения по macOS | APPLICABLE 0 · NOT_APPLICABLE 1012 · DISCOVERY_REQUIRED 348 |
| negative controls | 19/19 (добавлены declaration-only capability и unbound payload/source) |

Артефакты аудита (ignored, в индекс не попадают): `.reports/platform-parity-scenarios.json`,
`.reports/platform-parity-migration-map.json`, `.reports/platform-parity-portability.json`
(замыкание модулей, привязки, маркеры по каждому из 136 исходников),
`.reports/platform-parity-negative-controls.json`.

## 9. Проверки

```powershell
cd C:\work\slider\charts-autotests
npm run typecheck                                                        # exit 0
npm run lint                                                             # exit 0
npm run qa:quality:changed                                               # гейт пройден (crapper/dryer)
node node_modules/tsx/dist/cli.mjs scripts/audit-platform-parity-negative.ts   # 19/19 passed, exit 0
node node_modules/tsx/dist/cli.mjs scripts/audit-platform-parity.ts --check          # FRESH, exit 0
node node_modules/tsx/dist/cli.mjs scripts/audit-platform-parity.ts --completeness   # INCOMPLETE, exit 2
npm run test:unit        # дефолтная параллельность, БЕЗ --workers=1
npm run docs:codemap     # карта пересобрана: 20 nodes, 52 edges, 45 flows
```

Финальный полный unit-прогон: **1750 PASS, 5 SKIP, 0 FAIL**, 6,0 мин. Первый полный прогон
обнаружил инфраструктурный timeout тройного freshness-аудита на 300 с; тот же тест отдельно
прошёл за 4,6 мин. Его локальный budget увеличен до 600 с, после чего повторный полный default-прогон
прошёл. SKIP не используется как доказательство функционального паритета и не заменяет runtime.

Новые контроли (все в `scripts/audit-platform-parity-negative.ts`, 19/19):

| Контроль | Что ломает |
| --- | --- |
| `PORTABILITY_UNPROVEN` | строка APPLICABLE с классом `FAIL` в evidence |
| `PORTABILITY_CLASSES_INCOMPLETE` | строка APPLICABLE без полного набора классов |
| `MAC_VERDICT_CLAIMED` | Mac-вердикт от Windows-писателя |
| `MAC_CONFIRMATION_MISSING` | автор `mac-confirmed` без ссылки на подтверждение |
| `CAPABILITY_DECLARATION_INVALID` | объявление capability, не подтверждаемое исходниками |
| `PAYLOAD_HOST_UNBOUND` | payload, не обслуживающий host сценария |
| `CAPABILITY_RUNTIME_UNCONFIRMED` | файл/экспорт есть, но runtime qualification отсутствует |
| `PAYLOAD_SOURCE_UNBOUND` | payload обслуживает host декларативно, но не привязан к source |

## 10. Что остаётся открытым (ожидаемо, явно)

* **Completeness остаётся INCOMPLETE** до фактических прогонов: `ORACLE_PENDING` (product oracle
  каждого сценария не подтверждён), `VARIANT_ORACLE_PENDING`, `MIGRATION_PENDING` (волны назначены,
  перенос не начат), `OPEN_AXES_DECLARED: 2`, `APPLICABILITY_PENDING` (340 сценариев; 2746 решений
  DISCOVERY_REQUIRED). Состояние зафиксировано явно и не обходится.
* `PAYLOAD_UNBOUND` до фиксации идентичности сборок на целевых ПК.
* Окончательные статусы по macOS и любые Mac-вердикты — за Mac-писателем.
* GUI-прогоны не выполнялись: пауза снимается только прямым распоряжением пользователя.
