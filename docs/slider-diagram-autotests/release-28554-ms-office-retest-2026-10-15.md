# 28554 — MS PowerPoint и Excel, 15.10.2026

## Объём и идентичность

По запросу пользователя проверена последняя доступная Windows MS Office сборка
из карточки 28554. Чат прочитан до комментариев 15.10 02:52; более нового пакета,
чем публикация 14.10 14:45 для MS и 14:46 для Р‑7, в прочитанном контексте нет.
В Bitrix ничего не отправлялось. Это сравнительный ретест доступного пакета,
а не приёмка следующей сборки с заявленными исправлениями.

- `SliderDiagram_corp_x64.msi`, 9080832 bytes, скачан из задачи 15.10.
- SHA256: `E69A31798679E54003F43F5B68CF76BB4C06E1B64138EF71DF302E8D3149E6F8`.
- MSI ProductVersion `12.0.0`, ProductCode `{3A34B798-01AC-4C99-A050-4C91EDA8A2D2}`.
- Runtime модель редактора: `12.0.0-rc.1`. Payload→commit UNKNOWN.
- Установка без повышения: 1603/1730; штатный повышенный запуск MSI: exit0.
- PowerPoint/Excel `16.0.20430.20146`. Payload:
  `C:/Program Files/Slider/Slider Diagram/Source`.
- Source feeds: core `8270b9b2ae181bb92824be79118b83e2f4cc76ed`,
  desktop `2855c8374574c6d5cff44056a25d521ee457d851`, без правок продукта.
- SocratiCode: health OK; desktop green2434chunks,194files/268edges;
  core green3709chunks,1189files/4373edges; watchers активны.

Исходная [матрица R/T/F](release-28554-retest-preparation-2026-10-15.md)
остаётся обязательной для новой сборки. Ниже явно отделены E2E, integration
и частичные проверки. Полные19строк не объявляются выполненными.

Ключевые installed SHA256 (относительно Source):

| Файл | SHA256 |
| --- | --- |
| ChartEditorWeb/static/js/editor.js | 631775820A1C2A9A3F82BBE1B226E94E087CC6A05908E1E8875572ECEFBDFCD3 |
| ChartEditorWeb/static/js/873.js | E7F83335B10214BF931A869265755A578C5B298B76692B5159D015BCB5C68996 |
| PowerPointAddIn4.ChartEditor.dll | 96C34D4C6C07A47016E26296195C175C069AA4C4C5E093380E243373C7A478FC |

## Вердикты и сравнение

| Блок | MS Office, фактическая проверка | Сравнение с Р‑7 |
| --- | --- | --- |
| R01 / REFRESH-SAVE-001 | PASS primary: native Excel10/20/30→11/21/31, лента PowerPoint «Обновить диаграммы», CtrlS, disk inspection и полный restart сохраняют11/21/31 | На прежнем Р‑7 пакете подтверждён FAIL сохранения после ribbon refresh |
| R02 / no-op | PASS сохранность: повторное обновление не меняет данные и текст; документ становится modified, это само по себе не баг | Не переносить MS результат на Р‑7 |
| R03 / два объекта | PASS: два слайда, два отдельных XLSX; изменён только второй40/50/60→41/51/61. На диске и после полного restart первый11/21/31, второй41/51/61 | MS граница двух независимых источников проверена отдельно |
| R04 / отсутствующий источник | Частично PASS: baseline не теряется; после восстановления XLSX обновление работает. Явного сообщения об отсутствии файла не показано; полный expected строки не выполнен | Характеристика UX, новый дефект без уточнённого контракта не заявлен |
| T01 / TEXT-HEIGHT-001 | FAIL rich uniform/mixed; plain контроль PASS. Integration actual DOM/raster:26.671875 против32.0408163 CSSpx, ошибка5.36894 при фиксированном допуске1 | Тот же rich leading дефект, что в Р‑7 |
| T02 / native Enter | FAIL: literal296/eg/wegi/gi, три настоящих Enter без завершающего → в модели6 строк вместо4, две лишние пустые. Native SaveChart, CtrlS, disk и полный restart подтверждают сохранение дефекта | То же семейство ошибки переносов Р‑7. Native mixed→uniform цикл MS не выполнен полностью |
| F01 / поддерживаемая формула | PASS preview integration: настоящий OOXML SUM(A1:A2),10+20→30 | Новый warning не требуется |
| F02/F03 / неизвестная формула | Частично PASS: cached42 сохраняется, формат0.00→42,00; поздний лист также42. Placement/Save/restart для этих fixtures не выполнены | Новый warning отсутствует в обоих доступных старых пакетах; его будущий контракт NOT_RETESTED |
| F06/F07 / CF | Characterization: numeric greaterThan2 импортируется в структуру правил; expression-only выдаёт прежнее «Недопустимый тип правила условного форматирования». Pixel fill не проверен | Не выдавать старый CF диалог за новое уведомление или новый дефект |
| F09 / обычный ввод | PASS: неизвестная функция→#NAME?, исправление на СУММ(5;5)→10; исходное значение11 восстановлено | Обычная валидация формул отделена от импортного fallback |

Для каждого из5 preview fixtures actual Cancel оставляет сериализованную
модель диаграммы неизменной. У CF expression отдельное старое модальное окно
закрыто штатно; работоспособность редактора восстановлена.
T03–T05, F04/F05/F08/F10 полностью не выполнены. Warning-specific сценарии
нельзя квалифицировать на payload, где API/окно новой функции отсутствует.

## White-box маршрут

SocratiCode linked search, symbols/flow/impact/graph и точечное source verification
использованы для MS-пути, отдельно от Р‑7:

