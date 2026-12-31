# EU7: приёмка окружения macOS, 09.11.2026

## Вердикт

**NOT_ACCEPTED / COMPLETED_WITH_FAILURES.** Проверки выполнены на macOS 27.2
(`26B123`), darwin arm64, без GUI и продуктового host/build. Три теста падают;
bootstrap отказывает из-за дрейфа расширений. Это результат Mac, не Windows.
Этап 14 плана контекста и телеметрии не закрыт.

Исследованные ревизии: control-plane `450ef17`, charts-autotests `7cc7168`.
Оба main синхронизированы fast-forward после изучения новых удалённых коммитов.
Существовавшие локальные отчёты об установщике и их секция статуса сохранены,
но не включены в публикацию EU7. Исходники продукта не менялись.

## Runtime и воспроизводимость

Все команды приёмки выполнены с Node `22.22.0`, npm `11.20.0`:

```text
env PATH="$PWD/.reports/env/runtime/eu7-bin:$PATH" node <команда>
```

Это локальный ignored runtime, а не глобальное переключение OpenCode или shell.
Вне указанного окружения прежний Node `26.12.0` сохранён. nvm на Mac не найден;
установленный Homebrew Node 22 имеет другую версию. Поэтому официальный архив
`node-v22.22.0-darwin-arm64.tar.gz` загружен с проверкой TLS и SHA-256 по
`SHASUMS256.txt`: `5ed4db0fcf1eaf84d91ad12462631d73bf4576c1377e192d222e48026a902640`.
В локальном bin Node ссылается на распакованный runtime, npm — на существующий
npm CLI. Глобальные PATH, конфиги и зависимости не изменялись.

`npm ci` — NOT_RUN: bootstrap подтвердил наличие lock-зависимостей и integrity
248 записей; переустановка для этой проверки не потребовалась.

## Bootstrap, snapshot и сравнение

Локальные evidence находятся в `.reports/env/`:

| Проверка | Результат | Evidence |
| --- | --- | --- |
| Bootstrap до refresh | REFUSED: GRAPHIFY_INDEX_STALE и GLOBAL_EXTENSION_DRIFT | `mac-eu7-bootstrap.json` |
| Bootstrap после refresh | REFUSED: только GLOBAL_EXTENSION_DRIFT; runtime и index PASS | `mac-eu7-bootstrap-after.json` |
| Doctor snapshot | exit 0, снимок сохранён | `mac-eu7.json` |
| Doctor compare с Windows EU7 | exit 2, DRIFT; platformVerdict NOT_ASSESSED | `mac-eu7-compare.json` |
| Doctor extensions | exit 2, DRIFT | `mac-eu7-extensions.json` |

Windows basis: `docs/slider-diagram-autotests/snapshots/windows-2026-11-09-eu7.json`.
Совпали `runtime.node`, `hooks.phases`, `disks.state`, `disks.reports`.
Ожидаемые различия платформы: `runtime.platform`, `runtime.arch`, `runtime.osRelease`.
Остальные 14 различий: `runtime.npm`, `runtime.git`, `repos.controlPlane`,
`repos.chartsAutotests`, `dependencies.framework`, `dependencies.bitrix`,
`dependencies.playwright`, `graphify.installed`, `graphify.receipt`,
`clients.versions`, `clients.mcpDeclarations`, `skills.project`, `skills.global`,
`plugins.global`. Различие не обязательно означает неисправность: SHA, версии,
неполное наблюдение и содержимое расширений требуют раздельного разбора.

Неполные probes сохранены: Mac git PROBE_INVALID; framework/bitrix и клиенты,
skills/plugins COVERAGE_INCOMPLETE; Graphify pin PIN_INVALID, Windows installed
VERSION_AMBIGUOUS, receipt RECEIPT_NOT_REVALIDATED; MCP CONNECTION_NOT_PROBED.
Bootstrap отдельно даёт Graphify version UNKNOWN/READ_FAILED.
`platformVerdict=NOT_ASSESSED` — поле, которое текущий comparator инициализирует
и не меняет (`scripts/env/contract.mjs:81–97`), а не доказанный PASS платформы.

## Расширения

Найдены 10 EXTRA, 2 MISSING, 6 MODIFIED, 2 INCOMPLETE. Среди MODIFIED есть
обязательный проектный `charts-qa.js`: ожидаемый SHA-256
`938554335e78e419adde5e2436e3bdce2ccbd55c6afd091102f309b0fff9952a`, фактический
`be8342f3ebef1e165479275021cdc502e900b03df868ac5f6215481094574dfa`.
Файл соответствует текущему checkout; реестр под фактический hash не подгонялся.
Остальные MODIFIED — пять inherited Codex system skills. MISSING — inherited
`codex.qa-test-design` и `codex.subagent-orchestrator`. INCOMPLETE — hash
example-org plugin и `codex.ub-mode`. Полный inventory сохранён в JSON.
Расширения не переустанавливались, Windows hashes и локальные конфиги не копировались.

