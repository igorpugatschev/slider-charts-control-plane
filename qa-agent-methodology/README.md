# QA Agent Methodology

Навигация: [правила модуля](AGENTS.md), [навык тест-дизайна](skills/qa-test-design/SKILL.md), [расширение think-cell](knowledge/qa-methodology/extensions/think-cell/README.md), [использование source intelligence](docs/source-intelligence.md).

Переносимая персональная методологическая база для QA-агентов. Универсальное
ядро не содержит правил, окружений, тестовых данных или решений конкретного
целевого проекта. Опциональные внешние reference extensions хранят
source-backed знания об эталонных продуктах отдельно и требуют явного
подтверждения применимости к тестируемому продукту.

## Состав

- `skills/qa-test-design/` — Codex skill проектирования и ревью тестов;
- `knowledge/qa-methodology/` — карточки методик, taxonomy, conflicts и evals;
- `knowledge/qa-methodology/extensions/think-cell/` — source-backed domain
  extension для сравнительного тест-дизайна продуктов, ориентированных на
  think-cell, без подмены универсальной методологии;
- `scripts/export-from-codexcli.mjs` — одностороннее обновление переносимой
  проекции из локального `slider-charts-control-plane`;
- `scripts/validate.mjs` — schema, leakage, relations, retrieval и portability
  gate;
- `scripts/install.mjs` — установка skill в персональный каталог Codex;
- `docs/codex-installation-and-usage.md` — инструкция для Codex по установке,
  настройке и регулярному применению методологии;
- `templates/project-adapter/` — минимальный профиль отдельного проекта;
- `docs/codemap/` — синхронная интерактивная карта репозитория.

## Подготовка окружения

1. Установить Git, Node.js 20+ и Codex.
2. Получить рабочую копию `slider-charts-control-plane` и переключиться на `main`.
3. Перейти в `qa-agent-methodology/`.
4. При необходимости настроить локальный source-intelligence маршрут проекта
   (конкретный инструмент определяет проект).

Секреты, коммерческие PDF и проектные исходники в этот репозиторий не входят.

## Проверка

```bash
npm test
```

Команда проверяет структуру plugin, skill, 56 универсальных knowledge cards,
связи taxonomy, think-cell behavior catalog и evaluation corpus, отсутствие
project leakage и согласованность codemap.

## Установка в Codex

```bash
node scripts/install.mjs
```

По умолчанию автономный bundle копируется в
`${CODEX_HOME:-~/.codex}/skills/qa-test-design`. В него входят skill, 56
карточек методологии, taxonomy/conflicts/evaluation corpus и Codex runbook.
Для проверки без записи:

```bash
node scripts/install.mjs --dry-run
```

После установки откройте новую задачу Codex, чтобы discovery перечитал skill.

Полный порядок для чистого ПК, включая personal plugin marketplace,
source intelligence и ежедневный QA-цикл: [docs/codex-installation-and-usage.md](docs/codex-installation-and-usage.md).

## Подключение к проекту

Скопируйте `templates/project-adapter/` в выбранный проект и заполните только
проектные сведения: repositories, environments, terminology и evidence policy.
Универсальные методики не копируются в проект.

## Source intelligence

Зарегистрируйте каталог `slider-charts-control-plane/qa-agent-methodology` как
отдельный scope в source-intelligence инструменте проекта и выполните обычную
ручную индексацию. Агент использует индекс для поиска карточек и связей, а
tracked JSON — для exact-content verification.

## Обновление внутри slider-charts-control-plane

Методология изменяется непосредственно в этом локальном модуле. При обновлении
knowledge source при необходимости выполните односторонний экспорт:

```bash
node scripts/export-from-codexcli.mjs \
  --source-dir /path/to/authoritative/qa-methodology \
  --redaction-map /path/to/local-redaction-map.json
npm test
```

Экспорт разрешает только утверждённый набор source paths, удаляет project-only
example links, нейтрализует несколько явно известных project phrases и затем
fail-closed проверяет весь результат. Обратная синхронизация автоматом не
выполняется.

## Git ownership

У модуля нет собственного `.git` и отдельного remote. Все изменения
фиксируются и отправляются только через родительский `slider-charts-control-plane/main`.
