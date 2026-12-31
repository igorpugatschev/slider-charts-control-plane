# Инструкция Codex: установка, настройка и регулярное использование

## Назначение

Этот локальный модуль `slider-charts-control-plane/main` подключает к Codex переносимую
QA-методологию. Она помогает
выбирать техники тест-дизайна, строить risk model, определять oracle, размещать
проверки по пирамиде и доказывать достаточность покрытия. Методология не
содержит product-specific требований и не заменяет проектный контекст.

## 1. Установка на чистом ПК

Предусловия: установлен Git, Node.js 20+, Codex и получена рабочая копия
`slider-charts-control-plane`.

```bash
git switch main
cd qa-agent-methodology
npm test
node scripts/install.mjs --dry-run
node scripts/install.mjs
```

Установщик создаёт автономный bundle `qa-test-design` в
`${CODEX_HOME:-~/.codex}/skills/qa-test-design`: skill, references, 56 knowledge
cards, taxonomy/conflicts/evaluation corpus и этот runbook. Он не читает и не
переносит секреты. Замена выполняется через подготовленный staging-каталог с
возвратом предыдущей установленной копии при ошибке. Если ранее установленная
копия была создана этим же установщиком:

```bash
git pull --ff-only origin main
cd qa-agent-methodology
npm test
node scripts/install.mjs --replace
```

После установки или обновления открой новую сессию Codex: skill discovery
выполняется на границе новой сессии.

### Проверка plugin manifest

Репозиторий также является Codex plugin. Перед подключением plugin проверь
manifest штатным validator из установленного Codex:

```bash
<CODEX_SKILLS_ROOT>/plugin-creator/scripts/validate_plugin.py .
```

Персональный marketplace и команда `codex plugin add` зависят от версии Codex.
Codex должен использовать встроенный `plugin-creator` и его актуальный scaffold
flow, а не вручную редактировать `marketplace.json`. Skill-установка выше
остаётся переносимым базовым способом, если plugin marketplace недоступен.

## 2. Настройка проекта

1. Скопируй `templates/project-adapter/project-profile.yaml` в локальный
   agent/control каталог целевого проекта.
2. Заполни repository roots, environment names, терминологию и evidence policy.
3. Не записывай в профиль токены, пароли, cookie или персональные пути, которые
   должны оставаться локальными.
4. Найди и прочитай ближайший `AGENTS.md`; project contract имеет приоритет над
   общей методологией в вопросах write scope, runtime и delivery.

Project adapter добавляет контекст, но не форкает карточки методологии.

## 3. Настройка source intelligence

Если в проекте настроен source-intelligence маршрут:

1. зарегистрируй checkout методологии отдельным проектом;
2. выполни ручную индексацию после clone и после обновления knowledge snapshot;
3. зарегистрируй целевые product/test repositories отдельно;
4. используй индекс сначала для поиска symbols, callers, impacts и tests;
5. точные файлы и SHA проверяй прямым чтением после найденного указателя.

Отсутствие source-intelligence маршрута не блокирует методологию: tracked JSON
и skill остаются каноническим offline fallback. В отчёте укажи причину
fallback.

## 4. Регулярный цикл тестирования

Для каждой нетривиальной задачи Codex выполняет последовательность:

1. **Scope gate** — определить проект, разрешённые репозитории и write/runtime
   boundaries.
2. **Context gate** — прочитать `AGENTS.md`, project adapter и получить
   source-intelligence context: behavior, callers, impacts, tests.
3. **Test basis** — разложить требования на атомарные behaviors, риски,
   неизвестные и lifecycle constraints.
4. **Method retrieval** — выбрать 5–8 карточек по risk tags, techniques и
   coverage criteria; проверить taxonomy и conflicts.
5. **Design** — построить минимальную модель: boundary/domain, decision table,
   state transition, pairwise, property/metamorphic или scenario.
6. **Oracle gate** — отделить accepted expected result от source observation.
   При отсутствии authority использовать `UNKNOWN`/`ORACLE_REQUIRED`.
7. **Layer gate** — назначить каждому кейсу ровно один primary layer; manual и
   visual не объявлять слоями пирамиды.
8. **Runtime gate** — запускать только review-ready пакет с определёнными
   attempt, cleanup и evidence contract.
9. **Verdict** — раздельно выдать design result, framework/deployment issue,
   runtime observation и product verdict.
10. **Completion** — перечислить покрытые риски, exclusions, residual risk,
    тесты и дальнейшие действия.

Пример явного запроса:

```text
Используй qa-test-design. Построй risk model для изменения, выбери минимальный
набор техник, укажи независимый oracle, primary layer каждого кейса и докажи
достаточность покрытия. Не выдавай source observation за product verdict.
```

## 5. Регулярное обновление методологии

Authoritative methodology развивается непосредственно в локальном модуле
`slider-charts-control-plane/qa-agent-methodology`. После принятого изменения при необходимости
обновляется переносимая knowledge projection:

```bash
node scripts/export-from-codexcli.mjs \
  --source-dir /path/to/authoritative/qa-methodology \
  --redaction-map /path/to/local-redaction-map.json
npm test
```

Затем требуется review diff, commit/push родительской ветки
`slider-charts-control-plane/main`, `git pull --ff-only origin main` на другом ПК,
`node scripts/install.mjs --replace` и новая сессия Codex. При изменении
knowledge snapshot повторно индексируется только scope этого модуля.

## 6. Fail-closed условия

Codex останавливает публикацию/установку, если:

- `npm test` не прошёл;
- обнаружена project-specific утечка или секрет;
- source manifest не совпадает с экспортированными файлами;
- skill/plugin validator не прошёл;
- codemap не объясняет callers, impacts и tests изменяемого модуля;
- private personal remote не подтверждён.

Ни один из этих blockers не разрешается снижением oracle, отключением проверки
или копированием product implementation в тест.
