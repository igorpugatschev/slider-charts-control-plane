# Refresh и дополнительное сохранение — независимый аудит14.10.2026

## Вывод

Ручной контроль подтвердил узкий **CONFIRMED_PRODUCT_DEFECT**:
[REFRESH-SAVE-001](BUG-R7-REFRESH-SAVE-001-ribbon-update-not-dirty.md).
После actual XLSX import и durable baseline native ribbon refresh меняет
slide OLE на11/21/31, но modified/canSave=false, обычный Ctrl+S оставляет
disk10/20/30. В той же сессии native Ctrl+M включает modified/canSave;
следующий Ctrl+S записывает11/21/31. Это положительный контроль общего Save,
не исправление primary refresh-only FAIL. Точная причина UNKNOWN.

DEV‑02 primary обновление данных и DEV‑03 primary толщина исправлены.
DEV‑03 extra persistence при возврате к исходным10/20/30 остаётся
INCONCLUSIVE: новый mtime для semantic no-op не является самостоятельным
контрактом. История первоначальных INCONCLUSIVE ниже сохранена как ход
исследования; актуальный REFRESH-SAVE-001 подтверждён последующим ручным
контролем и не основан на одних служебных различиях full model.

## Версии и исследование

Core `36c00b5c63e02a6f6a188bb069a2471e722a4423`, desktop
`2855c8374574c6d5cff44056a25d521ee457d851`. Пользователь установил
Windows R‑7 MSI12.0.0-rc.1; payload203files/config12.0.0-rc.1 подтверждён
основным агентом. Payload→source commit UNKNOWN.

SocratiCode health OK; core green3703, graph1184/4357; desktop green2434,
graph194/268. Framework во время первого linked search обновлялся, поэтому
первый linked framework result потенциально stale; повторный status green2123,
update complete, graph351/901, затем выполнен framework search. Watchers active.
Маршрут: health/status → context history DEV03 → linked search updateR7Chart →
symbol/flow → impact/graph → exact source и bounded чтение двух квитанций.
GUI/CDP runtime, тесты и изменение продукта не выполнялись.

## Ownership и source route

1. Native ribbon запускает update-all plugin. Его `onLoggedIn:80–85`
   регистрирует R7FileSystemAdapter и R7ExcelAdapter.
   `startUpdate:87–105` ждёт updateAllCharts, показывает ready и через500ms
   закрывает modal. `updateAllCharts:108–129` получает OLE через getAllCharts,
   создаёт отдельный data controller из ole.GetData и для linked non-legend
   вызывает updateR7Chart.
2. `src/r7-specific/utils/chartUtils.ts:7–77`:
   updateDataFromLink(data,false) → для spreadsheet проверка drawing ID/frame →
   targetSize → justGetImage(data,...,false) → serialize → createOleObject.
   Последние10ms перед commit — существующий workaround отменяемого update,
   не доказательство завершения host disk serialization.
3. `r7Utils.createOleObject:87–146` формирует params.data/objectId/imgSrc.
   Existing ID выбирает **EditOleObject**, а не AddOleObject;
   `executeMethod` callback завершает Promise. Для cell после Edit вызывается
   refreshSpreadsheetOlePreview. Slide не использует direct positional
   CreateOleObject/Delete migration branch.
4. History/dirty/save сериализация существующего slide OLE принадлежат
   **host SDK pluginMethod_EditOleObject**, не desktop VSTO и не отдельному
   source data controller. В updateR7Chart нет прямого setDocumentModified,
   History.Create или обращения к local PPTX. Это не доказывает пропущенный
   dirty callback: публичный host EditOleObject должен владеть этой операцией.
   Source реализации host SDK в двух feed не найден — `DYNAMIC_RUNTIME`.
5. Новый migration history path `replacePresentationDrawingWithOle:155–214`
   действительно использует callCommand(...,false,true,callback) для единой
   create/delete операции. Его комментарий о save/undo применим к **замене
   исходного drawing**, а не доказывает, что EditOleObject нужно повторить
   внутри такого же command. Смешивать эти ветви нельзя.

