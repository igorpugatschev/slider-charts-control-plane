# BUG-R7-OLE-001: несколько диаграмм сохраняются с моделью первой

**Переаудит08.10: NOT_REPRODUCED_NATIVE_SCENARIO.** Новый
multiple-charts-native-identity-release.spec.ts прошёл: native create/save,
Ctrl+M/Ctrl+S, SDK individual IDs/models, exact disk3OLE и полный restart,
native открытие трёх редакторов с точным сравнением каждой модели — PASS.
Receipt multiple-charts-native-identity-1791448400922.json,58.4s.
Исторический ZIP действительно содержит общую модель, но прежние API AddSlide
и DOM Save не исключали ошибку подготовки. Причина исторического наблюдения
UNKNOWN; этот report не является подтверждённым текущим продуктовым багом.
Ограничение радиуса геометрией сегмента — ожидаемое поведение, отдельная проверка.

Задача 28428 «Диаграммы. Закругление». Вердикт FAIL, приоритет P1:
после сохранения PPTX теряется индивидуальное оформление второй и третьей
диаграммы. Область причины пока шире скругления; source feed продукта не менялся.

## Независимое ожидание и воспроизведение

Пользовательская настройка каждой диаграммы должна сохраняться после
save → закрытие презентации → открытие презентации → открытие диаграммы.
Принятое пользователем правило: все столбцы → минимум, часть → максимум.

1. Создать пустой PPTX в Р‑7, на первом слайде — гистограмму с накоплением.
2. Установить всем четырём столбцам скругление 100%, сохранить диаграмму.
3. Добавить второй слайд, создать такую же диаграмму: обнулить все столбцы,
   затем настоящими клавишами Home/End ползунка установить одному 100%.
4. На третьем слайде повторить для двух разных столбцов.
5. Сохранить PPTX, закрыть и открыть; проверить индивидуальные настройки.

Фактически: второй и третий слайды получают общий режим первой диаграммы;
выделение одного/части показывает 11.1% вместо выбранных 100%.
Ожидается: выбранные 100% и оформление остальных столбцов сохраняются.

## Локализация

Перед сохранением модели различаются: all=[100,100,100,100],
single=[0,100,0,0], subset=[0,100,100,0]. Сразу после сохранения диаграммы
OLE в памяти Р‑7 содержит правильную соответствующую модель, на слайдах 0/1/2
по одному OLE. `objectIdPresent=false`, resize не установлен.

Однако три `ppt/slides/_rels/slideN.xml.rels` ссылаются на один
`../embeddings/oleObject1.bin` и один `../media/image1.png`.
В ZIP только один OLE binary, содержащий модель all. Это подтверждено
независимым чтением ZIP через .NET ZipFile, помимо framework inspector.
Изолированная single-диаграмма в отдельном PPTX сохраняет 100% правильно.
Сбой повторился в трёх последовательных запусках нескольких слайдов.
Дополнительный контроль обычным Ctrl+S также FAIL:
`release-28554-rounding-keyboard-save-repeat.json`, 56.2 s;
single/subset снова 11.1 вместо 100. Первый Ctrl+S запуск прервался
до сохранения при добавлении слайда и исключён из этого сравнения.
Историческое исследование framework
`docs/qa/decimal-persistence-investigation-2026-09-06.md` описывает похожую
подмену при других данных; оно является связанной гипотезой, а не доказательством
общей причины. В новых наблюдениях сбой воспроизведён обоими способами save.

Граница наблюдаемой подмены — запись PPTX Р‑7; точный механизм
дедупликации/идентификации OLE пока UNKNOWN. Не установлено, затрагивает ли
сбой диаграммы с различными данными, типами и ручным добавлением слайда.

## Evidence и версии

Р‑7 2025.4.1.1604, установленный payload восстановлен пользователем;
194 MSI-хэша совпали, commit→payload UNKNOWN. Core dcbd0ebb,
desktop 77c4e687, индексы green, watchers active.

Тест: `charts-autotests/tests/r7-desktop/bar-rounded-selection-regression.spec.ts`.
Квитанции: `artifacts/release-28554-rounding-native-persistence.json`,
`release-28554-rounding-multislide-diagnostics.json`,
`release-28554-rounding-host-model.json`; контроль
`release-28554-rounding-save-diagnostics.json` PASS single.
Manifest сохраняет serializedBeforeSave, hostAfterSave, savedOle и ошибки reopen.

SocratiCode: graph main/plugin.ts подтверждает импорт r7Utils.ts;
exact source main/plugin.ts:47–89 передаёт getSerializedData в createOleObject;
r7Utils.ts:64–123 вызывает AddOleObject для нового объекта.
createOleObject symbol/flow — NO_SYMBOL (метод object literal);
file impact показывает один consumer, хотя graph main/plugin.ts доказывает
ещё один: это ограничение графа. Host API → serializer — DYNAMIC_RUNTIME.
Framework addBlankSlide: symbol/flow подтверждены, impact 84 файла;
он вызывает host AddSlide и проверяет count/currentPage, не копирует OLE.
Context search framework: нет artifacts; требования получены из control
контекста и ответа пользователя, а не из исходного алгоритма.

## Чек-лист и остаток

- Эквивалентность all/single/subset, разные геометрические пределы — runtime PASS.
- Домен девяти столбчатых типов — runtime PASS; persistence подтверждённо FAIL bar.
- Границы ползунка 0/100, дополнительная матрица 0/1/39/40/41/99/100 —
  runtime без геометрических нарушений; полный matrix persistence ещё не принят.
- Позитивные save/reopen: single отдельным PPTX PASS, несколько слайдов FAIL.
- Негативный контроль: невыбранные столбцы остаются без скругления до save;
  после restart нарушено. Проверки некорректного ввода/отмены ещё NOT_RUN.
- Миграция старого визуального вида, «Бабочка», другие данные и типы,
  полное негативное покрытие — NOT_RUN/ORACLE_REQUIRED, не общий PASS.

Команда из charts-autotests (для single дополнительно
`$env:SLIDER_ROUNDING_SCENARIO='single'`; убрать переменную для всех трёх):

```powershell
$env:SLIDER_R7_RUNNER_ENABLED='true'
$env:SLIDER_ROUNDING_TYPES='bar'
npx playwright test --project=r7-desktop tests/r7-desktop/bar-rounded-selection-regression.spec.ts --workers=1
```
