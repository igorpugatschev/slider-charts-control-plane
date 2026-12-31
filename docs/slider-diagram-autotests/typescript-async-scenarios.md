# Единый стек сценариев: асинхронный TypeScript

Решение пользователя от 20.10.2026 заменяет прежнее требование писать
Mac-сценарии на Python. Сценарии charts-autotests ведутся на TypeScript;
точки запуска, шаги с IO и tests — async/Promise с await. Чистые расчёты
могут быть синхронными. Блокирующие subprocess/IO в сценарном пути запрещены.
Действия в одном native host выполняются последовательно. Mac и Windows
сохраняют отдельные adapters и результаты: общий код не переносит PASS между ОС.

## Выполненный перенос Mac

Два Office Mac Save/restart сценария перенесены из
`tests/ms-office-macos-python/save_restart_scenarios.py` в
`src/scenarios/ms-macos-save-restart.ts` проекта charts-autotests.
Сохранены идентификаторы, literals 87→123→124 (PowerPoint), 87→135→136 (Excel),
соседи 178/76 и 18 проверок evidence. Все восемь прежних receipt guards
представлены TypeScript-проверками; добавлены строгие типы PID/boolean.
Проверки ранее локальных native/OOXML helpers тоже перенесены в async
Playwright unit. Прежние Mac Python test entrypoints удалены.

Python ctypes/OOXML остаются в `scripts/macos/office/` как технические helpers.
TypeScript вызывает их через асинхронный spawn без shell, с timeout,
ограничением вывода и JSON transport. Новых самостоятельных Python-сценариев
не создавать. Native helper ещё не квалифицирован для автономного E2E:
TESTABILITY_GAP сохраняется. Установка и GUI-прогоны остаются на паузе.
Windows CF Python слой другого писателя сохранён без изменений: выполненный
перенос относится к Mac. Общая политика TypeScript действует для дальнейшей работы.

## Команды из charts-autotests

```sh
npm run qa:ms:mac:save-restart -- --list
npm run qa:ms:mac:save-restart -- --receipts /absolute/path/scenario-receipts.json
npx playwright test --project=unit tests/unit/ms-macos-save-restart.spec.ts tests/unit/ms-macos-native-helper.spec.ts
```

Аудит receipts не запускает Office: missing→NOT_TESTED, mismatch→FAIL.
Exit 0 — обе оценки PASS; 1 — неполно/FAIL; 2 — некорректный вход.
Unit PASS доказывает работу тестового кода, а не готовность продукта.

## context_gate_v1

CP a6e6499 / FW 59a5229 после fetch, чтения remote status и безопасного ff.
MCP health OK. FW status: green, 4021 chunks, watcher active, graph 433/1034,
возраст графа 401230s; indexed SHA UNKNOWN. Search фактически нашёл прежний
save_restart_scenarios.py и генератор. Impact: известный caller —
test_save_restart_scenarios.py. Старый граф не доказывает полную свежесть;
точные импорты и Git проверены отдельно. Для свежей Windows-дельты
fallback_reason INDEX_STALE; Windows source не исследовался и не менялся.
Product source/payload/runtime не менялись; product flow/symbol NOT_APPLICABLE.
Test basis: существующие два сценария, восемь guards и требование пользователя
сохранять Save→disk→new PID→Edit. Новый native прогон NOT_RUN.
Существующие Р-7 Mac сценарии на TypeScript сохранены.

## Проверки переноса

27/27 async unit PASS, включая CLI exit-коды и защитные проверки helpers.
TypeScript typecheck и scoped ESLint PASS. GUI не запускался.

FW commit: `d9638e0`. Pre-task/post-task hooks завершились без FAIL.
WARN dirty относится к подготовленным изменениям; WARN Docker относится
к изолированному CLI-профилю. Отдельный реальный MCP health подтвердил
Docker, Qdrant, Ollama и модель как OK; это не hash-аудит свежести индексов.
