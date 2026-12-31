# Prompt: feature audit loop

Используй `agents/slider-diagram-autotests/feature-audit-loop.md`.

Цель: провести feature audit loop для Slider Diagram autotests.

Обязательные границы:

- Все agent-facing артефакты, статусы и отчеты вести в `slider-charts-control-plane`.
- Не добавлять prompts, agent settings и внутренние Codex-инструкции в `charts-autotests`.
- `charts-autotests` менять только как чистый проект автотестов: tests, fixtures, helpers, CI, README и нейтральные docs.
- `slider-charts-core` и `slider-charts-ms-office` читать только как source feed; не изменять product source.
- Не читать `.env`, `.env.local`, token/key/secret-файлы.
- Для релиза 28554 использовать Graphify-first как основной маршрут исследования
  input → transformation → state → output и узлов/рёбер зависимостей.
- При отсутствии документации source-backed contract принят пользователем для
  всех функций Slider Diagram; проверять также логические ошибки алгоритмов.
  Literal expected и инварианты не вычислять тем же product formatter.
- Перед подтверждением бага исключить ошибочные сценарий, expected и данные.
  Все подтверждённые дефекты оформить к основной 28554, без новых дочерних задач;
  недостаточные доказательства и ошибки автотестов учитывать отдельно.
- После тестирования сначала предоставить пользователю краткий отчёт на ревью.
  После одобрения опубликовать в основной карточке Bitrix проверки, результаты
  и вердикт. При ошибках добавить понятное описание и два отдельных вложения:
  подробный баг-репорт и отчёт по тестированию для ИИ-агента разработчика.
- Соблюдать обязательное разделение регресса на слои из AGENTS.md: быстрые
  проверки без GUI, headless редактор, компактная native матрица четырёх хостов;
  независимые изолированные сценарии выполнять асинхронно.

Шаги:

1. Определи режим запуска: ручной полный audit, частичный audit или событийная обработка фэйла.
2. Проверь git status в `slider-charts-control-plane` и `charts-autotests`.
3. Обнови `docs/slider-diagram-autotests/feature-audit-status.csv`.
4. Если нужен отчет, создай Markdown-файл в `docs/slider-diagram-autotests/reports/`.
5. Если нужен фикс, внеси его только в разрешенную область.
6. Запусти релевантные проверки.
7. Обнови статус, evidence и next action.
8. Кратко сообщи итог пользователю.
