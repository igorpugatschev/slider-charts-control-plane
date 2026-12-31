# Ретест WebView2 — Windows, 29.10.2026

## Краткий результат для ревью

На предоставленном MSI искусственный конфликт WebView2 между PowerPoint и Excel с разными аргументами окружения воспроизводится: второй хост получает HRESULT 0x8007139F. Новое понятное сообщение и подробное логирование подтверждены. Это не доказывает дефект объединения конфигурации WebView внутри одного процесса Office: исходный reproducer проверяет разные процессы с намеренно различными параметрами.

## Пакет и окружение

- Пакет: `C:/home/qa/Downloads/SliderDiagram_corp_x64.msi`, 23121920 байт.
- SHA256 MSI: `C5A7E22CA3F9DCFFA45A06CF2222E970B772EE5221C3E62C12E8568BD702CCB7`.
- Удалена MSI-установка MS Office12.0.1 `{4D783655-876A-4EC9-8367-A4B7E5844471}`; uninstall с elevation:0. Первый запуск без elevation:1603, после него выполнен штатный elevated uninstall.
- Установлен предоставленный пакет: MSI ProductVersion11.0.2, ProductCode `{311998E3-5722-4638-99AD-5E1B8821A588}`, install exit0. Несоответствие номера предыдущей версии зафиксировано; вывод основан на точном hash нового пакета.
- `PowerPointAddIn4.ChartEditor.dll`:11.0.2.0, SHA256 `6972331E2B5A5119A06AA8B0EBE735D890D48F10BCD1B4B56934C8B74F6AC6CD`; установленная DLL совпадает с административной распаковкой MSI.
- PowerPoint/Excel16.0.20527.20088, Windows10.0.26220, WebView2 runtime по журналу157.0.4341.24 beta.
- Р7 не удалялся и не устанавливался. Старый bundle-записанный bootstrapper может оставаться в списке установок; удалена именно прежняя MS Office MSI.

## Метод и oracle

Штатный `charts-autotests/scripts/ms-office/Test-WebView2ProfileConflict.ps1`, без изменения исходного теста. Первичный слой E2E Windows. Источник ожиданий: три изменения из сообщения пользователя; исходный тест — средство воспроизведения, его `REPRODUCED` означает воспроизведение ошибки, а не успешность исправления.

Карточки: K-TANG-TEST-DATA-ISOLATION, K-TANG-ASYNC-CONVERGENCE, K-TANG-E2E-USER-RESULT, K-SAVIN-REPRO-STEPS, K-SAVIN-EXPECTED-ACTUAL. Конфликты методологии отсутствуют. Модель: два значения отношения аргументов (разные/одинаковые), наблюдаемые результаты — журнал, CDP, текст и снимки собственного окна. Обычный пользовательский сценарий без overrides и другие ошибки runtime не покрываются этой искусственной инъекцией.

## Подтверждённое наблюдение

29.10.2026 16:19:55–16:20:05 (+07:00): PowerPoint PID3076 с портом9335, Excel PID28152 с портом9336. Первый BackgroundAccountService прошёл environment/controller/configured. Excel дошёл до controller, затем записал `Ошибка при загрузке webview2`, HRESULT0x8007139F, позднее `No 'loaded' event received from webview within 5s`.

Вместо прежнего неверного «требуется WebView2» Excel показывает:

> Не удалось открыть редактор диаграмм. Перезапустите Excel или PowerPoint и попробуйте снова. Если ошибка повторяется, обратитесь в службу поддержки.

Лог содержит Type, Hidden, Stage, ProcessId, ThreadId, ManagedThreadId, Apartment, DPI awareness, CreationAttempt, Requested/ActualUserDataFolder, RuntimeVersion, AvailableRuntimeVersion, BrowserArguments, OverridesAtCreation, CurrentOverrides, NativeLogFile и стек исключения. Причина привязана к этапу controller. Фактические overrides различаются9335/9336, базовый BrowserArguments одинаковый `--disable-web-security`.

