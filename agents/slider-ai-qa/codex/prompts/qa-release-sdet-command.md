# Prompt Template: QA Release SDET

Используй это как короткий prompt template для запуска release/SDET flow в Codex CLI.

```text
Выполни release SDET workflow для Slider AI.

Target env: stage
Mode: full-release-sdet
Primary workspace: /home/qa/slider/api-tests
Knowledge workspace: /home/qa/CodexCLI
Prompt: agents/slider-ai-qa/codex/prompts/qa-release-sdet.md

Hard rules:
- всё общение и артефакты на русском;
- сначала Graphify, прямое чтение только fallback с причиной;
- product repos read-only;
- изменения `api-tests` только в отдельной branch/worktree от `develop`;
- merge/push в основную ветку `api-tests` только после явного user APPROVE;
- docs first, tests second, regression evidence third;
- manual-only gaps только с причиной отсутствия автоматизации;
- user gate: APPROVE или REJECT.
```
