# Минимальная телеметрия агента Slider Diagram

Телеметрия — необязательный наблюдатель, а не гейт QA и не память требований.
Она не меняет результат инструмента, product verdict, пользовательскую приёмку
или разрешение публикации. Отсутствие события не доказывает отсутствие действия.
Контракт: `slider-diagram-agent-telemetry-v1`; план — [этапы 12–14](plans/source-intake-memory-telemetry-plan.md).
Канон анализа и развития — [методология телеметрии ИИ-агентов](agent-telemetry-methodology.md).

## Хранение и включение

Один локальный каталог на физический ПК, общий для сессий и worktree:
`~/.local/state/slider-diagram-agent-telemetry/`. Override — переменная
`SLIDER_DIAGRAM_TELEMETRY_HOME` или явный `--home`. Здесь находятся `config.json`
и SQLite/WAL `events.sqlite3`; единственный драйвер — встроенный `node:sqlite`.
Новых npm-зависимостей и альтернативного платформенного драйвера нет.

По умолчанию `enabled=false`. Без конфигурации наблюдатель не создаёт ни каталог,
ни базу. Запрос `status` также ничего не включает. `enable` — отдельное решение
пользователя, не автоматическое действие установки, теста или агента:

```text
node scripts/agent-telemetry/cli.mjs status
node scripts/agent-telemetry/cli.mjs enable
node scripts/agent-telemetry/cli.mjs disable
node scripts/agent-telemetry/cli.mjs report --days 7
node scripts/agent-telemetry/cli.mjs prune
node scripts/agent-telemetry/cli.mjs prune --apply
node scripts/agent-telemetry/cli.mjs maintain
```

`disable` сохраняет данные; отчёт после него доступен только для чтения. `prune`
без `--apply` — dry-run. Применённая очистка удаляет не более 200 устаревших
событий за вызов; `maintain` дополнительно выполняет `wal_checkpoint(PASSIVE)`.
Retention — 30 дней. Лимит события — 4 КиБ, суммарный предел DB/WAL/SHM —
100 МиБ, проверяемый перед записью с запасом для транзакции. При достижении
предела новые записи отвергаются, но работа QA продолжается. Автоматического
удаления базы или обхода ограничения нет; обслуживание переполненного внешним
процессом файла требует отдельной диагностики.

Каталог получает POSIX `700`, файлы — `600`. Проверяются symlink-компоненты
пути и symlink/hardlink файлов, UNC, известные сетевые типы ФС и имена
распространённых синхронизируемых каталогов. Это не универсальное обнаружение
всех sync-провайдеров и нестандартных mounts. Windows возвращает
`ACL_NOT_QUALIFIED`: POSIX-тест не доказывает настройку Windows ACL.
Неизвестная версия `PRAGMA user_version` даёт `SCHEMA_UNSUPPORTED`, а не
пересоздание базы.

## Какие сведения допустимы

В базе находятся только SHA-256-псевдонимы session/call/source, тип события,
нормализованная категория инструмента, конечный статус и наблюдаемый интервал.
Псевдонимизация не является анонимизацией. Строгий allowlist отвергает неизвестные
поля, в том числе вложенный payload. Не сохраняются prompts, ответы, команды,
аргументы, тексты ошибок и stack traces, содержимое файлов, Bitrix-контент,
вложения, токены, cookies или скрытые рассуждения.

Схема версии 1: `sessions`, `events`, `context_versions`, `collector_health`,
`review_annotations`, `slider_context_references`. Последняя таблица хранит
только `(store_id,event_id)`; review annotation предусматривает хеш, а не текст.
Наличие таблицы не означает наличие данных или доказанное применение правил.
Снимки usage не выдумываются: этот collector их не получает.

## Наблюдатель OpenCode

Расширен существующий [.opencode/plugins/charts-qa.js](../../.opencode/plugins/charts-qa.js),
второго плагина нет. Observer находится в
[`scripts/agent-telemetry/observer.mjs`](../../scripts/agent-telemetry/observer.mjs).
До включения он не загружает `node:sqlite`. Ошибки telemetry перехватываются
отдельно; ошибки штатного pre-task и path gate по-прежнему передаются клиенту.

