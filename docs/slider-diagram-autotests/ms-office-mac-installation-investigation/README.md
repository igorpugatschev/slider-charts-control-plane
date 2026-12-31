# Приоритет релиза: установка Slider Diagram для MS Office на Mac

Собрано15.10.2026 из сохранённого анализа. Новая установка, изменение защиты,
запуск сервера и Office-тесты при сборке этого каталога **не выполнялись**.
Это самостоятельный комплект для передачи разработчикам и продолжения ретеста.

## Проверенный локальный кандидат

[Фактический эксперимент15.10](experimental-results-2026-10-15.md): установка с временным
доступом PASS, установленный исправленный server и повторный старт PASS. Пользователь
создал диаграммы в Excel/PowerPoint после ручного добавления; PowerPoint Save/disk/reopen
изображения PASS. Первый Excel запуск с ошибкой, editable model/fullrestart NOT_TESTED.
Оригиналы сохранены; это диагностический PoC, не vendor release.
[Конкретные developer changes и сборка](developer-changes.md).

## Основной вывод

Проверенный пакет10.1.0 нельзя принять для релиза на проверенной macOS27.2
(26B5101f,arm64), Office16.114. Установлены отдельные проблемы:

| Механизм | Доказательство | Вывод и граница |
|---|---|---|
| Запись manifest в защищённый PowerPoint container | postinstall:Operation not permitted; PKInstallErrorDomain112. Тот же pkg успешно установлен после временного доступа только Installer, затем доступ отозван | Непосредственный отказ вызван доступом macOS; универсальная поломка на всех Mac не доказана |
| Нарушенная транзакционность установки | Общий LaunchAgent остановлен до неуспешной записи; после отказа listener отсутствовал | Нужны preflight и rollback, чтобы не оставлять сервис остановленным |
| Исходный сервер | x86_64/Hardened Runtime без entitlements:SIGTRAP в V8 SetPermissions; одинаковый identifier в контролях, JIT-only также падает, JIT+unsigned executable memory запускается | Проблема совместимости сборки/подписи подтверждена на этом Mac. Возникновение именно в macOS27 не доказано; diagnostic copy не является релизным PASS |
| Регистрация/ресурсы надстройки | Microsoft validator:empty AppDomains; controls.html404; Office add-in не запущен | Исправление доступа установщика само по себе не снимает BLOCKED_ADDIN_STARTUP |

Пакет: `SliderDiagram_signed.pkg`, SHA256
`6aa239983f670c153a218c6408d57a8ac7c76abcfbd4fbb0517c61e679992811`.
204 публичных payload файла совпали; приватный ключ исключён из проверки.
Payload→source commit UNKNOWN. Результаты Windows12.0.0-rc.1 не принимают Mac10.1.0.

## Возможность исправления без новой ОС у разработчиков

[Варианты решения и план проверяемого кандидата](solution-feasibility.md):
быстрый вариант с контролируемым доступом, setup-helper PoC, Microsoft365 deployment,
исправление сервера и обмен подписанными пакетами для тестов на этом Mac.

## Порядок чтения

Сначала читать [аудит доказательств20.10: подтверждённые причины, гипотезы и необходимые проверки](evidence-review-2026-10-20.md).
Он уточняет границы выводов ниже и учитывает последующий Save/restart; новые
установки или GUI-прогоны при его подготовке не выполнялись.

1. [Отчёт разработчикам: защита ОС, причины и исправления](macos-27-security-developer-report-2026-10-15.md).
2. [Контрольные эксперименты и итоговый вердикт](ms-office-macos-recovery-verdict-2026-10-15.md).
3. [Первоначальный отказ установки и журнал](ms-office-macos-install-failure-2026-10-15.md).
4. [Предрелизный test basis и маршрут MS Office](ms-office-macos-prerelease-2026-10-15.md).

Это снимки отчётов. Их исторические разделы/состояния не считать текущим
состоянием процессов или разрешений. При расхождении сначала читать уточнённый
вердикт и fixed-identifier controls. Старые сведения о числе лицензий не нужны
для диагностики и не дают разрешения расходовать ключи.

## Собранные доказательства

В `.reports/evidence/` —19 исходных JSON/log receipts и пользовательский снимок ошибки:

- `installation-failure-20261015.log/.json`, `post-failed-install-gate.json` — отказ и последствия;
- `recovery-controlled-comparison.json` — повтор с тем же пакетом и временным доступом;
- `server-entitlement-controls-fixed-identifier.json`, `server-fixed-id-*.log`,
  `original-server-startup-after-install.log` — основные контрольные запуски;
- прежние `server-entitlement-controls.json`/`server-control-*.log` — supporting,
  менее строгие эксперименты; не заменяют fixed-identifier controls;
- `official-manifest-validation.json`, `manifest-service-contract-final.json` — manifest/TLS/resources;
- `package-installed-identity.json`, `automated-package-gate*.json` — payload и контекст проверки;
- `manifest-service-contract.json` — сохранённый предыдущий receipt.

В `.reports/tools/` — снимки `verify-ms-package.py`, `test_verify_ms_package.py`,
`probe-ms-service.py`; канонические исполняемые версии находятся в
`charts-autotests/scripts/macos/`. Снимки не запускались при сборке комплекта.
Официальные Apple/Microsoft ссылки сохранены внутри отчёта разработчикам;
страницы заново при сборке не перепроверялись.

[manifest.json](manifest.json) содержит источники и SHA256 каждого файла.
Локальные `.reports/evidence/` и `.reports/tools/` исключены из Git, но физически находятся в
этом каталоге: при передаче копировать **весь каталог**, одного Git clone
недостаточно. Отчёты, навигатор и manifest публикуются в control-plane.

**Недостаёт:** исходный crash
`slider-diagram-macos-2026-10-15-120319.ips` отсутствует по сохранённому пути.
Остаются текстовые startup logs и контрольные receipts; полный crash не подменён.
Installer/binary, приватные ключи, лицензионная книга и посторонние документы
Office в комплект не включены. Текстовые evidence проверены на типовые паттерны
секретов; это не автоматическое разрешение внешней публикации комплекта.

## Приоритетные действия разработчиков и ретест

1. До остановки сервиса проверять возможность штатной регистрации в обоих hosts;
   выбрать поддерживаемую модель регистрации для защиты контейнеров macOS27.
   При отказе выдавать понятную диагностику и сохранять работоспособный сервис.
2. Добавить rollback postinstall и проверить сценарии отказа на каждом шаге.
3. Исправить релизную сборку/подпись сервера: совместимый runtime и минимальные
   необходимые entitlements; signing/notarization проводить в pipeline.
   Диагностическое переподписание не заменяет исправленный vendor package.
4. Исправить manifest AppDomains и поставку/маршрутизацию controls.html.
5. Получить новый подписанный пакет, зафиксировать SHA/version/source binding.
   Повторить установку без диагностической копии, codesign/entitlements/TLS,
   запуск исходного сервера и регистрацию отдельно PowerPoint/Excel.
6. Проверить чистую и обновлённую macOS27, поддерживаемую предыдущую ОС,
   отсутствие/выдачу/отзыв доступа; не отключать SIP/Gatekeeper/TCC ради PASS.
7. После прохождения startup gates выполнить полные независимые Office E2E:
   создание, импорт, редактирование, сохранение, disk read-back и новый процесс.

Текущий вердикт: **исходный сервер/manifest FAIL на проверенном окружении;
Office E2E BLOCKED_ADDIN_STARTUP; функциональный предрелиз NOT_RUN**.
Новые установки/настройки в рамках текущей сборки материалов не выполняются.
