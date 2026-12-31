---
name: qa-impact-analysis
description: QA impact analysis Slider AI: анализ diff/MR/PR, risk domains, affected endpoints/tests и priority-sorted test recommendations.
---

# QA Impact Analysis

## Overview

Оцени влияние изменений на тесты по diff, вызовам и контрактам. Три режима:
1. **Agent-driven** — LLM-агент с локальным поиском для глубокого анализа (рекомендуется)
2. **CI-driven** — Python-скрипт в GitLab CI для автоматических MR-комментариев
3. **Product Risk Map** — исполняемый CodexCLI harness для read-only анализа
   продуктовых source repos и связи изменений с `api-tests/impact_mapping.json`

## Когда использовать

- Каждый новый Merge Request в Slider AI
- Перед запуском регресса — чтобы выбрать subset тестов
- При QA/MR risk review — чтобы видеть потенциальные риски для тестирования
- После изменения backend routes/schemes — передать impact в `full-release-sdet`
  для обновления docs/test cases/autotests

## Рабочий процесс

### Agent-driven (ручной режим)

```
1. Определи diff-range: origin/develop...HEAD (или origin/main...HEAD)
2. Прочитай AGENTS.md и `context-engineering`.
3. Сверь ветку и SHA.
4. Получи diff scope: git diff --name-only <range>
5. Для каждого изменённого файла:
   a. Найди определения и вызовы.
   b. Сопоставь их с проверками.
6. Запиши пути, строки и пробелы в покрытии.
7. Соотнеси impact с P0-P4 risk-матрицей из QA-control docs:
   - Auth/user → P0
   - Editor/dashboard → P1
   - PPTX/template → P2
   - Admin/internal → P3
   - Health → NONE
8. Сформируй отчёт по шаблону:

## 🔍 QA Impact Report

### 🔴 Высокий риск (P0-P1)
| Файл | Риск | Эндпоинты | Тесты |
|------|------|-----------|-------|

### 🟡 Средний риск (P2)
...

### 🟢 Низкий риск (P3+)
...

### 🧪 Рекомендации по тестам
- /test_recommendations/auth/login — HIGH → test_auth.py
- /api/v1/editor/presentation — MEDIUM → test_editor.py
- /api/v1/health — LOW → test_health.py

### Commands
Run targeted P0 checks, then include findings in `full-release-sdet` regression evidence.
```

### CI-driven (автоматический режим)

В GitLab CI запускается автоматически при каждом MR:

```bash
bash scripts/pr_impact_analyzer.sh
```

Скрипт:
1. Берёт `git diff origin/$TARGET_BRANCH...HEAD`
2. Маппит changed files через impact_mapping.json (build_impact_mapping.py)
3. Генерирует markdown-отчёт
4. Постит как комментарий в MR через CI_JOB_TOKEN

### Product Risk Map (CodexCLI harness)

Используйте для ежедневного QA/SDET triage по изменениям в продуктовых source
repos Slider AI. Конфигурация хранится в
`docs/slider-ai/api-tests/qa-harness.yaml`; продуктовые repo остаются read-only,
а отчёты сохраняются в `docs/slider-ai/api-tests/qa/reports/`.

Ручной режим для одного или нескольких файлов:

```bash
python3 scripts/qa_risk_map.py \
  --repo slider_web_editor \
  --diff-range manual \
  --changed-file src/auth/session.ts \
  --changed-file src/dashboard/list.ts
```

Git diff режим:

```bash
python3 scripts/qa_risk_map.py \
  --repo slider_web_editor \
  --diff-range origin/stage...HEAD
```

Выход:

- `YYYY-MM-DD-risk-map-<repo>.md`
- `YYYY-MM-DD-risk-map-<repo>.json`

Runner rule: если в `/home/qa/slider/api-tests` есть `.venv/bin/python`,
pytest-команды в отчёте должны использовать `.venv/bin/python -m pytest ...`.
`python -m pytest ...` — только fallback для окружений без `.venv`.

Honesty rule: для `ui_component` и `product_test` изменений Product Risk Map не
должен выдавать related API tests как прямые pytest-команды. Они остаются
контекстом в `Manual/UI Follow-Up`, пока Graphify impact или ручной анализ не
подтвердят API-impact. Отчёт должен включать Graphify follow-up queries для
проверки связи изменения с API/UI поведением.

Отчёт не является release gate сам по себе. Он задаёт targeted test subset,
coverage gaps и evidence для последующего targeted-feature-qa или release/SDET
цикла.

### Bug Reproducer (CodexCLI harness)

Используйте, когда из bug report нужно получить pytest regression scaffold в
`/home/qa/slider/api-tests`. Команда по умолчанию dry-run: пишет
preview-отчёт в `docs/slider-ai/api-tests/qa/reports/`, но не создаёт тестовый
файл. Запись в `api-tests/tests/` только через явный `--write`.

```bash
python3 scripts/qa_bug_repro.py \
  --bug-file /path/to/BUG-123.md \
  --domain editor \
  --ticket BUG-123
```

```bash
python3 scripts/qa_bug_repro.py \
  --bug-file /path/to/BUG-123.md \
  --domain editor \
  --ticket BUG-123 \
  --write
```

Generated scaffold must fail with `pytest.fail(...)` until the minimal API call
and assertions are added. Do not commit the scaffold as finished coverage.

## Инструменты

| Инструмент | Когда использовать |
|-----------|------------------|
| `query_graph` | Найти затронутые модули и тесты |
| `get_neighbors`, `git grep` | Проверить определения и вызовы символа по исходникам |
| `scripts/qa_risk_map.py` | Product Risk Map по read-only source repo |
| `scripts/qa_bug_repro.py` | Bug report → failing pytest reproducer scaffold |
| `scripts/pr_impact_report.py` | CI-режим (без LLM) |
| `scripts/build_impact_mapping.py` | Построить impact_mapping.json |

## Anti-Rationalization Table

| Отговорка | Реальность |
|-----------|-----------|
| «PR маленький — impact analysis не нужен» | Маленькие PR ломают большие вещи (одна строчка в shared utils). |
| «Я знаю что тестировать» | Карта влияния находит неочевидные связи, которые ты пропустил. |
| «CI сам всё проверит» | CI проверяет то, что написано. Анализ влияния показывает что пропущено. |

## Red Flags

- PR меняет shared utils/clients — impact на весь проект
- PR меняет auth-логику — P0 по умолчанию
- PR добавляет новые endpoint без тестов — coverage gap
- PR удаляет endpoint — нужно архивировать или обновить тесты через
  `full-release-sdet` docs -> test cases -> autotests flow
- В PR изменены и source и test файлы — тесты могли подстроиться под баг

## Verification

- [ ] Проверены исходники целевой ревизии.
- [ ] Git diff получен как MR scope
- [ ] Проверено влияние изменений на вызывающий код.
- [ ] File/git fallback использован только при missing/unavailable/stale/branch-specific причине
- [ ] Риск классифицирован (P0-P4)
- [ ] Рекомендации по тестам включены
- [ ] Отчёт сохранён или опубликован в MR
- [ ] Product Risk Map использовал `qa-harness.yaml`, если анализировался source repo
- [ ] В отчёте отделены вопросы от подтверждённых выводов.
- [ ] QA-control docs обновлены (если нужно)