Пара before/after сопоставляется по session ID и call ID. Реальный V2-клиент
передаёт идентификатор вызова в поле `event.id` (подтверждено на opencode
v2.2.6); адаптер `plugin-compat.mjs` принимает `callID ?? id`. Только полная пара
получает `duration_ms` и `measurement=hook_observed_interval`. Это интервал
между наблюдениями hooks, не чистое время инструмента. Пропущенная пара, другой
инструмент или отсутствующий call ID дают `INCOMPLETE` без выдуманной длительности.
Ограничены очередь записи (64), ожидающие пары (1024) и срок ожидания (10 минут).
Незавершённые пары при dispose отмечаются incomplete, очередь освобождается.

Контрактные тесты V1/V2 используют fixtures. Наличие идентификатора вызова
подтверждено на реальном клиенте opencode v2.2.6 (поле `event.id`), запись
`node:sqlite` — фактическими событиями на Windows/Node 22.22.0; hook overhead
и другие версии клиента требуют отдельной квалификации. Если runtime не
поддерживает драйвер, observer деградирует,
а не переключается на другой SQLite-драйвер и не ломает QA. Перезапуск,
reload клиента и глобальное включение автоматически не выполняются.

## Явная привязка задачи и фазы

Без привязки `taskId` и `phase` остаются `null`. Они не извлекаются из prompts,
путей или соседних сессий. Только после прямого указания пользователя:

```text
node scripts/agent-telemetry/bind.mjs --session <id> --task 28554 --phase context-review --evidence-ref <основание>
```

Привязка одноразовая, требует evidence reference и сохраняет его хеш. Повтор
отвергается (`BIND_ALREADY_DONE`). Старые события не переписываются; сама
сессионная привязка не доказывает, что каждое старое событие относится к задаче.
Фазы: `context-review`, `product-testing`, `post-fix-regression`,
`release-regression`, `analysis`, `implementation`, `verification`,
`publication-review`.

## Связь с памятью без копирования содержимого

[`slider-context`](slider-context.md) помещает event ID в durable outbox в той
же транзакции, что изменение памяти. Доставка опциональна:

```text
node scripts/agent-telemetry/cli.mjs sync-context --memory-home <локальный-каталог-памяти>
```

Порядок: context commit → outbox → telemetry reference commit → ACK. Потеря ACK
безопасна: повторная доставка идемпотентна. ACK не создаёт новую ревизию и не
порождает рекурсивное событие. Недоступная telemetry не отменяет context commit.
API `pendingTelemetry`, `ackTelemetry`, `resolveTelemetryReference` доступны
через существующий loopback-сервис и клиент. Ошибки разрешения ссылок:
`EXPIRED`, `UNKNOWN`, `AUTH_BLOCKED`, `UNAVAILABLE`; без tombstone неизвестная
ссылка остаётся `UNKNOWN`, а не объявляется истёкшей.

## Анализ сессии и карточка review

Этап 13 использует уже сохранённые наблюдения. Он не читает карточки задач,
не включает сбор и не меняет verdict, approvals или разрешение публикации:

```text
node scripts/agent-telemetry/analyze.mjs --session <id-или-SHA256> --days 7 --out .reports/agent-telemetry/analysis.json
node scripts/agent-telemetry/evaluate.mjs --analysis .reports/agent-telemetry/analysis.json --review .reports/agent-telemetry/review.json
```

`analyze` открывает SQLite только для чтения, в том числе после `disable`.
`--home <каталог>` выбирает явный локальный store. Отсутствующая база даёт
`source_status=NO_DATABASE`, `association=EMPTY` без создания home/базы.
У существующей базы `source_status=READ_ONLY`. Допустимый период CLI — целое
число от 1 до 30 дней. Для offline-экспорта есть `--snapshot <JSON-файл>`;
его нельзя совмещать с `--home`. Выходные файлы создаются только как новые,
существующий анализ или review не перезаписываются.

Атрибуция — отдельный результат: `VERIFIED_STAGE`, `MIXED_SESSION`, `UNBOUND`
или `EMPTY`. Одна известная задача не присваивается оставшимся непривязанным
событиям. Конфликтующие задача/фаза, пропуски и обрезка явно сохраняются.
При смешанной или неподтверждённой атрибуции все критерии дают только
`INSUFFICIENT_DATA` либо `NOT_APPLICABLE`. Количество вызовов, загрузок skill
и наблюдаемые интервалы не являются оценкой качества или соблюдения правил.

