---
name: qa-test-design
description: "Используй этот скилл, когда проектируешь или ревьюишь тесты (API, UI, component, integration, E2E): выбираешь техники, строишь risk/state/domain model, определяешь независимый oracle, минимизируешь комбинации, размещаешь кейсы по слоям пирамиды, доказываешь достаточность покрытия или анализируешь testability — в любом проекте, даже если о методологии явно не просили. Подходит для test design, coverage review, regression design и разбора «почему тесты не ловят баг»."
---

# QA Test Design

Преобразуй требования, наблюдаемое поведение и риски в проверяемую модель до
выбора конкретного фреймворка, node ID или locator.

## Обязательный порядок

1. Зафиксируй test basis: атомарные behaviors, риски, ограничения и неизвестное.
2. Получи проектный контекст через локальный source-intelligence маршрут
   проекта (structural graph / code search), если он доступен и актуален.
   Прямое чтение используй для exact-content verification или при явно
   зафиксированном fallback.
3. Построй risk fingerprint и выбери 5–8 карточек из
   `references/qa-methodology/cards/` по `risk_tags`, `technique_ids` и
   `coverage_criteria`. При работе непосредственно из checkout репозитория,
   где локальный bundle отсутствует, используй
   `../../knowledge/qa-methodology/cards/`.
4. Выбери минимальную модель: domains/boundaries, decision table,
   state-transition, pairwise, property/metamorphic или scenario model.
5. Для каждой строки укажи наблюдаемый результат, независимый oracle и evidence.
   Source code и существующий тест — implementation evidence, а не нормативный
   expected result.
6. Размести каждый test case ровно на одном primary layer: unit, component,
   integration, API, UI или E2E. Manual — способ выполнения, visual — quality
   dimension, а не слои.
7. Докажи достаточность: перечисли покрытые строки, непокрытые риски, exclusions
   и residual risk. Количество тестов само по себе ничего не доказывает.
8. До runtime раздели design verdict, characterization result и product verdict.

Если проект явно ориентируется на поведение референсного продукта, после выбора
универсальных карточек загрузи только соответствующее domain-extension из
`references/qa-methodology/extensions/`. Используй его как источник гипотез и
внешних продуктовых контрактов, но не подменяй им универсальную методологию.
Каждый сравнительный expected result сначала классифицируй как `CONFIRMED`,
`APPLICABLE`, `NOT_APPLICABLE` или `UNKNOWN` для целевого продукта.

## Fail-closed правила

- Неизвестный expected result маркируй `UNKNOWN` или `ORACLE_REQUIRED`.
- Недостижимый публичный seam маркируй `TESTABILITY_GAP`.
- Не называй observation дефектом без независимого expected result.
- Не компенсируй отсутствие дешёвого слоя большим E2E-сценарием.
- Не копируй реализацию продукта в тест ради получения seam.
- Не объявляй поведение референсного продукта обязательным для целевого без
  подтверждения product owner, документации или принятого runtime oracle.

## Ресурсы

- Oracle и evidence: [references/oracle-evidence.md](references/oracle-evidence.md)
- Пирамида: [references/test-pyramid.md](references/test-pyramid.md)
- Модели тест-дизайна: [references/test-design-models.md](references/test-design-models.md)
- Source intelligence: читай [references/source-intelligence-context.md](references/source-intelligence-context.md),
  когда нужен проектный контекст структуры/зависимостей до выбора карточек.
- think-cell/SliderDiagram: при соответствующем project context прочитай
  [расширение think-cell](../../knowledge/qa-methodology/extensions/think-cell/README.md).

Перед выводом сверяй выбранные карточки с `taxonomy.json` и `conflicts.json` в
том же каталоге методологии. Если retrieval не дал подходящей методики,
фиксируй `methodology_gap`, а не подменяй её догадкой.

Инструкция для установки и регулярного цикла Codex находится в
`references/codex-installation-and-usage.md`. В исходном checkout используй
fallback `../../docs/codex-installation-and-usage.md`.
