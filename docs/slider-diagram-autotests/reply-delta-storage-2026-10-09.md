# Пересмотр storage FAIL после ответов разработчиков — 09.10.2026

Основание: PROJECT_STATUS, сообщение 1041838 в локальном разборе ответов,
второй storage-аудит, текущие исходники и существующие квитанции. Нового
GUI-прогона, установки, изменения продукта или публикации в Bitrix не было.

## Классификация

| Наблюдение | Пересмотр | Что остаётся FAIL |
| --- | --- | --- |
| FONT-001 / 28812 | `REQUIREMENT_GAP`, возможное `HOST_CAPABILITY_LIMIT`, а не доказанная поломка реализованного Р‑7 import | Пользователь требует внедрённые шрифты в Р‑7; список редактора не содержит семейство. Это незавершённая обязательная возможность, не принятое исключение |
| MIGRATION-002 / 28686 | `DURABILITY_FAILURE_OWNER_UNKNOWN`; ответ про Р‑7 — гипотеза владельца | После штатной конвертации сохранение недоступно, на диске остаётся источник. Нельзя называть подтверждённым багом размеров либо самого Р‑7 |
| MIGRATION-001 / 28580 | `LEGACY_FORMAT_REQUIREMENT_GAP`; отсутствующий путь поддержки Mac tags | Обязательная конвертация конкретного оригинала не выполнена. Это не ошибка штриховки, её проверка ещё не достигнута |
| INSTALL-001 / 28528 | `CONFIRMED_OBSERVATION_CAUSE_UNRESOLVED`, без нового изменения по ответам | После успешного обновления плагин отсутствовал. Не доказано удаление конкретной uninstall-функцией; нового воспроизведения нет |

Отсутствие реализации может быть релизным FAIL по обязательному контракту,
но его следует отличать от регрессии реализованного алгоритма. Ответы
разработчика не разрешают исключить пользовательские требования Р‑7/Mac.

## Проверенный source-path и ограничения

Source basis прежний: core dc11d699ad34cb9ea553e546594891e882e8f7a3,
desktop b3ad513d45a6eca8676d56affa06e5a3b46ea56a. Связь установленного
payload с ними UNKNOWN. Попытка Git rev-parse в sandbox получила Permission
denied; эти commits взяты из сохранённого basis, не объявлены новой Git-проверкой.

SocratiCode health OK; core GREEN3462 chunks/1146 files/4215 edges,
desktop GREEN2434/194/267, watchers active. Context search (4 результата)
и linked search (5 результатов) сверены с актуальными документами: старый
snippet про неверный focus не заменяет более поздний native save receipt.
Symbols найдены для getAllFonts/getAllFonts_internal и updateAllCharts.

Font graph: registry/IFontService/r7 utils → R7FontService; consumers main,
table и services/index. Flow getAllFonts_internal показывает только метод:
pluginMethod_GetFontList — DYNAMIC_RUNTIME, не дополнительное AST-ребро.
Impact сообщает 0 callers вопреки явным imports; это ограничение анализа,
не отсутствие влияния. Exact source r7FontService.ts:46–55 берёт только
host font list, фильтрует три имени, добавляет Nunito, сортирует/dedup/cache.
Извлечения PPTX EOT/FontFace в этом Р‑7 пути нет. MS bootstrap отдельно
получает embeddedFonts, вызывает loadEmbeddedFonts, сообщает families назад;
успешность MS пути не доказывает наличие соответствующей Р‑7 возможности.

Migration graph: 7 imports; flow updateAllCharts → getAllMSOfficeCharts →
getDrawingJson/findDrawingJson/geometry → justGetImage → createOleObject →
delete source → recalculateDocument. Generic filter ошибочно разрешён к
chartDataUtils.filter; такое ребро исключено. Impact 0 объясняется plugin
entrypoint/runtime bridge. Dirty/Save/serializer остаются DYNAMIC_RUNTIME.
Exact plugin.ts:99 требует name prefix SLIDERAIWATERFALLCHART и непустой
title. Оригинальный Mac хранит модель в tags, поэтому отсутствие поддержки
этого формата объясняет skip. Это не делает обязательный формат невалидным.

Для таблицы exact plugin.ts:222–287 создаёт OLE через продуктовый SDK путь,
удаляет источник и recalculates. Исторический synthetic fixture заранее
записан в OOXML, а не создан QA SDK в открытом host. Само использование SDK
продуктом не является ошибочным тестовым сценарием. Native Save disabled,
history changed и отсутствие результата на диске сохраняют наблюдение;
неизвестны точная причина, владелец и эквивалентность реальному MS-original.

## Как переписать сценарии

**FONT:** отдельно проверять (1) валидный PPTX/EOT и отсутствие семейства в
системе, (2) появление семейства в списке редактора, (3) фактическое применение
и растеризацию именно внедрённого семейства редактором, (4) отображение
готового объекта host, (5) save/restart. FontFace.load в контрольном тесте
валидирует байты, но не доказывает загрузку шрифта редактором. Отсутствие
семейства — requirement gap, дальнейшие шаги NOT_RUN. Нужен обычный текстовый
regular font как контроль FontAwesome; Windows install запрещено считать
доказательством чтения embedded. Наблюдение разработчика Р‑7 2026.1 нельзя
выдавать за наш runtime Р‑7 2025.4.1.1604.

**MIGRATION-002:** expected — сохранение преобразованной таблицы после штатной
конвертации, не изменение размеров. Перед конвертацией фиксировать source
metadata/hash, чистую открытую презентацию; дождаться закрытия модалки;
проверить объект, host dirty/save и настоящую enabled Save, затем диск/restart.
Повторить synthetic и настоящий MS-original, когда доступен; пользователем
synthetic разрешён, однако не заменяет последний. Native произвольное
редактирование перед Save/Save As — отдельные обходные контроли, не условие,
которое скрывает первоначальный no-save. Не назначать владельца host без
независимого host-control или exact причины.

**MIGRATION-001:** input — именно исходный Mac PPTX с tags, native convert;
expected — редактируемый сохранённый Р‑7 объект. Только после этого отдельно
проверять штриховку. Обычный текущий Р‑7 график/Windows title fixture не
заменяет обязательный legacy input.

**INSTALL:** изолированный upgrade-стенд, точные old/new bundles и снимки
каталога между MSI действиями; new-install/upgrade/repair controls. Рабочую
восстановленную машину не использовать для разрушительного повторения.
Не объявлять hypothesis old-uninstall причиной по одному ordering логу.

Новые тесты не реализованы. Это пересмотр статуса evidence и expected;
пять техник первичного исследования не считаются повторно выполненными.
Реестр/числа и карты меняет основной агент после согласования всех блоков.
