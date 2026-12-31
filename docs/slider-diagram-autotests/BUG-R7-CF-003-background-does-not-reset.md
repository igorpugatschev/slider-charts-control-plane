# CF-003: фон не сбрасывается после ложного условия

08.10.2026. Основная28554, функционал28904. Runtime/version — как в
[CF-002](BUG-R7-CF-002-negative-rules-missing.md).

1. Импортировать собственный XLSX с B2 direct green00B050 и cellIs lessThan5,
   dxf redFF0000, priority1, sqrefB2.
2. B2=4.999: actual table/chart RED, исходные XML и numeric model корректны.
3. Native doubleclick/Ctrl+A/input/Enter изменить B2 на5; native pointerdown
   chart закрывает панель и завершает deferred update, затем открыть её снова.
4. Expected:5<5 ложно, исходный GREEN восстановлен. Actual: model5,
   tableRED[255,0,0,255], chartRED[255,0,0,232]. Соседи7/8 остаются GREEN.

Receipt conditional-rule-transitions-lessThan-1791449521103.json,
phase native-value-5-1. Ожидание основано на literal XML, строгом сравнении
и прямом требовании28904, не вызове product evaluator. RGB±3, chartalpha>0;
прозрачность по теме не тестируется. Table opaque alpha255±3.

Source current applyImportedConditionFormatsToData сначала восстанавливает
originalbg и удаляет conditional marker, затем повторно оценивает rules.
Это source supporting fix; установленная причина UNKNOWN. Точный путь,
узлы/рёбра/impact и ограничения — [research28904](task-28904-r7-research.md).
После первого подтверждённого false-reset остальные transition cases NOT_RUN.