## Регресс

Фактическая команда в zsh с указанным runtime:

```text
node --test --test-concurrency=1 scripts/tests/**/*.test.mjs
```

Exit 1: **482 теста, 475 PASS, 3 FAIL, 4 SKIP, 0 cancelled**, 41,607 с.
Журнал: `.reports/env/mac-eu7-suite.log`. Это фактическая collection команды на
Mac; она не приравнивается к Windows collection 540/521 PASS/19 SKIP.

1. `scripts/tests/env/bootstrap.test.mjs:329–338`: зелёная CLI-фикстура ожидает
   runtime PASS, получает UNKNOWN. Фикстура очищает PATH; POSIX npm probe
   запускает `npm --version` через PATH, тогда как Windows использует абсолютный
   npm CLI. Результат не скрывался ослаблением assertion.
2. `scripts/tests/graphify/profiles.test.mjs:75–77`: ERR_MODULE_NOT_FOUND для
   `scripts/graphify/owned-process.mjs` в fixture. Copy-list фикстуры не включает
   эту зависимость runner. Успешный реальный refresh не отменяет падение теста.
3. `scripts/tests/opencode/telemetry-consent-policy.test.mjs:21–24`:
   HOME_ANCESTOR_IS_SYMLINK. Фикстура создаётся под os.tmpdir(); на Mac `/var`
   разрешается в `/private/var`. Полный механизм выбора ancestor дополнительно
   не квалифицирован; symlink guard не отключался, согласие не переключалось.

Четыре SKIP относятся к Windows killer spawn, Windows killer lifecycle,
Windows real-refresh phase measurements и Windows browser-cache case-sensitivity.
Два последних явно объясняют платформенную границу; первые два помечены SKIP
без отдельного текста причины. Пропуски не объявлены выполненными проверками.

## Graphify

Штатные `node scripts/graphify-workspace.mjs --ensure <repo>` завершены exit 0
без увеличения лимита extract 180000 мс:

| Репозиторий | Source SHA | Результат | Узлы / документы | extract_worker |
| --- | --- | --- | --- | --- |
| charts-autotests | `7cc7168` | READY / CURRENT / PARTIAL | 7744 / 1374 | 23,270 с |
| slider-charts-core | `16f632f` | READY / CURRENT / PARTIAL | 10956 / 119 | 23,910 с |

Время — измеренная фаза worker из registry, не полная длительность команды.
Логи: `mac-eu7-graphify-fw.log`, `mac-eu7-graphify-core.log`.
Control-plane также refreshed: 6097 узлов, 3660 документов на исследованной
ревизии; реальные MCP graph_stats и query по bootstrap вернули ответ.
Query PARTIAL/truncated не доказывает полноту зависимостей. Snapshot doctor
сам соединение MCP не проверяет; его UNKNOWN сохранён независимо.

## Ограничения и следующий шаг

Pre-task: branches/secrets PASS, WARN о трёх прежних installer-изменениях;
Graphify CURRENT/PARTIAL. Hook выполнен до финального snapshot, но после части
диагностических команд. Pre-edit выполнен перед документационными изменениями.
Карта не регенерировалась: маршруты и код в этой задаче не менялись.

Post-task завершён exit 0: branches/secrets PASS, Graphify CURRENT/PARTIAL
(6107 узлов / 3670 документов после добавления отчёта); WARN о четырёх путях
рабочего дерева — новый отчёт и три сохранённых прежних installer-изменения.
Лог: `.reports/env/mac-eu7-post-task.log`.

GUI, продуктовая установка, native hosts, Bitrix — NOT_RUN. Telemetry toggle,
модель, provider, credentials, глобальные конфиги не изменялись. Собственные
диагностические команды завершены; пользовательские процессы не закрывались.

Для повторной приёмки нужны исправления переносимости трёх фикстур и отдельное
решение по extension registry/hash. В этой acceptance-задаче их автоматически
не исправляли. Windows-исполнитель должен читать этот результат после fetch,
сохранив собственный платформенный вердикт. Локальный ready-маркер означает
готовность отчёта, **не успешную приёмку**.

## Повторная проверка после исправлений, 09.11.2026

По прямому указанию пользователя «исправляй» устранены причины трёх падений
и обязательного extension drift. Предыдущие результаты выше сохранены как
история первого прогона, а не описание текущего состояния.

- Bootstrap CLI-фикстура на POSIX получает изолированный `bin/npm` с явной
  версией `11.20.0`, исполняемый текущим Node. Системные git/python/pwsh по PATH
  по-прежнему недоступны. Production npm-проба не менялась; Windows сохраняет
  абсолютную npm-cli пробу.
