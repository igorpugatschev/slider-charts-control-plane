# BUG-R7-FONT-001: внедрённый шрифт отсутствует в списке Р‑7

Актуализация09.10: FONT001: REQUIREMENT_GAP/HOST_CAPABILITY_LIMIT. Нет доказаннойполомки реализованногоR7import; обязательноеuserтребованиенеисполнено. Hostfontlist/editorload/hostrender разделены.
[Пересмотр](release-28554-fail-reassessment-2026-10-09.md).

Задача 28812 «Диаграммы. Добавить чтение внедренных шрифтов из pptx».
Вердикт FAIL; приоритет P2. Независимый контракт: пользователь 06.10.2026
подтвердил обязательность чтения внедрённых шрифтов в Р‑7.

## Воспроизведение

1. Открыть PPTX с embedTrueTypeFonts=1, saveSubsetFonts=0 и полным
   FontAwesome EOT, связанным через embeddedFontLst/regular/r:id.
2. Открыть Slider Diagram и создать гистограмму.
3. Проверить список fontService, который SelectFontFamily использует
   непосредственно как variants для пользовательского меню.

Фактически: 260 прежних шрифтов, FontAwesome отсутствует. Контроль без
внедрения тоже даёт 260 шрифтов без FontAwesome. Один EOT и дублированная
запись дают тот же результат. Ожидается: внедрённое семейство доступно для
выбора; дубликат не добавляет второе одноимённое семейство.

Независимая валидность fixture: EOT 165742 bytes, TTF 165548, flags=0,
magic=0x504C, TTF signature=00010000; FontFace.load завершён status=loaded.
FontFace не добавляется в document.fonts; Windows fonts не изменяются.
PPTX-fixture имеет уникальные XML-атрибуты; первые технические запуски с
дублированным saveSubsetFonts исключены из продуктового evidence.

## Evidence

Плагин — восстановленная пользователем текущая установка; 202 файла,
194 доступных MSI-хэша совпали. Core dcbd0ebb, desktop 77c4e687 — source
feed, совпадение commit с payload не доказано. Р‑7 2025.4.1.1604.
Постоянный тест: charts-autotests/tests/r7-desktop/embedded-font-release.spec.ts.
Результат: artifacts/release-28554-embedded-fonts-valid-xml.json — 2 PASS,
2 FAIL. Положительный файл: embedded-font-complete-1791274703214.pptx;
его JSON содержит validFont=true, fonts.length=260, FontAwesome отсутствует.
Повтор: embedded-font-duplicate-1791274715954.pptx/JSON.

Source supporting: R7FontService получает только pluginMethod_GetFontList
и добавляет default Nunito. Импорт full EOT реализован в ms-office-specific,
R‑7 loader не найден. Это гипотеза причины; дефект основан на принятом
контракте и runtime наблюдении списка, а не только отсутствии source-symbol.

## Покрытие и остаток

Эквивалентность: нет/полный/дубликат/повреждённый EOT; домен: embedded
declaration/bytes × host-font list × новый bar; границы: 0/1/2 entries;
позитивные: валидный font ожидается в меню, прежние fonts сохраняются;
негативные: повреждённый EOT не блокирует редактор, повтор не даёт дубли.
Применение, визуальное оформление, другие styles/families, table и persistence
внедрённого шрифта пока NOT_RUN. FAIL не означает полного покрытия задачи.
