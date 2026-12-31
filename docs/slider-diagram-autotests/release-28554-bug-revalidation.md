# Переаудит багов основной задачи 28554

## Актуальное состояние — 09.10.2026

**Девять прежних неисправностей повторно подтверждены в семи карточках:**
CF-001, CF-002, CF-003, BAR-024, BAR-031, DATE-001, DATE-002, LINE-002,
GANTT-001. [Окончательный ретест и receipts](release-28554-final-check-2026-10-09.md)
имеют приоритет над прежними срезами. CF-003 завершён: native ввод дал model5,
но таблица и диаграмма сохранили RED вместо базового GREEN; настройка восстановлена.

Конвертер закрыт по ручной приёмке пользователя; MIGRATION-001/002 не входят
в активный список. Внедрённые шрифты не являются обязательным FAIL текущего
релиза. Проблемы установки только на Mac, ими занимается пользователь;
INSTALL-001 исключён из проверки агента. Windows smoke не проверяет MSI.

[Выполнение семи новых замечаний разработчиков](developer-comments-execution-2026-10-09.md)
продолжается отдельным контуром. Их результаты не подменяют и не меняют число
прежних девяти неисправностей. Исторические числа13/11 ниже не являются
актуальным количеством открытых проблем. В Bitrix ничего не публиковать:
пользователь пересылает результаты самостоятельно.

## Архив предыдущего анализа — до завершённого ретеста

Подробности ниже сохранены как история исследования. Прежние формулировки
«текущий», «обязательный» и прежние counts относятся к указанному архивному
этапу; действующая область и приёмка заданы вводными выше.

