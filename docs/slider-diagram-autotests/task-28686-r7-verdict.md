# 28686 «Диаграммы. Конвертация из ms office в р7 офис. Баг 2»

07.10.2026. Вердикт **FAIL**,
[BUG-R7-MIGRATION-002](BUG-R7-MIGRATION-002-slide-conversion-not-durable.md).
Payload→commit UNKNOWN; synthetic fixture не аттестован как MS-original.

| Проверка | Статус |
| --- | --- |
| Native конвертация собственного metadata PPTX в exact1OLE | PASS для двух размеров |
| Card-specific размер таблицы и заполнение собственных границ | PASS в памяти:95.25×21.1667 /190.5×42.3333mm |
| Независимые данные и новыйOLE raster-fit | PASS:720×160 /1440×320, цветовой bounds достигает четырёх краёв |
| Исходная metadata shape удалена в памяти | PASS |
| Native Ctrl+S подтверждённого host focus | Выполнен; disk не изменился |
| Native «Файл → Сохранить» | FAIL доступности: пункт visible, disabled при изменённом документе |
| Disk сохраняет конвертированный OLE | FAIL дважды:0OLE, побайтно исходный PPTX |
| Table restart и postrestart editable-cell checks | NOT_RUN после дефекта сохранения |
| PPTX empty/already-R7 no-mutation | PASS2/2: actual frame→modalclosed, IDs/fullmodels/geometry/fileSHA неизменны |

Card-specific уменьшение таблицы не воспроизведено в двух размерах. FAIL
обоснован общей обязательной частью user conversion workflow: полученное
редактируемое преобразование должно сохраняться и восстанавливаться. Это
самостоятельный независимый пользовательский oracle; disabled Save и исходный
файл на диске не являются успешной конвертацией с последующим сохранением.
Root callback/dirty bookkeeping UNKNOWN, Windows-приложение не объявлено зависшим.

Квитанция `release-28554-migration-five-native-save-20261007.json`, cases
`migration-size-slide-table-1-1791372295412.json` и
`migration-size-slide-table-2-1791372355336.json`.

Пять техник применены: эквивалентность legacy metadata/already-R7/empty;
домен source→convert→newOLE→CtrlS→FileSave→disk→restart. Scale1/2 —
представители домена размеров, не числовые границы. Границы:0/1 объектов
и четыре края внутреннего raster. Позитивные data/geometry/card-fit PASS;
негативный no-applicable-source PASS2/2. Допустимые min/max размеров/чисел
UNKNOWN: ORACLE_REQUIRED/NOT_RUN. Полная аттестация всех входов не заявляется;
независимый повторённый дефект сохранения достаточен для FAIL. После исправления
— два размера, negative ретест, exact disk/restart, DOM6texts/cell-fit и
оригинальный MS pipeline.

Negative-квитанция release-28554-migration-negative-page-enabled-20261007.json
—2PASS/53s; migration-negative-empty-1791372917686.json и
migration-negative-already-r7-1791372940238.json. Page.enable/actualframe/
modalclosed подтверждены, before/after snapshots/fileSHA равны,count0→0/1→1,
existingR7FixtureDurable=true. Прежние observerFAIL не являются дефектами
продукта и не отменяют отдельный table persistence FAIL.

[Research](task-28684-28686-migration-research.md).

Дополнительная spreadsheet-host ветвь negative также PASS2/2:
release-28554-migration-cell-negative-20261007.json (58.685s), cases
1791373696750/1791373719601: nativeframe→modalclosed,count0→0/1→1,
exactIDs/fullmodels/geometry/fileSHA без изменений, savedR7fixturetrue.
Оба host покрыты отдельными квитанциями; это не снимает tabledurabilityFAIL.
