# Приёмка унификации окружения: Windows 09.11.2026

**Вердикт: ACCEPTED в Windows-scope** (решение пользователя 09.11.2026).
План: [environment-unification-plan.md](plans/environment-unification-plan.md).
Платформа: **Windows** (`win32`, host `f936c64eb2f99967`), Node `v22.22.0`,
npm `11.14.1`, продуктовый host/build не запускался.
Mac: **OUT_OF_SCOPE** по решению пользователя — проверки не проводились
(`NOT_RUN`), Mac-вердикт не влияет на приёмку Windows.

## Вердикты по шагам

| Шаг | Вердикт | Доказательство |
| --- | --- | --- |
| EU1 снимок/сравнение | ACCEPTED ранее (`a0594ed`) | `windows-eu7-before/after.json`, `doctor compare` → ожидаемый `DRIFT` |
| EU2 runtime | ACCEPTED | `engines.node 22.22.0`, `.nvmrc`, CI `node:22.22.0`; `charts-autotests` `5f5619e` |
| EU3 зависимости | ACCEPTED | lock 248/248, orphan 0, semver-oracle 24/24, `.venv` MATCH |
| EU4 bootstrap | ACCEPTED | `--check` READY exit 0, 8 кодов отказа, 20 тестов |
| EU5 расширения | ACCEPTED (offline-контроль) | реестр + `doctor extensions`, обязательных расхождений 0 |
| EU6 Graphify lifecycle | ACCEPTED ранее (`7f9be10`) | lifecycle/fallback tests |
| EU7 приёмка | PARTIAL: Windows ACCEPTED, Mac NOT_RUN | объединённый suite 521/0/19 |

## Что именно проверено на Windows

- `node scripts/env/bootstrap.mjs --check` → `status: READY`, `exitCode: 0`,
  без сети и без записи файлов.
- `node scripts/env/doctor.mjs extensions` → `INCOMPLETE`: обязательных
  расхождений нет; 5 `EXTRA` и 2 `MODIFIED` — унаследованные записи,
  1 `INCOMPLETE` — плагин без доступного хеша.
- `node scripts/env/doctor.mjs compare before after` → `DRIFT` только по
  ожидаемым полям (SHA репозиториев, зависимости, Graphify receipt);
  `platformVerdict: NOT_ASSESSED` без Mac-снимка.
- Полный объединённый suite: **540 тестов / 521 PASS / 0 FAIL / 19 SKIP**
  (`test-concurrency=1`, лог в ignored
  `.reports/environment-unification-orchestration/full-suite-2026-11-09.log`).
- Graphify control-plane после слияния: `READY/CURRENT`, 6052 узла,
  extraction `PARTIAL` (PARTIAL относится к конкретному снимку).

## Платформенные границы, которые не выдаются за PASS

- POSIX-биты прав (`0600/0700`) проверяются только на POSIX-платформах;
  на Windows они не хранятся так же, поэтому соответствующие assert-ы
  заменены платформенным условием, а не «зелёным» значением.
- Symlink-кейсы (telemetry) пропускаются на Windows без Developer Mode
  с явной причиной `EPERM`; synced-home проверка при этом выполняется.
- Этап 14, локальная квалификация: memory/cleanup PASS, telemetry **FAIL** —
  enabled p95 ≈ 60 ms против лимита 25 ms, заданного на macOS. Вердикт
  зафиксирован тестом как платформенный предел; это не разрешение поднимать
  лимит и не доказательство дефекта продукта.
- `@example-org` plugin и `superpowers@git+…` вне полного контроля inventory:
  первый без вычисляемого хеша, второй не разбирается `probes.mjs`.

## Границы приёмки и что вне scope

Приёмка относится только к Windows. Перечисленное ниже в неё не входит.

1. **Mac-часть EU7** — `OUT_OF_SCOPE` по решению пользователя 09.11.2026:
   Mac-снимок, кросс-платформенное сравнение и Mac-вердикт не выполнялись
   и блокером приёмки Windows не являются.
2. **Graphify `charts-autotests` и `slider-charts-core`** — **закрыто 09.11.2026**:
   причина (O(calls × edges) в `lexical_calls`) устранена, оба графа `CURRENT`
   при лимите 180 s (63 s / 64 s), MCP отвечает. `PARTIAL` не равен полноте,
   Mac-прогон не выполнялся.
3. **SC3B** — guarded tools не подключены к живому OpenCode; live-квалификация
   SDK и автономной доставки контекста не проводилась.
4. **Этап 14** — реальный клиент, session/call ID, live Bitrix и native hosts
   не квалифицированы. Телеметрия Windows включена по прямому разрешению
   пользователя и записала реальное событие `tool`/`UNBOUND`; это разрешение
   на запись метаданных, а не PASS квалификации.
5. **Телеметрия Windows** — по прямому разрешению пользователя сбор **включён**
   (`enable`, schema 1) и записал реальные события `tool` с `UNBOUND`; это
   разрешение на запись метаданных, а не PASS квалификации. Прежний
   deny-by-default guard `c948efe` — `SUPERSEDED`; вместо него действует
   `telemetry-consent-policy.mjs`: загружаемый код не меняет согласие сам.

## Публикация

Ветка `main` сведена с `origin/main`; конфликты четырёх документов
(`PROJECT_STATUS.md`, `docs/codemap/verification.md`, `docs/graphify-mcp.md`,
`requirements-tools.txt`) разрешены объединением сторон. Кодовых конфликтов
не было. `requirements-tools.txt` закрепляет
`graphifyy[mcp,sql]==0.9.102` и явный `tree-sitter-sql==0.3.11`.
