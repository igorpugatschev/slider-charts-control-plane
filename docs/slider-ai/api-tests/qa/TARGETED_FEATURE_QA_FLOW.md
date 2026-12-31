# Targeted-feature QA flow

## Назначение

Этот flow используется для пошаговой актуализации малых функциональных областей из
`docs/slider-ai/api-tests/qa/QA_Functional_Checklist.md`. Цель — не только отметить покрытие, но и
синхронизировать документацию, тест-кейсы и реальный pytest-набор.

## Mode behavior

| Mode | Scope | Required output |
| --- | --- | --- |
| `single-section` | Один раздел checklist, одна фича или bugfix | Targeted impact, audit node ids, targeted runtime, docs/backlog sync |
| `pre-release-delta` | Release notes, diff, набор задач или P0/P1 delta | Impacted sections, P0/P1 gates, release summary, accepted gaps/blockers |

`explorer/read-only` собирает evidence и рекомендации без правок. `integrator/operator`
перепроверяет evidence, вносит разрешённые изменения и запускает gates.

## Branch isolation и approval gate

Если flow требует изменений в `/home/qa/slider/api-tests`, все правки
делаются в отдельной feature/bugfix ветке или worktree от актуального
`develop`. Основная ветка разработки автотестов остаётся acceptance baseline:
ошибочные или возвращённые на доработку изменения не должны попадать в неё до
приёмки.

- Рекомендуемый формат ветки: `qa/<task-id>-<short-scope>`; если task id нет,
  `qa/<feature-area>-<YYYYMMDD>`.
- До approval пользователя допускаются локальные commit-и в рабочей ветке, но не
  merge в `develop`.
- Merge в `develop` выполняется только после явного пользовательского решения:
  `APPROVE`, `ACCEPTED`, `задача принята`, `можно мержить` или эквивалент.
- При повторной проверке после доработок сохраняется рабочая ветка/worktree, а
  анализ начинается с diff этой ветки к обновлённому `develop` и актуальному
  runtime/source state.
- Финальный отчёт обязан указать `base_branch`, `api_tests_branch`,
  `merge_status`, `approval_gate` и `rework_diff_basis`; если `api-tests` не
  менялся, указать `api_tests_branch: not needed`.
- Перед первой правкой выполнить минимум:
  `git -C /home/qa/slider/api-tests status --short --branch` и
  `git -C /home/qa/slider/api-tests branch --show-current`.

## Stop gates

Flow нельзя продолжать silently, если нет безопасного решения для одного из
условий:

- Graphify или Context7 нужны для текущей задачи, но недоступны и нет
  зафиксированного fallback/skip reason;
- `api-tests` dirty и изменения не принадлежат текущей задаче;
- нужны правки `api-tests`, но нет отдельной branch/worktree;
- сценарий имеет дорогие или грязные side effects без explicit approval;
- нет source/runtime/test evidence для `PASS`;
- требуется merge в `develop`, но нет пользовательского approval;
- в артефакт попали secrets/raw traces/private data.

## Цикл проверки раздела

1. Запросить контекст текущего раздела в Graphify и проверить исходники.
2. Проверить git status в `CodexCLI` и `api-tests`; если нужны правки в
   `api-tests`, создать или подтвердить отдельную branch/worktree до первой
   правки.
3. Точечно прочитать `QA_Functional_Checklist.md`, `QA_Test_Cases_And_Data.md`
   и найденные тестовые файлы для exact-content сверки.
4. Сопоставить каждый checklist ID с реальным pytest node id.
5. Разделить статусы покрытия:
   - `✅` — тест проверяет заявленный контракт;
   - `⚠️ частично` — тест существует, но assertion слабый или контракт допускает
     несколько несовместимых исходов;
   - `—` — автоматизации нет.
6. Исправить рассинхрон в docs/tests только в текущей области.
7. Запустить `collect-only` для targeted-набора.
8. Запустить targeted runtime gate.
9. Проверить качество gate:
   - количество collected node ids совпадает с обновлённым changelog/checklist;
   - нет тестов, которые молча проходят при неожиданном HTTP-статусе;
   - `skipped` и `xfail` явно объяснены как env/product gaps;
   - статус выполнения flow отделён от статуса покрытия.
10. Обновить `TARGETED_FEATURE_QA_CHECKLIST.md`, `CHANGELOG.md`, gaps/backlog.
    Если менялись tests/fixtures/runtime scripts/technical docs/
    `impact_mapping.json`/CI в `api-tests`, обновить mapping/inventory/docs
    artifacts или записать `SKIP(reason)` в отчёт.
11. Проверить актуальность графа и сделать отдельные коммиты по зонам ответственности:
    `api-tests` — в рабочей branch/worktree; `CodexCLI` — QA-control docs,
    ledger и summary отдельно.
12. Не merge-ить `api-tests` в `develop` до пользовательского approval.

## Pre-release режим

Перед релизом не проходить все 28 разделов заново механически. Targeted-feature
QA работает в delta mode: проверяются только области, которые могли измениться,
и обязательные P0/P1 gates.

### Выбор impacted sections

1. Собрать release notes, список задач, ветку/коммиты и изменённые файлы.
2. Проверить по графу и исходникам влияние изменений на API, интерфейс и домены.
3. Сопоставить impact с разделами `TARGETED_FEATURE_QA_CHECKLIST.md`.
4. Добавить обязательные pre-release области:
   - `1 Авторизация и регистрация`;
   - `18 Безопасность`;
   - `22 Health Check`;
   - затронутые P0/P1 API/UI разделы;
   - любые разделы с прошлым `Release status = FAIL`.
5. Если impact неясен, расширить набор до ближайшего родительского домена.

### Evidence minimum

Для каждого выбранного раздела обязательно зафиксировать:

- источник выбора раздела: release note, `git diff`, анализ влияния или P0/P1 gate;
- exact pytest node ids и команду `collect-only`;
- runtime gate и фактический результат;
- силу покрытия: `strict`, `partial`, `skip-prone`, `xfail`, `not automated`;
- gaps, которые блокируют или не блокируют релиз;
- итоговый `Release status`.

### Release decision

- `PASS` — релиз возможен по разделу без дополнительных решений.
- `PASS WITH GAPS` — релиз возможен только если gaps указаны в release summary
  как accepted known risks.
- `BLOCKED BY ENV` — не считать продуктовым regression без повторной проверки в
  корректном окружении.
- `PRODUCT DECISION` — релиз не должен молча проходить; требуется явное решение
  product/security/dev owner.
- `FAIL` — блокировать релиз или вернуть задачу на исправление.

### Release summary

Перед релизом сформировать краткий summary по шаблону
`docs/slider-ai/api-tests/qa/release-summary-template.md`: impacted sections,
команды, результаты, accepted gaps, blockers и итоговое решение.

## Контроль качества исследовательской работы

- Исследователь работает read-only и возвращает evidence: файлы, строки,
  node ids, gaps, runtime command.
- Интегратор перепроверяет вывод исследователя локально перед правками.
- Нельзя считать node id достаточным покрытием без оценки assertions.
- Нельзя ужесточать тест до product gate, если контракт не согласован.
- Мутирующие сценарии отмечаются отдельно и требуют cleanup strategy.
- В сводках `✅ Flow пройден` означает завершённый процесс проверки, а не
  строгое покрытие. Покрытие фиксируется отдельно как `strict`, `partial`,
  `skip-prone` или `not automated`.
