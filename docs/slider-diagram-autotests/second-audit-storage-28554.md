# Второй аудит storage-кандидатов релиза 28554

08.10.2026. Повторная проверка определения дефекта после снятия LINE-001 и
FORMULA-001. Новых GUI-прогонов, установки, изменения исходников или публикации
в Битрикс не выполнялось. Это анализ существующих квитанций и текущего source.

## Результат

| Кандидат / карточка | Классификация | Почему это не аналог ошибочного ожидания LINE-001 | Ограничение |
| --- | --- | --- | --- |
| INSTALL-001 / 28528 | `CONFIRMED_OBSERVATION_CAUSE_UNRESOLVED` | Установка зарегистрирована, новый MSI сообщает успех, но каталог и вкладка плагина отсутствовали; пользователь восстановил их вручную. Работоспособность после успешного обновления — независимый контракт | Не доказано, что именно старый uninstall удалил уже работавший новый плагин. Повтор upgrade на изолированном стенде отсутствует. Нельзя называть эту причинность подтверждённой |
| MIGRATION-001 / 28580 | `CONFIRMED_CONTRACT_FAILURE` | Пользователь прямо потребовал конвертацию данного оригинального Mac-файла. Его настоящая модель находится в tags; штатная команда оставила 0 OLE. Исключение legacy/tags противоречило бы принятому контракту | Штриховка после преобразования `NOT_RUN`; installed root cause и связь payload→commit `UNKNOWN` |
| MIGRATION-002 / 28686 | `CONFIRMED_DURABILITY_FAILURE` | Конвертер распознал synthetic metadata и создал корректный OLE в памяти; пользовательское преобразование после сохранения отсутствует на диске. Это явно нелогичный разрыв memory→persist, а не неверное ожидание размера | Размер и fit PASS. Нельзя утверждать дефект размеров или проверку настоящего MS-original. Table restart `NOT_RUN` после disk failure |
| FONT-001 / 28812 | `CONFIRMED_CONTRACT_FAILURE` | Пользователь прямо подтвердил embedded fonts и в Р‑7. Полный regular EOT, корректно связанный с PPTX, имеет валидные размеры/magic и успешно загружаемый TTF; FontAwesome отсутствует в используемом UI font list | Применение/отрисовка/table/persistence `NOT_RUN`; новый обычный текстовый font полезен как дополнительный контроль, но не выполнен |

**Снятых кандидатов в этих четырёх проверках нет.** INSTALL-001 сохраняется
как наблюдаемая неисправность установки с недоказанной причиной, а не как
доказанная ошибка конкретной uninstall-функции. Исторические FAIL не означают
новое воспроизведение на изменившемся payload.

## Basis и маршрут исследования

Текущий source: core `dc11d699ad34cb9ea553e546594891e882e8f7a3`, desktop
`b3ad513d45a6eca8676d56affa06e5a3b46ea56a`; installed payload→commit `UNKNOWN`.
Существующие runtime observations относятся к Р‑7 `2025.4.1.1604` и
восстановленной пользователем установке. Точные исторические версии отдельно
указаны в первичных BUG/research документах.

Реальные SocratiCode health/status: Docker Qdrant, native external Ollama и
nomic доступны; core green3462chunks/1146files/4215edges, desktop
green2434chunks/194files/267edges; watchers активны. Выполнены symbols,
flow, impact и graph query для migration и font service. Context search
`INSTALL-001 MIGRATION-001 MIGRATION-002 FONT-001 оригинальный Mac внедренные шрифты`
и linked source search `R7 converter old shape tags embedded font uninstall installation`
завершились: пять context и шесть linked результатов подтвердили принятые
Mac/font contracts, первичный migration evidence и R7FontService consumers.
При ожидании этих медленных ответов известные первичные документы/квитанции
читались с `fallback_reason=SEARCH_PENDING`; итог сверён с ответами MCP.
Для source после symbols/flow выполнена точечная exact-content verification.

Подтверждённый flow: loader/modal → login/onLoggedIn → updateAllCharts →
getAllMSOfficeCharts → title JSON/геометрия → justGetImage → createOleObject →
удаление исходной shape → recalculate. Migration graph содержит семь imports,
impact внешних callers0 соответствует отдельному plugin-entrypoint, а не
отсутствию runtime вызова. AST разрешил generic filter к чужому chartDataUtils;
это ложное полиморфное ребро исключено из вывода. Host bridge/dirty/save и
PPTX serializer — `DYNAMIC_RUNTIME`.

Font flow: pluginMethod_GetFontList → имя → исключения/default Nunito →
sort/dedup/cache → getAllFonts → UI. Graph подтверждает imports service из
main/table plugins и services/index. Flow internal содержит только метод:
host-call не выдумывается как AST-edge. `UninstallR7Plugin` в desktop symbols:
`NO_SYMBOL`; нынешний source installer не приписывается установленному MSI.

## Проверка сценария, данных и expected

### Установка

