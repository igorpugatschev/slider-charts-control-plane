# BUG-R7-MIGRATION-002: конвертация таблицы не сохраняется

07.10.2026. **Подтверждённый дефект сохранения пользовательского преобразования.**
Р‑7 Desktop2025.4.1.1604, coreeb5c5c51/desktop8a987e15;
installed payload→source commit UNKNOWN, root cause UNKNOWN.

Два независимых размера собственного synthetic MS-metadata PPTX после штатной
конвертации дают один OLE с правильными данными, геометрией и внутренним fit.
Синтетический файл создан QA и не аттестован как настоящий MS add-in original.

После подтверждённого host focus (`frameEditor`, `TEXTAREA#area_id`) отправлены
native Ctrl+S keyDown/keyUp с Control modifier. За 30s каждый файл остался
побайтно равен исходному fixture: OLE binary отсутствует, исходная metadata shape
и Title присутствуют. Screenshot показывает текущую конвертированную таблицу;
диалог сохранения не виден. Header Save серый; dirty/save flags false до/после,
при `History.Have_Changes=true`. Это наблюдение разных state layers, а не
доказательство пропущенного callback.

Evidence:

- `migration-size-slide-table-1-1791372295412.json`, PPTX и failure PNG:
  memory95.25×21.1667mm, position10/15mm, strict internal-fit PASS.
- `migration-size-slide-table-2-1791372355336.json`, PPTX и failure PNG:
  memory190.5×42.3333mm, position10/15mm, strict internal-fit PASS.

Независимое ожидаемое поведение пользовательского save workflow — сохранить
полученный редактируемый объект и восстановить его после открытия файла.
Точное требование 28686 касается размера/fit таблицы; этот дополнительный
подтверждённый дефект сохранения не подменяет результат размерной проверки.

В повторном прогоне77477 штатный пункт `#fm-btn-save` открыт native click
«Файл»: visible=true, enabled=false, `LI.fm-btn.disabled`, hit=A. Это именно
action save по установленному presentation host. Кнопку не включали;
меню закрыли native Escape. Файл по-прежнему побайтно совпадает с исходным
fixture, disk0OLE/sourceShape1. Диалог Save не виден. Native conversion
подтверждена запуском frame, заменой исходной shape одним OLE и независимыми
data/geometry/image-fit проверками. Заголовок и содержимое документа сверены.

Квитанция `release-28554-migration-five-native-save-20261007.json`:
cell1 PASS, table1/2 FAIL; два negative-сценария остановились на сборе
FrameNavigated и не являются двумя дополнительными продуктовыми багами.
Source direct Api.CreateOleObject/AddObject/Delete/recalculate
поддерживает исследование dirty-state, но не доказывает installed root cause.
Повтор с устранённым дефектом должен пройти exact disk/model/geometry и полный
restart. Сейчас table restart NOT_RUN после достаточного дефекта сохранения.

Negative повтор release-28554-migration-negative-page-enabled-20261007.json
—2PASS/53s. Empty и уже сохранённый собственный Р‑7 OLE: actualframe→
modalclosed, IDs/fullmodels/geometry/fileSHA без изменений. Это общий
negative домен конвертера, а не доказательство исправления table сохранения.
