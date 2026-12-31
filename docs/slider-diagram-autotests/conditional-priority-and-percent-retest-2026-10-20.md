# CF: порядок правил и процентные группы, Windows20.10.2026

Релиз28554, функционал28132 «Диаграммы. Подтягивание цвета ячеек».
Windows Excel, Slider Diagram12.0.0-rc.3 / DLL12.0.0.0.
**CF-MANAGER-PERSIST-001 — FAIL после полного restart. CF-TOP-PERCENT-001 —
FAIL на открытии сохранённой fixture, после Save и полного restart.** Это не приёмка релиза.
PowerPoint rc.3: top-percent existing/save/full restart и manager Confirm/restart
также FAIL. Operator native GUI и TS read-only verification
не являются полностью автоматическим GUI E2E.

## Менеджер правил: узкий native сценарий

Историческая собственная книга
`charts-autotests/artifacts/ms-excel-cf-remaining-20261015.xlsx` скопирована в
`artifacts/retest-ms-manager-20261020/excel-manager-rc3.xlsx`.
Chart ID `35e5539d-28fb-4f0c-8c03-60f3b2bde841`, linked source
`artifacts/ms-cf-remaining-20261015/cf-remaining-batch-source.xlsx`, SHA256
`F7D0C4B359A6D3C40091CA93843184D8C22162820FB73770E66E0DA69F60049F`.
Лист «Данные», A1:AD4; целевые N2:P2=2/5/6, O2 — primary index13.
Конфликтуют >2 красный и <6 синий. Независимый oracle этой проверки —
подтверждённое пользователем изменение порядка; fg-only source не доказывает
общую эквивалентность Excel import/DisplayFormat.

| Стадия | N2/O2/P2 | Вердикт |
| --- | --- | --- |
| Baseline | blue/red/red | PASS в проверенном объёме |
| Перестановка синего вверх → Cancel | blue/red/red | PASS |
| Перестановка синего вверх → Confirm | blue/blue/red | PASS |
| Native SaveChart → CtrlS, модель на диске | blue/blue/red | PASS сохранения проверенного состояния |
| Полное закрытие Excel21984 → новый29344, та же книга/ID → Edit без Refresh | blue/red/red | FAIL потери подтверждённого порядка |

На диске после Confirm local `contexts.spreadsheet.conditionFormats=[[]]`.
`transition-verdicts.json` использует новый pure TS transition oracle:
index13 имеет3 чистые raster-пробы; соседние controls12/14 — MODEL_ONLY.
Не переносить target raster PASS на соседние значения. Общий capture CLI
может вернуть exit0 на restarted, потому что его прежний basis описывает
СТАРЫЙ порядок. Это совпадение с baseline, а не manager persistence PASS.

Evidence в `charts-autotests/artifacts/retest-ms-manager-20261020/`:
`excel-baseline`, `excel-after-cancel`, `excel-after-confirm`,
`excel-full-restarted` (JSON/PNG), `excel-confirmed-disk-model.json`,
`excel-restarted-disk-model.json`, `transition-verdicts.json`.
Оригинальный исторический документ не изменялся.

## Процентные группы: существующая диаграмма rc.3

Копия `artifacts/ms-cf-edges-20261015/excel-native-edges20.xlsx` →
`artifacts/retest-ms-edges20-20261020/excel-edges20-rc3.xlsx`.
Chart ID `86a133b0-1be2-4cc2-b844-bd3c1a9d17d0` проверен по actual
`excel-existing-open-rc3.json`.
Источник `artifacts/ms-cf-edges-20261015/cf-edge-boundaries-fg-bg-candidate.xlsx`,
SHA256 `80F3680C2CE8982E3ACAE547298B3B71812955EADE8800AEF75B1D53AFF5A3AF`,
лист «Данные», A1:U4. Независимый native reference:
`artifacts/ms-cf-edges-20261015/native-excel-fg-bg-reference.json`:
sourceUnchanged=true, bookSaved=true, calculationState=0.

Открыта старая собственная fixture в текущем rc.3, выполнены native SaveChart
и CtrlS. На index2 (D2=8, top10% от2/5/8) и index9 (K2=2, bottom10%) заливка
не соответствует native reference: **FAIL**. Saved verdict имеет savedMATCH.
Index16 (grayscale midpoint) отличается на1LSB — отдельный
ORACLE_ROUNDING_REVIEW, не product bug.

Evidence в `artifacts/retest-ms-edges20-20261020/`:
`excel-existing-open-rc3.json/.png`, `excel-rc3-saved-verdict.json`,
`excel-full-restarted.json/.png`, `excel-full-restarted-verdict.json`.
Полный restart Excel21984→29344 выполнен на rc.3: те же index2/9 FAIL,
savedDocument=MATCH. Receipt дополнительно отмечает stored/raster one LSB16;
это отдельный review, а не третий баг. Fresh initial import пока NOT_RUN.
Старые rc.1 receipts не используются как доказательство нового restart.

## Актуальные алгоритмы и SocratiCode

### Дополнение PowerPoint rc.3

