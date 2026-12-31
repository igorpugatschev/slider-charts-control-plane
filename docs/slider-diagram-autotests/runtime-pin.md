# Утверждённый runtime и воспроизводимость зависимостей (EU2/EU3)

Дата решения: 09.11.2026. Основание: план
[environment-unification-plan.md](plans/environment-unification-plan.md), шаги EU2/EU3,
и решение 10 в [source-intake-memory-telemetry.md](decisions/source-intake-memory-telemetry.md).

## Утверждённые версии

| Компонент | Версия | Где зафиксировано |
| --- | --- | --- |
| Node.js | `22.22.0` (точный pin) | `charts-autotests/package.json` → `engines.node`, `charts-autotests/.nvmrc`, `charts-autotests/.gitlab-ci.yml` → `image: node:22.22.0` |
| npm | `>=11.14.1 <12` (полоса 11.x) | `charts-autotests/package.json` → `engines.npm` |

`.nvmrc` и `engines.node` обязаны содержать одну и ту же версию; CI-образ — тот же
точный тег. Отдельного платформенного стека нет: Mac использует те же файлы.

## Обоснование выбора

1. **Факт установленного runtime.** На этом Windows-ПК установлен и фактически
   используется Node `v22.22.0` + npm `11.14.1`; на нём реализована память
   проекта `scripts/slider-context/` на встроенном `node:sqlite` (STAGE4_DONE).
2. **Требование `node:sqlite` (ADR, решение 10).** Возможностный проб от
   09.11.2026 на Windows/v22.22.0 подтвердил: `DatabaseSync` есть,
   `journal_mode=wal` включается, `BEGIN IMMEDIATE` + `COMMIT` работают,
   `PRAGMA wal_checkpoint(PASSIVE)` возвращает `busy=0`,
   конкурентная запись даёт типизированную ошибку (`ERR_SQLITE_ERROR`).
   `db.backup()` в v22.22.0 отсутствует — реализация этого не требует:
   `scripts/slider-context/backup.mjs` использует `VACUUM INTO` с файловым
   fallback. Квалификация идёт по возможностям, а не по номеру версии.
3. **Расхождение с Mac-спайком.** Спайк ADR квалифицировал `node:sqlite` на
   macOS на Node `v26.12.0`. Утверждённой становится одна версия для обеих
   платформ — `22.22.0`; расхождение Mac устраняется установкой утверждённой
   версии (`nvm use` по `.nvmrc`), а не вторым платформенным стеком или вторым
   SQLite-драйвером.

## Как проверять

```text
node -v                                  # обязано дать v22.22.0
npm -v                                   # >=11.14.1 и <12
node -p "require('./package.json').engines"   # в charts-autotests
Get-Content .nvmrc                       # совпадает с engines.node
```

Воспроизводимость зависимостей: `charts-autotests/package-lock.json`
(lockfileVersion 3) — единственный источник; установка только `npm ci`.
Read-only проверка согласованности lock ↔ manifest (каждая зависимость
manifest имеет `resolved` + `integrity` и версию в диапазоне; каждая запись
lock достижима от корня manifest, лишних top-level пакетов нет) выполнена
скриптом `eu2-eu3/check-lock.mjs` с самопроверкой semver-oracle
(24/24 негативных и позитивных случая). Постоянный механизм проверки будет у
`scripts/env/bootstrap.mjs --check` (EU4); скрипт EU2/EU3 остаётся в артефактах.

## Коды отказа

| Код | Условие |
| --- | --- |
| `RUNTIME_VERSION_MISMATCH` | `node -v` не равен `22.22.0` или npm вне `>=11.14.1 <12` |
| `LOCKFILE_MISSING` | нет `package-lock.json` в `charts-autotests` |
| `LOCKFILE_DRIFT` | lock не согласован с `package.json` (нет записи/resolved/integrity, версия вне диапазона, недостижимые или лишние записи) |
| `GRAPHIFY_VERSION_DRIFT` | `.venv` отличается от `requirements-tools.txt` |
| `NODE_SQLITE_UNAVAILABLE` | `node:sqlite` недоступен в утверждённом runtime (ADR) |

Сверка `.venv` на этой машине (read-only): `graphifyy` `0.9.102` = pin,
`tree-sitter-sql` `0.3.11` = pin → `MATCH`, без установки и изменений `.venv`.

## Что осталось непроверенным

- Mac: `node:sqlite` и runtime `22.22.0` на Mac — `NOT_RUN` (спайк был на
  `v26.12.0`); проверка за платформой Mac.
- Linux: все проверки runtime — `NOT_RUN`.
- CI: образ `node:22.22.0` изменён статически; pipeline на нём не запускался —
  `NOT_RUN`.
- `npm ci` не выполнялся (запрещено сетью/установкой в этой задаче);
  воспроизводимость подтверждена read-only анализом lock.