08.10.2026. Основная карточка: [28554 «Диаграммы. Релиз 12.0.0»](https://tracker.example.internal/workgroups/group/16/tasks/task/view/28554/).
Все подтверждённые дефекты оформляются здесь и в основной карточке; новые
дочерние задачи не создаются. ID ниже обозначают исходный функционал.
Последнее указание пользователя: дальнейшие сообщения **только локально**;
пересылает он после ручной проверки. Агент не пишет/не редактирует/не удаляет
сообщения в Bitrix. Уже отправленные1041454/1041506 были до этого уточнения.
LINE-001 снят: OUT_OF_RELEASE_DOMAIN / NOT_A_BUG_BY_ACCEPTED_CONTRACT.
Пользователь определил рабочий домен line ≥2 точек (принцип рациональности).
Одиночная точка у левой границы — принятая особенность; прежний NaN receipt
остаётся техническим наблюдением, а не релизным FAIL.

Текущий реестр34карточек:17PASS/11FAIL/4N/A/1BLOCKED/1INCONCLUSIVE.
Прежние33/33 — исторический checkpoint; новая связанная28904 добавлена.
Актуализация09.10:13 открытых проблем в11FAILкарточках —
11 воспроизводимых неисправностей и2 отсутствующие обязательные возможности.
Это не13 доказанных поломок реализованного функционала Slider.
[Пересмотр после ответов](release-28554-fail-reassessment-2026-10-09.md).

## Второй аудит определения

История08.10:пересмотрены14 кандидатов без новых GUI;BAR015 исключён.
Новая09.10 классификация выше заменяет прежний общийярлык13багов. СУММ() дополнительно подтверждена
пользователем; проверка невалидных формул в табличном редакторе штатна.
Подробности: [числа](second-audit-numeric-28554.md), [UI](second-audit-ui-28554.md),
[storage](second-audit-storage-28554.md). Причинность INSTALL-001 старым uninstall
не доказана; отсутствие плагина после успешной установки остаётся неисправностью.

## Basis и критерий

Р‑7 Desktop2025.4.1.1604; plugin11.0.1. Core dc11d699, desktop b3ad513d,
framework basis4ff9cf7. Source feeds чистые, detached HEAD на разрешённых refs.
Связь установленного payload с source commit UNKNOWN. Source fixes не означают
исправления установленного приложения. Watchers SocratiCode активны; green
core3462chunks/1146files4215edges, desktop2434/194/267; framework после новых
specs2097chunks/342files867edges. Динамические host связи не выдаются за AST.

Для каждого кандидата проверены четыре альтернативы: продуктовая ошибка,
ошибка сценария, неверный expected, неверные данные. Source-backed contract
применяется по прямому указанию пользователя ко всем недокументированным
правилам Slider Diagram. Expected фиксируется после исследования flow,
не вычисляется вызовом проверяемого formatter. При наличии явного требования
или ответа пользователя оно имеет приоритет.

## Воспроизводимые неисправности

| Баг / функционал | Минимальный вход → expected → actual | Исключённые альтернативы и границы |
| --- | --- | --- |
| CF-002 /28904 | cellIs notEqual5/4.999 и notBetween4..6/3.999 →RED →rules0/GREEN | Positive lessThan с тем же XML/dxf/range импортируется и красится; sourcefix в payload не подтверждён |
| CF-003 /28904 | lessThan5,4.999→5 →GREEN directfill →остаётсяREDtable/chart при model5 | Native input и deferred flush, exactXML/positivecontrol; не ошибка диапазона/opacity, raw identical internalrules не bug |
| LINE-002 /28434 | Native выбор Линия5/origin4 и RGB91/155/213 → цвет применён → старыйRGB68/114/196, TypeError undefined.forEach | Новыйreceipt line-legend-5-1791448733549.json; четыре предыдущих цвета PASS, контроль4lines PASS58.1s; dropped0. Palette native, persistence старого control API не аттестуется как полностью native |
| CF-001 /28132 | Оригинальный E4=5, priority1 <6 blue и priority2 >2 red → blue → chart red | XML и preview blue, контроль red верен; дополнительные CF отклонения не отдельные баги |
| BAR-031 /28142 | Raw0.5242592593, hh:mm:ss → тот же serial →1.524259270834591 | Независимый XML,1904 отсутствует; верный вид12:34:56 не оправдывает добавление86400сек |
| BAR-024 /28200 | Native ввод=10+5−7 и=СУММ(10,5;9,5) → вид8/20 → вид1/2 | Native entry и restart подтверждены; exactdisk/SDK сохраняют вычисления и выражения, raster не равен literal8/20 |
| DATE-001 /28302 | Serial46300, ddd dd.mm.yyyy →Пн05.10.2026 →пн05.10.2026 | Регистр явно принят в основной карточке1040088; raw корректен |
| DATE-002 /28302 | h:mm:ss AM/PM,23:59:59/00:00:00/00:00:01 →11:59:59PM/12:00:00AM/12:00:01AM →24h/нулевой час | Требование1040086; noon и quotedAMPM контроль PASS |
| GANTT-001 /28304 | Изменить веху на accent2, создать первую новую →accent2 →accent1 | Требование наследовать все настройки; исходник после clone заменяет marker, дата/соседи/restart проверены |
| INSTALL-001 /28528 | Обновить установленный Р‑7 пакет →плагин доступен →вкладка и каталог отсутствуют | Burn сам планирует uninstall старого bundle после нового install; оба exit0. Точная причинность удаления UNKNOWN, новый destructive upgrade не выполнялся |
| MIGRATION-002 /28686 | Native конвертация synthetic таблицы и Ctrl+S →конвертация в PPTX →старый image/OLE0 | Synthetic разрешён пользователем; размеры/fit PASS, failure именно durability, повторён дважды |

## Невыполненные обязательные возможности

LEGACY_FORMAT_REQUIREMENT_GAP и REQUIREMENT_GAP/HOST_CAPABILITY_LIMIT,
а не доказанные регрессии реализованного импорта. Релизные FAIL сохраняются
по пользовательским требованиям; hatch/host render не смешивать с recognition/editor list.

| Finding / функционал | Вход → обязательный результат → actual | Ограничения |
| --- | --- | --- |
| MIGRATION-001 /28580 | Оригинальный Mac shape tags →редактируемый Р‑7 OLE →OLE0 | Пользователь требует именно оригинал; Windows title control OLE1; current recognition принимает только name+title |
| FONT-001 /28812 | Действительный полный embedded EOT →семейство в Р‑7 списке →отсутствует | Р‑7 обязателен; XML/EOT165742bytes/TTF165548/FontFace.load проверены, неполный fixture исключён |

Исследование узлов/рёбер, input/state/output и receipts:
[числа/формулы/даты](audit-revalidation-numeric.md),
[LINE/GANTT/TEXT](audit-revalidation-ui.md),
[OLE/миграция/шрифты](audit-revalidation-storage.md).
INSTALL: context/linked search, symbols/flow/impact UninstallR7Plugin дали
NO_SYMBOL; custom action установленного MSI отсутствует в canonical source feed.
Impact0 не доказывает отсутствия runtime callers. Burn log повторно прочитан
по выбранным строкам: install12:04:05→success12:04:13→related uninstall12:04:14
→success12:04:17. CA_InstallPlugin12:04:06, CA_UninstallPlugin12:04:15,
remote UninstallR7Plugin12:04:16. Полные логи и sensitive properties не сохранены.

## Отозванные либо недостаточные доказательства

| Кандидат | Классификация / дальнейшая проверка |
| --- | --- |
| BAR-015 /28200 | ORACLE_REQUIRED / CONTRACT_AMBIGUITY: unknown/error restore намеренно использует fallback без f; actual доказан, обязательность сохранения выражения не установлена. Прежний широкий expected отозван |
| BAR-014 подсказка | TEST_ERROR: завершённая формула вместо prefix; отозван как доказательство отсутствия подсказки |
| FORMULA-001 /100%= | EXPECTATION_ERROR: последнее уточнение пользователя08.10 отменяет прежний ответ. Строка задаёт границу нормализации, формулы НЕ поддерживаются; числовое хранение не является багом |
| BAR-037 synthetic mm-dd-yy | DATA_ERROR: builtin14 ошибочно ожидался как custom; исправленный custom164 import/restart PASS |
| BAR-035 путь | INSUFFICIENT_EVIDENCE: прежний API save+3s не исключает stale disk; нужен native full-model/mtime барьер |
| BAR-036 leading blanks | INSUFFICIENT_EVIDENCE: restart observation отсутствует из-за assert до записи |
| OLE-001 /28428 | NOT_REPRODUCED_NATIVE_SCENARIO: исправленный native spec PASS58.4s, exact disk3OLE/restart/editor3models; старое ZIP наблюдение действительно, причина UNKNOWN, прежний seam не исключён |
| TEXT-001 /28536 | INSUFFICIENT_EVIDENCE для GUI freeze: timeout одного CDP socket не независимый heartbeat; protected-loop attribution не доказан |

## Текущие проверки и продолжение

Nativeformula full lifecycle завершён: arithmetic49.9s/SUM46s/unknown44s,
entry и restart stale display подтверждены; exactdisk/restartSDK PASS.
Unknown expression потеряна только editor rebuild — observation, BAR015 ORACLE_REQUIRED.
Пустые categoryLabels/datasetLabels после открытия таблицы получают nullpadding;
это source-supported нормализация, не отдельный data bug. Expected исправлен
только для этих двух пустых массивов, formulas.data не маскируется.
Numeric100%= контроль formula-preview-100percent-on-1791449382758.json
PASS46.8s import/afterManual/restart:8/15/15 и отсутствие cell.f.

LINE002 native repeat:4linesPASS58.1s,5linesFAIL34.5s; actual fifthcolor
не изменён, TypeError зафиксирован. Прежние false starts связаны с отсутствием
KeyboardEvent.code='Escape': source menu закрывается по code, overlay оставался.
Сценарий исправлен, ошибка цвета теперь подтверждена отдельным текущим прогоном.

NativeOLE repeat multiple-charts-native-identity-1791448400922.json PASS58.4s:
disk1/3 и full restart individualeditor3models; image refs1/2/3 и datahash
различны, SDK binary поля отсутствуют и не выдаются за доказанную уникальность.
Source contract радиуса подтверждён в
[сверке28428](task-28428-rounding-revalidation.md); существующий oracle учитывает
min(width,height)/2, allminimum/subsetmaximum и per-elementclamp.

Прогоны последовательно, одна GUIlane. Ранние palette/OLE/formula failures
не достигали нужного действия и исправлены как ошибки предусловий, не баги.
28904 final3FAIL: lessThan import/red PASS, false-boundary5 reset FAIL37.8s;
notEqual importFAIL36.8s, notBetween importFAIL36.2s. Receipts1791449521103,
1791449561775,1791449601556. Global fromTable settingRestoredtrue, restoreErrorнет.
Unknown formula с исправленным labelpadding expected повторена отдельно44s:
stale display и потеря f/dataexpression наблюдаются без benign labeldiff;
последнее больше не считается подтверждённым дефектом.
Все ранние receipts сохраняются, последний прогон не объявляет их зелёными.
После GUI fullunit457/457PASS15.3s; typecheck и full ESLint рабочего кодаPASS.
[Ручной чек-лист](release-28554-manual-fail-checklist.md) содержит11FAIL/13открытыхпроблем
с входами, обычными GUI действиями, expected и локальными файлами.

Следующие шаги после передачи: получить идентифицируемую новую Р‑7 сборку
с заявленными source fixes, выполнить payload delta/impact и повторить13багов;
добавить независимый heartbeat для28536 и добыть оригинальный basis28484.
Геометрический/raster/source/range extra coverage после исправлений — отдельные
NOT_RUN, а не автоматически PASS. Product source агентом не менялся.

Промежуточный реестр опубликован в чате основной28554, сообщение1041454;
уточнённые результаты и новые подтверждения —1041506, serverack проверен.
Уточнение100%= включено до отправки: FORMULA-001 не предъявлен как баг.
Новые дочерние задачи не создавались. Screenshot публикации сохранён локально.
