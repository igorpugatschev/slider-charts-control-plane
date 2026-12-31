# Skill Review Current Summary

## Назначение

Это живой summary Skill Review Loop. Пользователь может открыть этот файл в
любой момент и запросить правки/доработки по оптимизации agent layer на основе
накопленных наблюдений.

Файл обновляется после каждой нетривиальной QA/SDET задачи, если появился
полезный `skill_review_observation`. Одиночный шум не превращается сразу в
правку skills, но фиксируется здесь до batch review.

## Snapshot

| Поле | Значение |
| --- | --- |
| Last updated | 2026-06-22 |
| Open observations | 4 |
| Ready for batch review | no |
| Last review record | `2026-06-22-test-run-failure-triage-prompt.md` |

## Current Observations

| Date | Observation | Evidence | Candidate owner | Status |
| --- | --- | --- | --- | --- |
| 2026-06-22 | Targeted Feature QA prompt был слишком линейным для ежедневного исполнения: context, branch, impact, implementation, verification и report gates смешивались в одном списке | User approved optimization plan; `targeted-feature-qa.md` перестроен на phases, `Stop gates`, `Mode behavior`, command-level branch gate и стабильный final report skeleton; `TARGETED_FEATURE_QA_FLOW.md` синхронизирован как canonical flow | prompt/policy | implemented |
| 2026-06-22 | Targeted Feature QA должен изолировать изменения `api-tests` в отдельной feature/bugfix ветке до acceptance, чтобы возвращённые на доработку тесты/docs не попадали в `develop`, а повторная проверка шла от diff | User request: правки по новым фичам/bugfix сначала делать в отдельной ветке, merge только после approval; обновлены `targeted-feature-qa.md` и `TARGETED_FEATURE_QA_FLOW.md` с `api_tests_branch`, `merge_status`, `approval_gate`, `rework_diff_basis` | prompt/policy | implemented |
| 2026-06-22 | Branch isolation должен быть общим правилом всех active prompts, которые могут менять `api-tests`, а не только Targeted Feature QA | User follow-up: внедрить правило создания новых веток и merge в основную после принятия пользователем во все prompts; обновлены `stage-merged-task-qa.md`, `qa-release-sdet.md`, `editor-assets-qa-scan.md`, `qa-release-sdet-command.md`, `skill-review-loop.md` и prompt regression checks | prompt/policy | implemented |
| 2026-06-22 | Нужен отдельный execution prompt для полного прогона каждого тестового сценария, не смешанный с release docs-first workflow | User request: создать `full-test-scenario-run.md` для inventory -> collect-only -> grouping -> full runtime run -> pass/fail/skip/xfail/flaky/env classification -> report per scenario -> run evidence/gaps без изменения тестов по умолчанию | prompt/policy | implemented |
| 2026-06-22 | После полного прогона нужен отдельный repair-loop prompt: разбор отчёта, назначение ролей, root-cause taxonomy, разрешённые исправления и повторная verification | User request: в результате прогона могут быть падения по разным причинам, нужен отдельный prompt, который разбирает отчёт, назначает агентам роли и занимается исправлениями; добавлен `test-run-failure-triage.md` и regression coverage | prompt/policy | implemented |
| 2026-06-19 | Slider AI QA skills нужно подключить к official Codex Skills discovery через `.agents/skills`, иначе они остаются только manual prompt/reference layer | Официальная документация OpenAI требует repo discovery через `.agents/skills`, progressive disclosure и concise trigger descriptions; discovery layer создан через `.agents/skills`, проверяется `node scripts/check-codex-skills.js` | docs/prompt/skill | implemented |
| 2026-06-19 | После изменений в `api-tests` не было обязательного unified gate для docs/mapping/test inventory sync, из-за чего QA-control docs могли оставаться на старых числах | Ревью CodexCLI + `api-tests` показало drift: docs указывали 1399/87, а текущий collect после правок даёт 1442/91; добавлены `scripts/check-slider-api-tests.sh`, recursive `impact_mapping`, `scripts/test_inventory.py --check-docs` и framework-facing SocratiCode artifacts в `api-tests` | policy/script/docs | implemented |
| 2026-06-19 | Project context artifacts должны хранить постоянную карту agent/project knowledge, иначе агенты видят индекс файлов, но не получают отдельный слой curated project memory | `codebase_context` для `CodexCLI` и `api-tests` показал отсутствие `.context-artifacts.json`; добавлен artifact map для `CodexCLI`, bootstrap описывает framework-facing template для `api-tests` без переноса agent-facing docs | docs/policy/script | implemented |
| 2026-06-19 | Context Intelligence Gate нужен как обязательный общий слой для SocratiCode и Context7 | Context7 был только allowlisted, а SocratiCode-first был задокументирован, но неравномерно enforced across prompts; product source indexes существовали, но агенты всё ещё могли слишком рано уходить в direct reads | prompt/skill/policy | implemented; follow-up roadmap planned |
| 2026-06-19 | Внешний анализ AI-agent QA/SDET практик требует отдельного roadmap и pilot playbook, иначе Context Intelligence Gate останется правилом запуска, но не станет программой зрелости agent layer | Анализ официальной документации, исследований и открытых источников показал: нужны closed-loop generation/execution/repair, prompt regression, evidence contract, human gate и pilot rollout metrics | docs/prompt/skill | implemented |
| 2026-06-18 | Targeted Feature QA для Business-only фич требует заранее проверенной матрицы тестовых аккаунтов по тарифам и сроку действия лицензии; иначе acceptance business happy-path может временно превращаться в `BLOCKED BY ENV` уже после live-проверки | Task 24984: первичный прогон показал `VALID` = Free, а `SECOND`/`ADMIN` имели `license.name=Business`, но `valid_until` в прошлом; после повышения `business_user@account.ru` API подтвердил `Business` до `31.07.2026`, Business UI happy-path был добран; наблюдение остаётся актуальным как процессный guardrail | prompt/skill | open |
| 2026-06-17 | Targeted Feature QA по 27852 показал рабочий паттерн для SVG/color-panel задач: acceptance можно закрывать временным DOM/state probe, но постоянный pytest лучше откладывать до стабильных test id и debug read-back, чтобы не закреплять `.color_bubble`/computed-style как контракт | Task 27852: `svgColorEditorUtils` 6 passed; olddev live probe passed через SVG upload, change color, save outside click, reopen color panel; editor smoke 7 passed, 1 skipped; docs обновлены `AUTO-090` | prompt/skill | open |
| 2026-06-17 | Повторный Targeted Feature QA по 27796 подтвердил: unit/olddev smoke плюс ручной crop/fill oracle достаточны для acceptance, но будущую live crop/resize automation нужно проектировать как debug geometry oracle, а не координатный Playwright drag | Task 27796 rerun: product unit bundle 73 passed; olddev UI bundle 5 passed, 1 skipped; manual crop/fill passed; docs обновлены `AUTO-089`, gap по `selected-object`/handles/read-back сохранён как automation hardening | prompt/skill | open |
| 2026-06-16 | Для bugfix-verification по canvas-resize DevTools diagnostics хорошо покрывает health/proof, но не заменяет oracle изменения размеров без стабильных контрактов выбранного объекта и resize handles | Task 27796: unit-тест `helpers.test.ts` проверил proportional crop scaling; olddev UI smoke и DevTools proof прошли, но живой drag-resize иконки остался manual/blocked из-за отсутствия стабильного object/handle locator | prompt/skill | open |
| 2026-06-13 | Skill Review Loop должен иметь постоянно обновляемый user-facing summary | User request: пользователь хочет в любой момент глянуть summary и запросить оптимизацию | policy/prompt/checklist | implemented |

