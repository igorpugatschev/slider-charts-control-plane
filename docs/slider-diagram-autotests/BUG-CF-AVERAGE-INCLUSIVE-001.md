# CF-AVERAGE-INCLUSIVE-001: при импорте теряется включение среднего значения

Релизная задача28554; функционал28132 «Диаграммы. Подтягивание цвета ячеек».
Дата проверки15.10.2026. В Bitrix не публиковалось.

**FAIL независимо в Windows PowerPoint и Excel**, Slider Diagram12.0.0-rc.1,
Office16.0.20430.20146: native импорт → заливка из таблицы → SaveChart →
сохранение документа → проверка модели на диске. Полный перезапуск именно
этого сценария пока NOT_RUN. Результат не переносится на Mac или Р-7.

## Данные и воспроизведение

1. Подготовить XLSX с тремя числовыми значениями2,5,8 в одном диапазоне.
   Основная заливка диапазона — `#123456`. Условие «не ниже среднего»,
   **включая равенство среднему**, задаёт красную заливку `#FF0000`.
   Среднее равно5; независимый Excel должен показать base/red/red.
2. Создать в Slider гистограмму с накоплением без градиента и закругления.
   Через «Привязки» → «Из другого файла» импортировать заголовки и данные.
   Контрольные ряды, если используются для замены default данных, заполнить
   нулями и оставить вне диапазона условного правила.
3. Через основной ряд в легенде → «Цвет» → «Цвет1» →
   «Использовать заливку из таблицы» включить заливку всего ряда.
4. Снять выделение, сравнить три сегмента, сохранить диаграмму и документ.

Ожидается: **base/red/red**. Фактически: **base/base/red**.
Значение, равное среднему, исключается из окрашивания.

В выполненном комплексном примере это H2:J2=2/5/8, проблемная ячейка I2.
Scope правила только H2:J2, импорт A1:M4,12 значений и24 контрольных нуля.
Остальные условия проверяют unique5/5/8, strict above-average2/5/8 и
contains-text5 для чисел15/25/12. Их11 значений из12 прошли в обоих hosts;
это ограниченный PASS initial/disk, не полное покрытие этих классов.

## Почему это дефект продукта

- Native Excel DisplayFormat того же неизменённого XLSX подтверждает красный I2;
  книга Saved=true, calculationState=0. SHA256 источника:
  `8DB4DC0EBE32DDA329DEA907EE2624BAE67CAFC5DED7D400E0048874EA318215`.
- В каждом host проверены36 валидных непрозрачных пикселей12 сегментов;
  подсветка выделения снята, подписи не пересекают пробы. Модель и растр
  совпадают между собой; ошибочен именно цвет I2.
- Exact сохранённые PPTX tag3 и XLSX drawing1 title содержат те же данные,
  цвета и link. У inclusive и strict правил одинаковый усечённый operand
  `conditionValue:['AboveAverage']`.
- Чистый comparator snapshots отдельно воспроизвёл FAIL только index7,
  без TEST_PRECONDITION. Повторное чтение receipts не считается новым GUI прогоном.

## Алгоритм и связи

Исследован core10385a28, desktop2855c837. Полный mapping исходников на
установленный payload остаётся UNKNOWN. SocratiCode health/index GREEN,
core3720chunks, graph1189files/4376edges, штатный watcher работает.

`xlsxConditionalFormattingParser.ts` сохраняет equalAverage как
`['AboveAverage','inclusive']` → `luckysheetConditionalFormatting.ts`
передаёт оба операнда → vendor `setRangeConditionalFormatDefault` в average
ветке сохраняет **только имя** → Preview Confirm читает усечённое правило →
link → evaluator требует второй operand для `>=`, иначе применяет `>`.

Конструкция потери подтверждена exact-content отдельно в source и installed
vendor. Глобальный вызов vendor — DYNAMIC_RUNTIME/NO_SYMBOL, а не полностью
разрешённое ребро AST. Source tests parser/evaluator не доказывают сохранность
данных на промежуточном vendor round-trip. Product source не менялся.

## Evidence и оставшийся ретест

Локальные ignored evidence в `charts-autotests/artifacts/`:

- `ms-cf-extra-20261015/native-excel-fg-bg-reference.json`;
- `ms-cf-extra-20261015/root-pp-extra12-audit.json` и
  `root-excel-extra12-audit.json`;
- `ms-cf-extra-20261015/root-comparator-extra12.json`;
- `ms-cf-extra-20261015/root-inclusive-source-research.md` — запросы Сократа,
  точные locations, hashes обоих vendor и ограничения графа;
- `ms-cf-custom-scale-padded-20261015/{pp,excel}-extra12-initial-readonly.json/.png`.

Own chart IDs: PP `4cb39717-ac1a-495c-b3df-44bc80349587`,
Excel `52819e1b-d374-457f-89cb-8d0db7361307`.

Следующие проверки: полный restart обоих hosts; refresh того же источника
без изменения значений и сравнение inclusive metadata/цвета; нижнее среднее
с равенством и строгий отрицательный контроль. Не объявлять их PASS заранее.
Первый долгий выбор файла дал OfficeBridge timeout; быстрый повтор того же
файла завершился импортом. Этот сбой не включён в данный CF-вердикт.
