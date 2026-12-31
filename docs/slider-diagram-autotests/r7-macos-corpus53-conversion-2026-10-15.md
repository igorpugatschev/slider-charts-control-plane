# Р-7 Mac: конвертация ручного корпуса из 53 слайдов

Статус: RUNTIME_FAIL / CONFIRMED_SAVE_BUG, 15.10.2026. Это отдельный
корпус пользователя, не замена исходника Windows с SHA `74be3c77…`.

## Test basis и context_gate_v1

- Исходник: `~/Downloads/slider-converter-53-r7-windows.pptx [Repaired].pptx`;
  SHA-256 `dab05c62f560ce36ddd580c3198c664bd326a440127d42948b3314ec2f47868f`.
  53 слайда, 53 legacy shape, 0 OLE, 21 тип; оригинал только читается.
- Framework HEAD `844aae4b74f8938423d4446ccc53b44d929bee82`, dirty Mac adapter;
  core `8270b9b2ae181bb92824be79118b83e2f4cc76ed`, read-only.
- Р-7 2026.1.2, plugin11.0.1, macOS27.2arm64. Связь payload→source UNKNOWN.
- MCP health: Docker/Qdrant/Ollama/model OK; framework green3729chunks,
  Incremental update completed, watcher active, graph394files/985edges.
  Indexed Git SHA инструментом не раскрывается: UNKNOWN; exact files проверяются
  отдельно. Channel: SocratiCode-first, fallback не потребовался.
- Context search: RESULT_MISSING (artifacts не настроены). Linked conceptual
  search указал `mac-original-migration-release.spec.ts`, `mac-test-support.ts`.
  Graph исходного migration spec: config, CDP, inspector, driver, Windows launcher.
  Symbols: protectedHash/readOriginalModel/nativeButton/hostOleCount.
  Inspector symbol: 250 callers; flow inspect→legacy/OLE→parseModel/parseOleModel.
  Runner impact0 не доказывает отсутствия CLI consumers. GUI связи DYNAMIC_RUNTIME.
- Исследование core: migrate-from-ms-office/plugin.ts getAllMSOfficeCharts /
  updateAllCharts → r7Utils.replacePresentationDrawingWithOle. Ошибки отдельных
  объектов могут обрабатываться с продолжением: закрытие progress не oracle.

## Модель и независимые ожидания

Путь: исходный PPTX title/tag JSON → штатная кнопка конвертации → host OLE →
native Save → OOXML/OLE на диске → новый PID → открытие конкретного OLE редактором.
Ожидание сохранности берётся из исходного документа, а не из converter formatter.

| ID | Проверка / primary layer | Независимый oracle |
|---|---|---|
| CORPUS53-IDENTITY | fixture integrity / integration | exact SHA; слайды1…53; один исходный график на слайд |
| CORPUS53-CONVERT | native conversion / E2E | по одному OLE правильного типа на каждом слайде, без дубликатов |
| CORPUS53-PRESERVE | данные / E2E | исходные JSON поля; числа, строки, формулы, ссылки, порядок |
| CORPUS53-DISK | сохранение / E2E | 53 OLE на диске и та же модель по слайдам |
| CORPUS53-REOPEN | восстановление / E2E | новый PID; native выбор слайда и открытие OLE; редактор загрузил соответствующие данные |
| CORPUS53-IDEMPOTENCE | повторная конвертация / E2E | число объектов и защищённые данные не меняются |
| CORPUS53-ORACLE-GUARDS | отрицательные и границы / unit | потеря/дубликат/перестановка/изменение значения обнаруживаются |

Классы:46 обычных графиков,4 Gantt,3 table; точные типы определяет inventory;
точное разбиение фиксируется inventory, не выводится из наличия datasets.
Gantt требует rows/tasks/milestones/dateRange/timeRanges/panels/headers/weekends;
table требует data.values/rows/columns. Нельзя применять datasets.map ко всем.
Границы целостности:52/53/54, пропущенный первый/последний слайд; одна причина
искажения за unit. Состояния: LEGACY→CONVERTING→HOST_OLE→DISK→REOPENED.
Повторный converter проверяет переход OLE→OLE, не создаёт новые графики.

Методики: K-KULIKOV-EXPECTED-RESULT, K-COPELAND-BOUNDARY-TRIPLE,
K-COPELAND-DECISION-TABLE, K-KULIKOV-INVALID-CLASS, K-KULIKOV-REGRESSION-RISK.
Число53 — граница этого fixture, не заявленный максимальный лимит продукта.

## Критерий и ограничения

Строгое сравнение исходных полей; сериализационные version/editorVersion отдельно.
Новые defaults, migration geometry и изменения схемы требуют квалификации;
любое расхождение сначала OBSERVATION/ORACLE_GAP, не автоматический product bug.
Evidence хранит hashes, типы, counts и пути расхождений без исходных значений.
Открытие редактора подтверждает доступность модели; фактическое изменение/Save
требует отдельного типоспецифичного сценария. Визуальная идентичность не следует
из равенства JSON и остаётся отдельным риском.

Достаточность этого блока: все53 преобразованы, сохранены, проверены после restart,
все53 открываются; повторная конвертация не дублирует; исходный hash неизменен.
Это не завершает оставшиеся default336 и дополнительные конфигурации релиза.

## Первый runtime, 15.10.2026 15:08–15:09 (Барнаул)

Actual1FAIL/67.4s, cleanup штатный, исходный SHA неизменен.
Host53/53 OLE; strict сравнение всех53 исходных моделей:0 расхождений.
После native menu Save disk0OLE и mtime не изменился. Restart/editability ещё
NOT_RUN. Это OBSERVATION_SAVE_NOT_PERSISTED; отдельно квалифицируются foreground,
окончание converter и host history, до этого PRODUCT_BUG не заявляется.
Evidence: `artifacts/r7-macos/windows-candidates/corpus53-conversion-1792051729537.pptx.conversion.json`.

