# MAC-R7-CONVERSION-SAVE-001: преобразование не фиксируется в файле

Статус: **CONFIRMED / FAIL**, 15.10.2026.
Приоритет: высокий — пользователь может потерять результат конвертации после
закрытия документа. Относится к Mac plugin11.0.1; Windows результат не переносится.

## Окружение и источник

Р-7 2026.1.2, macOS27.2arm64 build26B5101f. Mac пакет задачи28554:
SHA `98090c53aa4719de703cd8ab9aa3de81d67c8aa0377b237a8b6c2c7f8fd40edf`;
203/203 assets совпадают. Активный диагностический shared server не является
приёмкой исходного релизного сервера. Payload→source SHA UNKNOWN.

Файл пользователя `slider-converter-53-r7-windows.pptx [Repaired].pptx`,
SHA `dab05c62f560ce36ddd580c3198c664bd326a440127d42948b3314ec2f47868f`.
Все действия выполняются на копии в ignored artifacts; исходник не изменился.

## Шаги и наблюдение

1. Открыть копию в Р-7; выбрать «Слайдер Диаграммы».
2. Нажать «Конвертировать диаграммы из MS Office» и дождаться «Готово!».
3. Проверить состояние документа и выполнить штатное сохранение.
4. Проверить файл на диске и повторное открытие.

Подтверждено:53/53 legacy объекта заменены host OLE,21тип. Строгие исходные
модели53/53 совпадают, включая Gantt/table; потери данных в памяти не обнаружено.
После завершения converter SDK: modified=false, canSave=false; toolbarSave
disabled=true. При этом History.Have_Changes=true и Can_Undo=true.
Первый native OS-menu Save сообщил успех, но mtime/размер исходной копии
не изменились; disk0OLE. Cleanup штатный. Независимый focus guard последующих
попыток отказал по AX metadata до выполнения Save: это отдельный adapter gap.
Native host-toolbar Save также обнаружил disabled control. Точный host File tab
видим/enabled/hit и штатно нажат; #fm-btn-save видим, hit=true, enabled=false.
Скриншот подтверждает серое «Сохранить» в меню самого документа. Это снимает
неопределённость глобального AX focus. Restart после принятой записи NOT_RUN:
доступного обычного Save нет.

Expected: штатная конвертация должна сохраняться обычным пользовательским Save;
после закрытия и открытия остаются53 редактируемых диаграммы с исходными данными.
Oracle сохранности — исходный документ и прочитанный заново OOXML/OLE, не formatter.

## Доказательства и локализация

- `corpus53-conversion-1792051729537.pptx.conversion.json`:53host/0disk,
  0strict diff,1FAIL67.4s, оригинал unchanged, cleanup passed.
- `corpus53-conversion-1792052100859.pptx.conversion.json`:UI-completion,
  modified/canSave/history/disabled controls;1FAIL из-за AX guard.
- `corpus53-conversion-1792053727416.pptx.native-save.json`: exact document,
  toolbar disabled; File tab enabled/hit; File Save disabled/hit.
  Парный failure PNG визуально подтверждает disabled Save.
- Все файлы находятся в `charts-autotests/artifacts/r7-macos/windows-candidates/`.
  Скриншоты содержат данные презентации и остаются только в ignored evidence.
- Installed converter bundle SHA
  `d22a8d85cde4f430e0913184d68950200b85ea63a049aac08af46d0a37e78421`:
  createOleObject(...,false), source.Delete(), recalculateDocument().
- Read-only core8270b9b2 использует replacement внутри callCommand(false,true),
  с history/save test. Исходники продукта не менялись. Нельзя утверждать, что
  текущий source алгоритм установлен или что его unit закрывает этот runtime.

Рекомендация разработчикам: проверить регистрацию всей замены в native истории
Р-7 и изменение признака modified; после исправления повторить полный corpus
Save→disk→новый PID→53 editor opens, Undo/Redo и повторную конвертацию.
Поведение подтверждено через два независимых UI Save control. Root cause в
признаке modified/history остаётся гипотезой до исправления и ретеста.
