# QA-control слой api-tests

Эта директория хранит операционный QA/SDET-контроль проекта
`/home/qa/slider/api-tests`.

`api-tests` передаётся команде как самостоятельный framework автотестов:
тесты, fixtures, конфигурация запуска, CI и техническая документация. Процессные
чек-листы, release-readiness, targeted-feature-qa, память QA-наблюдений и
правила работы Сократа хранятся здесь, в `CodexCLI`.

## Состав

- `qa/QA_MASTER_PLAN.md` — короткое оглавление QA/SDET решений: область,
  слои тестирования, gates, окружения, CI, риски и политика качества.
- `qa/` — функциональные чек-листы, targeted-feature-qa журнал, traceability,
  backlog автоматизации, gaps и release evidence.
- `qa-harness.yaml` — manifest QA harness: рабочие пути, read/write границы,
  продуктовые source repos, risk domains и каталог отчётов.
- `mcp-allowlist-policy.md` — allowlist MCP, режимы использования, запреты и
  conversion rule для MCP-находок.
- `skill-review-loop.md` — controlled review loop для улучшения Codex skills,
  prompts и roles на основе evidence из реальных QA задач.
- `qa/skill-reviews/` — records review-пакетов по 3-5 задач.
- `qa/skill-reviews/current-summary.md` — постоянно обновляемый summary
  наблюдений и backlog оптимизации agent layer.
- `qa/ai-agent-qa-sdet-research.md` — внешний research base по внедрению
  ИИ-агентов в QA/SDET.
- `qa/ai-agent-qa-sdet-roadmap.md` — phased roadmap зрелости agent layer.
- `qa/agent-evidence-contract.md` — единый evidence contract для агентских задач.
- `qa/agent-prompt-regression-checklist.md` — checklist проверки prompts/skills/roles.
- `qa/agent-pilot-playbook.md` — pilot rollout для targeted/stage QA задач.
- `qa/agent-pilots/` — очищенные отчёты pilot-запусков agent workflows.
- `qa/agent-layer-bootstrap.md` — переносимый bootstrap/runbook agent layer.
- `qa/codex-skills-official-guidance.md` — правила official Codex Skills
  discovery, metadata и validation для Slider AI QA skills.
- `../../../.context-artifacts.json` — перечень материалов текущего проекта.
- `../../../../scripts/slider_ai_qa_memory.py` — локальная QA memory утилита.
- `../../../../scripts/check-agent-layer.sh` — общий локальный gate agent layer.

## Правило работы

Перед релизом Codex использует этот слой как control plane:

1. Определить затронутые области через Сократа, release notes и `git diff`.
2. Выполнить targeted-feature-qa по `qa/TARGETED_FEATURE_QA_FLOW.md`.
3. Обновить release readiness ledger в `qa/TARGETED_FEATURE_QA_CHECKLIST.md`.
4. Сформировать release summary по `qa/release-summary-template.md`.
5. Вносить в `api-tests` только изменения тестового framework: pytest, fixtures,
   runtime scripts, технические README/CI.

В `api-tests` не возвращать agent-facing инструкции, локальные memory stores,
операционные release-чек-листы и процессные описания работы Codex.

MCP-находка не считается покрытием, пока не конвертирована в pytest/Playwright
тест, documented manual-only сценарий, blocked-by-testability evidence или
rejected/noise запись по `mcp-allowlist-policy.md`.

## Product Risk Map

Product Risk Map — первый исполняемый контур QA harness. Он анализирует diff в
read-only продуктовом repo Slider AI, связывает изменённые файлы с доменами,
endpoint'ами и тестами из `/home/qa/slider/api-tests/impact_mapping.json`,
а затем сохраняет Markdown/JSON отчёты в `qa/reports/`.

Ручной режим без обращения к git diff:

```bash
python3 scripts/qa_risk_map.py \
  --repo slider_web_editor \
  --diff-range manual \
  --changed-file src/auth/session.ts
```

Режим по branch diff:

```bash
python3 scripts/qa_risk_map.py \
  --repo slider_web_editor \
  --diff-range origin/stage...HEAD
```

Отчёт содержит:

- изменённые файлы;
- домен и risk level;
- source kind (`api_candidate`, `ui_component`, `product_test`, `unknown`);
- связанные endpoint'ы из `impact_mapping.json`;
- прямые pytest-команды только для API-ish изменений;
- `Manual/UI Follow-Up` для UI-компонентов и продуктовых тестов;
- запросы для проверки влияния изменений по исходникам;
- coverage gaps, если прямой связи с тестами нет;
- evidence, что продуктовые исходники рассматривались как read-only.

Для UI/component и product-test файлов связанные API-тесты показываются только
как контекст (`related_api_tests`). Они не превращаются в прямую pytest-команду,
пока Сократ или ручной анализ не подтвердят API-impact. Это защищает отчёт от
ложного ощущения покрытия для чисто UI-изменений.