Установленный `scripts/plugin-migrate-from-ms-office.js` SHA
`d22a8d85cde4f430e0913184d68950200b85ea63a049aac08af46d0a37e78421`,28598bytes:
точное чтение показало createOleObject(...,false) → source.Delete() →
recalculateDocument(); вызовов callCommand/replacePresentationDrawingWithOle нет.
В текущем source8270b9b2 присутствует replacement в одном callCommand(false,true)
и отдельный history/save unit. Это подтверждённое отличие bundle от текущего
исходного алгоритма, но не привязка bundle к другому Git SHA и не самостоятельное
доказательство причины runtime. Нельзя переносить зелёный source unit на payload.

## Квалификация адаптера Save

Повтор с UI-completion действительно зафиксировал «Готово!» и закрытие окна.
Первое диагностическое чтение SDK ошибочно вызывало boolean isDocumentCanSave
как функцию: TEST_BUG, исправлен безопасный read-property/function. Следующий
повтор: modified=false, canSave=false, toolbarSave disabled=true,
History.Have_Changes=true/Can_Undo=true/Index0. AX Save guard отказал до действия.

Read-only AX probe собственного PID26457: одно AXWindow, AXDocument=noValue,
AXTitle не содержит owned basename. Поэтому строгий OS-menu document guard
на этой сборке не применим; расширение до имени приложения запрещено.
Исследуется native Save внутри exact CDP document, с enabled/visible/hit-test,
без SDK Save, включения истории или изменения modified.

Отдельный CORPUS53-in-memory открывает53 OLE текущей сессии даже при блокере
первоначального сохранения. Он не называется успешным disk/restart roundtrip.

## Дополнительные границы навигации

Native открытие первых6 конвертированных OLE:6/6 model strict match, включая
100percent/waterfall/waterfallDesc/groupedBar/mekko. Первый Home/Down seam
после editor Save не выбирал второй слайд; это TESTABILITY_GAP адаптера.
Реальный native thumbnail center + trusted mouse release позволил первые6;
переход к offscreen7 требует scroll qualification. Вместо расширения
непроверенного UI драйвера корпус использует отдельный integration GoToPage
с before/after inventory hash и фактическим page assertion. Это не доказательство
полноты native навигации. Native converter/button/OLE doubleclick сохраняются.

## Все53 редактора и повторная конвертация —15.10,15:37

`corpus53-conversion-1792053335354.pptx.conversion.json`:
53/53штатно открыты native doubleclick после conversion,49strictmatch;
4Gantt(слайды20/45/46/47) отличаются только /aspectRatio и
/milestones/<index>/labelWidth. Числа/подписи/формулы/связи/порядок другихполей
совпали. Эти geometrydiffs квалифицируются по ранее существовавшему MacCase
допуску5e-7/5e-5, не по подбору порога под данный actual. RawtestFAIL сохранён.
Повторныйconverter:seenFrame/seenReady/closed=true,53OLE,полные hosthashes
до/после совпадают. Runtime exceptions0,cleanupPASS,originalSHAunchanged.

SDKnavigationтребует точного имени api.goToPage, пропуска перехода на уже
открытый слайд и отдельного native фокуса/mouse release перед OLEdoubleclick.
Ошибки этих шагов относятся к TEST_BUG/TESTABILITY_GAP; предыдущие попытки
не суммируются в дополнительное покрытие53.

## Независимый host File Save —15.10,15:42

`corpus53-conversion-1792053727416.pptx.native-save.json`:
exact document matched; toolbar visible/hit/disabled; Filetab visible/hit/enabled
и native нажат; FileSave(#fm-btn-save) visible/hit/disabled. FailurePNG просмотрен:
«Сохранить» серое. Штатное сохранение результата недоступно в UI документа.
[MAC-R7-CONVERSION-SAVE-001](BUG-MAC-R7-CONVERSION-SAVE-001.md) CONFIRMED.
AX focus ограничение и ошибка локатора вложенных File nodes устранены отдельно;
они не являются основанием нового продуктового дефекта.

## Контроль сохранения и повтор53 —15.10,15:55

Обычная новая bar диаграмма: native Save capability→точнаяdiskмодель→новыйPID
→reopen PASS56.3s (`native-save-capability-qualified-console.log`). Подтверждает
доступность записи на этом Mac и работоспособность нового Save пути; disabled
Save после conversion относится к конкретному переходу LEGACY→OLE.

Повтор53 с explicit Gantt qualification снова открыл53/53 native редактора.
AspectRatio delta8.092304e-8 разрешён прежним5e-7. У Gantt20 измерен
labelWidth delta0.0044808146, что превышает5e-5; порог не повышался.
Это OBSERVATION_LAYOUT/ORACLE_REQUIRED, отдельно от подтверждённого Save бага.
В in-memory режиме закрытие через existing closeWindow/discard сохраняет host
модели по before/afterhash. Последний повтор достиг всех53, но повторный converter
не дал positive completion за30s: idempotence в этом повторе INCOMPLETE.
Предыдущий полный проход idempotenceUI+53samehash PASS остаётся отдельным receipt,
не превращает этот повтор в PASS.
Evidence: `corpus53-conversion-1792054447889.pptx.conversion.json`; cleanupPASS,
исходник unchanged. Native navigation не аттестована полностью; SDKпереход явный.

Framework630unitPASS45.3s,14corpusguardsPASS; Swiftcompile/typecheck/lintPASS.
Общий main получил Windows MS integration изменения ebd7b12; они не являются
MacMS runtime, который по указанию пользователя остаётся на паузе.
