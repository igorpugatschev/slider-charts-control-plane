# CF: native попадание по глобальным настройкам — 09.10.2026

Четыре случая финального прогона остановились до проверки CF на ожидании
закрытия глобальных настроек. Это не подтверждение CF001/002/003.

SocratiCode health OK; core после обновления `9d4c1204`, framework `e459667`.
Поиск обнаружил `GlobalStylePanel.svelte`; exact source: `save()` (131)
синхронно вызывает `settingsService.save()` и отправляет `close`; Save button
(736) привязан к этому обработчику. `Button.svelte` передаёт click с
stopPropagation. Ожидание закрытия панели обосновано; установленный payload
не сопоставлен с source commit.

Static audit двух CF specs обнаружил ограничение: nativeTarget проверял hit и
clipping только внутри plugin document, затем складывал offsets iframe.
Родительский viewport, scaling, borders и фактическое попадание в iframe
не проверялись. Частично видимая нижняя кнопка может не получить CDP click.
Это гипотеза ошибки сценария, не доказанный product root cause.

Поправка ограничивается nativeTarget/setFileFill: масштабированные координаты,
clip через plugin/host/top viewport, три actual hit checks, native wheel при
обрезанном центре, уникальная Save внутри глобальной панели. Trusted pointer
events, точки, stored fromTable и состояние панели прикладываются к evidence.
Не менять CF operands/expected, не подменять действия DOM click/API save.
Rotated/skewed transforms остаются TESTABILITY_GAP. Таймауты не увеличивать.

GUI выполняет основной агент последовательно. Static поправка сама по себе
не доказывает успешное нажатие, восстановление настройки или исправление CF.

Повторный прогон обнаружил plugin hit BUTTON, но отсутствие parent hit при
частично видимой Save; центр находился внутри прежнего clip. Добавлена проверка
overflow предков iframe в host/top и кандидатов внутри пересечения rect/clip
(верхние2px, четверть, середина, нижние2px), каждый с тремя actual hit checks.
Diagnostics включают frame/outer rects, ancestor clipping и top/host hits.
Если настройка уже сохранена в требуемом значении и панель закрыта, подготовка
идемпотентна: повторное открытие и Save не требуются. Реальные изменения и
восстановление выполняются native; исходные CF expected не меняются.

CF lessThan повтор остановился до ввода5: model осталось4.999, visible editor
не появился. Это CF003 NOT_RETESTED, а не подтверждённый reset FAIL.
Static `editNative` использовал сложение frame offsets без scale/hit checks,
сразу отправлял clickCount2 без проверки selection. Ограниченная поправка:
active visible cell viewport, public cumulative dimensions, actual plugin hit,
qaWindowPoint host/top checks, native single click и точная row/column selection
до doubleclick. Warning OK и rich-editor focus также используют scaled actual
hit. Expected значения/цвета и существующие ожидания редактора не меняются.
Поправка сценария требует отдельного GUI ретеста; причина прежнего отказа
не объявляется доказанной только из static audit.

Итог последовательного ретеста основным агентом: ввод5 подтверждён моделью,
но table/chart остаются красными вместо базовой зелёной; настройка восстановлена
(`settingRestored=true`). CF003 теперь повторно подтверждён. Прежний отказ
редактирования не использовался как дефект продукта. Неиспользуемый старый
helper `click` удалён после замены warning OK на nativeElement; дополнительный
GUI прогон для удаления dead code не требуется.