SocratiCode symbol updateR7Chart:7–77:16callers, из них update-all:129,
data-links-manager:208/274/356, copyStyle:26 и tests. Impact depth2:5files.
Graph chartUtils imports index/chartsData/r7Utils/controllers; consumers
update-all/data-links-manager/copyStyle/updateCharts/chartUtils.test.
Flow подтверждает updateDataFromLink → updateChartDataFromLink → batch links →
spreadsheet service → render/serialize. Polymorphic data.resolve/serialize
в AST разрешены как ButterflyChartData: это типовой AST кандидат, не
утверждение фактического bar/line класса. Exact source определяет общий путь.

`chartUtils.test.ts:49–59` mock EditOleObject меняет data/image/frame и
сразу callback. Он **не моделирует history/dirty/disk save**, поэтому наличие
этих unit не доказывает сохранение. Unit не запускались. Desktop search
не нашёл релевантного R‑7 ownership, только сторонний bundled UI;
desktop route для этого вопроса `NOT_APPLICABLE`.

## Квитанции и правильная классификация

| Квитанция | Подтверждено | Не подтверждено |
| --- | --- | --- |
| developer-refresh-slide-ribbon-change-1791967329662.json | baseline10/20/30; afterRefresh/noChange11/21/31; после Save disk сохраняет старые реальные числа, mtime не вырос | Что Ctrl+S обработан именно host save route; что dirty flag false; точный root cause |
| developer-refresh-slide-ribbon-embedded-empty-1791967394799.json | Primary DEV03 thickness PASS:3.333/2.215/3.382 →3.327/2.372/3.360 → editor3.327/2.362/3.360, bounds≤1px; числа10/20/30 | Необходимость новой записи при возвращении к первоначальным бизнес данным; persistence fault |

DEV‑02 ошибка полного model compare содержит старые v/m10/20/30 вместо
11/21/31. Здесь нельзя исключить данные как computed metadata. DEV‑03
расхождение полного model может содержать private caches/import markers;
оно не равно независимому требованию нового mtime. Его extra Save не является
доказательством повторного DEV‑03 linewidth дефекта.

## Ограничение native Save helper

Framework `developer-refresh-comments-release.spec.ts:132–142`:

- читает полную SDK model и проверяет diskAlreadyExact; при exact возвращает
  DISK_ALREADY_EXACT без mtime требования;
- ищет enabled видимую Save кнопку ограниченным selector; её отсутствие
  смешивает hidden/missing/disabled состояния;
- при отсутствии кликает canvas и отправляет native Ctrl+S keyDown/keyUp;
  **не подтверждает** actual host focus, active element, trusted key event
  delivery/обработку, состояние File→Save и причину недоступной кнопки;
- dirty probe читает исключительно `asc_isDocumentModified`, отсутствующий
  в этом SDK; результат UNKNOWN нельзя трактовать как false. Source
  `r7-specific/types/asc.d.ts:147` объявляет **isDocumentModified()**.
- после этого требует новый mtime и точный полный model даже при различиях
  лишь вычисляемых полей. Строгость полного model полезна как диагностика,
  но durable business expectation необходимо установить отдельно.

Receipt `NATIVE_CTRL_S_SAVE_BUTTON_UNAVAILABLE, modified:UNKNOWN` фиксирует
намерение action и отсутствие найденной enabled кнопки; он не доказывает
ни dirty=false, ни successful Save command, ни root ownership продукта.
Исторический DEV03 extra Save09.10 также был INCONCLUSIVE; он не превращается
в новый bug без восполнения тех же evidence gaps.

## Минимальная следующая проверка основной GUI lane

1. На собственном already-durable fixture сохранить baseline, restart и
   подтвердить title/load/полную disk identity перед native refresh.
2. После refresh дождаться SDK target **и** plugin/modal закрытия. Read-only
   snapshot: isDocumentModified/isDocumentCanSave/asc_isDocumentCanSave/canSave
   как available typed values; History Index/SavedIndex/UserSavedIndex и
   Have_Changes; exact enabled/disabled/visible Save DOM descriptors. Missing
   method = UNKNOWN. Не вызывать dirty setters/History repair.
