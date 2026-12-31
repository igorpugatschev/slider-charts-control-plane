# MAC-R7-FORMULA-DISPLAY-001: после ввода формулы ячейка показывает прежнее число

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


Статус: CONFIRMED на Mac,15.10.2026. Предлагаемая серьёзность: высокая/P1.
Основание — пользователь видит число, отличающееся от вычисленного и от диаграммы;
расхождение сохраняется после штатного сохранения и нового запуска.

## Окружение и независимый oracle

macOS27.2/26B5101f arm64, Р-7 2026.1.2; Slider Diagram Р-7 pkg11.0.1 из задачи28554,
SHA256 `98090c53aa4719de703cd8ab9aa3de81d67c8aa0377b237a8b6c2c7f8fd40edf`.
203/203 assets совпадают; payload→source SHA UNKNOWN. Windows verdict не используется.
Общий service временно диагностический после отдельного MS расследования;
этот тест исследует локальные spreadsheet/edit/save/reopen, не лицензирование.

Контракт28200/1023590 и [test basis](r7-macos-formula-revalidation-2026-10-15.md):
арифметическая формула должна показывать вычисленный результат. Expected задан
ручной арифметикой; видимый raster сравнивается с literal ячейкой того же числа
на этом Mac, без Windows PNG. Источник ввода — trusted CDP keyboard events.

## Воспроизведение

1. Создать гистограмму с накоплением и открыть таблицу данных.
2. В B2 задать исходное число1; соседние C2=1, D2=8 служат literal controls.
3. Двойным щелчком открыть B2, выделить текст, ввести `=10+5-7`, нажать Enter.
4. Выбрать B2 и сравнить ячейку, строку формул и диаграмму.
5. Сохранить диаграмму и презентацию через native «Файл → Сохранить».
6. Штатно завершить Р-7, открыть файл новым процессом, открыть таблицу и B2.

Expected: B2 показывает8 и сохраняет выражение `=10+5-7`; после reopen результат8.
Actual: `v=8`, `f` и f(x) верны, диаграмма показывает8, но `m="1"` и canvas B2
показывают1 до и после перезапуска. Raster совпадает с прежним literal1,
отличается от literal8. Поэтому это не только расхождение скрытого поля m.

## Результаты собственного Mac набора

`formula-revalidation-final.json`: **5 actual unexpected,0 skipped,255.5s**.
Каждый сценарий проверяет несколько свойств, поэтому5 FAIL не означают5 разных
дефектов. Для четырёх выполнен полный Save/OLE/newPID/reopen.

| Формула | Вычислено | Видно после Enter | Видно после restart |
| --- | --- | --- | --- |
| =10+5-7 | 8 | 1 | 1 |
| =СУММ(10,5;9,5) | 20 | 2 | 2 |
| =5-5 | 0 | 1 | NOT_COMPLETED: отдельный save/OLE gate |
| =5-7 | −2 | 1 | 1 |
| =3/2 | 1.5 | 1 | 1 |

Для нуля не подтверждена потеря данных: ожидание одной сохранённой OLE получило0;
причина требует отдельного исследования. Не смешивать это с подтверждённым
stale display после Enter и не объявлять непрошедший restart выполненным.

## Артефакты

В локальном `charts-autotests/artifacts/r7-macos/`:

- `formula-revalidation-final.json`, `formula-revalidation-final-console.log`;
- arithmetic `Mac-formula-display-arithmetic-native-save-restart-1792044572537.pptx`;
- ru-sum `Mac-formula-display-ru-sum-native-save-restart-1792044644779.pptx`;
- zero `Mac-formula-display-zero-native-save-restart-1792044698113.pptx`;
- negative `Mac-formula-display-negative-native-save-restart-1792044759600.pptx`;
- decimal `Mac-formula-display-decimal-native-save-restart-1792044795429.pptx`.

К каждому PPTX относятся `.formula-display.json`, `.receipt.json`,
`.native-save.json`, `.formula-before.png`/`.formula-entered.png`, а для
завершённого restart также `.formula-reopened.png`. Эти ignored files не входят
в Git; для внешнего handoff приложить конкретные receipts/PNG/PPTX отдельно.
Screenshots проверены визуально на arithmetic reopened: формула в f(x),1 в B2,
8 на диаграмме и в literal D2 одновременно.

Первая новая серия была штатно прервана после выявления поздней регистрации;
её interrupted/adapter failures не входят в итоговый255.5s результат.
Late registration поддержана в startup deadline только для точного своего PID
и известной кнопки «Продолжить». Финальные arithmetic/ru-sum/negative/decimal
receipts имеют phase=completed без operationError. Cleanup завершился штатно.

## Направление исправления и ретест

Проверить согласованность пересчёта f/v, форматирования m, canvas invalidation и
сериализуемых spreadsheet cell данных. Точную первопричину в source Mac сборки
не назначать до payload binding и проверки соответствующей реализации.
Не исправлять тест заменой expected на старое число или проверкой только v.

После исправления повторить пять случаев, соседние literal/formula/reference,
пересчёт зависимостей, zero/negative/decimal, ru/en, undo/redo, сохранение и
reopen. На каждом этапе число в таблице, диаграмме и сохранённой модели должно
быть согласовано; прежние literal controls не должны меняться.
