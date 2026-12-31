# EU1: снимок окружения и сравнение

Назначение — диагностика окружения, не приёмка продукта и не bootstrap.
Запускать из корня `slider-charts-control-plane` установленным Node.js:

```text
node scripts/env/doctor.mjs snapshot
node scripts/env/doctor.mjs snapshot --output .reports/env/windows-review.json
node scripts/env/doctor.mjs compare .reports/env/windows-review.json .reports/env/mac-review.json
node --test scripts/tests/env/doctor.test.mjs
```

`snapshot` создаёт **новый** JSON внутри `.reports/env/`; по умолчанию имя
`<platform>-<hostId>.json`. Существующий файл не перезаписывается: для следующего
снимка явно задать другое имя. `hostId` — первые 16 hex-символов SHA-256 имени
машины, не исходное имя. Это псевдоним, не криптографическая анонимность.
`compare` только читает два явно указанных файла; ничего не сохраняет.

## Формат v1

Контракт `environment-snapshot-v1`, `schemaVersion: 1`, `capturedAt` (UTC ISO),
`hostId`, закрытый набор `observations`. Неизвестные поля, пропущенные группы,
duplicate JSON keys и подменённая политика сравнения отклоняются.
Самозаявленный известный статус с null checksum, неизвестной freshness или
неизвестным enabled также отклоняется: такие данные должны иметь статус
`DEGRADED`/`UNKNOWN`, а не создавать ложное совпадение.

Каждое наблюдение содержит:

- `status`: `OBSERVED` (факт), `DECLARED` (только конфигурация), `UNKNOWN`
  либо `DEGRADED` (нет достаточного наблюдения или доступна лишь часть);
- `reason`: стабильный код причины при `UNKNOWN`/`DEGRADED`, иначе `null`;
- `origin.kind` и `origin.source`: тип источника и символический путь;
- `policy`: `EXACT` либо `PLATFORM`, закреплена кодом контракта;
- `value`: безопасно выбранные поля или `null`. Частичный inventory сохраняет
  известные записи, но остаётся `DEGRADED`. `sha256: null` означает, что имя
  известно, но bytes не прочитаны/не доказаны (например, unsafe link).

Пути в provenance обозначены `$REPO`, `$FRAMEWORK`, `$HOME`, без абсолютных
путей конкретного ПК. Root — текущий рабочий каталог. Framework разрешается
существующим `resolveLocalWorkspaces` из hook layer, включая Git common-dir
и локальный override. При ошибке resolver — `RESOLVER_UNAVAILABLE`, без
молчаливого исследования другого checkout.

| Группа | Наблюдаемые факты и границы |
| --- | --- |
| `runtime.*` | Node текущего процесса; npm/git только `--version`; OS release, платформа, архитектура. Timeout 4 с, ограниченный stdout; сырые ошибки не сохраняются. |
| `repos.*` | SHA и dirty обоих writable repo. Git с `GIT_OPTIONAL_LOCKS=0`, без fetch/push/refresh. Dirty — не content fingerprint. |
| `dependencies.*` | Framework и собственные `tools/bitrix-runtime`, `tools/playwright-mcp-runtime`: raw SHA-256 lock и package manifest, число lock packages, `engines.node/npm`, `.nvmrc`. `installedSha256` — агрегат хешей **установленных package.json**, а не всей библиотеки. Отсутствующие/unsafe package metadata делают observation частичным. Optional OS-specific packages могут давать hash drift: это повод для review, не product FAIL. |
| `graphify.*` | Pin и hash `requirements-tools.txt`; metadata версии `graphifyy` в `.venv`; schema/source SHA/freshness/extraction **сохранённого** registry receipt. Несколько dist-info — `VERSION_AMBIGUOUS`. Receipt не ревалидируется: `RECEIPT_NOT_REVALIDATED`, даже если он содержит `CURRENT`. Ни `--ensure`, ни refresh не запускаются. |
| `clients.*` | Версии из metadata известных установленных npm packages, без запуска клиентов. MCP-декларации из глобального/проектного OpenCode JSON/JSONC, выбранных полей `configs/mcp`, имён MCP sections Codex TOML (`codex.<name>`). Необычный формат/непрочитанный источник не превращается в connection proof. Соединения всегда `UNKNOWN / CONNECTION_NOT_PROBED`. |
| `skills.*` | Имена и raw SHA-256 `SKILL.md` в `.agents/skills`, `~/.codex/skills` (также `.system`), `~/.agents/skills`, `~/.config/opencode/skills`. Links не разыменовываются, неизвестные каталоги помечаются частичными. Полный effective discovery клиента/плагины сторонних skills не аттестуются. |
| `plugins.global` | Файлы проектного `.opencode/plugins`, глобальных `~/.config/opencode/plugin[s]`, npm plugins из `plugin`/`plugins` глобального OpenCode config. Для npm package — агрегат package.json и JS/TS source в известных cache/config node_modules, без исполнения. Унаследованное снаружи помечается `inherited: true`. Недоступный package: имя + null hash; произвольные URL/file plugin refs не открываются. Transitive node_modules и не-JS/TS runtime assets не хешируются. |
| `hooks.phases` | Включённые непустые канонические фазы и hash выбранных phase declarations; не доказательство фактического исполнения hook клиентом. |
| `disks.*` | Read-only Win32 LogicalDisk DriveType, Darwin mount local/network flags либо известные Linux statfs типы, по ближайшему существующему предку `~/.local/state` и `.reports`. Это не проверка ACL, SQLite, sync-agent или готовности будущего store; неизвестный тип остаётся `DEGRADED`. |

