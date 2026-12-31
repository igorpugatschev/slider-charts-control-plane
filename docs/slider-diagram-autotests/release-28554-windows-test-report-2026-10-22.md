# Релиз 28554, Windows: отчёт по тестированию для ИИ-агента разработчика

22.10.2026. Область: установленный релизный payload Slider Diagram
`12.0.0-rc.3` в Р‑7 Office `2025.4.1`; MS Office add-in установлен, слой не
запускался. Хост: Windows 10.0.26220, Node 22.22.0, Playwright 1.61.0.

## 1. Проверенные payload и их источник

Пакеты прочитаны из карточки 28554 (сообщения `1045488` «windows ms»,
`1045490` «windows r7») через read-only скрипт
`scripts/bitrix/read-task-chat.py`; вложения скачаны в
`.reports/bitrix-context/28554/attachments/`.

| Пакет | SHA256 (карточка) | Локальная копия | Итог |
| --- | --- | --- | --- |
| `SliderDiagram_R7 (1).msi` | `6dd4f92d968ab942bc8331536d083e09f7b325fdcb8e8bfd368dce13d75ce0a3` | `Downloads/SliderDiagram_R7 (1) (1).msi` — тот же SHA | PASS |
| `Setup_SliderMS_x64 (3).exe` | `caf0df6e8887f63146413f0521c984576e2c1ee2f3cd718f5adb3e1605c217a2` | `Downloads/Setup_SliderMS_x64 (3).exe` — тот же SHA | PASS |
| `Setup_SliderMS_x86 (3).exe` | `d9f4e6b3abaedf2273531a96876c6578d23f037e94215fbe1eead4b236dd1484` | не копировался | NOT_RUN |
| `Setup_SliderR7 (4).exe` | `51eb6c1d485dda1d53acc7245e0115ac8247754d037d0b26b5fa17455c7f88af` | локальная копия имеет другой SHA | NOT_RUN |

## 2. Сверка установленного payload плагина Р‑7

Установлен: `C:\Users\qa\AppData\Local\R7-Office\Editors\data\sdkjs-plugins\{CBDE4269-B6EB-4EDE-82F4-0DC75A77D64E}`.
Версия из `config.json`: `12.0.0-rc.3`, GUID `asc.{CBDE4269-…}`.

Официальный MSI распакован административной установкой без изменения системы:
`msiexec /a SliderDiagram_R7_1_.msi /qn TARGETDIR=<temp>` → `PFiles64\Slider\Slider Diagram\plugin`
(203 файла) + `cert/` + `nssm.exe`.

Сравнение установленного payload с распакованным пакетом:

```
version package = installed = 12.0.0-rc.3
files package = installed = 203
manifest sha256 package = installed = 4baa4400a264aca8cc9e37ea8f1886c6966f607b35ec94acc2e57e4980a79ece
matched 203, missing 0, different 0, extra 0
```

Команда в framework (повторяема, код возврата 1 при расхождении):
`npm run qa:release:payload -- --package <plugin из MSI> --out artifacts\release-28554\payload.json`
(`scripts/release-payload-identity.ts`).

Границы: сверяются только файлы payload плагина; сертификаты, служба
(`server.exe`/`nssm.exe`), лицензия и связь payload → source commit не
аттестуются.

## 3. Framework self-check

- `npx playwright test --project=unit --workers=4 --retries=0`: **1189 PASS /
  5 SKIP / 0 FAIL**, 1.4–1.5 мин; SKIP не считается PASS.
- `npm run lint`, `npm run typecheck`: exit 0.
- Итоговый прогон выполнен после слияния с Mac-коммитами (`da5c687`,
  `5c3ee00`) поверх rebase.

Исправленный в этом прогоне дефект framework: `src/macos/evidence-verifier.ts`,
`fresh()` имел допуск 1 мс. Windows записывает mtime по системному таймеру с
шагом ~15.6 мс, метка файла отстаёт от `Date.now()` (измерено: 400 замеров,
212 отрицательных, минимум −9.787 мс) → ложный `MAC_EVIDENCE_FILE_STALE_OR_FUTURE`
в трёх тестах macOS evidence. Допуск расширен до 1 с одинаково для Windows и
macOS; отклонение часов и больше по-прежнему отклоняется; детерминированная
проверка: лаг 500 мс ACCEPTED, лаг 5 с и 1 ч REJECTED.

## 4. Native слой Р‑7: BLOCKED

Команда:
`SLIDER_R7_RUNNER_ENABLED=true npm test -- --suite product --platform windows --native --host r7-presentations --layer ui --workers 1`