- Profiles-фикстура копирует реальную зависимость `owned-process.mjs`, как
  существующая publication-фикстура. Сам refresh не подменён и не пропущен.
- Consent-фикстура использует `realpath` тестового tmp-корня: системный macOS
  `/var` является ссылкой на `/private/var`. Production symlink guard не менялся.
  Дополнительный отрицательный тест требует `HOME_ANCESTOR_IS_SYMLINK` при
  специально созданном symlink-предке.
- Ожидаемый hash plugin оказался точным hash CRLF-варианта текущего Git-файла,
  а Mac checkout имеет LF. Вместо подгонки одного платформенного хеша реестр
  закрепляет оба побайтовых варианта (`sha256` и `sha256Crlf`). Новый тест сверяет
  оба с исходником, требует DRIFT после изменения кода и проверяет ограничения
  схемы. Ни plugin, ни глобальные расширения не переписывались.

Влияние: `compareExtensions` вызывается bootstrap и doctor; schema расширена
одним необязательным полем только для проектного plugin. Старые записи остаются
валидными, обязательные missing/modified/incomplete по-прежнему дают DRIFT.
Переносимость LF/CRLF проверена тестами на Mac, но реальный Windows-прогон этих
правок — NOT_RUN. Карта не перегенерирована: маршруты и границы модулей прежние.

Исходные три ошибки повторно воспроизведены до правок:
`.reports/env/mac-eu7-fix-before.log` (3 FAIL). Два новых extension-теста сначала
дали 2 FAIL (`mac-eu7-extension-before.log`). После исправления точечный прогон
43/43 PASS; первый полный повтор — 484 / 480 PASS / 0 FAIL / 4 SKIP.
Финальный прогон с дополнительным отрицательным symlink-тестом фиксируется
в `.reports/env/mac-eu7-fix-suite-final.log`.

`bootstrap --check` теперь **READY, exit 0, codes=[]**: runtime и 248 lockfile
packages PASS. UNKNOWN сохранены для Graphify-version (`READ_FAILED`) и двух
унаследованных extension-хешей (`EXTENSION_INCOMPLETE`). Doctor extensions:
**INCOMPLETE, не DRIFT**; 10 EXTRA, 2 MISSING, 5 MODIFIED, 2 INCOMPLETE — только
унаследованные записи, обязательный plugin совпадает.

Evidence: `.reports/env/mac-eu7-fix-bootstrap.json`,
`mac-eu7-fix-extensions.json`, `mac-eu7-fixed.json`, `mac-eu7-fix-compare.json`
в том же каталоге. Snapshot остаётся DEGRADED; compare с Windows — DRIFT и
NOT_ASSESSED. Это не превращено в полную эквивалентность окружений. Исправление
блокеров имеет отдельный scoped-вердикт; этап 14 не закрывается.

Node `22.22.0` / npm `11.20.0` по-прежнему выбраны только для проверочных команд
через ignored runtime bin. Глобальные настройки, telemetry consent, GUI,
продуктовая установка, native hosts и Bitrix не затронуты.

## Повторная приёмка EU7 — принята, 09.11.2026

По подтверждению пользователя Mac-часть EU7 переведена из NOT_ACCEPTED в
**ACCEPTED** как отдельная платформенная приёмка (правило плана: результат
одной платформы не переносится на другую). Записи выше сохранены как история
первого прогона и исправления, не как текущее состояние.

Сверка с критериями smoke EU7 плана:

| Критерий | Результат на Mac |
| --- | --- |
| `doctor snapshot` | Выполнен; observationStatus DEGRADED с задокументированной причиной |
| `bootstrap --check` | READY, exit 0, codes=[] |
| `graphify-workspace --ensure` | READY; freshness CURRENT; extraction PARTIAL (6110 узлов) |
| pre-task hook | exit 0; WARN только о записях рабочего дерева |
| bitrix + desktop-qa тесты | Полный PASS: внутри регресса 485 / 481 PASS / 0 FAIL / 4 SKIP |
| `check-portable-paths` | FAIL=0; WARN=159 только в документации |
| `doctor compare` | Выполнен; расхождения перечислены явно (DRIFT, platformVerdict NOT_ASSESSED) |

Остаточные ограничения задокументированы и по правилам EU5/EU7 вердикт не
меняют: унаследованные extension-записи (10 EXTRA / 2 MISSING / 5 MODIFIED /
2 INCOMPLETE, 2 из них без хешей), UNKNOWN graphify-version `READ_FAILED`,
compare NOT_ASSESSED текущей реализацией comparator. Windows-часть EU1–EU7
принята Windows-исполнителем независимо. GUI, установка продукта, native
hosts и Bitrix в smoke EU7 не входят и остались NOT_RUN. Дополнительное
evidence: `.reports/env/mac-eu7-fix-paths.log`.