Отсутствующий стандартный inventory root не трактуется как доказанный пустой
effective набор всех расширений. Неподдержанные discovery/overrides не
исполняются; `COVERAGE_INCOMPLETE` явно ограничивает охват. Значения переменных
окружения, headers, URLs, provider/model/auth и содержимое конфигураций в
JSON не попадают. Конфигурация читается только для перечисленной выборки.

## Сравнение и exit codes

Результат `environment-comparison-v1`: `drift`, `expectedDifferences`,
`incomplete`, `matching`; `platformVerdict` всегда `NOT_ASSESSED`.
Изменения ОС/архитектуры/release ожидаемы; абсолютные пути вообще не входят
в сравниваемые значения. Изменения Node/npm/git, lock/runtime metadata,
плагинов, skills, фаз, repo SHA и остальных фактов считаются `DRIFT`.
Смена статуса подтверждённого наблюдения на декларацию тоже видна.
Порядок inventory несущественен; дубликаты ID запрещены.

| Код | Значение |
| --- | --- |
| 0 snapshot | Файл записан; это **не** утверждение о полноте окружения. Проверить observation statuses. |
| 0 compare | `COMPARABLE`: достаточные известные значения совпали с учётом ожидаемых различий. Не platform/product PASS. |
| 1 | Неверный/небезопасный вход, usage, схема или ошибка записи. Stderr — только `ENV_DOCTOR_*`, без raw exception. |
| 2 compare | Существенный `DRIFT`; неполнота дополнительно остаётся в `incomplete`. |
| 3 compare | `INCOMPLETE`, существенный drift не обнаружен, но неизвестное осталось. |

Self-compare реального snapshot ожидаемо даёт 3 из-за непроверенных MCP
connections и других gaps. Два `UNKNOWN`, одинаковые пустые недоказанные
наборы или `null` **не** доказывают унификацию. Compare не печатает входные
значения, только ID различий, категории и статусы/фиксированные причины.

## Безопасность и воспроизведение на Mac

Файлы читаются bounded (4 MiB; package metadata 256 KiB), только regular
single-link files, с проверкой parents, handle/path identity и stability.
Symlink/junction/hardlink, auth/secret-like paths, malformed JSON и duplicate
keys отвергаются. Глобальные config JSONC допускают comments/trailing commas;
входные snapshots — только строгий JSON. Plugin code inventory ограничен
1000 файлами/16 MiB/глубиной 12. Проверка links/stability — fail-closed
диагностика, не OS sandbox против привилегированного concurrent writer.

На Mac получить тот же принятый код через Git, запустить snapshot с новым
именем в `.reports/env/`. Санитизированный Windows JSON передавать отдельно
через разрешённый канал; не коммитить snapshot и не переносить auth/config.
Затем выполнить compare обоих JSON и сохранить stdout по явному действию.
Mac/Windows результаты не объединять в PASS. Linux в EU1 не запускался.

Doctor не подключается к MCP, не обращается к сети, не создаёт runtime/locks,
не устанавливает пакеты, не меняет конфиги, службы, Graphify или permissions.
Единственная запись — явно вызванный `snapshot`, только `.reports/env`.
