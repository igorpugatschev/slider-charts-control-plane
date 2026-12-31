# OpenCode: основной QA/SDET-исполнитель Slider Diagram

OpenCode и Codex — самостоятельные клиенты одного проекта. Используйте
AGENTS.md, PROJECT_STATUS.md, общую QA-методологию и Graphify-first. Это не
автоматическое делегирование Codex в другой инструмент. Клиент и модель
выбирает пользователь; не менять provider/model/credentials и не создавать
сессию за него. При запуске OpenCode из другого агента нужен разрешённый ID.

## Рабочий цикл

Перед совместной работой и при её возобновлении прочитайте issue и
комментарии по [регламенту двух писателей](../../AGENTS.md#координация-в-gitlab).
Windows/Linux и macOS самостоятельно публикуют служебные комментарии
без отдельного подтверждения. Укажите роль и блок. Для паритета используйте
[issue #2](https://gitlab.example.internal/autotests/charts-autotests/-/work_items/2).
Перед изменением общего контракта получите `ACK` другого писателя.
При передаче и получении применяйте `HANDOFF` и `VERIFIED` либо `BLOCKED`.

До тест-дизайна прочитайте [память проекта](../../docs/slider-diagram-autotests/qa-knowledge.md).
CLI доступен без подключения MCP. Сверьте первоисточник и область применения.

При ссылке на карточку Bitrix сначала выполните общий проектный reader:

```text
node scripts/bitrix-context.mjs fetch 28554
node scripts/bitrix-context.mjs get <manifestPath> --task 28554
node scripts/bitrix-context.mjs validate <manifestPath>
```

Не использовать отсутствие Codex-specific browser как blocker: CLI не зависит
от Codex/OpenCode. Readiness/auth, связанный граф, лимиты и непрочитанные
источники описаны в [Bitrix context](../../docs/slider-diagram-autotests/bitrix-context.md).
Исходный [CLI](../../scripts/bitrix-context.mjs) общий для обоих клиентов.
Наличие MCP declaration не обязательно: для подключения предусмотрен отдельный
`scripts/bitrix/mcp.mjs`, конфигурацию клиента/модели он не меняет.

1. Проверить текущий физический checkout, Git status и PROJECT_STATUS.
   Учесть изменения Windows/Mac; source feeds не редактировать.
2. Применить pre-task gate; project plugin выполняет его перед prompt.
   Graphify MCP — тот же scripts/run-graphify-mcp.mjs с freshness proxy.
   Перед каждым tools/call проверяется выбранный репозиторий и путь к его графу.
3. Из registry выбрать project_path, выполнить graph_stats и целевой запрос;
   уточнить конкретный ID/path, прочитать исходники и oracle. Не считать
   структурный граф доказательством полноты или работоспособности продукта.
4. Разработать/исправить async TypeScript-сценарий в charts-autotests, сохраняя
   платформенные вердикты, изоляцию данных/evidence и leases общих GUI-ресурсов.
   Если для тест-дизайна нужно увидеть сам интерфейс (состав меню, доступность
   команд, состояния и переходы), снимите наблюдение research-адаптером:
   `npx tsx scripts/research-desktop.ts inventory --app "<имя>"` в
   `charts-autotests` (macOS; модуль `src/research/agent-desktop/`). Это
   `RUNTIME OBSERVATION`, а не product contract и не oracle.
5. Неграфические проверки доступны из control-plane, без ручной подстановки
   Windows/Mac путей:

   ```text
   node scripts/run-charts-checks.mjs --check
   node scripts/run-charts-checks.mjs --typecheck
   node scripts/run-charts-checks.mjs --lint
   node scripts/run-charts-checks.mjs --unit
   node scripts/codex-hooks/run-codex-hook.js --phase post-task
   ```

   Команды используют установленный Node и локальные dependencies framework,
   не скачивают пакеты, не запускают GUI/native/install. Неизвестные actions
   отклоняются. Нельзя заменять ими native product PASS.
6. Отчёт: scope/platform/host/build, источник expected, реальные команды и
   результаты, evidence, ограничения, cleanup, следующий шаг. Перед передачей
   выполнить post-task; инструкции commit/main относятся к обоим клиентам.

## Лимиты OpenAI в терминале (Windows и macOS)

После обновления `main` откройте сессию в `slider-charts-control-plane`.
Если она уже открыта, выполните `/reload`. В правой панели найдите
**Лимиты OpenAI · Charts**. Сверьте активный вход OpenAI с нужной учётной
записью. На Windows используйте местный вход через ChatGPT. Не переносите
файлы авторизации с Mac.

При входе «Sign in with ChatGPT» (`chatgpt-token-sharing`) панель читает
лимиты Codex через локальный `codex app-server --stdio`. Установите Codex CLI
и выполните `codex login` в отдельном терминале с тем же адресом, что в
OpenCode. При несовпадении адресов запрос лимитов не выполняется. При отказе
401 повторите `codex login`. На Windows x64 поддержаны стандартная установка
через npm и `codex.exe` в PATH. Для прежнего входа Codex с `accountID`
отдельный CLI не нужен.

Проектный плагин `.opencode/plugins/charts-limits` запрашивает расход при
открытии панели и каждые пять минут. Для каждого доступного периода он
показывает шкалу расхода и остаток в процентах. Если известно время сброса,
панель показывает местную дату и время, а каждую минуту пересчитывает,
сколько осталось до сброса. Строка «Обновлено» показывает время получения
данных. В уже открытой панели отсчёт обновляется вместе с данными. Чтобы
включить поминутный отсчёт, откройте панель заново.
Проценты общие для всех проектов одной учётной записи. При ошибке вместо
процентов появится причина. «Сервис лимитов недоступен» означает, что
клиент не получил ответ от проектного плагина. Проверьте каталог сессии
и загрузку `charts-limits` в журнале OpenCode.

Для проверки на Windows сообщите версию OpenCode, виден ли заголовок
и совпадают ли проценты с данными того же входа. Проверка логики без сети:
`node --test scripts/tests/opencode/charts-limits.test.mjs`.

## Границы GUI и установки

Сейчас не возобновлять установку Diagram или GUI-тесты. Установку выполняет
пользователь вручную, дальнейший прогон — после его подтверждения. Отдельное
разрешение на конкретное исследование не отменяет это правило для других задач.
Нельзя обходить TCC/Gatekeeper, вручную регистрировать manifest или выдавать
диагностический runtime за релизный PASS. MS Office Mac имеет ограничения
native automation; отсутствующий adapter отмечать TESTABILITY_GAP/NOT_RUN.

Наличие CUA/Sky в Codex не означает наличие этих tools в OpenCode. Для native
проверок использовать только реально доступный и квалифицированный adapter.
Встроенные субагенты Codex в OpenCode не требуются: по умолчанию SINGLE_WRITER;
не привлекать другие модели/API и не заменять их автоматическим fallback.

## Подключение и ограничения проверки

opencode.json задаёт проектные инструкции и подключает Graphify через локальный MCP.
Он не задаёт модель/provider/credentials и не раздаёт общие allow-разрешения.
В проекте включён `experimental.todo: true`: штатный `todowrite` создаёт
список задач для правого сайдбара. Секция Todo появляется после успешного
вызова инструмента с непустым списком; Markdown-чеклист её не заменяет.
Настройка применяется без перезапуска; при необходимости выполните `/reload`.
Канон настройки: <https://opencode.ai/v2/docs/config/#todos>.
.opencode/plugins/charts-qa.js подключает async pre-task и существующий path gate
для read/edit/write/apply_patch. Plugin совместим с проверяемыми V1 hooks и V2
adapter из web-control-plane; реальное подключение проверять отдельно.
Path gate не является sandbox shell-команд: bash не разбирается по текстовым
эвристикам, поэтому scope/read-only/секреты также соблюдаются исполнителем и
штатными permissions клиента. Не выдавать plugin за полную security boundary.

Проверка transport MCP и unit plugin не равна приёмке OpenCode-модели. Нужна
реальная разрешённая сессия: прочитанные правила, Graphify tool receipts,
типизация/тесты и собственный QA-вывод. Сессию без ответа/с таймаутом не считать PASS.
