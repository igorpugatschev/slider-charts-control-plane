# Частичная Mac-квалификация intake, памяти и telemetry — 06.11.2026

Статус этапа 14: **SCOPED, не закрыт**. Квалифицирован локальный Node-контур
control-plane, а не продукт Slider Diagram и не реальный клиент OpenCode.
План: [этап 14](plans/source-intake-memory-telemetry-plan.md).

## Среда и границы

- Mac: `darwin arm64`, Node `v26.12.0`, встроенный SQLite `3.54.0`;
  npm `11.20.0`, kernel `27.2.0` по локальному environment snapshot.
- Source control-plane: `80b81d95e09dbbd849e4d7f783709b67302bcac9` плюс
  проверяемые изменения backup/qualification. Framework source:
  `cd36d2d4932e8911200ecf66e05d69d8a23eb25a`, без изменений этой задачей.
- Product payload SHA, product build и native host version: **не измерены**.
  Никакой native PASS этим отчётом не присваивается.
- Windows ранее сообщил Node `22.22.0`; равенство Node/npm и окружений с Mac
  не доказано. Глобальные runtimes/config не менялись.
- Пользовательская telemetry остаётся выключенной. Включались только
  изолированные тестовые каталоги; фактический bind сессий не выполнялся.

Environment doctor сохранил `.reports/env/mac-stage14-2026-11-06.json` со статусом
`DEGRADED`: git probe вернул `PROBE_INVALID`, coverage dependencies неполно.
Старый Graphify receipt из него не доказывает свежесть: актуальная попытка
refresh дала `FALLBACK_REQUIRED/refresh-failed`. Применён scoped source fallback.

## Реальные команды и результаты

```text
node scripts/env/doctor.mjs snapshot --output .reports/env/mac-stage14-2026-11-06.json
node scripts/agent-telemetry/qualify.mjs --output .reports/agent-telemetry/qualification/mac-stage14-2026-11-06.json
node --test scripts/tests/agent-telemetry/telemetry.test.mjs scripts/tests/agent-telemetry/observer.test.mjs scripts/tests/agent-telemetry/cli.test.mjs scripts/tests/agent-telemetry/qualification.test.mjs scripts/tests/slider-context/*.test.mjs scripts/tests/desktop-qa/*.test.mjs scripts/tests/opencode/*.test.mjs
```

Последняя команда: **116 PASS / 0 FAIL / 0 SKIP**. Это контрактные и локальные
SQLite/HTTP/Worker проверки control-plane на Mac, без продуктового host/build.
Отдельная группа backup: **10/10 PASS**.

После интеграции этапа 13 на базе `84386a6` выполнен дополнительный scoped
регресс, не меняющий измерения исходного qualification JSON:

```text
node --test scripts/tests/agent-telemetry/*.test.mjs scripts/tests/slider-context/*.test.mjs scripts/tests/desktop-qa/*.test.mjs scripts/tests/opencode/*.test.mjs
```

**151 PASS / 0 FAIL / 0 SKIP**; в том числе 35 проверок анализа/review:
readonly SQLite после disable, отсутствие базы без создания home, MIXED и
неполная атрибуция, реальные evidence/SHA, FINAL с тремя основаниями.
Полный регресс всех модулей control-plane этим scope не заявляется.

| Область | Фактическое наблюдение | Результат Mac/Node |
| --- | --- | --- |
| Memory cold start | 32,10 мс, бюджет <5000 мс | PASS в scope |
| Attach | Подключение к своему сервису без присвоения ownership | PASS в scope |
| Конкурентные записи | Два запроса с одной expected revision: один commit, один `REVISION_CONFLICT` | PASS в scope |
| Restart | Receipt переживает закрытие/новый старт, replay не дублирует ревизию | PASS в scope |
| Backup/restore | Verify готовой копии, восстановление в новый каталог, прежний store ID | PASS в scope |
| Outbox | Две ссылки доставлены, ACK после telemetry commit; pending пуст | PASS в scope |
| Выключенная telemetry | 120 пар, каталог не создан; P95 0,234 мс, максимум 3,561 мс | PASS в scope |
| Включённый Node observer | 120 событий/120 полных пар; P95 4,184 мс, максимум 7,559 мс | PASS в scope |
| Privacy/failure | Getter args не читался, запрещённый marker не найден в файлах, отказ collector изолирован | PASS в scope |
| Retention | Dry-run не удаляет событие; maintain удаляет одну устаревшую запись | PASS в scope |
| Cleanup | Собственные сервис/соединения закрыты, временный каталог отсутствует | PASS в scope |

Пороги observer заданы **до прогона**: P95 OFF <5 мс, P95 ON <25 мс,
максимум ON <250 мс. Измерен `standalone_node_observer_wall_interval`, не
overhead реального OpenCode. Выборка мала, прогон не является стресс-тестом;
одновременный локальный unit-прогон мог влиять на времена.

## Найденный и устранённый дефект резервного копирования

До исправления manifest брал счётчики исходника до копирования. Commit между
`health` и снимком давал `COUNT_MISMATCH_ITEMS/REVISIONS/EVENTS`. При ошибке
`VACUUM INTO` код переходил на копирование main-файла без WAL; существующий
target мог перезаписываться. Два новых regression-теста реально упали до правки.

Теперь используется асинхронный `node:sqlite backup`, счётчики берутся из готовой
копии, target создаётся эксклюзивно. Ошибка не скрывается fallback-копированием.
Тест с отдельным Worker/SQLite-соединением выполняет 40 записей и проверяет
согласованность backup. Это не доказательство Windows или сетевой ФС.

## Что остаётся NOT_RUN

| Требование этапа 14 | Состояние и причина |
| --- | --- |
| Реальный OpenCode: enabled/disabled hooks, call ID, поддержка `node:sqlite`, overhead | NOT_RUN; unit fixtures и standalone Node этого не доказывают |
| Mac Р-7 Презентации / Р-7 Таблицы / PowerPoint / Excel | Все четыре NOT_RUN; GUI/установка остаются на пользовательской паузе |
| Windows четыре hosts / Linux | NOT_RUN этим Mac; независимая ответственность Windows-писателя |
| Windows ACL / произвольные network/sync mounts | NOT_QUALIFIED; POSIX-проверки не переносятся автоматически |
| Live Bitrix, полный чат, реальные вложения, Wiki/Figma, реальная delta | NOT_RUN; синтетические контракты не заменяют живой intake |
| Фактическая цепочка approved basis → native testing → verdict → targeted regression → user review | NOT_RUN; approvals не выдумывались |
| Bitrix-публикация/read-back | NOT_RUN; требует отдельного пользовательского review/approval |

Для закрытия этапа 14 нужны real-client qualification, живой intake и хотя бы
одна фактическая платформенная цепочка фаз. Этот отчёт их не подменяет и не
снимает пользовательские паузы. Контрактная реализация этапа 13 проверена
отдельно; её review не заменяет недостающие runtime evidence.
