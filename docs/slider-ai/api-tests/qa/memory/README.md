# Память QA-процесса Slider AI

Лёгкий memory layer для QA-команды Slider AI. Он дополняет Socraticode, но не
заменяет его.

## Назначение

Socraticode отвечает за code intelligence: семантический поиск по коду,
символы, impact-анализ и граф зависимостей. QA memory отвечает за
долговременную операционную память:

- устойчивые правила проекта;
- SOP и повторяемые QA-сценарии;
- известные проблемы и историю flaky;
- решения и обоснования;
- переиспользуемые наблюдения из `/qa-release-sdet` и точечных runtime/DevTools
  проверок.

## Слои памяти

Модель реализована локально без Docker:

| Слой | Тип записи | Что хранить |
|------|------------|-------------|
| L1 Atom | `atom` | короткий факт или наблюдение |
| L2 Scenario | `scenario` / `workflow` | повторяемый QA-сценарий |
| L3 Project Persona | `persona` | устойчивые правила пользователя/проекта |
| Decisions | `decision` | почему выбран подход |
| Known Issues | `known_issue` | подтверждённые проблемы, flaky, server quirks |

Raw evidence остаётся локально в `.reports/` и не коммитится. В memory store
попадают только очищенные записи без секретов и персональных данных.

## Команды

```bash
# Найти релевантную память перед задачей
python scripts/slider_ai_qa_memory.py search "pptx polling auth"

# Сжать найденное в короткий QA-контекст
python scripts/slider_ai_qa_memory.py context "devtools js security storage"

# Добавить новую запись после задачи
python scripts/slider_ai_qa_memory.py add \
  --type scenario \
  --title "Проверка storage через DevTools JS перед UI-автоматизацией" \
  --tags "devtools-js,security,ui" \
  --source "/devtools-js TASK-123" \
  --body "Использовать storage-audit и security-leak-scan перед переносом runtime-проблемы в Playwright."
```

## Правила

- Не хранить JWT, cookies, passwords, raw Authorization, персональные email.
- Не переносить raw traces, screenshots и полные логи.
- Записи должны быть короткими и проверяемыми.
- Если запись устарела, добавляй новую `decision` или `known_issue`, не
  переписывай историю молча.
- Перед release/SDET задачами с высоким риском запускай `scripts/slider_ai_qa_memory.py context` или `search`.
- После APPROVE или важного REJECT сохраняй sanitized learning через `scripts/slider_ai_qa_memory.py add`.
