# Конвертер и внедрённые шрифты: delta/impact перед ретестом 14.10.2026

Конвертацию пользователь ранее закрыл вручную. Ни source delta, ни старый FAIL
не открывают её заново без нового воспроизведения. Шрифты ранее исключены из
обязательных требований Р‑7 по ответу разработчика; новая реализация заслуживает
регрессионного smoke, но не превращает исторический N/A в исторический дефект.
Ниже — исследование, не результат запуска тестов.

## Test basis и доступность исследования

- Core: `36c00b5c63e02a6f6a188bb069a2471e722a4423`.
- Desktop: `2855c8374574c6d5cff44056a25d521ee457d851`.
- Framework: `c1781c992e6856ec3a481b5a86be96b6e0797df7`.
- Root сообщил установку 12.0.0-rc.1 из сообщения1043444; независимый installer/
  payload audit и runtime выполняет root, в этой подзадаче они NOT_RUN.
- SocratiCode первоначально вернул `MCP tool ... is not available to the model`,
  namespace временно исчез: первоначальное exact-чтение имело
  `fallback_reason=TOOL_UNAVAILABLE`. После восстановления повторный health PASS;
  core GREEN3703chunks/1184files/4357edges, graph1416s, incremental13s;
  FW GREEN2123chunks/351files/901edges, graph421s, incremental11s; watchers active.
  Context search: NOT_APPLICABLE, artifacts не настроены. Linked search выполнился,
  вернул loader и embedded-font source/tests. Symbol/flow обоих entrypoints,
  font impact и converter graph query выполнены после fallback и подтверждают
  описанные ниже связи. Dynamic host API — DYNAMIC_RUNTIME.
- Исходный `C:/home/qa/Downloads/ОП_ЛЯ.pptx`: SHA-256 проверен чтением:
  `B6C28EE958651A6A0E2B4187D140D82E459FE32FE102D53B58C2674CD93F6285`.

## Конвертация: алгоритм и изменения

`d88145d8`: `getAllMSOfficeCharts` стал async. Name-префикс
`SLIDERAIWATERFALLCHART` остаётся фильтром. Читаются `nvSpPr` и `nvPicPr`.
Непустой title имеет приоритет; только для презентации при отсутствии title
читается исходный PPTX через `LocalFileGetSourcePath -> file URL -> readFile ->
readPptxChartTags`. Reader проходит presentation order, slide-local relationships,
теги объекта, требует `SLIDER_CHART_CHART=true` и `SLIDER_CHART_DATA`, сопоставляет
по slideIndex/name. Это распознавание metadata, не имени ОС. Ветка таблиц cell
по-прежнему использует title. Ошибки чтения fallback дают пустой список.

`45ea2cda`: после render презентация вызывает
`replacePresentationDrawingWithOle(oleData,{id,name})`. В одном
`Asc.plugin.callCommand(...,false,true,callback)` находятся source lookup,
`Api.CreateOleObject -> slide.AddObject -> SetPosition -> source.Delete`.
Требуется ровно один source; ошибка удаления удаляет новый OLE; false отклоняет
Promise. Комментарий объясняет цель: обе мутации должны попасть в историю и
сохранение. Cell сохраняет прежний create/delete путь. Host history/dirty,
dirty-to-nativeSave и disk persistence — DYNAMIC_RUNTIME, не доказаны source.

Blast radius по точным вызовам: migration plugin -> pptxChartTags/xlsx CFB,
fileUtils; migration plugin -> r7Utils replacement -> presentation host API.
Соседние входы: title/picture tags, repeated names на разных слайдах, отсутствующие
теги/relationship, обычный Р‑7 OLE, пустой документ, table размер×1/×2, undo/save.
Регрессия: windows-title нельзя потерять при добавлении Mac fallback.

SocratiCode converter graph:9imports, среди них r7Utils/pptxChartTags/fileUtils,
dependents plugin.test и plugin.history.test (повторные рёбра одного файла не
считать разными файлами). Flow подтверждает getSourcePresentationChartTags ->
readFile/readPptxChartTags; NO_CALLERS у getAllMSOfficeCharts — ограничение
разрешения графа: exact source updateAllCharts вызывает его. Flow также связал
обычный `filter` с chartDataUtils.filter; это не подтверждённая runtime-связь и
в blast radius не включена.

Source tests имеются: `plugin.test.ts`, `plugin.history.test.ts`,
`pptxChartTags.test.ts`. Последний проверяет original tags/XML escapes и порядок
слайдов с повторяемыми именами. Наличие тестов не означает их запуск здесь.

## Шрифты: новый путь и границы smoke

`ef7997d1`: loader для DocumentType2 ожидает `loadR7EmbeddedFonts`. Persistent
parent cache содержит Promise fonts и WeakMap registrations по Document.
`LocalFileGetSourcePath -> readFile -> unzipSync -> presentation.xml + rels ->
embeddedFont variants -> internal font relationships -> EOT-to-TTF`.
Варианты regular/bold/italic/boldItalic сохраняют style/weight; cache преобразования
по пути; duplicate faces по family/style/weight исключаются. External/missing
relationships пропускаются, corrupt face не должен уничтожить хорошие faces;
верхнеуровневая ошибка даёт [] без повторного чтения в модальных плагинах.

