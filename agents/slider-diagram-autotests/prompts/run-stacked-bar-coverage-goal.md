# Короткий промт непрерывного запуска

```yaml
/goal Используй $qa-test-design.

mode: full-stacked-bar-source-derived-coverage
execution_mode: continuous-goal-loop
product_scope: SliderDiagram/R7-Presentations/Windows/stacked-bar
source_scope: slider-charts-core+slider-charts-ms-office
automation_scope: charts-autotests/main
control_plane: slider-charts-control-plane/main
roles: FREE+ENTERPRISE
completion_threshold: 100
coverage_depth: behavior+algorithmic-obligations+state-transitions
applicable_criteria: decision+runtime+persistence+restart+negative+role+visual+migration
conversion_wip: 1
cases_per_wave_max: 3
delegation_backend: SUBAGENTS_ONLY
delivery: AUTO
checkpoint: AUTO_COMMIT_PUSH_EACH_CYCLE
reporting_mode: CHECKPOINT_EACH_CYCLE_TERMINAL_ONLY_FINAL
pause_between_cycles: false
pause_policy: TERMINAL_ONLY

Запусти непрерывное достижение цели по каноническому prompt:
agents/slider-diagram-autotests/prompts/stacked-bar-source-derived-coverage.md

Продолжай последовательный source-derived loop до
STACKED_BAR_SOURCE_DERIVED_READY_100 либо одной доказанной primary blocking
condition `internal|external`, после закрытия всей остальной независимой
безопасной работы и подтверждения, что дальнейшее действие невозможно.

После каждого цикла автоматически выполняй проверки, обновление evidence и
PROJECT_STATUS.md, синхронизацию codemap при необходимости, commit и push всех
изменений в соответствующие ветки. Не ожидай подтверждения между циклами.
Промежуточный checkpoint сообщай как краткое обновление прогресса внутри
активного запуска: он не является паузой, не завершает активный turn и не
возвращает управление пользователю. Сразу после него выбери следующий gap и
начни очередной цикл. Строку
`РАБОТА ПО ЦЕЛИ ПОСТАВЛЕНА НА ПАУЗУ. СЛЕДУЮЩИЙ БЛОК НЕ ЗАПУЩЕН.` выводи только
после достижения terminal condition, доказанного primary blocker, явной
остановки пользователем или режима `single-stage`.

К пользователю обращайся только если решение нельзя принять самостоятельно по
актуальным исходникам, локальному графу Graphify, методологической базе,
runtime evidence и подтверждённым product contracts либо если требуется
внешнее действие: установка сборки, новый пакет ключей, доступ или
product-owner verdict.
```