3. Native click host canvas → actual host focus/active element → trusted
   key delivery либо штатный File→Save, с доказанной видимой action target.
   SDK.Save()/asc_Save() и искусственная правка ради dirty не заменяют этот
   пользовательский путь. Отдельный контроль с native созданным изменением
   в своей презентации может доказать пригодность Save seam, но его данные
   нельзя смешивать с refresh-only результатом.
4. DEV‑02 требует durable11/21/31 после native Save/restart. Если Save action
   доказан и только refresh-only изменение остаётся несохранённым, появляется
   основание product candidate в host/plugin integration. До этого
   `INSUFFICIENT_EVIDENCE`, primary refresh PASS.
5. DEV‑03 требует сохранения пользовательских данных/геометрии/толщины;
   mtime сам по себе не обязан меняться после semantic no-op. Full model
   diff сохранить, определить public persisted поля и private metadata
   отдельно; не ослаблять 11vs10 в DEV‑02 этим исключением.

Новых verdict/bugs/Bitrix сообщений данный аудит не создаёт. Существующие
спеки, методы сохранения и активная машина не менялись.

## Подготовлен диагностический Save helper

После read-only аудита основной агент отдельно разрешил изменить только
`saveHost` в developer-refresh-comments-release.spec.ts. Pre-edit hook с
точным writable path PASS. FW AGENTS/PROJECT_STATUS/map lock прочитаны;
lock09.10 не отражает изменения сеанса14.10, поэтому актуальные импорты
подтверждены SocratiCode graph:7 зависимостей; impact0, consumers отсутствуют.
Тройку карты обновляет основной агент перед итоговым commit.

Изменённый helper:

- читает available typed isDocumentModified, asc_isDocumentModified,
  isDocumentCanSave, asc_isDocumentCanSave, canSave и History flags/indices;
- пишет rect/visible/disabled/actual hit descriptors toolbar Save и
  #fm-btn-save до/после действия, не смешивая отсутствие с disabled;
- использует существующий grounded File→Save путь из migration-size-release,
  если видимая toolbar Save недоступна. Если current File target не найден,
  это явно записывается; locators/handlers из предположений не добавлены;
- для Ctrl+S сначала подтверждает закрытие plugin/modal, реальный host
  document focus и outer active frame, затем passive observer фиксирует
  trusted keydown/keyup, Ctrl modifier, target и defaultPrevented после
  синхронного event dispatch. Доставка key не называется успешным save:
  конечный oracle — exact disk models/mtime. Observer снимается в finally;
- не меняет dirty/history, не вызывает Save API/handlers и не делает
  искусственную правку. Полное сравнение SDK/disk и бизнес данные не ослаблены;
  прежний shortcut DISK_ALREADY_EXACT сохранён.

Старые runtime receipts остаются historical: новый helper ещё NOT_RUN.
Typecheck и точечный eslint PASS;10 JS templates saveHost прошли отдельную
синтаксическую проверку. GUI/unit и commit не запускались.

Focused команды основного агента, последовательно в единственной GUI lane:

```powershell
$env:SLIDER_R7_RUNNER_ENABLED='true'
npx playwright test --project=r7-desktop tests/r7-desktop/developer-refresh-comments-release.spec.ts --grep 'DEV02: slide' --workers=1 --retries=0
npx playwright test --project=r7-desktop tests/r7-desktop/developer-refresh-comments-release.spec.ts --grep 'DEV03 exact1041784' --workers=1 --retries=0
```

При недоставленном Ctrl+S или недоступном actual File Save — TESTABILITY_GAP.
При доставленном Ctrl+S и unchanged disk использовать typed dirty/history,
File target и exact business diff для классификации, а не называть одно
defaultPrevented универсальным доказательством SDK save handler.

## Усиленный focused результат и actual-import контроль

Новые receipts1791968720646/1791968784500 подтверждают:
isDocumentModified=false; isDocumentCanSave=false; asc_isDocumentCanSave=false;
canSave=true; History.Have_Changes=true/Can_Undo=true. Ctrl+S действительно
доставлен trusted host textarea#area_id с focus; defaultPrevented=false.
Значит прежний missing dirty API gap устранён, но ни наличие history entries,
ни defaultPrevented сами по себе не доказывают выполненный save transaction.
File tab для текущего matcher недоступен, header Save disabled. Это полезная
локализация dirty/save state, не автоматическое доказательство нового бага.

