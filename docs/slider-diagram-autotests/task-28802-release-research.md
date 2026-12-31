# 28802: недоступная привязка при открытии

Контракт: корневая карточка 28554, сообщение 1038388. Вместо общей ошибки
показывается «Не удалось открыть диаграмму», источник и две кнопки:
«Удалить привязку» / «Отмена». Удаление открывает редактор без проблемной связи;
отмена закрывает без изменения диаграммы. Восстановленный источник снова доступен.
Исходная репродукция 28802 относится к локальному листу Excel. Для Р‑7 сначала
проверяется общая ветвь внешнего файла; локальный источник требует отдельной
проверки и не считается пройденным этим сценарием.

Core dcbd0ebb, desktop 77c4e687, payload→commit UNKNOWN. Health/status green,
watchers active. SocratiCode search нашёл getUnavailableDataLinks; symbol
confirmRemoveUnavailableDataLinks показывает caller index.ts:417. Его flow
разрешил Promise.resolve как чужие chartData.resolve — это ложные кандидаты,
не вызовы продукта. Exact-content: Dialog action → boolean, cancel → closeWindow
и return; remove → linksController.remove для недоступных links → openEditor.
Impact modals.ts: 34 файла depth2, включая редактор, spreadsheet, theme,
R7 link manager, MS layers. Graph: 6 imports / 8 consumers. Blast radius
общего файла шире проверяемой функции; source feed не подменяет oracle.

| Техника | Сценарии и независимый oracle |
| --- | --- |
| Эквивалентность | доступный источник, отсутствующий лист, отсутствующий файл |
| Домен | причина × cancel/remove × сохранение/открытие/восстановление |
| Границы | 0/1 недоступная связь, первая/единственная связь; несколько — остаток |
| Позитивные | понятный диалог, remove открывает редактор, восстановление источника |
| Негативные | cancel не меняет модель/файл; исчезнувший источник не вызывает общую ошибку |

Primary integration/E2E Р‑7; точный SHA исходного PPTX и значения/links отдельно
защищают отмену. Подготовка XLSX через ExcelJS, импорт через существующий
предпросмотр, диалог через пользовательские кнопки. Runtime.exceptionThrown —
diagnostic supporting evidence. Полный PASS требует также локальный путь,
несколько связей и persistence удаления; один положительный диалог недостаточен.

Native Ctrl+S подтвердил persistence удаления для sheet/file. API save сохранял
старый PPTX при уже обновлённом host, поэтому это пока расхождение testability,
а не продуктовый FAIL. Cancel sheet/file PASS. Один повтор sheet/remove упал
при подготовке XLSX до целевого действия и не включается в продуктовый verdict.

Следующая граница: две реальные связи, одна недоступная, одна доступная.
Fixture делит категории A1:C1 и данные A2:C2 на независимые источники с
позициями строк 0/1. После remove остаётся доступная связь и её путь;
после cancel обе модели и SHA неизменны. Подготовка модели через API явно
отделена от алгоритма обнаружения/диалога/сохранения. Локальный Р‑7 sheet
применим: R7ExcelAdapter.canAccessCurrentFile возвращает true в cell editor,
getData отсутствующего Api.GetSheet возвращает undefined. Пока основной
runner выбирает только doctype=presentation: локальный путь ещё TESTABILITY_GAP.

Исследование testability: WindowsTargetDiscovery экспортирован и передаётся
в R7Application как TargetDiscovery. Его наследник в тесте может выбирать
doctype=spreadsheet, оставляя штатные process ownership/port/lock/cleanup.
R7Application impact depth1 — 71 файл, поэтому общий runner не меняется.
R7ExcelAdapter.getData symbol/flow/graph: local GetSheet/GetRange или plugin
callCommand fallback; graph 10 imports/6 consumers. Promise.resolve чужих
waterfall helpers — ошибка AST resolution, не вызовы local sheet алгоритма.
Spreadsheet probe сначала доказывает cell editor, local source values и запись
OLE в XLSX. Он сам по себе не закрывает диалог отсутствующего листа.
