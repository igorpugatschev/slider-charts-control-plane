# Автоматизация Slider Diagram на этом Mac

## Цель и ответственность

Mac — самостоятельная платформа: отдельные исследование поведения, basis,
тест-дизайн, реализация автотестов и вердикт. Windows-сценарии помогают выбрать
вопросы для проверки применимости; ожидания и результаты не наследуются.
Код живёт в charts-autotests, agent research/решения — в control-plane.

[Независимое исследование Mac](macos-independent-research.md).
[Собственный Mac verdict](macos-verdict-2026-10-15.md).

| Зона | Путь на Mac | Режим |
| --- | --- | --- |
| Управляющий слой | `/Volumes/SliderCS/slider/slider-charts-control-plane` | main, read-write |
| Автотесты | `/Volumes/SliderCS/slider/charts-autotests` | main, read-write |
| Chart source | `/Volumes/SliderCS/slider/slider-charts-core` | read-only/update-only, build/v12 |
| Desktop source | `/Volumes/SliderCS/slider/slider-charts-ms-office` | read-only/update-only, dev-charts |

Source feeds чистые: core8270b9b2ae181bb92824be79118b83e2f4cc76ed,
desktop2855c8374574c6d5cff44056a25d521ee457d851. Их соответствие Mac payload
UNKNOWN; использовать v12 как нормативный oracle Mac11.0.1 нельзя.
Новый initial index SocratiCode не запускался: требуется отдельное решение.

## Исполняемый первый сценарий

MacR7Application проверяет identity PID/executable/start time и loopback owner,
открывает PPTX через LaunchServices, нажимает известное «Продолжить», выполняет
native «Файл → Сохранить» и штатно закрывает своё приложение. Чужой/неизвестный
процесс не завершается. Временный inherited socket x2t/своего zombie только ожидается.

bar-persistence.spec.ts: literal A=10/12,B=20/18 → A=10/15,B=24/18 → Save диаграммы
→ native меню Save → независимый OLE read-back → quit → новый PID → reopen.
Данные задаются Luckysheet API; native ввод и Cmd+S этим не аттестованы.
Метаданные среды, payload, меню, PNG, PPTX и manifest сохраняются отдельно.

Mac-вложения задачи28554 от5октября уже соответствуют установленным компонентам:
203/203 plugin assets Р-7 pkg11.0.1, shared server из MS pkg10.1.0.
Повторная установка не выполнялась. Варианты пакетов/подписей/источники описаны
в независимом research; identity не заменяет проверку совместимости всех функций.

## Команды

Из `/Volumes/SliderCS/slider/charts-autotests`:

```zsh
npm ci --ignore-scripts
npm run qa:r7:mac:payload -- "$HOME/Downloads/SliderDiagram_R7.pkg" --ms-package "$HOME/Downloads/SliderDiagram_signed.pkg" --output artifacts/r7-macos/task-28554-mac-payload.json
python3 -B scripts/macos/test_inspect_r7_package.py
npm run typecheck
npx playwright test --project=unit --workers=2
SLIDER_R7_MAC_ENABLED=true npm run test:r7:mac
npm run docs:codemap
```

`qa:r7:mac:payload` распаковывает pkg во временное место без выполнения installer
scripts и строит ignored reference. Перед GUI verifier проверяет каждый asset и
происхождение server binary. Другой reference задаётся SLIDER_R7_MAC_PAYLOAD_MANIFEST.
Нужны `/Applications/R7-Office.app`, Command Line Tools/swiftc, свободный loopback
порт8080, закрытые прежние Р-7 сессии. AX permission не выдаётся автоматически.
Регистрационное окно ожидаемо: по указанию пользователя нажимать «Продолжить».

PPTX/PNG/startup/runtime/payload/native-save JSON и manifest лежат в ignored
`artifacts/r7-macos`; secret paths из payload-reference запрещены. Team-facing
руководство: `charts-autotests/docs/dev_guide/r7-macos-automation.md`.

## Подтверждённые результаты и ограничения

Ранний host-Save pilot: три повтора PASS22.5/21.6/21.7s. Новый независимый Mac
native-menu Save с payload gate: PASS26.4s и22.8s. Полный unit486/486 PASS8.8s,
Python4/4 PASS, typecheck/scoped lint PASS. Эти числа не являются покрытием Mac-продукта.

На реальной macOS27.2/arm64 renderer сообщает MacIntel/en-US/DPR2; язык меню RU.
Поведение дат/чисел, keyboard/focus, fonts/geometry и файловых диалогов исследуется
по Mac runtime. Общая приёмка Mac-релиза NOT_ASSESSED, остальные области NOT_TESTED.

Стандартный hook-profile остаётся Windows: pre-task/post-task FAIL из-за package
path SocratiCode. Временный `/private/tmp/slider-charts-macos-hooks.json` сохраняет
проверки с реальными Mac путями/ветками; pre-commit git/branch/secret checks PASS.
Полное закрытие infrastructure gates не заявляется. Прямой MCP поиск нового Mac
launcher успешен; watcher работает. Глобальные конфиги/watchers не менялись.

[Навигатор документов](README.md).
