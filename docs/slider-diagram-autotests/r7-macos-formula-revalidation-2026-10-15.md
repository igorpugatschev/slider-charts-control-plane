# Р-7 Mac: повторная проверка формул и pre-release gates

## Итог повторной проверки — 15.10.2026

Итоговые проверки:58/58 Node PASS,531/531 framework unit PASS (7.5s),
TypeScript/lint PASS,2/2 проверки карты PASS.

Все пять индексов SocratiCode готовы, watchers активны. Core: Full index completed,
4893 chunks/1226 files; desktop:3423/204; methodology:167/86. Реальный linked search
после завершения выполнен. Pre-task exit0 без FAIL; остаётся WARN о различии
MAX_FILE_SIZE_MB профиля одноразового клиента и существующих индексов. Модель,
размерность и коллекции не менялись; предупреждение не скрыто.

Усиленный независимый Mac повтор: arithmetic и zero —2FAIL/0skipped/51.7s.
Исходное число и формула введены клавиатурой; перед native Save проверено появление
OLE-модели в документе. Оба сценария полностью прошли Save → disk → новый PID → reopen.
`=5-5` сохраняет вычисленное0 и формулу, но ячейка продолжает показывать1.
Это устраняет прежнюю неопределённость save gate для нуля. Evidence:
`charts-autotests/artifacts/r7-macos/formula-native-seed-qualified.json` и
`Mac-formula-display-{arithmetic,zero}-native-save-restart-179204{6340696,6367590}.pptx.formula-display.json`.

Windows default collection336/336. Прерванная Mac серия опубликовала27групп:
17 RAW_PASSED +8 RAW_FAILED +3 SKIPPED +308 NOT_RUN =336; отдельно8runner errors.
RAW_PASSED не равен принятому функциональному PASS, RAW_FAILED не равен дефекту.
Полный предрелизный набор и дополнительные конфигурации не завершены.
Аудит: `artifacts/r7-macos/windows-isolated-20261015-audit.json`.
Открытие связанной книги запускает второй процесс Р-7: требуется отдельная
квалификация multi-document адаптера. Чужие документы не закрывались.

Лицензирование реально использовало два ключа через общий GitLab ledger:
300всего/31использован/269свободно. Повторная выдача не выполнялась.
FREE→ENTERPRISE/restart и ENTERPRISE→FREE/restart подтверждены метаданными и
export flags; независимая визуальная приёмка watermark не завершена.
Один cleanup assertion расходится с последующим состоянием; он читает первый
iframe один раз и пока не доказывает продуктовый дефект. Отдельный read-only
role probe `bar-license-role-probe-1792046249049.json`: FREE, PASS, без
активации/деактивации. Ключи в отчёт не включены.

**Р-7 Mac: NOT_READY** для проверенного plugin11.0.1, Р-72026.1.2/macOS27.2arm64.
Блокер: MAC-R7-FORMULA-DISPLAY-001. Даже после его исправления необходимы
оставшийся regression и визуальные/лицензионные oracles. MS Office ожидает
исправленный пакет по указанию пользователя.


Дата: 15.10.2026. MS Office ожидает исправленный vendor package и в этот прогон
не входит. Р-7 host2026.1.2, plugin11.0.1, macOS27.2/26B5101f arm64.
Package SHA/reference — тот же task28554,203/203 assets. Source binding UNKNOWN.

## Test basis до изменения тестов

Требование28200/1023590: арифметические формулы и локализованная СУММ должны
вычисляться и сохраняться после закрытия редактора. [Подтверждённый basis](task-formulas-release-research.md).
Независимый oracle: ручная арифметика и literal control на том же Mac, точные
expression/value/labels в OLE, повторное чтение в новом процессе.

Риск: корректный numeric value при старом видимом тексте; потеря формулы или
подписи после Save/reopen; ложный FAIL из-за сериализации отсутствующей формулы.
Input → trusted keyboard Enter → Luckysheet f/v/m и canvas → chart model →
native menu Save → OLE → новый PID → editor/table. Fixture API используется
только для исходных literal controls, не для ввода проверяемой формулы.

Предыдущие Mac receipts arithmetic/ru-sum: вычислено8/20, m и raster остаются1/2;
после disk/reopen единственный diff модели — пустые формулы categoryLabels
[] → [null,null,null]. dataLabels точно сохраняются, formulas.data совпадает.
В установленном scripts/24.js и core Base adapter отсутствие f возвращает
undefined; заполнение slots сериализуется null. Source нужен для discovery,
а oracle отсутствия потери — неизменные реальные labels/expressions/values.
Расширение не допускается для непустых формул, иной длины или иных путей модели.

## Модель и достаточность

| Вход | Класс / expected | Проверки |
| --- | --- | --- |
| =10+5-7 | Положительный результат8 | f/v/m, raster literal8, Save/OLE/newPID/reopen |
| =СУММ(10,5;9,5) | ru function, результат20 | То же, локализованное выражение сохраняется |
| =5-5 | Ноль0 | То же; ноль не подменяется прежним значением |
| =5-7 | Отрицательный−2 | То же; знак сохраняется |
| =3/2 | Дробный1.5 | То же; literal control определяет raster на этом Mac |

Числа−2/0/8 — представители знаковых доменов, не доказанные предельные лимиты.
Негативные guards comparator: не скрывать изменение текста/числа/формулы,
null-list неправильной длины, непустые выражения и другие empty arrays.
Это unit слой тестового oracle; product coverage даёт только Mac GUI execution.
Не проверены все функции, overflow, external refs, undo/redo, все locales.

Методология: K-KULIKOV-EXPECTED-RESULT,
K-KULIKOV-EQUIVALENCE-REPRESENTATIVES, K-COPELAND-BOUNDARY-TRIPLE,
K-TANG-KEYBOARD-FOCUS-PATH, K-KANER-REGRESSION-CHANGE. Карточки прочитаны,
taxonomy/conflicts JSON проверены; невыведенные лимиты не заявляются.

## context_gate_v1

FWmain7c3335f, CPmain2543962. MCPhealth OK; FW3660chunks, последняя incremental
completed, watcheractive, graph381/961; indexedSHA инструмент не сообщает.
Реальные search receipts: Mac candidate lifecycle/results и formula-display;
graph_query MacCase:6imports/4consumers; impactdepth2:4Mac suites.
Linked search также указал formula-entry-native-revalidation.spec.ts:103–120.
Новый comparator ограничен Mac, Windows suites не меняются. Source index core
ещё initial-in-progress с отдельного разрешения пользователя: INDEX_PARTIAL,
точечная проверка известных Base-adapter pointers выполнена как fallback.
Payload/CEF/AX связи DYNAMIC_RUNTIME; product source SHA не назначается payload.
Продуктовый verdict после запуска фиксируется отдельно от test-design.
