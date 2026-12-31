# Повторная проверка запуска и завершения — 29.10.2026

Задача28554. Scope: lifecycle собственного приложения/документа после успеха
и намеренной ошибки. Это техническая квалификация framework, а не полная
функциональная приёмка диаграмм. Product sources и установленные продукты
не изменялись. Публикации в Bitrix нет.

## Windows

Windows10.0.26220 x64 / Node22.22.0; Office16.0.20527.20088,
Slider Diagram12.0.1.0; Р-7 host2025.4.1.1604.

| Приложение | Успех: запуск/штатное закрытие | Ошибка тела: сохранение ошибки/закрытие | Exit собственных PID/family |
|---|---|---|---|
| PowerPoint | PASS | PASS | PASS |
| Excel | PASS | PASS | PASS |
| Р-7 Презентации | PASS | PASS | PASS |
| Р-7 Таблицы | PASS | PASS | PASS |

Итого8/8PASS. Документы отдельные для каждого host/mode; Excel, PowerPoint и
общая family Р-7 независимы, Презентации/Таблицы выполняются последовательно.
GUI действия адресуются точному HWND без общего клавиатурного ввода.
PASS требует отсутствие исходного PID, всей executable family и launcher;
ожидаемая ошибка тела не теряется. Неизвестный Save prompt не подтверждается.
Дополнительный повтор PowerPoint на новых документах —2/2PASS.

Headless framework после исправлений:1561/1561PASS
(824unit+32static-contract+705component-integration),198.016s,
concurrency2/jobs workers1,0SKIP/flaky. Windows focused controls повторены:
42/42PASS,4.238s. Pure PS updater22controls и PowerPoint10sequence controls
включают положительные, отрицательные и временные границы. Runtime ошибки
сопоставлены с последовательностью вызовов source; ошибки harness не названы
багами продукта. Receipt framework:
`regression-plan/003bc4fb-f7be-40e2-be6e-692ef9fa1e7d/summary.json`.

Evidence в локальном ignored `charts-autotests/artifacts`:

- `windows-lifecycle-final-20261029/native-adapter-qualification.json`;
- `windows-lifecycle-final-20261029/source-hashes.json` (8фактических модулей);
- `windows-lifecycle-final-20261029/source-hashes-final.json` (последующая
  нормализация только CRLF/LF на EOF, неизменность кода проверена по hashes);
- `windows-lifecycle-final-20261029/host-versions.json`;
- `windows-lifecycle-repeat-20261029/native-adapter-qualification.json`;
- отдельные `shutdown-receipt.json` и `native-ui-events.ndjson` каждого case.

Команды повторения из `charts-autotests`:

```powershell
npm run qa:hosts:prepare -- artifacts/my-new-lifecycle-run
npm run qa:hosts:qualify -- artifacts/my-new-lifecycle-run/manifest.json
```

Каждый повтор использует новый каталог. Перед запуском family должна быть
свободна. Чужой процесс не принимается за собственный; quarantine разбирается
только после проверки причины и фактического отсутствия family. Старый
PowerPoint quarantine от05:41 сохранён в evidence и адресно удалён после
проверки, без recursive delete, kill или изменения чужих документов.

### Окно обновления Р-7

Пользователь явно выбрал «Пропустить эту версию». Отдельный opt-in helper
проверяет собственные PID/executable/start/main owner, полные тексты диалога,
предлагаемую2026.3.1.3617 и точную кнопку. Регистрационный hook его не вызывает.
Нажатия Download/Later не выполнялись; установленная версия не обновлялась.

Ошибка UPDATER_OWNERSHIP_MISMATCH была ошибкой harness: инспектор писал JSON
через Console.Out, обходя PowerShell pipeline. Console capture теперь
восстанавливается в finally; проверка ownership не ослаблена. RED transport
control воспроизведён, затем22/22pure PowerShell controls PASS.

Реальный default R7Application:2/2PASS. Первый case — SKIPPED_VERSION,
второй — NOT_OBSERVED. В обоих CDP-ready и отдельный OS UI-ready подтверждены,
намеренная ошибка сохранена, PID/CDP очищены. Этот legacy-путь использует
forced cleanup; он не переименован в обычный Quit. Штатный Win32 close обеих
Р-7 специализаций квалифицирован отдельно в таблице выше.

```powershell
npm run qa:r7:windows:default -- --allow-native --skip-update-version=2026.3.1.3617
```

Receipt: `windows-default-factory-b173eed6-a881-465b-9872-c7d02edefddc/qualification.json`.

### LastSaved PowerPoint

В исходном FAIL после единственного WM_CLOSE оставалось enabled окно
PPTFrameClass с точным именем своего документа и суффиксом
«[Последнее сохранение пользователем]». Старый helper только ждал PID exit.
Это не доказывает дефект Slider Diagram; происхождение перехода Office в это
состояние данным snapshot не установлено.

Новый8s controller повторно проверяет PID/executable/start, класс, точное имя
своего документа и отсутствие modal перед каждым WM_CLOSE. Разрешён обычный
title и известный LastSaved suffix. Новое HWND/состояние может получить запрос;
неизменное окно не получает повторный спам. Чужой документ, неизвестный suffix,
Save prompt или смена identity прекращают действия. Slider background не
закрывается. После запросов обычный backend отдельно доказывает exit family.

