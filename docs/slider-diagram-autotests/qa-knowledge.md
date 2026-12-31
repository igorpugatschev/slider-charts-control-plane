# Память проекта Slider Diagram

Храните три репозитория рядом: `slider-charts-control-plane`,
`slider-charts-qa-docs`, `charts-autotests`. В каждом проверьте ветку,
получите изменения `origin/main` и прочитайте их перед работой. Из корня
control-plane выполните проверку доступности и запрос по нужной функции:

```text
node scripts/qa-knowledge.mjs status
node scripts/qa-knowledge.mjs bundle --feature data-links --task 19112
node scripts/qa-knowledge.mjs bundle --feature conditional-formatting --task 29182
node scripts/qa-knowledge.mjs bundle --case SD-19112-01
node scripts/qa-knowledge.mjs bundle --task 29182 --phase context-review
```

Каталог функций — `slider-charts-qa-docs/docs/onboarding/functionality.md`.
ID функции совпадает с именем файла без `.md`. Номер задачи выбирает этапы
локального `slider-context`. Для поиска страницы дополнительно укажите функцию
или case ID. Поиск читает коммиты HEAD, исключая незакоммиченные изменения.

`items` содержит указатели. Откройте каждую нужную страницу и тест на
указанном SHA. `REFERENCE` означает упоминание ID, не факт выполнения.
`freshness` сравнивает HEAD с удалённым `main`: `CURRENT` — совпадение SHA,
`STALE` — расхождение, `UNVERIFIED` — удалённый SHA не проверен.
`UNAVAILABLE` означает отсутствие источника или работающего сервиса памяти.
Проверьте `gaps`. Если поиск недоступен, откройте материалы напрямую.

Обязательно сверьте `accepted` с требованиями Bitrix и применимостью к текущему
хосту. Сравните версии исходников, сборки и прежние доказательства. Конфликт
одного ID отражается как `conflict`; смысловые противоречия разных записей
проверяет исполнитель. Без подтверждённого ожидания укажите `ORACLE_REQUIRED`.
Состояние этапа и прежний PASS не подтверждают новую сборку.

После приёмки обновите страницу функции по шаблону вики, укажите источник,
область, дату, владельца и опубликованные ID. При сбое сохраняйте `gap` или
`observation`. Заменённое решение помечайте `superseded`. Перед передачей
второму исполнителю укажите SHA и открытые вопросы. База памяти остаётся на ПК.

Для клиента с MCP доступен запуск `node scripts/qa-knowledge/mcp.mjs` через
stdio, инструменты `knowledge_status` и `knowledge_bundle` (поля `featureId`,
`caseId`, `taskId`, `phase`). Для проверки модуля:
`node --test scripts/tests/qa-knowledge/*.test.mjs`. Запуск тестов продукта
не требует сервиса памяти или MCP.