## Evidence

Локальные evidence в ignored `.reports/webview2-retest-20261029/`: `webview-events.json`, `installed-files.json`, распаковка `payload/`, исходный прогон `original/`. Снимок ошибки: `original/different-arguments/window-28152-1170.png`; первый хост: `window-3076-1170.png`.

## Ограничения

Существующий скрипт хранит COM-ссылки и долго ждёт выхода Office; контрольному сценарию нужен подтверждённый чистый старт. Blank-снимок первого фонового окна не доказывает готовность пользовательского редактора. Успешное создание диаграммы отдельно подтверждено финальной чистой функциональной проверкой ниже. Публикация в Bitrix не выполнялась; отчёт предназначен для ревью пользователя.

## Финальная проверка из чистого состояния

Исходный скрипт завершился16:27:08+07:00: REPRODUCED, different-arguments1ошибка/CDP второго портаfalse; same-arguments0ошибок/CDPtrue. Его cleanup=false (остался Excel), поэтому весь запуск не называется PASS. Оставшийся собственный `own-xls.xlsx` закрыт штатной кнопкой Excel; перед следующим запуском подтверждено отсутствие POWERPNT/EXCEL.

Отдельно выполнен штатный `Invoke-MsOfficeQuickCheck.ps1 -TargetApp both -MaxChartTypes 1 -Msi <пакет> -StopTimeoutSeconds 30`, последовательные хосты и одинаковый sharedPort9335. Receipt `.reports/webview2-retest-20261029/functional/receipt.json`: PASS,111911мс; PowerPoint42113мс/Excel52762мс.

| Проверка Windows/MS Office11.0.2.0 | Результат |
| --- | --- |
| Все установленные файлы против MSI | PASS:205из205,0missing/different/extra |
| LoadBehavior3 и VSTO manifests обоих хостов | PASS |
| PowerPoint: создать/сохранить/полностью перезапустить/повторно открыть диаграмму | PASS,1диаграмма с накоплением |
| Excel: создать/сохранить/полностью перезапустить/повторно открыть диаграмму | PASS,1диаграмма с накоплением |
| Логи WebView чистого функционального прогона | 33записи инициализации,0ошибок |
| Завершение обоих хостов функционального прогона | PASS,remainingProcesses=[] |
| Искусственный межпроцессный конфликт9335/9336 | REPRODUCED |
| Новое понятное сообщение при сбое | PASS,проверено по снимку Excel |
| Подробное логирование сбоя | PASS,стадия/controller и HRESULT/PID/runtime/overrides/stack |
| Единство конфигурации во всех возможных WebView одного процесса | Частично:проверенные BackgroundAccountService и пользовательский редактор работают; exhaustive proof/смена overrides после старта NOT_RUN |

Это ограниченный ретест WebView и одной диаграммы на хост, не полный регресс типов и не проверка Mac. Чистый сценарий выполнялся последовательно с одинаковыми overrides; одновременная работа двух хостов без overrides NOT_RUN в этом ретесте.

Для анализа разработчиком подготовлен отдельный [отчёт наблюдения конфликта](webview2-conflict-observation-2026-10-29.md). Технически ошибка межпроцессной инъекции сохраняется, но соответствие обещанию внутрипроцессного объединения конфигурации не выдумывается.

## Контекст и Graphify

Fetch обоих writable main выполнен; входящие commits отсутствовали в начале задачи. Product feeds не обновлялись: runtime MSI является самостоятельным источником, соответствие текущему product Git SHA не заявлено. Начальный fallback `tool-unavailable`/`refresh-failed` зафиксирован до чтения; позднее Graphify восстановлен параллельной задачей. Native graph_stats charts-autotests6582/16785 и query Test-WebView2ProfileConflict подтвердили файл и Invoke-Scenario/Stop-Host. Дополнительный результат по инфраструктуре: [Graphify параллельных сессий](../graphify-parallel-sessions-2026-10-29.md).