Карточка schema 1 содержит `scope`, критерии с обязательным владельцем
(`agent`, `product`, `tool`, `environment`, `request`, `observability`,
`unknown`) и **одно** `next_improvement`. Для `unknown` требуется пояснение.
По умолчанию это `INTERIM`, то есть промежуточный разбор активной фазы.

Для фактов исполнителя можно передать `--facts <JSON-массив>`. Элемент
содержит `criterion_id`, `fact`, `status`, `owner`, `action` и
`evidence: {id, path, sha256}`. Оценочные статусы `FULFILLED`/`DEFICIENCY`
допустимы только при `VERIFIED_STAGE` и явном evidence; для недостатка
обязательно действие. Хеш текста утверждения не заменяет доказательство.

CLI `evaluate` до создания карточки проверяет существование обычных файлов
evidence и настоящий SHA-256 их байтов, включая анализ и основания FINAL.
Относительные пути разрешаются от текущего рабочего каталога. Отсутствие
файла (`EVIDENCE_UNAVAILABLE`) или несовпадение (`EVIDENCE_HASH_MISMATCH`)
не оставляют новую карточку; review не может затереть собственный источник.
Pure API `evaluateAnalysis` и `validateReviewCard` проверяют структуру,
а не файловую систему — для файловой проверки есть `verifyReviewEvidence`.

Итоговый разбор требует отдельного структурированного основания:

```text
node scripts/agent-telemetry/evaluate.mjs --analysis <анализ.json> --review <новый-review.json> --finality final --final-basis <основание.json>
```

В JSON основания три поля: `tests`, `docs`, `cleanup`; каждое —
`{id, path, sha256}` с подтверждением доставки тестов, публикации документов
и очистки. Строка «готово» не принимается. **Целостность файла не доказывает
смысл его содержимого**: исполнитель проверяет эти подтверждения независимо.
FINAL не утверждает продукт, не закрывает фазу и не разрешает Bitrix-публикацию.

## Проверка и границы приёмки

```text
node --test scripts/tests/agent-telemetry/telemetry.test.mjs scripts/tests/agent-telemetry/observer.test.mjs scripts/tests/agent-telemetry/cli.test.mjs scripts/tests/slider-context/telemetry-outbox.test.mjs scripts/tests/opencode/client.test.mjs
node --test scripts/tests/agent-telemetry/evaluate.test.mjs scripts/tests/agent-telemetry/analysis-integration.test.mjs
```

Тесты используют изолированные каталоги ignored `.reports/`, не включают
телеметрию пользователя и не привязывают его сессии. Покрыты выключенность,
privacy/лимиты, bind, dry-run, retention, schema/symlink-отказы, пропущенные
пары, неизменность результата инструмента и gates при отказе collector,
durable outbox и повтор после потери ACK. Анализ/review дополнительно проверяют
полную атрибуцию, typed отсутствие базы, чтение после disable, отсутствие
оценки по счётчикам, реальное evidence/SHA и три основания FINAL.
Переносимый unit/HTTP PASS не
заменяет Windows ACL, реальный клиент, Bitrix или native host qualification.

### Локальная неграфическая квалификация

```text
node scripts/agent-telemetry/qualify.mjs --output .reports/agent-telemetry/qualification/local.json
node --test scripts/tests/agent-telemetry/qualification.test.mjs
```

Скрипт использует только собственные временные каталоги внутри ignored
`.reports/agent-telemetry/qualification/`. Пользовательский home не включает,
сессии не привязывает, GUI/Bitrix/OpenCode не запускает. После работы закрывает
свой memory-сервис, SQLite-соединения и удаляет свой временный каталог.
Для повторяемости можно задать `--samples` от 10 до 1000 (по умолчанию 120).

Бюджеты заданы в `QUALIFICATION_LIMITS` до измерения: cold start memory <5000 мс,
P95 выключенного observer <5 мс, P95 включённого <25 мс, максимум <250 мс.
Измеряется wall interval standalone Node observer, включая запись collector,
не чистое время инструмента и не overhead реального клиента. Общий успешный
результат — `SCOPED`, не `PASS` всей квалификации. В отчёте отдельно остаются
`NOT_RUN` для реального клиента, native hosts, live Bitrix, фактической цепочки
фаз и одинаковости окружений. [Первый Mac-прогон](source-intake-local-qualification-2026-11-06.md).
