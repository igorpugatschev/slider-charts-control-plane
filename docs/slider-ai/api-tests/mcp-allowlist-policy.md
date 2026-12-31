# MCP allowlist policy для api-tests

## Назначение

Этот документ задаёт единый policy для MCP-инструментов, которые агенты Codex
используют при QA/SDET работе с `/home/qa/slider/api-tests`.

Главное правило: MCP ускоряет исследование, анализ и сбор evidence, но не
заменяет автотесты, ручную приёмку и release-gate. MCP-находка не считается
закрытым покрытием, пока она не превращена в один из проверяемых артефактов:

- `pytest` или `pytest-playwright` тест;
- документированный manual-only сценарий;
- blocked-by-testability запись с evidence;
- rejected/noise запись с объяснением.

## Граница владения

Canonical policy живёт здесь, в `CodexCLI`, потому что agent/operator layer для
Slider AI находится в `/home/qa/CodexCLI/agents/slider-ai-qa/`.

`/home/qa/slider/api-tests` остаётся переносимым framework
автотестов: тесты, fixtures, runtime scripts, CI и техническая документация.
В `api-tests` допустимы только короткие ссылки на этот policy и инструкции,
нужные для запуска тестов/evidence tools.

## Allowlist MCP

| MCP | Статус | Для чего использовать | Граница |
| --- | --- | --- | --- |
| `chrome-devtools-headless` | Разрешён | Изолированное UI-исследование olddev, screenshots, console/network evidence | Не является release coverage сам по себе |
| `chrome-devtools-live` | Разрешён с осторожностью | Диагностика живой browser/CDP-сессии, поиск локаторов, runtime-проверки | Только QA-аккаунты и approved olddev/dev сценарии |
| `graphify` | Для настроенных проектов | Поиск определений и связей | Сверять с исходниками и тестами |
| `context7` | Обязателен, если доступен в host и задача зависит от API библиотек/CLI/SDK | Актуальная документация библиотек и инструментов (`pytest`, `pytest-playwright`, `Playwright`, `HTTPX`, `Pydantic v2`, Allure, MCP/Codex/OpenAI SDK) | Только docs lookup; не project memory и не runtime evidence |

Новые MCP добавляются только после явного review. Каталоги MCP в интернете
используются как источник идей, а не как разрешение на установку.

## Режимы использования

### exploratory

Разрешено:

- открыть olddev/dev страницу;
- воспроизвести симптом;
- найти устойчивые локаторы;
- проверить гипотезу по DOM, console, network, screenshot;
- проверять влияние изменений через Graphify и исходники.

Результат: гипотеза, список наблюдений и следующий conversion target.

### docs-freshness

Context7 используется до проектирования или изменения тестов/helpers, если
задача зависит от актуального API внешней библиотеки, framework, CLI или SDK.

Разрешено:

- уточнить актуальный синтаксис API;
- проверить version-specific поведение;
- найти recommended pattern для fixture, locator, route mock, model validation,
  HTTP client behavior, Allure attachment или MCP/Codex SDK call;
- сравнить локальное предположение агента с официальной документацией.

Запрещено:

- отправлять секреты, токены, приватные payloads, email/password;
- считать ответ Context7 доказательством работы Slider AI;
- подменять память проекта или анализ исходников документацией из Context7.

Результат: короткая ссылка в reasoning/evidence на библиотеку и вопрос, затем
применение к локальному коду, тесту или documented gap.

### evidence

Разрешено собирать проверяемые артефакты:

- URL и окружение;
- дата/время;
- MCP и режим запуска;
- browser mode: headless, live, CDP;
- тип аккаунта без секретов;
- действия;
- console errors;
- network 5xx;
- screenshot/trace path;
- статус `PASS`, `FAIL`, `SKIP` или `BLOCKED BY ENV`.

Результат: `.reports` evidence, `reports/ui-mcp/...`, QA summary или ссылка в
QA-control docs.

