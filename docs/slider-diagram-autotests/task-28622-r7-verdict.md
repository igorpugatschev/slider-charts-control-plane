# 28622 «ДИАГРАММЫ. Ошибка после перепривязки источника данных из excel» — PASS в Р‑7

Вердикт08.10.2026: **PASS подтверждённого общего контракта в Р‑7**. Три сценария: новая привязка с1/2/3 категориями при фактически занятых двух; native бизнес-действия, обновление числовых данных, Cancel, ошибка отсутствующего листа, сохранение полной модели и restart прошли. Исходный корпоративный MS Office сценарий и Windows OS picker не аттестованы.

## Основание и область

Карточка28622, сообщение1035632 требует добавить к каскадной диаграмме привязку «с большим числом колонок, чем занято сейчас», затем обновить: данные должны обновиться без ошибки. Описание заказчика касается перепривязки и изменений чужой Excel подложки; обсуждение указывает MS PowerPoint/Windows11 и корпоративный hotfix11.0.2. Эти исходные MS условия не объявляются воспроизведёнными в Р‑7.

Новый isolated spec `tests/r7-desktop/source-rebind-width-release.spec.ts` фиксирует фактические две категории **до** initial native bind, сохраняет и открывает существующую link2, затем выполняет штатное «Удалить» только для связи с guard сохранённых100/200. После этого native AddExcel выбирает новый диапазон и размещает его0/0; дляwidth3 непосредственно перед Apply заняты ровно две категории. Это подтверждает literal2→3, а не только first-import snapshot после расширения.

AddExcel не объявлен автоматической заменой перекрывающей link: source выбирает свободное место, intersection запрещено. Проверенная последовательность — явное native Remove→Add, не direct overlap replacement. Сообщение1035634 о неполном обновлении только категорий защищено строгим numeric oracle101/201/301.

## Проверенный чек-лист

| Проверка | Статус и наблюдение |
|---|---|
| Actual old2 до первой привязки | PASS:10/20, две категории; baseline nativebind→100/200, однаlink; exact Save/disk/restart |
| N−1/N/N+1 приN=2 | PASS: native ranges A1:B2/A1:C2/A1:D2; данные100/200 сохраняются после удаления только связи |
| Native preview selection и Apply | PASS: ownИсточник, readonly public размеры/zoom100%, trustedA1click+Shiftendpoint, exact getRange; previewApply/mergeApply |
| Отмена preview и merge | PASS3/3: полная serialized model и diskSHA неизменны |
| Реальная новая связь | PASS3/3: однаlink, новыйID вместо старого, exact ownedpath/sheet/range/position0/0 |
| Numeric refresh | PASS: width1→[101,200], width2→[101,201], width3→[101,201,301]; неизменныеlinkID/range/position и точные категории |
| Отсутствующий лист | PASS3/3: native «Изменить файл» на валидный собственныйXLSX безИсточник; штатнаяОшибка→nativeclose→exact прежняя модель/связь/данные |
| Сохранение и повторное открытие | PASS3/3: actual SDK filename/loadComplete/slide1/exact OLEmodel, новыйmtime, одна diskOLE с fullmodel, restart exact model и snapshot |
| Соседние данные | PASS: width1 изменяет только связанную первую категорию, соседняя200 сохраняется; полностью пустой editor placeholder не считается numericrow |

## Пять обязательных техник

| Техника | Подтверждённое покрытие |
|---|---|
| Классы эквивалентности | Новая ширина меньше/равно/больше текущей; существующий корректныйлист против существующей книги без нужного листа |
| Доменное | create→bind2→Save/restart→previewCancel/mergeCancel→Remove→Add→native range→Apply→refresh→missingSheet rollback→Save/restart |
| Граничные значения | N−1/N/N+1 категории приN=2; связь1→0→1; прямоугольникиA1:B2/C2/D2; первая категория и непривязанный сосед |
| Позитивное | Независимые числа100/200/300→101/201/301, сохранение и восстановление всей модели |
| Негативное | Cancel без мутации и missingSheet error с восстановлением рабочей связи/данных |

Размер1/2/3 — граница относительно текущегоN=2, **не числовые min/max продукта**. Минимальные/максимальные допустимые размеры и malformed range input ORACLE_REQUIRED/NOT_RUN. Матрица всех типов диаграмм, layout orientations и всехwidth не заявляется.

## Receipt

- `release-28554-rebind-more-three-neutral-slots-20261008.json`:1passed,0unexpected/skip/flaky/errors;80.522s. Per-case `source-rebind-width-3-1791431820803.json`.
- `release-28554-rebind-smaller-equal-neutral-slots-20261008.json`:2passed,0unexpected/skip/flaky/errors;107.663s. Per-case `source-rebind-width-1-1791432160950.json`, `source-rebind-width-2-1791432215142.json`.
- Во всех трёх boundedreceipts: statuspassed, cancelUnchanged=true, missingSheetRollback=true, finalNeutralTickSlots=true, durableFullModel=true; exactafter values приведены выше. Основной агент независимо сверил manifests/receipts.

## Версии, seams и ограничения

Р‑7 Desktop2025.4.1.1604; установленный MSI/payload не обновлялся в этих прогонах. Payload→product source commit **UNKNOWN**. Первоначальная researchbasis coreeb5c5c5/desktop8a987e15; текущие sourcefeeds coredc11d699ad34cb9ea553e546594891e882e8f7a3/desktopb3ad513d45a6eca8676d56affa06e5a3b46ea56a. CFdelta и восстановленный AST graph описаны в [research](task-28622-rebind-research.md). Sourcefix не используется как доказательство runtimePASS.

Слой **HYBRID_NATIVE_BUSINESS_PICKER_FIXTURE**: временный callback OpenFilenameDialog возвращает только путь собственной синтетической книги и восстанавливается вfinally. Поэтому Windows OS picker **NOT_ATTESTED**. Все проверяемые AddExcel/range/Apply/Cancel/Remove/changeFile/errorclose/refresh выполняются trusted CDP inputs. Начальная собственная fixture подготовлена public count/adapter API; APIsetRangeShow/handlerapply/update/forcedselection не применяются.

Перед finalSave public fixture helper приводит только полностьюnull/undefinedcolors/fonts/templates индексной шкалы к actualcategorycount. После роста2→3 добавлен нейтральный третийslot: runtime restart сам формировал его, что ранее останавливало exact fullmodel guard. Before→after полная модель допускает только эти три пустых массива; snapshotguard сохраняет numeric values/categories/linkIDs/ranges/positions. Непустые styles не меняются. Это явно ограниченная подготовка fixture, **не игнорирование полей при сравнении**; fullSDK/disk/restart проверки остаются точными. Восстановление произвольной неканонической модели tickslots отдельно NOT_RUN и этимPASS не закрывается.

Оригинальная корпоративная MSкнига/чужой пользователь/автоматический overlap replacement/OSpicker и сценарии новогоCF отсутствуют в доказанной области. Статические typecheck/eslintPASS поддерживают качество QA-кода, но не заменяют приведённыеruntime receipts.