DEV‑02 по-прежнему различает реальные11/21/31 SDK и10/20/30 disk.
Его прежняя fixture создавала link вручную через data.getDataLinks().push,
endChange: native baseline save/restart был проверен, однако структура
пользовательского import transaction могла отличаться. Ручная link fixture
может не воспроизводить все hash/updatable/registration связи actual import.
Это гипотеза TEST_BASIS_GAP, а не доказанная причина отказа.
DEV‑03 вернулся к исходным10/20/30: extra persistence остаётся
INCONCLUSIVE; primary thickness PASS не меняется, mtime alone не требует бага.

Подготовлен отдельный
`charts-autotests/tests/r7-desktop/refresh-imported-link-durability-release.spec.ts`:

1. Собственный blank PPTX и XLSX Data!A1:D2 с10/20/30.
2. XlsxPreviewDriver.importFile выполняет настоящий продуктовый parser/
   Preview/merge/create-link путь. dataLinks вручную не добавляется.
   Открытие файла и range setup — явно integration seam; OS picker не
   аттестован. Тип, path, sheet, range и один непустой linkId проверяются.
3. Native editor Save и усиленный host Save → exact disk baseline → полный
   SDK restart, подтверждающий реально durable10/20/30 before refresh.
4. Изменить только собственный XLSX на11/21/31 → trusted ribbon/Да → ждать
   modal closed/SDKtarget → усиленный native host Save → exact full disk
   model → restart11/21/31. Source SHA после refresh неизменен.

Spec содержит exact-content Save diagnostic helpers актуального focused
test; исходный spec не меняется. Dirty/history setters и искусственных
изменений презентации для включения Save нет. Если он повторит проблему,
снимется гипотеза исключительно вручную созданного link. Если откажет раньше
baseline durable/import readiness, это prerequisite gap, не refresh result.
Новый runtime NOT_RUN; GUI выполняет только основной агент.

```powershell
$env:SLIDER_R7_RUNNER_ENABLED='true'
npx playwright test --project=r7-desktop tests/r7-desktop/refresh-imported-link-durability-release.spec.ts --workers=1 --retries=0
```

## Окончательное ручное подтверждение REFRESH-SAVE-001

Основной агент выполнил ручной native контроль собственной презентации,
подготовленной ignored manual helper без test registration. Prefix evidence:
`artifacts/release-28554-retest-20261014/manual-refresh-save-1791971951266`.
Baseline actual import/Save/exact disk/restart10/20/30 прошёл. После native
ribbon current SDK11/21/31; `-before.json` и `-after-native-ctrl-s.json`:
один слайд, modified/canSave=false, disk10/20/30,
mtime1791971984863.9395. Предупреждение регистрации закрыто штатно по
разрешению пользователя; последующий нативный Ctrl+S данных не сохранил.

Отдельный native Ctrl+M создал второй слайд: в
`-after-native-add-slide.json` modified/canSave=true, disk ещё10/20/30.
Следующий обычный Ctrl+S: `-after-positive-save.json` disk11/21/31,
mtime1791972265806.7478, modified/canSave=false. Итоговый `-after.json`
подтверждает сохранённые11/21/31; helper после Enter закрыл только свою
сессию, exit0. Source SHA и полные модели сохранены в snapshots.

Тем самым actual-import transaction gap исключён для данного воспроизведения;
native Save seam независимо подтверждён в той же сессии. Включение Save
посторонним действием не отменяет исходный defect refresh-only. Ошибка
выражена настоящими v/m11/21/31 против10/20/30, а не13служебными полями.
Dirty/history API не менялись, искусственных SDK Save вызовов не было.
Причинность регистрации/лицензии не установлена: общий Save работал.

Вердикт узкого bar/slide/ribbon сценария — CONFIRMED_PRODUCT_DEFECT,
основная28554, [отдельный баг](BUG-R7-REFRESH-SAVE-001-ribbon-update-not-dirty.md).
Source ожидаемо передаёт обновлённый model через EditOleObject, но точный
установленный механизм пропущенного dirty transition UNKNOWN. Другие host,
типы, converter и semantic no-op DEV‑03 этим выводом не охвачены.