## Optimization Backlog

| Priority | Proposal | Why | Validation |
| --- | --- | --- | --- |
| P2 | Для editor color-panel задач описать reusable probe pattern: upload fixture, DOM/state assertion, save trigger, reopen/read-back; не превращать временные computed-style selectors в постоянный pytest contract без фронтовых test id | SVG/color UI имеет динамические popover/swatches без явных contract selectors; временный probe хорошо даёт acceptance evidence, но долгоживущий тест должен быть устойчивым | Следующая SVG/color задача: либо использовать `svg-color-*` test ids/debug read-back, либо явно оставить temporary probe/manual-only статус |
| P2 | Зафиксировать отдельный DevTools/QA-oracle подход для canvas-resize задач: минимальный frontend debug contract для selected object, resize handles и item geometry before/after | Повторяемые баги редактора с drag/resize нельзя честно закрывать только smoke-проверками; нужен устойчивый runtime oracle без pixel-perfect fragile locators | Следующий похожий task: добавить targeted UI/probe без координатного угадывания и сравнить geometry/crop до и после resize |
| P1 | Обновлять этот summary после каждой нетривиальной QA/SDET задачи, если `skill_review_observation.needed=yes` | Без единой витрины наблюдения останутся в финальных ответах и review records, но пользователь не увидит текущую картину | implemented; `rg "current-summary" AGENTS.md README.md agents/slider-ai-qa docs/slider-ai/api-tests` |

## Accepted Changes Pending Verification

| Change | Files | Verification |
| --- | --- | --- |
| Add always-updated Skill Review summary | `current-summary.md`, Skill Review policy, active prompts, review checklist | verified by `git diff --check` and `rg "current-summary"` |

## Deferred

| Item | Reason | Revisit trigger |
| --- | --- | --- |
| Скрипт автоматического обновления summary | Пока достаточно Markdown-contract; автоматизация может добавить ложную сложность | Если ручное обновление summary будет пропускаться |

## How To Use

1. Открыть этот файл перед запросом на оптимизацию agents/prompts/skills.
2. Выбрать observation или proposal из backlog.
3. Попросить Codex подготовить patch plan или сразу внести approved правку.
4. После правки обновить status и при необходимости создать dated review record.

## Required Update Format

При обновлении summary добавлять или менять только релевантные строки:

```text
date:
observation:
evidence:
candidate_owner: prompt | role | skill | policy | memory | none
status: open | accepted for implementation | implemented | rejected | deferred
```
