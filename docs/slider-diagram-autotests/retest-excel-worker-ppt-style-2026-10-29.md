# Ретест Excel worker и копирования стиля PowerPoint — 29.10.2026

Отчёт для ревью пользователя. В Bitrix не опубликован.

## Вердикты

| Проверка | Результат Windows | Граница |
| --- | --- | --- |
| Excel: исправление гонки поздней загрузки worker | **NOT_RUN на установленном пакете: FIX_NOT_INSTALLED** | Source-клиент восстанавливает потерянный read; GUI исправления требует нового payload |
| PowerPoint: копирование стиля standalone bar → bar | **PASS в проверенном объёме** | Лента, диалоги, literal цвета/градиент/ось X, отмена, повтор, сохранение и полный restart |
| RPC: overlap первого read и ready | **SOURCE_DIAGNOSTIC_ISSUE** | Один результат, два read/response, лишнее предупреждение; функциональный GUI-дефект не доказан |

## Версии и context_gate_v1

- Windows 10.0.26220; Node 22.22.0; Office Click-to-Run x64
  `16.0.20527.20088`; надстройка `12.0.1.0`.
- FW/main `b7bf178`, CP/main `b194b7f`; fetch обоих общих репозиториев
  не обнаружил новых commits второго писателя. Рабочие деревья до задачи чистые.
- Product source feeds чистые: core `77b9dd9a`, MS Office `57fed5f`.
  В них ничего не менялось и не собиралось.
- Graphify ensure: core READY 10676 nodes, MS Office READY 5226,
  FW READY 6039. MCP Graphify отсутствует в фактическом ALL_TOOLS:
  `fallback_reason=tool-unavailable` записан до scoped source discovery.
  Использованы exact Git diff/source и независимые runtime/file оракулы.
- C#/VSTO events, WebView и BroadcastChannel lifecycle — DYNAMIC_RUNTIME;
  граф не принят за доказательство native PASS.
- Применены qa-test-design, graphify-first, computer-use и встроенные
  субагенты по subagent-orchestrator. Карточки: ASYNC-CONVERGENCE,
  STATE-INTEGRATION, TEST-DATA-ISOLATION, E2E-USER-RESULT, MOCK-LIMIT;
  конфликтов в taxonomy/conflicts нет.

Установленные VSTO manifests указывают на
`C:/Program Files/Slider/Slider Diagram/Source`, LoadBehavior=3 для обоих hosts.
Зафиксированы SHA256:

| Файл | SHA256 |
| --- | --- |
| Slider Диаграммы PowerPoint.dll | `206320305f6f62c2b1a04da80e6d28443e6e62fb09d731f048199388f87afc01` |
| Slider Диаграммы Excel.dll | `e55c53d972f4a4332fd864620bf785cf739d84e9cf200fec46835469d634a84e` |
| PowerPointAddIn4.ChartEditor.dll | `2008eb8035fa2da0c705867f36371766f8c07ec627e5829841802c370fd464d4` |
| linksManager.js | `93b1d3db4cd57f26d25754c58246b12fd91e2aecafaf6af04599b8b6865ceb48` |
| server.js | `c024847688199c822cc4293067804c81e7ea641a8538f7dde15b2da2adffa457` |

Полное payload→source SHA соответствие UNKNOWN. Для Excel установлено
конкретное несоответствие исправлению: `rpc.ready` отсутствует во всех
установленных JS chunks, включая реально загружаемые linksManager/server.
Номер 12.0.1 не повышался в core `77b9dd9a`, поэтому он не идентифицирует фикс.
В MS diff `b06bbdd..57fed5f` добавлены тесты, продуктовая логика не менялась.
GUI standalone-копирования подтверждает поведение фикса `2aa7cc8`.

## Excel worker: алгоритм и выполненные controls

`Ribbon.btOpenLinksManager_Click` → lazy `ChartsWorker.Touch()` → links manager
→ `DataLinksView.getAll` → RPCClient/BroadcastChannel → RPCServer/service.
До появления worker исходный запрос теряется. Новый server после регистрации
listener отправляет ready; client повторяет незавершённый getAll. Ответ
обновляет список и удаляет loader. Update/check/editPath не replay.

В ignored FW artifacts скопирован byte-exact production RPCClient и сохранены
SHA исходных TS. Транспиляция существующим TypeScript, без переписывания
алгоритма и установки пакетов. Проверены старый и новый варианты:

- Поздний worker: старый теряет read (negative control), новый восстанавливает.
- Уже готовый worker: PASS; workbook IDs изолированы: PASS.
- Завершённый read не повторяется: PASS; четыре mutation-команды не replay: PASS.
- Реальный Node BroadcastChannel: self-delivery отсутствует, одинаковые имена
  доставляют сообщение, разные изолированы.
