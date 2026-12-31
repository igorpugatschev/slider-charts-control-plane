# 28812: внедрённые шрифты в Р‑7

Актуализация09.10: 09.10: FONT001 классифицирован REQUIREMENT_GAP/HOST_CAPABILITY_LIMIT. РелизныйFAIL по обязательномуusercontractостаётся; полноценныйR7embeddedimport отсутствует, применение/hostrender не аттестованы.
[Пересмотр](release-28554-fail-reassessment-2026-10-09.md).

Задача: «Диаграммы. Добавить чтение внедренных шрифтов из pptx».
Пользователь 06.10.2026 подтвердил: **обязателен и в Р‑7**.
Это независимый product contract, несмотря на сомнение разработчика в
сообщении 1037984. Исключение MS-only недопустимо.

Core dcbd0ebb, desktop 77c4e687, оба индекса complete/green, health OK.
SocratiCode linked search, symbols/flow R7FontService.getAllFonts_internal:
pluginMethod_GetFontList → m_wsFontName → ignored/default fonts → sort/dedup
→ cache → SelectFontFamily. Graph: main/table plugin imports R7FontService;
registry/IFontService/R7utils — зависимости. Impact=0 при явных imports:
ограничение AST, не доказательство отсутствия пользователей.
MS path: EmbeddedFontsReader → embeddedFonts WebView message → EOT conversion
→ FontFace.load → document.fonts.add → family list. NO_SYMBOL для R‑7
embedded-font loader пока; host-font runtime bridge DYNAMIC_RUNTIME.

## Независимый oracle и техники

PPTX должен содержать действительный полный EOT/embeddedFontLst/relationships;
шрифт отсутствует в исходном системном списке. Список в редакторе включает
семейство из презентации; применение и save/restart сохраняют оформление.
Файл проверяется до исполнения: наличие declaration не доказывает валидность
байтов шрифта. Используется локальный EOT с magic/размером/flags, без установки
шрифта в Windows. Первичные правила OOXML:
[Microsoft EmbeddedFontList](https://learn.microsoft.com/en-us/dotnet/api/documentformat.openxml.presentation.embeddedfontlist?view=openxml-3.0.1).

| Техника | Обязательные случаи |
| --- | --- |
| Эквивалентность | без fonts, полный regular, несколько styles, malformed/неполный font |
| Домен | embedded family × отсутствует/есть в системе × bar/table × новый/открытый редактор × save/restart |
| Границы | 0/1/2 families, повтор family/style, первый/последний элемент списка |
| Позитивные | обнаружение, применение, отображение и persistence |
| Негативные | битая relation/font не ломает редактор и прежние системные шрифты; дубликаты не появляются |

Вердикт: FAIL — [BUG-R7-FONT-001](BUG-R7-FONT-001-embedded-family-missing.md).
Runtime полного EOT и его дубликата: валидность FontFace PASS, семейство
отсутствует в списке (260 прежних fonts). Контроль и повреждённый EOT PASS
по доступности редактора/прежних fonts. Применение/table/restart остаются
NOT_RUN; источник предполагаемой причины не подменяет runtime evidence.
