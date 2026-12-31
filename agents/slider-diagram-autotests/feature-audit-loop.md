# Feature audit loop Slider Diagram autotests

## Назначение

Feature audit loop - регулярный agent/operator процесс для развития проекта
автотестов Slider Diagram. Процесс хранится в `slider-charts-control-plane` и управляет работой с
`charts-autotests`, но не добавляет в `charts-autotests` prompts, agent settings
или внутренние Codex-инструкции.

## Границы

- `C:\work\slider\slider-charts-control-plane` - control-plane: prompts, runbook-и, трекеры,
  отчеты и правила работы агента.
- `C:\work\slider\charts-autotests` - чистый проект автотестов для
  команды: тесты, fixtures, CI, README и нейтральная документация фреймворка.
- `C:\work\slider\slider-charts-core` и
  `C:\work\slider\slider-charts-ms-office` - только read-only/update-only
  source feed.

## Режимы запуска

### Ручной режим

Запускается по запросу пользователя: "запусти feature audit loop", "проверь
user stories", "разбери фэйлы", "обнови audit status".

### Событийный режим

Включается автоматически при обнаружении:

- failed Playwright/npm сценария;
- flaky сценария;
- contract drift между тестами и product source;
- WebView2/Office bridge mismatch;
- UX или logical mismatch;
- непонятного expected behavior;
- дефекта, который нельзя исправлять в product source repos.

## Обязательный цикл

1. Проверить git status в `slider-charts-control-plane` и `charts-autotests`.
2. Не читать `.env`, `.env.local`, secret/key/token-файлы.
3. Классифицировать событие или выбранную фичу.
4. Записать или обновить строку в
   `docs/slider-diagram-autotests/feature-audit-status.csv`.
5. Определить ожидаемое поведение по подтверждённым требованиям и независимым
   инвариантам. Код объясняет реализацию, но не назначает ожидание. Конфликты
   разрешать по подтверждённому решению владельца требования.
6. Исправлять только разрешенную область:
   - можно: `charts-autotests` tests, fixtures, helpers, CI, нейтральные docs;
   - можно: `slider-charts-control-plane` control-plane docs, prompts, reports;
   - нельзя: product source repos `slider-charts-*`.
7. Запустить релевантные проверки.
8. Обновить статус, evidence и next action.
9. Сформировать отчет в `docs/slider-diagram-autotests/reports/`, если цикл был
   нетривиальным или пользователь запросил отчет.

## Статусы

- `discovered` - фича или сценарий обнаружены, но еще не специфицированы.
- `specified` - user story и expected behavior описаны.
- `needs-test` - нужен тест или расширение покрытия.
- `covered` - есть автоматизированное покрытие.
- `failed` - сценарий воспроизводимо падает.
- `flaky` - падение нестабильно и требует отдельной стабилизации.
- `fixing` - идет допустимый фикс в `charts-autotests` или `slider-charts-control-plane`.
- `retest` - фикс готов, нужен повторный прогон.
- `passed` - проверка прошла.
- `blocked` - продолжение невозможно без внешнего решения.
- `documented-defect` - дефект зафиксирован, вероятно требует product fix, но
  product source repo не изменяется.

## Stop condition

Цикл можно завершить, когда каждая затронутая строка трекера имеет один из
статусов:

- `passed`;
- `blocked` с понятным blocker и next action;
- `documented-defect` с expected, actual, evidence и affected source.