`Ribbon1.update_charts_with_link_btn_charts_Click` →
`CustomChartController.UpdateChartsWithLinks` → `RequestChartUpdate` →
`BackgroundChartEditorController.UpdateChart` → core MS `server.ts` →
обновление linked data/render → native `PasteChart/Upsert` →
`ChartShape.Update` → `UserPicture/UpdateData`.

MS хранит модель в `SLIDER_CHART_DATA` и `Shape.Title`, это не Р‑7 OLE.
Независимый disk inspector читает PPTX shape title; runtime COM readback
после перезапуска подтверждает те же значения. Совпадение всех native tags
с title отдельно не квалифицировалось. Callback, inheritance и host Save
связи не полностью разрешаются AST: DYNAMIC_RUNTIME; нулевой impact
не означает отсутствие зависимостей.

Для текста outside mousedown → templatesUtils.onClick/close(false) → Svelte
onFinish → EditLabelTemplateOption → labelTemplates. Native клик вне редактора
использован для чистого commit. DOM Range сравнивается с фактическими glyph bands
canvas, а не с общей высотой textarea или копией product renderer.

## Данные и evidence

Все пути ниже относительно `C:/home/qa/slider/charts-autotests`, локальны,
исключены из Git; логи/бинарные файлы в commit не добавлять.

- `artifacts/ms-refresh-20261015.pptx`: два native-created chart на двух слайдах.
  Стандартные дополнительные категории сохранены; проверяемые первые3значения
  не подменяются утверждением, что весь default chart содержит только3категории.
- `artifacts/ms-retet-20261015-source.xlsx`: Data!A1:D2,
  header пусто/A/B/C, ряд11/21/31 после native Excel правки.
- `artifacts/ms-second-20261015-source.xlsx`: такая же структура,41/51/61.
- `artifacts/ms-two-slides-reopened.json`: новый PowerPoint PID21032,
  два источника/два набора значений и дефектный текст после restart.
- `artifacts/ms-after-refresh.json`, `ms-after-restart.json`,
  `ms-noop-refresh.json`, `ms-missing-source.json`, `ms-source-recovery.json`.
- `artifacts/ms-office-retest-20261015/text-layout-summary.json` и PNG/JSON:
  plain PASS, rich uniform/mixed FAIL.
- `artifacts/ms-native-text-clean-commit.json`: чистый commit переноса;
  модель `296\neg\n\nwegi\n\ngi` подтверждена на диске и после restart.
- `artifacts/ms-formulas-1792029063655/`:5 XLSX, XML/hash evidence, results.json.
- `artifacts/ms-office-install-elevated-20261015.log`: MSI exit0.

Диагностические helpers `artifacts/ms-office-probe.ts`, `ms-import.ts`,
`ms-import-second.ts`, `ms-text-layout.ts`, `ms-formula-matrix.ts` используют
реальный installed MS editor. Запуск из FW: `node --import tsx <helper>`;
probe дополнительно принимает JSON request path. Для CDP нужен instrumented
MS WebView2 port9335, задаваемый только окружением запуска своего процесса,
без системных настроек. Текст/формулы integration используют actual controller
seam, а не полноценный native E2E путь открытия. Native Office Save/refresh/
клавиатура/перезапуск выполнены отдельно. Framework MS E2E launcher остаётся
неквалифицированным placeholder; эти helpers не объявляются постоянным CI suite.

## Ошибки автоматизации, не дефекты продукта

- Ранний клик MergeSave до регистрации handler: helper timeout; штатное
  сохранение после readiness завершило реальный импорт. Не продуктовый FAIL.
- Первое diagnostic открытие текстового menu без обязательного callback
  onActionEnded породило ошибку; чистый повтор с callback и outside click
  отдельно подтвердил6строк. Этот искусственный exception не передавать как баг.
- `getSegmentData` после commit мог показывать старые templates; oracle —
  actual serialize + native disk/restart, а не stale объект.
- Немедленный restart до выхода POWERPNT создавал гонку/stale CDP; повторять
  только после подтверждённого завершения своего процесса.
- Excel `New-Object -ComObject Excel.Application` создаёт отдельный экземпляр,
  не является доказательством состояния открытого workbook. Native UI использован
  для фактического редактирования; неизвестные процессы не завершались.
- CtrlG и ввод без readiness теряли первый ввод; адресB2 подтверждён screenshot
  перед изменением. Никаких выводов о баге Excel по этому случаю нет.

## Дальше

1. Получить из28554 следующий MSI отдельно для каждой платформы; записать hash,
   MSI/runtime identity, не переносить source fixes на старый payload.
2. Ретест R01 на Р‑7 с disk/restart; MS R01/R03 оставить положительным контролем.
3. Ретест T01/T02 на обоих новых payload; затем T03–T05, включая намеренную
   пустую строку, mixed→uniform и соседние типы текстов.
4. Выполнить полные F01–F10 с новым warning: placement/save/restart,
   повторные операции, три способа закрытия, CF-only/поздние листы,
   cached0/−1 и отсутствие cache. Старые preview результаты не заменяют этот gate.
5. Квалифицировать MS host driver и перенести проверенные integration helpers
   из ignored artifacts в поддерживаемые тесты после research/coverage review.
6. В Bitrix не писать; пользователь сам передаёт результаты разработчикам.

## Проверки управляющего слоя

Собственный CP codemap generator и --check PASS (293 файла/10 primary),
git diff --check PASS. Post-task exit0: инфраструктура, поиск16195мс и
пять индексов готовы. WARN dirty относится к этому документационному commit;
WARN HEAD — к чистым read-only source feeds. Это не продуктовые неисправности.
