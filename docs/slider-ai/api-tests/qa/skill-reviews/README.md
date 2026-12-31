# Skill Reviews

Эта директория хранит review-пакеты Skill Review Loop.

`current-summary.md` — постоянно обновляемая витрина текущих наблюдений,
optimization backlog и статусов. Пользователь может смотреть этот файл в любой
момент и просить правки/доработки по agent layer на его основе.

Каждый review создаётся после 3-5 реальных QA/SDET задач или после повторяемого
agent behavior failure.

Именование:

```text
YYYY-MM-DD-<short-topic>.md
```

Review records не являются QA evidence по продукту. Они описывают качество
работы agent layer и решения по изменениям skills/prompts/roles.