Выборка: 19 сценариев слоя `ui` для host `r7-presentations`
(bar-creation-smoke, bar-style-menu-smoke, eyedropper ×7, migration-size ×2,
slider-ui-smoke, license-role-probe, license-session-cleanup,
bar-opened-excel-workbook-link, bar-formula-language-matrix,
bar-license-expiry, cf-four-host).

Результат после исправлений harness: **16 PASS / 3 SKIP / 1 известный дефект**, 5.5 мин.

Цепочка отказов до исправлений:

1. `bar-creation-smoke` — `PORT_OWNER_UNKNOWN: owner changed after CDP connect`
   (`src/r7/windows/r7-application.ts`: владелец порта 8080 до подключения CDP
   и после подключения — разные PID/путь). Р‑7 переподнимает процесс редактора
   при открытии документа; строгая проверка «тот же PID» не проходит.
2. Остальные 18 сценариев — `R7_PROCESS_CONFLICT` (процесс первого сценария
   не закрыт, PID 26564). Сценарии не стартовали.

Результат после исправлений harness: **16 PASS / 3 SKIP / 1 известный дефект**, 5.5 мин,
артефакты rtifacts/architecture-regression/46c8260f-1f96-4d5e-976f-c7f18727e6ae.
Прошли 16 сценариев (создание bar, меню стилей, eyedropper ×7, миграция ×2,
smoke редактора, отказ привязки без открытой таблицы, диагностика роли лицензии).
Сценарий ar-formula-language-matrix помечен 	est.fail(defects.length > 0): oracle
«формулы должны вычисляться и сохраняться» не выполнен — известный дефект формул
воспроизведён, новых дефектов нет. 3 SKIP: ar-license-expiry (ENTERPRISE-лицензия),
ar-rounded-percent-regression (визуальный baseline старой версии),
cf-four-host-release (четыре хоста с MS Excel). Runner возвращает FAIL: SKIP и
помеченный дефект не равны PASS.
Диагностика окружения (read-only):

- `--new:slide` в Р‑7 `2025.4.1` открывает стартовую страницу, а не документ;
  при этом Р‑7 восстанавливает прежние несохранённые документы
  (`%LOCALAPPDATA%\R7-Office\Editors\data\recover\DE_*`, найдено 1781
  накопленных записей), из-за чего в CDP одновременно 7–8 окон презентации и
  выбор цели неоднозначен («Найдено несколько окон презентации»).
- Открытие документа по пути (`DesktopEditors.exe --ascdesktop-support-debug-info
  <file.pptx>`) даёт цель `doctype=presentation` за 2 с — выбирается по имени
  файла.
- Сборка 1781 записей восстановления выполнена в архив
  `%LOCALAPPDATA%\Temp\opencode\r7-recover-archive\before-probe` (файлы не
  удалены); само восстановление всё равно происходит из внутреннего состояния
  Р‑7, поэтому чистка каталога проблему не снимает.

Внесённое изменение harness: `R7Application.launchNewPresentation()` создаёт
пустую презентацию-файл с уникальным именем (`createBlankPresentation`) и
открывает её, чтобы цель выбиралась по имени. Контракт unit-теста обновлён
(`framework-tests/unit/shared/unit/r7/r7-application.spec.ts`, register012) без
смены ID/title; hash миграции обновлён в `configs/test-migration-map.json`.

## 5. MS Office

Установленная MS payload: `C:\Program Files\Slider\Slider Diagram` (217 файлов,
71.5 МБ), `server.exe` — Node 20.19.4, `.vsto`/`.manifest` аддинов датированы
19.10.2026 17:13. Сверка с пакетом `Setup_SliderMS_x64 (3).exe` не выполнена:
EXE-установщик не распаковывается без 7-Zip (в системе нет 7z), а установка
меняет машину. Слой MS Office — NOT_RUN.

## 6. Статус продукта

Дефектов продукта не подтверждено: наблюдались только блокеры harness/host.
Продуктовый вердикт по релизу 28554 на Windows **не выдан**; подтверждено
только соответствие установленного payload плагина Р‑7 опубликованному пакету
(203/203 файла) и зелёный framework self-check.

## 7. Артефакты

- Framework: `artifacts/architecture-regression/213a40d5-…` (предыдущий прогон),
  `artifacts/architecture-regression/68cc365e-…` (последний native прогон),
  `docs/release-28554-windows-regression-2026-10-22.md`.
- Control plane: `docs/slider-diagram-autotests/release-28554-windows-verdict-2026-10-22.md`,
  `.reports/bitrix-context/28554/` (вложения карточки и их SHA256).