Собственная копия3-slide fixture:
`charts-autotests/artifacts/retest-pp-cf-20261020/pp-edges-extra-rc3.pptx`.
Edges chart слайд2: `8d8b52a2-2b61-4b8f-a400-0c9a9696f26a`; источник,
SHA и A1:U4 те же qualified edges20 выше. Existing open → native SaveChart /
CtrlS → полный restart31284→20556 → тот же chart: FAIL index2/9,
savedDocument=MATCH. Index16oneLSB остаётся review.

Evidence: `pp-edges-existing-open.json/.png`, `pp-edges-full-restarted.json/.png`,
`pp-edges-full-restarted-verdict.json` в этом каталоге.
Native File → Сведения сохранены в `pp-restarted-file-info.txt`: правильный
каталог,3слайда, нет несохранённых изменений. Необычный folder prefix в title UI
не используется как единственное доказательство пути. Действия GUI наблюдал root.
Fresh PP import NOT_RUN; старые fixtures и receipts не выданы за
новый initial import. Связанный extra12 результат описан отдельно в
[inclusive ретесте](conditional-inclusive-retest-2026-10-20.md).

### Дополнение PowerPoint manager rc.3

Собственная копия `artifacts/retest-pp-cf-20261020/pp-manager-rc3.pptx`,
chart ID `72a3ed6a-ae4e-44ff-b40e-5c1c9a5e47c8`, тот же source/range N2:P2.
Native синий <6 вверх над красным >2 → Cancel: повторно открытый менеджер
показывает прежний красный первым; O2 остаётся red. Затем перестановка →
Confirm: N/O/P blue/blue/red. SaveChart/CtrlS записали это состояние на диск.
Обе собственные презентации закрыты, процесс20556 завершён; новый17584 открыл
ту же собственную книгу по Windows path. Edit **без Refresh** вернул
blue/red/red. Это bounded CF-MANAGER-PERSIST-001 FAIL.

Проверен `pp-manager-transition-verdicts.json`: baseline/cancel/confirm PASS,
restarted FAIL targetstored13 и3 raster13; controls12/14MODEL_ONLY,
controlsRaster=NOT_ATTESTED. Generic CLI capture может дать exit0, потому что
restarted совпадает со старым baseline oracle; это **не manager PASS**.
`pp-manager-confirmed-disk-model.json` и `pp-manager-restarted-disk-model.json`
имеют тот же ID, rc.3, blue/blue/red и localconditionFormats=[[]]. Потеря
наблюдается при открытии редактора; диск не переписан новым красным состоянием.
Raw JSON/PNG: `pp-manager-baseline`, `pp-manager-after-cancel`,
`pp-manager-after-confirm`, `pp-manager-full-restarted` в том же каталоге.
Fg-only fixture не обосновывает общий import PASS; user-confirm/persist oracle
проверен независимо. Действия native GUI выполнял root, TS — readonly/transition.

Core `c9cee5975da2fa79e02af9bca4c6908cc7495bd4`, desktop
`21ec720a8b67ef0bbbf0917a00dfb4489d073b49`; payload→source commit UNKNOWN.
Health Docker/Qdrant/Ollama/model OK, core green3725chunks, watcher active,
graph1190files/4382edges. Source файлы ниже не менялись10385a28→c9cee597.
Vendor sourcemap delta этого периода была экспортом формульного validator,
а не исправлением рассматриваемых CF алгоритмов.

- Top-percent: `src/utils/importedConditionalFormattingEvaluator.ts:217–220`
  сортирует числовые значения и использует Math.floor(count*length/100).
  При3×10% получается0, выбранных значений нет. Native reference требует
  одного экстремума. При34% native reference тоже выбирает одно значение:
  вывод «везде заменить floor на ceil» этими данными не обоснован.
- Manager Confirm: vendor manager редактирует clone, перенумеровывает priorities,
  переносит правила в live state и отправляет conditionFormat.updated.
  `chartSpreadsheetController.ts:620` → sync:696 (includeOverlay=false)
  → getEditableSheetConditionalFormats:741 → excludeConditionalFormats:760.
  `conditionalFormattingRules.ts:57` исключает priority/stopIfTrue/scalePoints
  из ключа совпадения. Изменённый только по порядку imported rule считается
  overlay и не становится локальным override. При init:609 → rebuild:712
  правила восстанавливаются из link с прежним порядком.

SocratiCode query `conditionalFormat manager confirm priority
syncCurrentSheetConditionalFormatsToContext getEditableSheetConditionalFormats`
нашёл manager tests/Cancel/Confirm. Flow sync:696 подтвердил getCurrent:737,
getEditable:741, exclude:760, overlay:745, offset:756. Полиморфные Gantt/Map
edges не приняты за runtime-доказательство. Vendor DOM callbacks —
DYNAMIC_RUNTIME/NO_SYMBOL, подтверждены exact sourcesContent.
Наличие source tests перестановки и evaluator не доказывает native persistence.

Refresh source-vs-local priority precedence здесь не исследована: root не
вызывал Refresh между Confirm и restart. Возврат старого порядка уже при Edit
без обновления — отдельный воспроизводимый дефект.
