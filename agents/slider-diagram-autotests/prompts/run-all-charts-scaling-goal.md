# Короткий промт непрерывного масштабирования

```yaml
/goal Используй $qa-test-design.

mode: full-r7-charts-source-derived-scaling
execution_mode: continuous-goal-loop
product_scope: SliderDiagram/R7-Presentations/Windows/all-20-user-chart-types
source_scope: slider-charts-core+slider-charts-ms-office
automation_scope: charts-autotests/main
control_plane: slider-charts-control-plane/main
roles: FREE+ENTERPRISE
completion_threshold: 100
coverage_depth: behavior+algorithmic-obligations+state-transitions+family-contracts
applicable_criteria: decision+runtime+persistence+restart+negative+role+visual+migration
implementation_order: catalog+office-runtime+chart-editor+family-adapters+chart-capabilities
chart_sequence: 100percent>groupedBar>waterfall*>mekko*>composite*>butterflyBar>line-area>xy>circular>radar>gantt
conversion_wip: 1
cases_per_wave_max: 3
delegation_backend: SUBAGENTS_ONLY
delivery: AUTO
checkpoint: AUTO_COMMIT_PUSH_EACH_CYCLE
reporting_mode: CHECKPOINT_EACH_CYCLE_TERMINAL_ONLY_FINAL
pause_between_cycles: false
pause_policy: TERMINAL_ONLY

Запусти непрерывную реализацию канонического плана:
C:\work\slider\charts-autotests\docs\qa\chart-test-scaling-plan.md

Используй как обязательный test basis матрицу:
C:\work\slider\charts-autotests\docs\qa\chart-capability-reuse-matrix.md

Продолжай последовательный research-first source-derived loop до
ALL_R7_CHARTS_SOURCE_DERIVED_READY_100 либо одной доказанной primary blocking
condition `internal|external`, после закрытия всей остальной независимой
безопасной работы и подтверждения, что дальнейшее действие невозможно.

Начни с этапов 0–3 плана, не снижая существующее покрытие «Гистограммы с
накоплением», затем выполни полный pilot «100% гистограммы с накоплением» и
продолжай типы в указанной последовательности. Не копируй bar-тесты без
подтверждения одинакового пользовательского oracle. Для каждого типа сначала
исследуй алгоритмы, зависимости и UI runtime, затем создай актуальный catalog,
obligations, transitions, fixtures, family adapter и независимые oracles.

Продуктовые исходники не изменяй. Для дефектов сохраняй автоматизированный
EXPECTED_FAILURE, evidence, баг-репорт и стабильный ручной сценарий. UNKNOWN,
ORACLE_REQUIRED и TESTABILITY_GAP не считай покрытием.

После каждого цикла автоматически выполняй gates, обновление catalogs,
transitions, evidence и PROJECT_STATUS.md, синхронизацию codemap при
необходимости, commit и push всех изменений в соответствующие ветки. Не ожидай
подтверждения между циклами. Промежуточный checkpoint не является паузой, не
завершает активный turn и сразу переходит к следующему gap.

К пользователю обращайся только если решение нельзя принять самостоятельно по
актуальным исходникам, локальному графу Graphify, методологической базе,
runtime evidence и подтверждённым product contracts либо требуется внешнее
действие: установка сборки, новый пакет ключей, доступ или product-owner verdict.
```