- Overlap: 10/10 повторов нового client дают 2 запроса / 2 ответа /
  1 settlement / 1 warning. Старый client 10/10 — 1/1/1/0.

`rpcClient.test.ts`, тест `settles once without warnings when readiness overlaps
the initial request`, ожидает 0 warnings. В исходнике callback удаляется после
первого ответа, второй попадает в `message.data.id !== null`; id=undefined.
Это воспроизводимое диагностическое расхождение, данные возвращаются один раз.
Ожидания controls не ослаблялись ради PASS.

Полный developer Rstest NOT_RUN: зависимости отсутствуют. В controls транспорт
либо synthetic async hub, либо настоящий Node BroadcastChannel с минимальным
responder формы production protocol. Полный RPCServer, DataLinksView и GUI
Excel этими прогонами не квалифицированы. Устанавливать source-код вместо
продуктового пакета не пытались.

## PowerPoint: фактический GUI-ретест

Собственная PPTX-копия содержит две standalone bar-диаграммы с разными ID.
Модели подготовлены согласованно в title и SLIDER_CHART_DATA tags:
источник `#1234ab/#ed7d31`, gradient=false, x.display=false;
получатель `#00aa55/#bb0033`, gradient=true, x.display=true.
Preview до первой гидрации — старое растровое изображение; оно не использовано
как oracle модели или как доказательство различий fixture.

Через Sky выполнены:

1. Без выделения → просьба выделить диаграмму: PASS.
2. Выделить source на слайде 1 → лента «Копировать стиль» → сообщение
   «Стиль диаграммы скопирован»: PASS.
3. Выделить target на слайде 2 → лента → явно кнопка «Вставить»: PASS.
4. Получатель получил literal palette, gradient=false и скрытую ось X:
   PASS по GUI, UIA title-модели и независимому чтению сохранённого PPTX.
5. Отмена диалога → точное равенство модели до/после: PASS.
6. Повторная вставка исходного clipboard → те же проверяемые свойства: PASS.
7. Сохранение → штатное закрытие PID 11488 → отсутствие процесса →
   новый PowerPoint PID 27740 → повторное открытие файла: PASS.
8. После restart проверены GUI и target model; независимый reader проверил
   обе модели, по две согласованные копии title/tag, ID/type/labels/values/links
   и literal palette/gradient/axis: PASS.
9. Финальное закрытие с явным сохранением своей fixture; Office процессов
   после завершения нет: PASS.

Числовые данные source/target этой пары одинаковы: их неизменность наблюдалась,
но такой набор **не исключает** замену чисел значениями source. Поэтому
независимый anti-clobber контроль с разными данными здесь NOT_COVERED.
Другие типы, группы/вложенные группы, формулы/linked recipient и полный
перечень свойств стиля NOT_COVERED. Восемь новых developer COM selection tests
не запускались; их source проверяет resolver, не полный copy/paste workflow.

## Исключённые ошибки инструментария

- Старые одинаково оформленные bar-fixtures не использованы как positive
  control. Pie→bar и фиксированная пауза не использованы для FAIL.
- Не патчили только title: product читает tags раньше title.
- `runOwnedWindowsHost` в текущем NodeRepl завершился `spawn UNKNOWN` до
  создания Office; PID не осталось. Это TESTABILITY_GAP автоматического
  launcher, не ошибка продукта. Повторный GUI выполнен управляемыми JS/Sky
  шагами с read-only CIM проверками PID/path/start/HWND и cleanup.
- Sky element-index cache не принимал индексы; state-derived координаты
  брались из свежих screenshots. Повторное открытие через файловый диалог
  не удалось надёжно завершить; диалог закрыт Escape, файл успешно открыт
  из списка последних по точному имени и пути. Эти сбои не записаны в FAIL
  Slider Diagram. Полностью unattended native CLI этим не квалифицирован.

## Evidence и следующие шаги

CP ignored `.reports/retest-worker-style-20261029/`: identity.json,
fixture-models.json, own-style-retest.pptx, verify.mjs,
native-observations.json, reopened-ui-model.json, reopened-target.jpg,
saved/repeated/closed/final-saved-verdict.json. Подготовка и file controls — JS.
FW ignored `artifacts/worker-review-20261029/`: byte-exact TS copies/hashes,
probe.mjs, real-broadcast.mjs и три JSON receipts. Это локальное evidence,
не опубликованные переносимые tests.

Следующее: получить установленный пакет с handshake `77b9dd9a`, сверить его
bytes и выполнить холодный/тёплый GUI startup, изоляцию двух workbooks,
повтор открытия manager и controlled late-worker сценарий. Отдельно уточнить
лишний warning overlap. Для расширения style scope — разные source/target
данные и квалификация повторяемого owned-host запуска в текущем NodeRepl.
