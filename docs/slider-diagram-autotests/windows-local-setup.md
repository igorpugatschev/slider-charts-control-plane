# Slider Diagram autotests Windows local setup

### Проверка маршрутов #2 без запуска хостов

Из `charts-autotests` в PowerShell 7:

```powershell
node --import tsx scripts/run-test-suite.ts --scope all --collect-only > artifacts/scope.json
node --import tsx scripts/check-shared-scope.ts artifacts/scope.json --ci
node --import tsx scripts/run-test-suite.ts --scope windows-r7-presentations --collect-only CHART-PERSISTENCE bar
```

Создайте `artifacts` перед перенаправлением, если каталога ещё нет.
Состав отчёта и условия нативного запуска — в
[описании маршрутов](https://gitlab.example.internal/autotests/charts-autotests/-/blob/main/docs/qa/runner-parity-routes.md).

Сверка кандидатов Р-7 на Mac без запуска хоста из `charts-autotests`:
`node --import tsx scripts/check-macos-parity.ts <scope-dir> <bundle-dir>`.
Подготовка обоих каталогов и границы проверки — в
[протоколе macOS](https://gitlab.example.internal/autotests/charts-autotests/-/blob/main/docs/qa/parity-macos.md).

В корне `charts-autotests` выполните `npm run data:check` для проверки
каталога, ссылок и SHA-256 общих входов. Нагрузочные книги создаются
в `.reports/`: `py -3 data/load/dense.py` (21196) и `py -3 data/load/media.py`
(LL-03). На Mac и Linux используйте `python3` вместо `py -3` (Python 3.9+).
См. [общие данные](https://gitlab.example.internal/autotests/charts-autotests/-/blob/main/data/README.md).

Для отдельного [пилота macOS 98876 → 98998](https://gitlab.example.internal/autotests/charts-autotests/-/blob/main/docs/qa/mac-update-pilot.md)
из корня `charts-autotests`: `node --import tsx scripts/macos/pilot-ms-update.ts --dry-run`.
Только сверка исходного состояния. Установку выполняет пользователь вручную.

Для планов с проверкой книг и итоговых профилей см.
`charts-autotests/docs/qa/regression-inputs.md`. В корне `charts-autotests`:
`npm run test:plan -- configs/my-plan.json` или
`npm run test:ui -- --plan configs/my-plan.json`, где `my-plan.json` — ваш план.
Параметры `CHARTS_INPUTS` и `CHARTS_MATRIX` задают в `env` конкретного задания.

## Общий lifecycle Windows hosts —20.10.2026

Во framework own-сценарии используют `src/desktop-office/owned-windows-host.ts`.
С29.10 default CLI adapter — проектный Windows OS helper, без NodeRepl/Sky:
`npx tsx scripts/run-owned-windows-host.ts config.json scenario.ts`.
Прежний injected bridge остаётся дополнительной integration. Команды,
qualification и ограничения находятся в framework `docs/owned-windows-host.md`
и `docs/portable-execution.md`. Default adapter проверяет документ и закрывает
его; произвольные GUI-действия сценария требуют своих проектных adapters.
Excel, PowerPoint и общая Р7 family выполняются async; slide/cell Р7 в очереди,
общий native input сериализован. Finally подтверждает own PID/path/start/HWND,
штатное закрытие и выход family; ошибки не превращаются в PASS. Borrowed не закрывать.
Legacy R7Application пока использует forced cleanup, это отдельная граница.
Native8/8 shutdown PASS не заменяет функциональные результаты четырёх hosts.
Эта историческая квалификация использовала Sky; она не доказывает квалификацию
нового OS adapter на всех hosts. Актуальный scope указан в PROJECT_STATUS.

## Проверенные пути

```text
C:\work\slider\slider-charts-control-plane
C:\work\slider\charts-autotests
C:\work\slider\slider-charts-ms-office
C:\work\slider\slider-charts-core
```

## Проверенное окружение Codex

```text
PowerShell: 7.6.3
git: 2.52.0.windows.1
codex-cli: 0.141.0
```

## Product prerequisites

По source README:

- `slider-charts-ms-office`: Windows, Microsoft Office PowerPoint/Excel, Visual
  Studio 2019+ с VSTO tooling, .NET Framework 4.8, опционально Inno Setup 6.
- `slider-charts-core`: Node.js >=20, npm, private npm auth для GitLab packages,
  TypeScript/Svelte/Rsbuild/Rollup.

## Autotests project

`charts-autotests` содержит действующий TypeScript/Playwright framework,
fixtures, oracles, adapters, headless и host-specific сценарии. Актуальные
команды и поддерживаемые hosts проверяйте по его README/package.json и
текущим receipts, а не по историческим примерам этого документа.
Запуск проверки пакета — [QA-LAUNCH.md](../../QA-LAUNCH.md), порядок подготовки
и проверки установленного продукта — [desktop workflow](desktop-qa-workflow.md).

## Codex Hook Layer

Hook runner находится в `slider-charts-control-plane`:

```powershell
pwsh -NoProfile -File scripts/codex-hooks/Invoke-CodexHook.ps1 -Phase pre-task
pwsh -NoProfile -File scripts/codex-hooks/Invoke-CodexHook.ps1 -Phase pre-commit
pwsh -NoProfile -File scripts/codex-hooks/Invoke-CodexHook.ps1 -Phase post-task
```

Runner использует `configs/codex-hooks.slider-diagram.json` и не требует
изменения глобального `ExecutionPolicy`, PATH, registry или системных служб.

Проверить unit-тесты hook-слоя:

```powershell
node --test scripts/tests/codex-hooks/*.test.js
```

Установить и проверить skill встроенных субагентов:

```powershell
node scripts/install-subagent-orchestrator.mjs
node scripts/install-subagent-orchestrator.mjs --check
node --test scripts/tests/agent-delegation/*.test.mjs
```

После установки перезапустите Codex. Старый skill удаляется по точным файлам;
настройки OpenCode не изменяются. Политика и ретроспектива:
[`opencode-router.md`](opencode-router.md).

Очистка прежних модельных API-настроек только из локального Codex vault:

```powershell
node scripts/remove-external-model-settings.mjs
node scripts/remove-external-model-settings.mjs --apply
```

Первый запуск — dry-run с именами переменных; второй удаляет известные
настройки. Значения не печатаются, OpenCode config/auth не читаются и не меняются.
Не запускать для vault другого проекта, использующего эти переменные.

## UTF-8 вывод логов в Windows PowerShell 5.1

Windows PowerShell 5.1 по умолчанию кодирует перенаправленный stdout в ASCII.
Из-за этого кириллица в выводе `Get-Content`/`Select-String` и в логах дочерних
процессов выглядит как `?`, хотя сам файл может быть корректным UTF-8. Это
ошибка отображения, а не порча артефакта.

Перед чтением логов и запуском команд с русским выводом:

```powershell
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
$OutputEncoding = [Text.UTF8Encoding]::new($false)
Get-Content -LiteralPath artifacts/run.log -Encoding UTF8 -Tail 100
```

Для native-команд при необходимости дополнительно выполнить `chcp 65001`.
PowerShell 7 использует UTF-8 по умолчанию. JSON-отчёты Playwright надёжнее
line-логов: в них сохраняются исходные строки. Проверить файл без вывода
содержимого:

```powershell
node -e "new TextDecoder('utf-8',{fatal:true}).decode(require('fs').readFileSync(process.argv[1]))" artifacts/run.log
```

Если `TextDecoder` не выдал ошибку, файл валиден; не перекодировать его
повторно и не заменять `?` вручную.

## Не делать без отдельного разрешения

- Не менять глобальный `ExecutionPolicy`.
- Не менять системный PATH, реестр, службы Windows и security settings.
- Не запускать installer build scripts product repo без необходимости.
- Не читать активные `.env` и `.env.local`.