### conversion

Каждая MCP-находка переводится в одно из состояний:

| Состояние | Что значит |
| --- | --- |
| `automated` | Есть deterministic `pytest`/`pytest-playwright` тест |
| `manual-only` | Есть ручной сценарий и причина, почему automation не подходит |
| `blocked-by-testability` | Нужны `data-testid`, debug hook, stable fixture, API contract или test data |
| `blocked-by-env` | Сценарий упёрся в sandbox/browser/network/environment limitation |
| `rejected-noise` | Наблюдение признано шумом, flaky эффектом или неподтверждённой гипотезой |

### release-gate

MCP может поддерживать `context bootstrap`, `source audit`, exploratory UI checks
и manual evidence. Он не закрывает сам по себе:

- `qa-test`;
- `qa-regress`;
- APPROVE/REJECT;
- release snapshot.

Release decision должен опираться на тесты, documented evidence и явные gaps.

## Запрещено

- Подключать нерассмотренные MCP из публичных каталогов.
- Давать агенту write-доступ к production.
- Давать MCP DB write-доступ.
- Подключать email/calendar/message sending без явного подтверждения человека.
- Писать комментарии или менять статусы в Bitrix24 без явного подтверждения.
- Подключать fintech, trading, web3, payments, banking или irreversible-action MCP.
- Коммитить токены, API keys или локальные секреты в MCP-конфиги.
- Называть MCP-наблюдение автоматизированным покрытием без conversion.

## Bitrix24

В проекте используется Bitrix24, а не Jira/Confluence. На текущий момент Bitrix24
не подключён через MCP.

Если появится интеграция, она должна проектироваться отдельно как read-first QA
handoff:

- читать задачу, комментарии, ссылку, ветку, критерии приёмки;
- связывать задачу с QA evidence и release summary;
- любые комментарии, статусы и назначения писать только после явного
  подтверждения человека.

## Evidence contract

Расширенный contract для агентских задач хранится в
`docs/slider-ai/api-tests/qa/agent-evidence-contract.md`. Этот policy задаёт
минимум для MCP evidence; agent evidence contract задаёт полный формат
финального отчёта и pilot rollout.

Минимальный UI evidence:

```text
target_url:
environment:
timestamp:
mcp:
mode:
browser_mode:
account_type:
actions:
console_errors:
network_5xx:
screenshot_or_trace:
status:
conversion_target:
```

Минимальный source/context evidence:

```text
project_path:
branch_or_commit:
diff_scope:
files_inspected:
symbols_or_routes:
confidence:
linked_tests:
linked_docs:
source_projects_queried:
context7_libraries_queried:
context7_skip_reason:
fallback_reason:
conversion_target:
```

Секреты, JWT, пароли и plaintext токены в evidence не включаются.

## Связь с release QA

Policy применяется к текущей цепочке:

```text
context bootstrap -> source audit -> qa-test -> qa-regress -> manual checks -> approve/reject -> snapshot
```

MCP может помочь собрать контекст и evidence, но итоговый release gate должен
закрываться тестами, ручными проверками, `.reports`/QA summary и явно
зафиксированными gaps.

## Добавление нового MCP

Перед добавлением нового MCP агент обязан зафиксировать:

1. Зачем он нужен именно для QA/SDET.
2. Почему существующих `chrome-devtools-*`, `graphify`, `context7` мало.
3. Официальный источник или trusted maintainer.
4. Какие permissions нужны.
5. Какие write-действия запрещены.
6. Где будут храниться токены.
7. Какой evidence или тест будет подтверждать пользу.

Новый MCP не добавляется в рабочий config без review и отдельного решения.

## Ревизия

Allowlist пересматривается:

- при добавлении нового MCP;
- при изменении agent/operator layer;
- после серьёзного инцидента с evidence, секретами или ошибочной автоматизацией;
- планово раз в квартал.