`R7FontService.create -> ready -> parent state.fonts -> FontFace.load ->
document.fonts.add -> family merge -> cacheFonts`. Регистрация выполняется в каждом
plugin iframe отдельно. Main/table/update-all/data-links-manager/copy-style update
переведены на await create; это соседние потоки регрессии. Browser FontFace и
host file access — DYNAMIC_RUNTIME. Отсутствие parent state оставляет прежний
installed/default list. Сохраняются ignoredFonts и Nunito.

Source tests `r7EmbeddedFonts.test.ts` покрывают variants, namespace/paths,
corrupt/missing/external/invalidXML, cache, UNC, read failure/no source path.
`r7FontService.test.ts` покрывает merge, document-local registration, early cache,
load failures. Здесь не запускались.

SocratiCode symbol loadR7EmbeddedFonts: loader caller+тесты; flow readPresentationFonts
-> readFile/extractR7EmbeddedFonts -> parseXml. File impact depth2 показывает loader
и r7EmbeddedFonts.test. Parent-state fontService связь динамическая и этим impact
не обнаружена; подтверждение её exact-source приведено выше.

## Минимальная очередь root, строго одна GUI lane

Из `C:/home/qa/slider/charts-autotests`, включить runner один раз:

```powershell
$env:SLIDER_R7_RUNNER_ENABLED='true'
npx playwright test --project=r7-desktop tests/r7-desktop/mac-original-migration-release.spec.ts --grep mac-tags --workers=1
npx playwright test --project=r7-desktop tests/r7-desktop/migration-size-release.spec.ts --grep 'synthetic slide/table' --workers=1
npx playwright test --project=r7-desktop tests/r7-desktop/embedded-font-release.spec.ts --workers=1
```

1. Mac original по умолчанию именно Downloads/ОП_ЛЯ.pptx: hash guard, копия,
   native converter button, 0→1 OLE, protected numbers/labels/datasets/type,
   nativeSave, disk OLE, restart, editor/readability. Полное визуальное оформление
   и штриховка не являются oracle этого hash. Windows regression — та же spec с
   `--grep windows-title`, если второй подтверждённый исходник доступен.
2. Table synthetic slide/table даёт два размера×1/×2; проверяет собственные
   независимые OOXML размеры/координаты, замену source, image fit, nativeSave,
   свежий disk payload, restart, editability, 2×3 finite cells. Это контролируемый
   metadata fixture, не доказательство происхождения из настоящего PowerPoint.
   Negative: та же spec с `--grep 'negative slide/'` и
   `$env:SLIDER_MIGRATION_NEGATIVE_HOSTS='slide'` для empty/already-r7.
3. Fonts четыре варианта none/complete/duplicate/broken: положительные valid font
   и duplicate family доступны в списке; negative empty/corrupt не рушат базовый
   список. Fixture FontAwesome валидируется отдельно, без установки в Windows и
   без test registration в document.fonts. **Не покрыты** применение glyph/PNG,
   bold/italic, сохранение/restart, переход chart↔table/update/copy-style. Smoke
   PASS нельзя расширять на весь feature. Если FontAwesome установлен системно,
   none assertion означает FIXTURE_INVALID, не bug.

## Статусы и достаточность

В этой подзадаче GUI/автотесты/installer NOT_RUN, файлы продукта и FW не менялись.
Классы: title/tags/alreadyR7/empty; границы 0/1 source и table×1/×2; positive
convert/save/restart, negative no-op и rollback; font empty/valid/duplicate/broken.
Перед релизным вердиктом root связывает evidence с новым payload и отдельно
отмечает остаточные непроверенные визуальные настройки/варианты шрифтов.

## Аудит первых receipts нового пакета

Read-only аудит receipts `original-migration-mac-tags-1791970000595.json`,
`migration-size-slide-table-1-1791970055790.json` и
`migration-size-slide-table-2-1791970081636.json` отделил две разные причины:

- Mac original: SDK создал1 OLE (`convertedOleCount=1`, actualHostOleCount=1).
  Screenshot показывает правильную waterfall в правильном документе без модалки.
  Ошибка позже: disk inspector всё ещё0 после вызова nativeSave. Прежний helper
  кликает центр `#id_main` и отправляет Ctrl+S без подтверждения host focus или
  доступного Save. Поэтому recognition/create выполнены; persistence
  INCONCLUSIVE/SAVE_PATH_NOT_ATTESTED, не подтверждённое повторение Mac bug.
- Table×1/×2: fixtureHostValidated=true, но до nativeConvert вызван
  converterMetadata, содержащий TypeScript `[0]!` внутри raw JS template.
  CdpClient.evaluate отправляет строку в Runtime.evaluate без TS-транспиляции;
  браузер возвращает `SyntaxError: Unexpected token '!'`. Пустые converter events
  и неизменившийся legacy source согласованы с остановкой до вызова продукта.
  Это TEST_ERROR/PRODUCT_ACTION_NOT_ATTESTED, не regression конвертера.
  Исправление минимально: удалить два `!` только из runtime template, сохранив
  настоящие TS non-null assertions вне строк. vm.Script синтаксическая проверка
  исправленного converterMetadata PASS. Два runtime кейса должен повторить root.

Это независимо от Calendar1904 oracle contamination: календарные вычисления
не участвуют в данном metadata JS parse. Mac screenshot/имя файла подтверждают
верный документ; SDK wrong-blank из другого сценария сюда не переносится.
Историческое ручное закрытие конвертера сохраняется до нового доказательства.
