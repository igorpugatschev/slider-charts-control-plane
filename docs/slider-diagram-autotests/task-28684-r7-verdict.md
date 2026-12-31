# 28684 «Диаграммы. Конвертация из ms office в р7 офис. Баг 1»

07.10.2026. **PASS в подтверждённом synthetic объёме Р‑7.**
Coreeb5c5c51/desktop8a987e15, payload→commit UNKNOWN.
Самостоятельное создание fixture разрешено пользователем; attestation
SYNTHETIC_COMMON_JSON_NOT_MS_ORIGINAL, исторический MS XLSX не получен.

| Проверка | Статус |
| --- | --- |
| Независимые OOXML name/Title/геометрия и host fixture identity | PASS |
| Native converter invocation, source shape→exact1OLE | PASS |
| Данные11/22/33 и категории A/B/C,127×63.5mm,position10/15mm | PASS |
| Native Save, фактический diskOLE/modelhash/worksheet-anchor/VML size | PASS |
| Полный restart, computed geometry и редактируемый editor с данными | PASS |
| XLSX empty/already-R7 negative converter | PASS2/2: actual frame→modalclosed, exact unchanged IDs/models/geometry/fileSHA |
| Общие PPTX empty/already-R7 negative converter | PASS2/2, отдельная host-ветвь |

Квитанция `release-28554-migration-five-native-save-20261007.json`,
per-case `migration-size-cell-line-1-1791372247624.json` — полный PASS.
Expected data/размеры заданы fixture-константами и стандартными OOXML единицами;
source renderer не является единственным oracle. Rawxfrm нули после restart
были reader gap; computed geometry сравнена с прежними границами без расширения.

Пять техник: эквивалентность MS-metadata/нет source/already-R7; домен
load→convert→save→restart→edit; границы0/1 объектов; позитивный полный маршрут
PASS; негативные оба no-applicable-source маршрута PASS без удаления,
дублирования, изменения данных и файла. Размер127×63.5mm — представитель
домена, а не числовая граница размеров. Допустимые min/max размеров и значений
не определены: ORACLE_REQUIRED/NOT_RUN.

Negative-квитанция release-28554-migration-negative-page-enabled-20261007.json
—2PASS/53s; per-case migration-negative-empty-1791372917686.json и
migration-negative-already-r7-1791372940238.json. Page.enable=true, actual
FrameNavigated migrate-from-ms-office/index.html→modalclosed. Before/after
snapshot hash и fileSHA равны, count0→0/1→1. Already-R7 native fixture
реально сохранён до действия (existingR7FixtureDurable=true). Прежний observer
без Page.enable исправлен; его FAIL не считался дефектом продукта.


Иные размеры, сложные XLSX layouts и оригинальный MS creation pipeline —
ограничения PASS: synthetic не заменяет исторический MS-original.
[Research](task-28684-28686-migration-research.md).

Клеточный negative gate пройден отдельно:
release-28554-migration-cell-negative-20261007.json —2PASS/58.685s;
migration-negative-cell-empty-1791373696750.json и
migration-negative-cell-already-r7-1791373719601.json. Host=cell, Page.enable,
nativeack, actualmigrateframe иmodalclosed подтверждены. Before/after
snapshotSHA/fileSHA равны,count0→0/1→1. NativeР‑7 fixture действительно
сохранён и actual XLSX1OLE/fullmodelmatch проверен до действия
(existingR7FixtureDurable=true). Exact snapshot сравнивает IDs, полную модель,
данные и геометрию. Ожидание nochange независимо от source алгоритма.