[Первичное evidence](BUG-R7-INSTALL-001-upgrade-removes-plugin.md) содержит
Burn ordering: новый MSI success12:04:13, затем старый related uninstall
12:04:14–17, CA_UninstallPlugin12:04:16. Нет снимка содержимого каталога между
новым install и старым uninstall. Из порядка действий следует гипотеза,
не доказательство удаления. Ручное восстановление и последующий smoke20/20
не аттестуют исправление upgrade. Cached Burn engine нельзя сравнивать по
hash с полным downloaded bundle как доказательство drift. Дополнительных
системных действий в этом аудите не было.

### Оригинал Mac

[Исследование](task-28580-mac-conversion-research.md) независимо читает настоящий
tag JSON и сохраняет hash оригинала. Expected не получен из адаптированного
fixture. `getAllMSOfficeCharts` в core plugin.ts:99–110 требует name prefix
SLIDERAIWATERFALLCHART и непустой title; у оригинала title отсутствует,
SLIDER_CHART_DATA находится в tag1.xml. Наличие неподдержанного source-path
объясняет наблюдение, но не отменяет явного пользовательского требования.
Windows-title control создал OLE в памяти, его durability не объявляется PASS.

### Конвертация таблицы

Квитанция `migration-size-slide-table-1-1791372295412.json`: host fixture
проверен по name/title/data hash, native convert acknowledged, модель/геометрия
95.25×21.1667mm и fit720×160 PASS. `converterCaughtProbe.enabled=false`:
эта квитанция не получена с остановкой на debugger exception. SaveBefore/After:
hostFocus=true, area_id/TEXTAREA; History.Have_Changes=true, documentModified и
CanSave=false; native File Save visible, LI.fm-btn.disabled, enabled=false;
diskAfterShortcut=false. Есть второй размер190.5×42.3333mm с тем же failure.
Неверное сравнение volatile IDs/пиксельной геометрии не является основанием
этого дефекта: ключевое observation — отсутствие OLE на диске и неизменный
исходный файл после подтверждённого преобразования.

Current source updateAllCharts:222–287 создаёт объект через API, удаляет
источник и пересчитывает документ. Exact r7Utils.internal_createOle:331+
для slide вызывает Api.CreateOleObject → slide.AddObject → SetPosition.
Это SDK-путь самого продукта после штатной native кнопки: QA не создаёт
конвертированный OLE прямым вызовом SDK. Fixture заранее записан в OOXML,
не добавлен SDK в открытую презентацию. Disabled Save и no-op Ctrl+S поэтому
являются наблюдаемым результатом разрыва product dirty/save pipeline,
а не доказательством неверной подготовки OLE тестом. Точный installed
dirty-state алгоритм/пропущенный callback не установлен.
Дополнительное пользовательское редактирование перед Save
может обходить failure, но не отменяет ожидаемое сохранение самой конвертации.
Synthetic разрешён пользователем и помечен SYNTHETIC_COMMON_JSON_NOT_MS_ORIGINAL.

### Шрифт

`embedded-font-release.spec.ts` записывает ровно по одному атрибуту
embedTrueTypeFonts/saveSubsetFonts, embeddedFontLst/regular relation и fntdata
content type; полная EOT длина165742, TTF165548, flags0, magic0x504C.
FontFace.load проверяет TTF без document.fonts.add и без установки в Windows.
Базовый вариант подтверждает отсутствие FontAwesome среди260fonts; complete
и duplicate также не добавляют семейство. Ошибочные первые fixture с duplicate
XML-атрибутами исключены из evidence. R7FontService:46–55 исключает только
MS Reference Specialty/MT Extra/Marlett; FontAwesome не отфильтровывается
правилом поддерживаемого домена. Icon-font как дополнительный риск данных
не даёт основания снять failure, однако контроль с обычным текстовым regular
font позволит проверить обобщение. MS bootstrap embeddedFonts→loadEmbeddedFonts
→embeddedFontsLoaded существует отдельно и не доказывает такой же Р‑7 путь.

## Следующие native проверки

1. INSTALL: изолированный стенд, точные old/new bundles, снимок GUID-каталога
   до/после каждой MSI action, новый install/upgrade/repair control и smoke.
2. MIGRATION-001: копия того же оригинала, штатная конвертация, модель/hash
   данных, disk OLE после native Save, restart; только затем hatch.
3. MIGRATION-002: те же две synthetic таблицы, native convert без debugger,
   обычный Ctrl+S/File Save и exact disk/full restart. Save As — дополнительный
   контроль; обход через редактирование проверять отдельно.
4. FONT: тот же полный EOT плюс обычный текстовый regular EOT с доказанными
   embedding permissions, native font dropdown, применение, save/restart;
   отдельно повтор/повреждённый relation/font.

Во всех четырёх блоках остаются equivalence/domain/boundary/positive/negative
строки первичного research; этот анализ не расширяет заявленное runtime coverage.
GUI lane принадлежит основному агенту, результаты ручной проверки передаёт
пользователь. Никакие сообщения по этому документу автоматически не отправляются.