Правило runner'а для pytest-команд: если в `/home/qa/slider/api-tests`
есть `.venv/bin/python`, отчёт должен генерировать команды вида
`.venv/bin/python -m pytest ...`. Системный `python -m pytest ...` допустим
только как fallback, когда `.venv` отсутствует. Это снижает риск падений из-за
неустановленных зависимостей в глобальном Python.

Если нужен новый repo key, добавьте его только в `qa-harness.yaml`. Не меняйте
`api-tests` ради agent-facing маршрутизации.

## Unified Regression Gate

Перед изменением prompts, roles, skills, QA-control docs, перечня материалов
или `api-tests` framework запускайте:

```bash
./scripts/check-agent-layer.sh
```

Команда объединяет:

- `node scripts/check-codex-skills.js`;
- `node scripts/check-agent-prompt-regression.js`;
- `git diff --check` в `CodexCLI`;
- целевой pytest subset для локальных QA harness checks;
- `scripts/check-slider-api-tests.sh` для `/home/qa/slider/api-tests`.

`scripts/check-slider-api-tests.sh` проверяет:

- наличие framework-facing `.context-artifacts.json`;
- `git diff --check` в `api-tests`;
- актуальность `impact_mapping.json` через
  `.venv/bin/python scripts/build_impact_mapping.py --check`;
- актуальность inventory/doc-блоков через
  `.venv/bin/python scripts/test_inventory.py --check-docs --codexcli-root ...`;
- targeted tests `tests/test_build_impact_mapping.py` и
  `tests/test_test_inventory.py`;
- полный `.venv/bin/python -m pytest tests/ --collect-only -q`.

После любых изменений в `api-tests/tests`, fixtures, runtime scripts,
technical docs, CI или generated mapping агент обязан обновить
`impact_mapping.json`, `docs/analysis/test_inventory.md/json` и связанные
marker-блоки QA-control docs либо явно записать `SKIP(reason)` в отчёте задачи.

## Bug Reproducer

Bug Reproducer превращает Markdown-описание дефекта в pytest regression scaffold
для `/home/qa/slider/api-tests`. По умолчанию команда работает в
dry-run режиме: создаёт Markdown/JSON preview в `qa/reports/`, но не пишет тест в
`api-tests`.

Формат bug-файла:

```markdown
# BUG-123: Rename presentation returns 500

Endpoint: POST /api/v1/presentation/rename
Expected: HTTP 200 and changed title
Actual: HTTP 500
```

Preview:

```bash
python3 scripts/qa_bug_repro.py \
  --bug-file /path/to/BUG-123.md \
  --domain editor \
  --ticket BUG-123
```

Запись pytest scaffold в `api-tests/tests/` требует явного флага:

```bash
python3 scripts/qa_bug_repro.py \
  --bug-file /path/to/BUG-123.md \
  --domain editor \
  --ticket BUG-123 \
  --write
```

Сгенерированный тест намеренно содержит `pytest.fail(...)`. Это не зелёная
заглушка, а failing scaffold: перед commit его нужно заменить минимальным API
вызовом и assertions, затем запустить указанную в отчёте команду. Если в
`api-tests` есть `.venv/bin/python`, команда запуска использует `.venv`.

## Flaky Triage

Flaky Triage оборачивает историю pytest JUnit-output и классифицирует падения:
`product_bug`, `test_bug`, `env`, `data`, `flaky_infra`. Он не имеет права
называть проблему product bug без evidence из сообщения ошибки.

```bash
python3 scripts/qa_flaky_triage.py \
  --history-dir /home/qa/slider/api-tests/.history-junit
```

Отчёт сохраняется в `qa/reports/` как `*-flaky-triage.md/json`. Если
классификация указывает на `test_bug`, следующий шаг — предложить узкий patch в
`api-tests`, а не менять продуктовые source repo.

## Coverage Watchdog

Coverage Watchdog сверяет `impact_mapping.json`, существование тестовых файлов,
OpenAPI/Postman-style docs и текущую карту risk domains:

```bash
python3 scripts/qa_coverage_watchdog.py \
  --docs /path/to/openapi.yaml /path/to/postman.json
```

Он ищет:

- P0/P1 domains без тестов или без endpoint mapping;
- endpoint'ы, которые ссылаются только на несуществующие тестовые файлы;
- тесты без endpoint mapping;
- endpoint'ы из документации, которых нет в `impact_mapping.json`.

По умолчанию команда только пишет отчёт в `qa/reports/`. Чтобы добавить
actionable section в `qa/AUTOMATION_BACKLOG.md`, нужен явный флаг:

```bash
python3 scripts/qa_coverage_watchdog.py --update-backlog
```

## Проверка исходников

Product Risk Map записывает вопросы в `items[].source_queries` и раздел
«Проверка исходников». CLI формирует вопросы. Исполнитель проверяет вызовы
и тесты в нужной ревизии и отдельно записывает подтверждения.
