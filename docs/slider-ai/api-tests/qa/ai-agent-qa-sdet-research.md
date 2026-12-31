# AI-agent QA/SDET research для Slider AI

## Назначение

Документ фиксирует проверяемые выводы из открытых источников о внедрении
ИИ-агентов в QA/SDET и автоматизацию тестирования. Это не vendor shortlist и не
маркетинговый обзор. Цель - превратить внешний опыт в требования к `CodexCLI`
как control plane для `/home/qa/slider/api-tests`.

## Краткий вывод

Эффективная модель для Slider AI:

```text
project memory/source intelligence
-> context freshness
-> role-based agents
-> test basis and test design
-> test generation or update
-> execution
-> failure and coverage feedback
-> review and repair
-> human acceptance/release gate
-> memory and skill review
```

## Источники и извлечённые правила

| Источник | Что важно для CodexCLI | Как применяем |
| --- | --- | --- |
| OpenAI Agents SDK docs | Agents планируют, вызывают tools, сотрудничают через specialist ownership, используют guardrails, observability и evals | В `CodexCLI` держать roles/skills/prompts, evidence fields и verification gates |
| GitHub Copilot testing docs | AI может генерировать unit/E2E тесты, но ответы non-deterministic и требуют review | Тесты от агента не считать готовыми без collect/run/review |
| GitHub Copilot cloud agent review docs | Agent PR надо ревьюить как обычный contribution; workflows с secrets требуют осторожности | Для `api-tests` сохранять human gate, secrets policy и запрет silent privileged actions |
| Agentic testing research | Работает closed loop: generation, execution, analysis, repair | Внедрять feedback loop, а не single-shot test generation |
| Agentic RAG / hybrid vector-graph QA research | RAG + graph + multi-agent orchestration повышают traceability QE artifacts | SocratiCode использовать как persistent project/source intelligence |
| Empirical studies of Copilot forums/GitHub discussions | Основные проблемы: integration, compatibility, stale assumptions, configuration | Context7 docs gate и prompt regression должны снижать stale API mistakes |
| Testing practices in AI agent frameworks | Tools/workflows тестируются чаще, prompts/trigger layer почти не покрыт | Добавить prompt/skill regression checklist и review loop |
| Agentic AI security research | Автономные tool-using agents требуют least privilege, sandboxing, audit trail, human approval | MCP allowlist, read-only product repos, secrets redaction, approval for risky actions |

## Антипаттерны

- Просить агента "сгенерируй тесты" без source context и existing style.
- Принимать тест без `pytest --collect-only` и runtime run.
- Считать DevTools/MCP observation покрытием без conversion.
- Давать write-доступ к product source repo из QA workflow.
- Хранить raw secrets, cookies, JWT или приватные payloads в QA docs.
- Не тестировать prompts/skills после изменения agent layer.
- Мерить успех только количеством сгенерированных тестов.

## Целевое состояние CodexCLI

`CodexCLI` должен обеспечивать:

- SocratiCode-first project memory по `CodexCLI`, `api-tests` и product source repos.
- Context7-first docs freshness для библиотек/API/CLI/SDK.
- Role-based prompts для analyst/test-author/executor/reviewer/archivist.
- Evidence contract: source, runtime, tests, gaps, conversion status.
- Prompt/skill regression checks.
- Human gate для release verdict и рискованных действий.
- Skill Review Loop после нетривиальных задач.

## Следующие документы

- `ai-agent-qa-sdet-roadmap.md` - phased roadmap.
- `agent-evidence-contract.md` - единый evidence schema.
- `agent-prompt-regression-checklist.md` - regression checks для prompts/skills.
- `agent-pilot-playbook.md` - пилот внедрения на targeted QA задачах.