RED сценарий второго own frame воспроизведён;10/10pure PS sequence controls
PASS, включая negative controls. В текущих двух native повторах PowerPoint
4/4PASS, но LastSaved не появился: фактическая ветка повторного закрытия
LastSaved в этих прогонах NOT_OBSERVED. Её oracle проверен синтетически;
это ограничение не скрыто общим lifecycle PASS.

## Linux

Три стенда имеют общий netns4026531840 и порт8080. Read-only preflight
выполнен параллельно; native сессии с общим портом сериализуются. Фактический
Альт — ALT11/p11, а не запланированная Рабочая станция10.4.

Debian12 / uid1000 / Node22.14.0 / host2026.3.1-3617~stretch /
Diagram12.0.0: свежий lifecycle2/2PASS,38.803s. CDP-ready, намеренная ошибка и
cleanup собственных процессов/CDP/Xvfb/private DBus/runtime подтверждены.
Четыре чтения настоящего own AT-SPI tree — NOT_OBSERVED регистрации.
Реальное OK/Skip в этом прогоне не потребовалось. TERM cleanup не является
обычным Quit. Receipt:
`linux-three-lifecycle-20261029/sd-debian12/lifecycle-5405a525-44b8-409e-a230-cf76d3b85b6b/qualification.json`.

| Стенд | Success/body-error после собственного CDP | Cleanup собственных R7/Xvfb/8080 | Полный private-DBus/GUI профиль |
|---|---|---|---|
| Debian12 | 2/2PASS | PASS | Lifecycle PASS; notice ACK/SKIP не потребовались |
| ALT11/p11 | 2/2PASS, ограниченный CDP/lifecycle | PASS | NOT_RUN |
| РЕД ОС8.0.3 | 0/2, NOT_RUN; TEST_ENV_GAP | PASS | NOT_RUN |

ALT11: собственный документ подтверждён по CDP, намеренная ошибка после этого
сохранена, cleanup выполнен. Старое предположение «CEF не запускается» на
текущем стенде не воспроизвелось. Receipt:
`linux-three-lifecycle-20261029/sd-alt11/startup-diagnostic-03f97bd9-539b-43e8-92b6-3ee220d4ad18/diagnostic.json`.
Scope OWNED_HOST_CDP_LIFECYCLE_ONLY: OS UI-ready и действия регистрации/updater
не проверены. Стандартный private-DBus путь блокируется отсутствием
`/run/dbus/users`; также нет Git/Python3/xdpyinfo. Глобальные каталоги/службы
не изменялись. Результат ALT11 не доказывает результат целевой Альт10.4.

РЕД ОС: собственный PID стартовал, но точный CDP документ не стал доступен
за20s. Сценарий не дошёл до тела; намеренная ошибка поэтому НЕ выполнена и
не засчитана. Runtime-причина недоступности CDP не установлена. Receipt:
`linux-three-lifecycle-20261029/sd-redos8/startup-diagnostic-5bdabd5c-baab-43ec-933a-6a9d09ca4a61/diagnostic.json`.
Отсутствуют Git/dbus-run-session/xdpyinfo. Отдельно `dnf check` показывает
имеющиеся missingrequires Р-7: liberation-narrow-fonts и libgstlibav.so.
Это ограничение текущего стенда; подтверждённого бага Slider Diagram нет.

Повторяемая дополнительная диагностика из гостя:

```sh
# С теми же SLIDER_R7_* env и OS-local locks, что штатный Linux runner:
npx tsx scripts/linux/diagnose-host-startup.ts --allow-native
```

Для фактически проверенного mixed source-mount стенда использовался отдельный
guest loader: `node --import /path/to/guest/tsx/dist/loader.mjs ...`.
Чистый Linux `npm ci` и произвольная другая toolchain этим не доказаны.

Новый project-owned diagnostic переиспользует owned session/process/display/
CDP helpers. Это отдельный профиль, не замена проверки GUI. TEST_ENV_GAP
возвращает exit2, cleanup failure —exit1, PASS —exit0. Независимая подготовка
асинхронная; CDP8080 между WSL-дистрибутивами требует очередности.
Финальный неизменный source SHA51b39bf6… повторно проверен native:
ALT exit0/16.930s, РЕД ОС exit2/47.107s. Cleanup и postflight обеих сред PASS.
Сводный receipt: `linux-three-lifecycle-20261029/final-summary.json`.

Установок пакетов не было. Dry-run планы сохранены в
`linux-three-lifecycle-20261029/{alt,redos}-dependency-plan-20261029.json`:
ALT12new/0upgrade/remove; РЕД ОС native-only5new, полный набор с Git22new
затрагивает RPM/SELinux/OpenSSH. Не применялись. Подписи/скрипты конкретных RPM
до их получения не проверены; полный набор нельзя считать узкой настройкой.

Следующие шаги: подготовить стандартные prerequisites и user/private DBus
на ALT/РЕД ОС после проверки точной транзакции и scriptlets; отдельно привести
установку Р-7 РЕД ОС в согласованное состояние. Затем повторить full profile
success/body-error и OS UI/notice checks. Для целевой Альт10.4 нужен отдельный
подтверждённый стенд. Это работа со средой, а не уже доказанное исправление
продукта.
