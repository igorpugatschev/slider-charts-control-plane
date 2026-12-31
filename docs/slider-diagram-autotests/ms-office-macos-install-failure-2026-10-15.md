# Сбой установки Slider Diagram MS Office на Mac — 15.10.2026

**Обновление:** повтор того же pkg с временным доступом Installer завершился
успешно. Первый отказ зависел от разрешений macOS; отдельно подтверждены
ошибка схемы manifest и авария исходного сервера. Crash12:03 существовал до
установки12:06. [Уточнённый вердикт и восстановление](ms-office-macos-recovery-verdict-2026-10-15.md).
Ниже сохранён протокол первоначальной неудачной попытки.

**Результат: INSTALL_FAILED; предрелизные функциональные проверки MS Office
заблокированы незавершённой установкой.** Причина найдена в системном журнале,
а не только по общему сообщению окна Installer.

## Что произошло

Установка `SliderDiagram_signed.pkg`10.1.0 из задачи28554 получила
административную авторизацию в12:06:05. Файлы были распакованы, затем
`postinstall` в12:06:10 не смог записать manifest надстройки в
`~/Library/Containers/com.microsoft.Powerpoint/Data/Documents/wef/slider.xml`.
Журнал `/var/log/install.log` содержит:

```text
./postinstall: install: chown 501:20 .../Documents/wef: Operation not permitted
./postinstall: install: chmod 755 .../Documents/wef: Operation not permitted
./postinstall: install: sandbox detected, falling back to direct copy
./postinstall: install: .../Documents/wef/INS@7wFam8: Operation not permitted
PKInstallErrorDomain Code=112
NSFilePath=./postinstall
```

Это отказ macOS в доступе к данным приложения PowerPoint. Наличие root-прав
само по себе не устранило ограничение. Узкие TCC-события в это же время
связывают `/usr/bin/install` с ответственным `com.apple.installer` и сервисом
`kTCCServiceSystemPolicyAppDataDetailed`. Прямое deny-событие sandboxd не найдено;
точное внутреннее решение TCC не выдаётся за прочитанное.

В скрипте пакета: `set -e` настроке2; остановка LaunchAgent настроке49;
запись manifest настроках60–61; восстановление сервиса только настроках70–72.
Поэтому ошибка прерывает выполнение до восстановления сервиса. Правки
установочного скрипта или product source агент не выполнял.

## Состояние после ошибки

| Проверка | Факт |
|---|---|
| Подпись исходного pkg вне sandbox | Доверенная Apple Developer ID Installer; notarization подтверждена, exit0 |
| Публичные файлы установленного payload | 204/204 совпали; приватный ключ исключён из чтения |
| Package receipt | `pkgutil --pkg-info ru.slider-ai.diagram.ms-office`: receipt отсутствует |
| LaunchAgent `gui/501/ru.slider-ai.diagrams` | Не найден |
| TCP49252 | Listener отсутствует |
| Marker installed-products/ms-office | Отсутствует |
| Manifest в /Applications/SliderDiagram | Есть,20844bytes; это не доказательство регистрации в Office |
| Функциональная приёмка Office | BLOCKED_INSTALLATION |

До попытки установки PowerPoint показывал Slider Diagram среди developer
add-ins, но кнопка была disabled и редактор не открылся. Пустая тестовая
презентация была закрыта; чужие документы не использовались.

## Вывод и дальнейший шаг

Непосредственная причина — невозможность установочного скрипта записать
регистрационный manifest в защищённый контейнер Office. Дополнительный
установочный риск — отсутствие восстановления общего сервиса после ошибки.
Это не ошибка подписи и не нехватка места: Installer видел273.64GB свободного
пространства и получил административную авторизацию.

Для продолжения требуется разрешённый способ регистрации manifest в Office:
корректная обработка доступа штатным установщиком либо исправленный пакет.
Автоматически выдавать Full Disk Access, менять TCC, отключать защиту,
вручную копировать manifest в обход отказа или запускать postinstall отдельно
не выполнялось. Успешную установку повторно проверять по receipt, регистрации
в обоих hosts и реальному созданию/Save/reopen, а не только по файлам payload.

Evidence в charts-autotests: `artifacts/ms-macos/installation-failure-20261015.log`,
`installation-failure-20261015.json`, `post-failed-install-gate.json`.
Лицензионные Enterprise-сценарии отдельно BLOCKED_KEY_FILE: пользователь
сообщил, что предоставит XLSX позднее.
