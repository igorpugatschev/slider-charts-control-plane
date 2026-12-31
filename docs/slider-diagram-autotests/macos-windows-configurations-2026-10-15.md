# Windows-конфигурации для независимого Mac-прогона — 15.10.2026

## Почему default collection недостаточно

Основание: `charts-autotests@993d2e4689cb06f096a7a6edfeae0f455b3dde80`, `package.json`, Windows runners и сценарные каталоги. Реестр [131 spec / 336 default expanded cases](macos-windows-parity-2026-10-15.md) фиксирует первичную collection, **но не полный объём подготовленного Windows покрытия**. Одинаковый spec меняет исследуемый тип, роль, состояние, fixture и save method через конфигурацию.

В `package.json` обнаружены **93 Windows npm entries** `test:r7*` (Mac entries исключены): **91 TSX entry → 79 уникальных TS runners**, **1 composite npm entry** и **1 direct Playwright entry**. Это команды, а не 93 независимых кейса: имеются aliases, subsets, preparation/update режимы и последовательности нескольких specs. Их количество нельзя прибавлять к336.

Все строки ниже имеют **NOT_RUN**: этот документ не доказывает исполнение Mac-конфигурации и не переносит Windows результат. Даже успешная отдельная Mac-проверка не закрывает автоматически wrapper: нужен явный spec+env+role+phase+fixture mapping и собственный Mac oracle. Общее расширенное количество исполнимых конфигураций **не установлено**; configuration-specific collection и дедупликация ещё требуются. Произвольный Cartesian product env-параметров не является утверждённым test design.

## Подтверждённые дополнительные оси

- `run-r7-regression.ts`: FREE/ENTERPRISE. `bar-regression-smoke.spec.ts` — один Playwright case, внутри `BarRegressionRunner(new R7BarRegressionExecutor(...)).run({role,scenarios})` выполняет33 `BAR_SCENARIOS`, каждый объявлен для обеих ролей. Один default FREE прогон не подтверждает ENTERPRISE. Вложенные manifests учитываются отдельно от Playwright cases.
- GroupedBar adapters: axes/grid/scale-range/layout/break, fills/style/collision/external legend, labels/annotations, XLSX formulas/formats/local/opened/path/break повторно используют bar/percent specs с `groupedBar`. Default collection выбирает исходные defaultтипы и не подтверждает эти варианты.
- Percent adapters: formulas, XLSX formulas/colors/formats, close-without-save, opened workbook, license invalid/expiry используют `100percent` там, где исходный spec по умолчанию выбирает bar.
- Лицензионные sessions: activation → functional/visual → deactivation/cleanup, role ENTERPRISE и expiry arm/verify отдельно для bar/100percent. Порядок и cleanup являются частью проверки; alphabetic collection не воспроизводит session workflow. Секретные ключи не печатать; arm gates не отменять.
- Rounding: legacy/current, bar/100percent, types/matrix/scenario/save. Compatibility fixture требует точной версии и provenance; legacy Windows artifacts не становятся Mac oracle.
- Visual `--update`, `--missing`, `--visual-candidates` — подготовка/обновление baseline. Это не самостоятельное подтверждение корректности продукта; Mac baseline требует собственного review.
- Прямые spec-параметры расширяют область сверх wrappers: copy-style types/counts/visibility, formulas total-row, native arrows types/blanks/modes/starts/values/move, link count/save, keyboard save/focus, partial text selection и original fixture paths. В Windows specs найдено93 различных прямых `process.env.*` имён; среди них пути, подписи и gates, поэтому это не93 независимые оси.

В `src/scenarios/grouped-bar/grouped-bar-reuse-catalog.ts` и `src/scenarios/percent/percent-reuse-catalog.ts` находится по **95 reuse assessments**. Это оценки применимости/требований, **не95 исполнимых cases**. Их нельзя прибавлять к336 или считать выполненными по одному smoke. Самостоятельная Mac-серия20типов также не заменяет configuration coverage.

## Все Windows npm entries

Команды приведены как source evidence Windows. Их нельзя автоматически запускать на Mac: wrappers всё ещё выбирают Windows runtime/tools, пути и baseline policies. Колонка зависимости — консервативный ориентир по entry/runner, не окончательная applicability конкретного кейса.

| npm entry | Команда | Mac status | Configuration dependency |
|---|---|---|---|
| `test:r7:free` | `tsx scripts/run-r7-regression.ts FREE` | NOT_RUN | Windows runner `scripts/run-r7-regression.ts`; `SLIDER_R7_ROLE` |
| `test:r7:enterprise` | `tsx scripts/run-r7-enterprise-session.ts` | NOT_RUN | Windows runner `scripts/run-r7-enterprise-session.ts`; `SLIDER_R7_ROLE` |
| `test:r7:percent:enterprise` | `tsx scripts/run-r7-percent-enterprise-session.ts` | NOT_RUN | Windows runner `scripts/run-r7-percent-enterprise-session.ts`; `SLIDER_R7_ROLE` |
| `test:r7:percent:invalid-key` | `tsx scripts/run-r7-percent-invalid-key.ts` | NOT_RUN | Windows runner `scripts/run-r7-percent-invalid-key.ts`; `SLIDER_R7_CHART_TYPE` |
| `test:r7:enterprise:candidates` | `tsx scripts/run-r7-enterprise-session.ts --visual-candidates` | NOT_RUN | Windows runner `scripts/run-r7-enterprise-session.ts`; `SLIDER_R7_ROLE`; baseline preparation/review |
| `test:r7:enterprise:active` | `tsx scripts/run-r7-regression.ts ENTERPRISE` | NOT_RUN | Windows runner `scripts/run-r7-regression.ts`; `SLIDER_R7_ROLE` |
| `test:r7:license-transitions` | `tsx scripts/run-r7-enterprise-session.ts` | NOT_RUN | Windows runner `scripts/run-r7-enterprise-session.ts`; `SLIDER_R7_ROLE` |
| `test:r7:license-transitions:isolated` | `tsx scripts/run-r7-license-transitions.ts` | NOT_RUN | Windows runner `scripts/run-r7-license-transitions.ts` |
| `test:r7:license-role-probe` | `tsx scripts/run-r7-license-role-probe.ts` | NOT_RUN | Windows runner `scripts/run-r7-license-role-probe.ts` |
| `test:r7:license-deactivation` | `tsx scripts/run-r7-license-deactivation.ts` | NOT_RUN | Windows runner `scripts/run-r7-license-deactivation.ts` |
| `test:r7:license-invalid-key` | `tsx scripts/run-r7-license-invalid-key.ts` | NOT_RUN | Windows runner `scripts/run-r7-license-invalid-key.ts` |
| `test:r7:license-expiry:arm` | `tsx scripts/run-r7-license-expiry-session.ts arm` | NOT_RUN | Windows runner `scripts/run-r7-license-expiry-session.ts`; `SLIDER_R7_ALLOW_EXPIRY_ARM`; `SLIDER_R7_LICENSE_EXPIRY_PHASE`; `SLIDER_R7_ROLE` |
| `test:r7:license-expiry:verify` | `tsx scripts/run-r7-license-expiry-session.ts verify` | NOT_RUN | Windows runner `scripts/run-r7-license-expiry-session.ts`; `SLIDER_R7_ALLOW_EXPIRY_ARM`; `SLIDER_R7_LICENSE_EXPIRY_PHASE`; `SLIDER_R7_ROLE` |
| `test:r7:percent:license-expiry:arm` | `tsx scripts/run-r7-percent-license-expiry-session.ts arm` | NOT_RUN | Windows runner `scripts/run-r7-percent-license-expiry-session.ts`; `SLIDER_R7_ALLOW_EXPIRY_ARM`; `SLIDER_R7_CHART_TYPE`; `SLIDER_R7_LICENSE_EXPIRY_PHASE`; `SLIDER_R7_ROLE` |
| `test:r7:percent:license-expiry:verify` | `tsx scripts/run-r7-percent-license-expiry-session.ts verify` | NOT_RUN | Windows runner `scripts/run-r7-percent-license-expiry-session.ts`; `SLIDER_R7_ALLOW_EXPIRY_ARM`; `SLIDER_R7_CHART_TYPE`; `SLIDER_R7_LICENSE_EXPIRY_PHASE`; `SLIDER_R7_ROLE` |
| `test:r7:license-expiry:active:arm` | `tsx scripts/run-r7-license-expiry.ts arm` | NOT_RUN | Windows runner `scripts/run-r7-license-expiry.ts`; `SLIDER_R7_ALLOW_EXPIRY_ARM`; `SLIDER_R7_LICENSE_EXPIRY_PHASE` |
| `test:r7:license-expiry:active:verify` | `tsx scripts/run-r7-license-expiry.ts verify` | NOT_RUN | Windows runner `scripts/run-r7-license-expiry.ts`; `SLIDER_R7_ALLOW_EXPIRY_ARM`; `SLIDER_R7_LICENSE_EXPIRY_PHASE` |
| `test:r7:visual` | `tsx scripts/run-r7-visual-regression.ts` | NOT_RUN | Windows runner `scripts/run-r7-visual-regression.ts`; `SLIDER_R7_ROLE` |
| `test:r7:visual:enterprise:candidates` | `tsx scripts/run-r7-visual-regression.ts --role ENTERPRISE --core --missing` | NOT_RUN | Windows runner `scripts/run-r7-visual-regression.ts`; `SLIDER_R7_ROLE`; baseline preparation/review |
| `test:r7:visual:add-missing` | `tsx scripts/run-r7-visual-regression.ts --missing` | NOT_RUN | Windows runner `scripts/run-r7-visual-regression.ts`; `SLIDER_R7_ROLE`; baseline preparation/review |
| `test:r7:visual:update` | `tsx scripts/run-r7-visual-regression.ts --update` | NOT_RUN | Windows runner `scripts/run-r7-visual-regression.ts`; `SLIDER_R7_ROLE`; baseline preparation/review |
| `test:r7` | `npm run test:r7:free && npm run test:r7:enterprise` | NOT_RUN | Composite: FREE → ENTERPRISE; повторные underlying specs |
| `test:r7:transitions` | `tsx scripts/run-r7-transitions.ts` | NOT_RUN | Windows runner `scripts/run-r7-transitions.ts` |
| `test:r7:crash-recovery` | `tsx scripts/run-r7-crash-recovery.ts` | NOT_RUN | Windows runner `scripts/run-r7-crash-recovery.ts` |
| `test:r7:rounding:legacy` | `tsx scripts/run-r7-rounding.ts legacy` | NOT_RUN | Windows runner `scripts/run-r7-rounding.ts`; `SLIDER_ROUNDING_LEGACY_CHART_TYPE`; `SLIDER_ROUNDING_PHASE` |
| `test:r7:percent:rounding:legacy` | `tsx scripts/run-r7-rounding.ts legacy 100percent` | NOT_RUN | Windows runner `scripts/run-r7-rounding.ts`; `SLIDER_ROUNDING_LEGACY_CHART_TYPE`; `SLIDER_ROUNDING_PHASE` |
| `test:r7:percent:rounding:current` | `tsx scripts/run-r7-rounding.ts current 100percent` | NOT_RUN | Windows runner `scripts/run-r7-rounding.ts`; `SLIDER_ROUNDING_LEGACY_CHART_TYPE`; `SLIDER_ROUNDING_PHASE` |
| `test:r7:rounding` | `tsx scripts/run-r7-rounding.ts current` | NOT_RUN | Windows runner `scripts/run-r7-rounding.ts`; `SLIDER_ROUNDING_LEGACY_CHART_TYPE`; `SLIDER_ROUNDING_PHASE` |
| `test:r7:rounding-selection` | `tsx scripts/run-r7-rounding-selection.ts` | NOT_RUN | Windows runner `scripts/run-r7-rounding-selection.ts` |
| `test:r7:formulas` | `tsx scripts/run-r7-formulas.ts` | NOT_RUN | Windows runner `scripts/run-r7-formulas.ts` |
| `test:r7:formula-language-matrix` | `tsx scripts/run-r7-formula-language-matrix.ts` | NOT_RUN | Windows runner `scripts/run-r7-formula-language-matrix.ts` |
| `test:r7:percent:formulas` | `tsx scripts/run-r7-percent-formulas.ts` | NOT_RUN | Windows runner `scripts/run-r7-percent-formulas.ts`; `SLIDER_FORMULA_CHART_TYPE` |
| `test:r7:xlsx-formulas` | `tsx scripts/run-r7-xlsx-formulas.ts` | NOT_RUN | Windows runner `scripts/run-r7-xlsx-formulas.ts` |
| `test:r7:percent:xlsx-formulas` | `tsx scripts/run-r7-percent-xlsx-formulas.ts` | NOT_RUN | Windows runner `scripts/run-r7-percent-xlsx-formulas.ts`; `SLIDER_XLSX_FORMULA_CHART_TYPE` |
| `test:r7:xlsx-formats` | `tsx scripts/run-r7-xlsx-formats.ts` | NOT_RUN | Windows runner `scripts/run-r7-xlsx-formats.ts` |
| `test:r7:xlsx-number-matrix` | `tsx scripts/run-r7-xlsx-number-matrix.ts` | NOT_RUN | Windows runner `scripts/run-r7-xlsx-number-matrix.ts`; `SLIDER_R7_FORMAT_MATRIX_CASES` |
| `test:r7:xlsx-number-boundaries` | `tsx scripts/run-r7-xlsx-number-boundaries.ts` | NOT_RUN | Windows runner `scripts/run-r7-xlsx-number-boundaries.ts` |
| `test:r7:xlsx-conditional` | `tsx scripts/run-r7-xlsx-conditional.ts` | NOT_RUN | Windows runner `scripts/run-r7-xlsx-conditional.ts` |
| `test:r7:xlsx-color-hash` | `tsx scripts/run-r7-xlsx-color-hash.ts` | NOT_RUN | Windows runner `scripts/run-r7-xlsx-color-hash.ts` |
| `test:r7:percent:xlsx-color-hash` | `tsx scripts/run-r7-percent-xlsx-color-hash.ts` | NOT_RUN | Windows runner `scripts/run-r7-percent-xlsx-color-hash.ts`; `SLIDER_XLSX_COLOR_CHART_TYPE` |
| `test:r7:percent:close-without-save` | `tsx scripts/run-r7-percent-close-without-save.ts` | NOT_RUN | Windows runner `scripts/run-r7-percent-close-without-save.ts`; `SLIDER_CLOSE_CHART_TYPE` |
| `test:r7:percent:data-undo-redo` | `tsx scripts/run-r7-percent-data-undo-redo.ts` | NOT_RUN | Windows runner `scripts/run-r7-percent-data-undo-redo.ts` |
| `test:r7:percent:crash-recovery` | `tsx scripts/run-r7-percent-crash-recovery.ts` | NOT_RUN | Windows runner `scripts/run-r7-percent-crash-recovery.ts` |
| `test:r7:percent:free-watermark` | `tsx scripts/run-r7-percent-free-watermark.ts` | NOT_RUN | Windows runner `scripts/run-r7-percent-free-watermark.ts` |
| `test:r7:percent:visual` | `tsx scripts/run-r7-percent-visual.ts` | NOT_RUN | Windows runner `scripts/run-r7-percent-visual.ts` |
| `test:r7:xlsx-opened-workbook` | `tsx scripts/run-r7-opened-workbook.ts` | NOT_RUN | Windows runner `scripts/run-r7-opened-workbook.ts` |
| `test:r7:ms-excel-opened-workbook` | `tsx scripts/run-r7-opened-microsoft-excel-workbook.ts` | NOT_RUN | Windows runner `scripts/run-r7-opened-microsoft-excel-workbook.ts` |
| `test:r7:ms-excel-copy-paste` | `tsx scripts/run-r7-microsoft-excel-copy-paste.ts` | NOT_RUN | Windows runner `scripts/run-r7-microsoft-excel-copy-paste.ts` |
| `test:r7:fill-persistence` | `tsx scripts/run-r7-fill-persistence.ts` | NOT_RUN | Windows runner `scripts/run-r7-fill-persistence.ts` |
| `test:r7:stack-rules` | `tsx scripts/run-r7-stack-rules.ts` | NOT_RUN | Windows runner `scripts/run-r7-stack-rules.ts` |
| `test:r7:families:smoke` | `playwright test --project=r7-desktop tests/r7-desktop/chart-family-runtime-smoke.spec.ts` | NOT_RUN | Windows project r7-desktop; family/type selection |
| `test:r7:percent:core` | `tsx scripts/run-r7-percent-core.ts` | NOT_RUN | Windows runner `scripts/run-r7-percent-core.ts` |
| `test:r7:grouped-bar:core` | `tsx scripts/run-r7-grouped-bar-core.ts` | NOT_RUN | Windows runner `scripts/run-r7-grouped-bar-core.ts` |
| `test:r7:grouped-bar:sorting-annotations` | `tsx scripts/run-r7-grouped-bar-sorting-annotations.ts` | NOT_RUN | Windows runner `scripts/run-r7-grouped-bar-sorting-annotations.ts` |
| `test:r7:grouped-bar:labels-legend-table` | `tsx scripts/run-r7-grouped-bar-labels-legend-table.ts` | NOT_RUN | Windows runner `scripts/run-r7-grouped-bar-labels-legend-table.ts` |
| `test:r7:grouped-bar:axes` | `tsx scripts/run-r7-grouped-bar-axes.ts` | NOT_RUN | Windows runner `scripts/run-r7-grouped-bar-axes.ts`; `SLIDER_AXES_CHART_TYPE`; `SLIDER_AXIS_LAYOUT_CHART_NAME`; `SLIDER_AXIS_LAYOUT_CHART_TYPE`; `SLIDER_SCALE_BREAK_CHART_NAME`; `SLIDER_SCALE_BREAK_CHART_TYPE` |
| `test:r7:grouped-bar:creation` | `tsx scripts/run-r7-grouped-bar-creation.ts` | NOT_RUN | Windows runner `scripts/run-r7-grouped-bar-creation.ts` |
| `test:r7:grouped-bar:data-structure` | `tsx scripts/run-r7-grouped-bar-data-structure.ts` | NOT_RUN | Windows runner `scripts/run-r7-grouped-bar-data-structure.ts` |
| `test:r7:grouped-bar:data-transitions` | `tsx scripts/run-r7-grouped-bar-data-transitions.ts` | NOT_RUN | Windows runner `scripts/run-r7-grouped-bar-data-transitions.ts` |
| `test:r7:grouped-bar:fill` | `tsx scripts/run-r7-grouped-bar-fill.ts` | NOT_RUN | Windows runner `scripts/run-r7-grouped-bar-fill.ts`; `SLIDER_FILL_CHART_NAME`; `SLIDER_FILL_CHART_TYPE` |
| `test:r7:grouped-bar:column-style` | `tsx scripts/run-r7-grouped-bar-column-style.ts` | NOT_RUN | Windows runner `scripts/run-r7-grouped-bar-column-style.ts`; `SLIDER_STYLE_CHART_NAME`; `SLIDER_STYLE_CHART_TYPE` |
| `test:r7:grouped-bar:xlsx-conditional` | `tsx scripts/run-r7-grouped-bar-xlsx-conditional.ts` | NOT_RUN | Windows runner `scripts/run-r7-grouped-bar-xlsx-conditional.ts`; `SLIDER_CONDITIONAL_CHART_NAME`; `SLIDER_CONDITIONAL_CHART_TYPE` |
| `test:r7:grouped-bar:label-style-layout` | `tsx scripts/run-r7-grouped-bar-label-style-layout.ts` | NOT_RUN | Windows runner `scripts/run-r7-grouped-bar-label-style-layout.ts`; `SLIDER_LABEL_LAYOUT_CHART_NAME`; `SLIDER_LABEL_LAYOUT_CHART_TYPE` |
| `test:r7:grouped-bar:labels-external-legend` | `tsx scripts/run-r7-grouped-bar-labels-external-legend.ts` | NOT_RUN | Windows runner `scripts/run-r7-grouped-bar-labels-external-legend.ts`; `SLIDER_COLLISION_CHART_NAME`; `SLIDER_COLLISION_CHART_TYPE`; `SLIDER_EXTERNAL_LEGEND_CHART_NAME`; `SLIDER_EXTERNAL_LEGEND_CHART_TYPE` |
| `test:r7:grouped-bar:annotation-transitions` | `tsx scripts/run-r7-grouped-bar-annotation-transitions.ts` | NOT_RUN | Windows runner `scripts/run-r7-grouped-bar-annotation-transitions.ts`; `SLIDER_ANNOTATION_CHART_NAME`; `SLIDER_ANNOTATION_CHART_TYPE` |
| `test:r7:grouped-bar:xlsx-inputs-update` | `tsx scripts/run-r7-grouped-bar-xlsx-inputs-update.ts` | NOT_RUN | Windows runner `scripts/run-r7-grouped-bar-xlsx-inputs-update.ts`; `SLIDER_LOCAL_LINK_CHART_NAME`; `SLIDER_LOCAL_LINK_CHART_TYPE`; `SLIDER_OPENED_WORKBOOK_CHART_NAME`; `SLIDER_OPENED_WORKBOOK_CHART_TYPE`; `SLIDER_XLSX_CHART_NAME`; `SLIDER_XLSX_CHART_TYPE` |
| `test:r7:grouped-bar:xlsx-path-recovery` | `tsx scripts/run-r7-grouped-bar-xlsx-path-recovery.ts` | NOT_RUN | Windows runner `scripts/run-r7-grouped-bar-xlsx-path-recovery.ts`; `SLIDER_LINK_BREAK_CHART_NAME`; `SLIDER_LINK_BREAK_CHART_TYPE`; `SLIDER_LINK_PATH_CHART_NAME`; `SLIDER_LINK_PATH_CHART_TYPE` |
| `test:r7:grouped-bar:xlsx-formats-formulas` | `tsx scripts/run-r7-grouped-bar-xlsx-formats-formulas.ts` | NOT_RUN | Windows runner `scripts/run-r7-grouped-bar-xlsx-formats-formulas.ts`; `SLIDER_XLSX_CHART_NAME`; `SLIDER_XLSX_CHART_TYPE`; `SLIDER_XLSX_FORMULA_CHART_NAME`; `SLIDER_XLSX_FORMULA_CHART_TYPE` |
| `test:r7:grouped-bar:manual-formulas` | `tsx scripts/run-r7-grouped-bar-manual-formulas.ts` | NOT_RUN | Windows runner `scripts/run-r7-grouped-bar-manual-formulas.ts`; `SLIDER_FORMULA_CHART_NAME`; `SLIDER_FORMULA_CHART_TYPE` |
| `test:r7:percent:labels` | `tsx scripts/run-r7-percent-label-format.ts` | NOT_RUN | Windows runner `scripts/run-r7-percent-label-format.ts` |
| `test:r7:percent:label-layout` | `tsx scripts/run-r7-percent-label-layout.ts` | NOT_RUN | Windows runner `scripts/run-r7-percent-label-layout.ts` |
| `test:r7:percent:axes-visibility` | `tsx scripts/run-r7-percent-axis-visibility.ts` | NOT_RUN | Windows runner `scripts/run-r7-percent-axis-visibility.ts` |
| `test:r7:percent:scale-range` | `tsx scripts/run-r7-percent-scale-range.ts` | NOT_RUN | Windows runner `scripts/run-r7-percent-scale-range.ts` |
| `test:r7:percent:grid` | `tsx scripts/run-r7-percent-grid.ts` | NOT_RUN | Windows runner `scripts/run-r7-percent-grid.ts` |
| `test:r7:percent:legend` | `tsx scripts/run-r7-percent-legend.ts` | NOT_RUN | Windows runner `scripts/run-r7-percent-legend.ts` |
| `test:r7:percent:legend-item` | `tsx scripts/run-r7-percent-legend-item.ts` | NOT_RUN | Windows runner `scripts/run-r7-percent-legend-item.ts` |
| `test:r7:percent:external-legend` | `tsx scripts/run-r7-percent-external-legend.ts` | NOT_RUN | Windows runner `scripts/run-r7-percent-external-legend.ts` |
| `test:r7:percent:data-table` | `tsx scripts/run-r7-percent-data-table.ts` | NOT_RUN | Windows runner `scripts/run-r7-percent-data-table.ts` |
| `test:r7:percent:annotation-lines` | `tsx scripts/run-r7-percent-annotation-lines.ts` | NOT_RUN | Windows runner `scripts/run-r7-percent-annotation-lines.ts` |
| `test:r7:percent:gap-connector` | `tsx scripts/run-r7-percent-gap-connector.ts` | NOT_RUN | Windows runner `scripts/run-r7-percent-gap-connector.ts` |
| `test:r7:percent:annotation-edit` | `tsx scripts/run-r7-percent-annotation-edit.ts` | NOT_RUN | Windows runner `scripts/run-r7-percent-annotation-edit.ts` |
| `test:r7:percent:annotation-delete` | `tsx scripts/run-r7-percent-annotation-delete.ts` | NOT_RUN | Windows runner `scripts/run-r7-percent-annotation-delete.ts` |
| `test:r7:percent:xlsx-local-link` | `tsx scripts/run-r7-percent-xlsx-local-link.ts` | NOT_RUN | Windows runner `scripts/run-r7-percent-xlsx-local-link.ts` |
| `test:r7:percent:opened-workbook` | `tsx scripts/run-r7-percent-opened-workbook.ts` | NOT_RUN | Windows runner `scripts/run-r7-percent-opened-workbook.ts`; `SLIDER_OPENED_WORKBOOK_CHART_TYPE` |
| `test:r7:percent:xlsx-lifecycle` | `tsx scripts/run-r7-percent-xlsx-lifecycle.ts` | NOT_RUN | Windows runner `scripts/run-r7-percent-xlsx-lifecycle.ts`; `SLIDER_XLSX_CHART_TYPE` |
| `test:r7:percent:xlsx-path-change` | `tsx scripts/run-r7-percent-xlsx-path-change.ts` | NOT_RUN | Windows runner `scripts/run-r7-percent-xlsx-path-change.ts` |
| `test:r7:percent:xlsx-break-restore` | `tsx scripts/run-r7-percent-xlsx-break-restore.ts` | NOT_RUN | Windows runner `scripts/run-r7-percent-xlsx-break-restore.ts` |
| `test:r7:percent:xlsx-format-matrix` | `tsx scripts/run-r7-percent-xlsx-format-matrix.ts` | NOT_RUN | Windows runner `scripts/run-r7-percent-xlsx-format-matrix.ts`; `SLIDER_XLSX_CHART_TYPE` |
| `test:r7:label-collision` | `tsx scripts/run-r7-label-collision.ts` | NOT_RUN | Windows runner `scripts/run-r7-label-collision.ts` |
| `test:r7:scale-break-decision` | `tsx scripts/run-r7-scale-break-decision.ts` | NOT_RUN | Windows runner `scripts/run-r7-scale-break-decision.ts`; `SLIDER_SCALE_BREAK_CHART_NAME`; `SLIDER_SCALE_BREAK_CHART_TYPE` |
| `test:r7:axis-label-layout` | `tsx scripts/run-r7-axis-label-layout.ts` | NOT_RUN | Windows runner `scripts/run-r7-axis-label-layout.ts` |
| `test:r7:fill-pixel-oracle` | `tsx scripts/run-r7-fill-pixel-oracle.ts` | NOT_RUN | Windows runner `scripts/run-r7-fill-pixel-oracle.ts` |
| `test:r7:column-style-reuse` | `tsx scripts/run-r7-column-style-reuse.ts` | NOT_RUN | Windows runner `scripts/run-r7-column-style-reuse.ts` |

## Все43 env-имени в79 TS runners

Это43 различных имени, найденных в непосредственном тексте runner-ов из npm entries. Имена включают chart display names, paths/gates и runner enablement; они не являются43 независимыми конфигурационными осями. Транзитивные helpers и spec-only env дополняют область отдельно.

| Env name | Runners, где имя встречается |
|---|---|
| `SLIDER_ANNOTATION_CHART_NAME` | `scripts/run-r7-grouped-bar-annotation-transitions.ts` |
| `SLIDER_ANNOTATION_CHART_TYPE` | `scripts/run-r7-grouped-bar-annotation-transitions.ts` |
| `SLIDER_AXES_CHART_TYPE` | `scripts/run-r7-grouped-bar-axes.ts` |
| `SLIDER_AXIS_LAYOUT_CHART_NAME` | `scripts/run-r7-grouped-bar-axes.ts` |
| `SLIDER_AXIS_LAYOUT_CHART_TYPE` | `scripts/run-r7-grouped-bar-axes.ts` |
| `SLIDER_CLOSE_CHART_TYPE` | `scripts/run-r7-percent-close-without-save.ts` |
| `SLIDER_COLLISION_CHART_NAME` | `scripts/run-r7-grouped-bar-labels-external-legend.ts` |
| `SLIDER_COLLISION_CHART_TYPE` | `scripts/run-r7-grouped-bar-labels-external-legend.ts` |
| `SLIDER_CONDITIONAL_CHART_NAME` | `scripts/run-r7-grouped-bar-xlsx-conditional.ts` |
| `SLIDER_CONDITIONAL_CHART_TYPE` | `scripts/run-r7-grouped-bar-xlsx-conditional.ts` |
| `SLIDER_EXTERNAL_LEGEND_CHART_NAME` | `scripts/run-r7-grouped-bar-labels-external-legend.ts` |
| `SLIDER_EXTERNAL_LEGEND_CHART_TYPE` | `scripts/run-r7-grouped-bar-labels-external-legend.ts` |
| `SLIDER_FILL_CHART_NAME` | `scripts/run-r7-grouped-bar-fill.ts` |
| `SLIDER_FILL_CHART_TYPE` | `scripts/run-r7-grouped-bar-fill.ts` |
| `SLIDER_FORMULA_CHART_NAME` | `scripts/run-r7-grouped-bar-manual-formulas.ts` |
| `SLIDER_FORMULA_CHART_TYPE` | `scripts/run-r7-grouped-bar-manual-formulas.ts`, `scripts/run-r7-percent-formulas.ts` |
| `SLIDER_LABEL_LAYOUT_CHART_NAME` | `scripts/run-r7-grouped-bar-label-style-layout.ts` |
| `SLIDER_LABEL_LAYOUT_CHART_TYPE` | `scripts/run-r7-grouped-bar-label-style-layout.ts` |
| `SLIDER_LINK_BREAK_CHART_NAME` | `scripts/run-r7-grouped-bar-xlsx-path-recovery.ts` |
| `SLIDER_LINK_BREAK_CHART_TYPE` | `scripts/run-r7-grouped-bar-xlsx-path-recovery.ts` |
| `SLIDER_LINK_PATH_CHART_NAME` | `scripts/run-r7-grouped-bar-xlsx-path-recovery.ts` |
| `SLIDER_LINK_PATH_CHART_TYPE` | `scripts/run-r7-grouped-bar-xlsx-path-recovery.ts` |
| `SLIDER_LOCAL_LINK_CHART_NAME` | `scripts/run-r7-grouped-bar-xlsx-inputs-update.ts` |
| `SLIDER_LOCAL_LINK_CHART_TYPE` | `scripts/run-r7-grouped-bar-xlsx-inputs-update.ts` |
| `SLIDER_OPENED_WORKBOOK_CHART_NAME` | `scripts/run-r7-grouped-bar-xlsx-inputs-update.ts` |
| `SLIDER_OPENED_WORKBOOK_CHART_TYPE` | `scripts/run-r7-grouped-bar-xlsx-inputs-update.ts`, `scripts/run-r7-percent-opened-workbook.ts` |
| `SLIDER_R7_ALLOW_EXPIRY_ARM` | `scripts/run-r7-license-expiry-session.ts`, `scripts/run-r7-license-expiry.ts`, `scripts/run-r7-percent-license-expiry-session.ts` |
| `SLIDER_R7_CHART_TYPE` | `scripts/run-r7-percent-invalid-key.ts`, `scripts/run-r7-percent-license-expiry-session.ts` |
| `SLIDER_R7_FORMAT_MATRIX_CASES` | `scripts/run-r7-xlsx-number-matrix.ts` |
| `SLIDER_R7_LICENSE_EXPIRY_PHASE` | `scripts/run-r7-license-expiry-session.ts`, `scripts/run-r7-license-expiry.ts`, `scripts/run-r7-percent-license-expiry-session.ts` |
| `SLIDER_R7_ROLE` | `scripts/run-r7-enterprise-session.ts`, `scripts/run-r7-license-expiry-session.ts`, `scripts/run-r7-percent-enterprise-session.ts`, `scripts/run-r7-percent-license-expiry-session.ts`, `scripts/run-r7-regression.ts`, `scripts/run-r7-visual-regression.ts` |
| `SLIDER_R7_RUNNER_ENABLED` | `scripts/run-r7-axis-label-layout.ts`, `scripts/run-r7-column-style-reuse.ts`, `scripts/run-r7-crash-recovery.ts`, `scripts/run-r7-enterprise-session.ts`, `scripts/run-r7-fill-persistence.ts`, `scripts/run-r7-fill-pixel-oracle.ts`, `scripts/run-r7-formula-language-matrix.ts`, `scripts/run-r7-formulas.ts`, `scripts/run-r7-grouped-bar-annotation-transitions.ts`, `scripts/run-r7-grouped-bar-axes.ts`, `scripts/run-r7-grouped-bar-column-style.ts`, `scripts/run-r7-grouped-bar-core.ts`, `scripts/run-r7-grouped-bar-creation.ts`, `scripts/run-r7-grouped-bar-data-structure.ts`, `scripts/run-r7-grouped-bar-data-transitions.ts`, `scripts/run-r7-grouped-bar-fill.ts`, `scripts/run-r7-grouped-bar-label-style-layout.ts`, `scripts/run-r7-grouped-bar-labels-external-legend.ts`, `scripts/run-r7-grouped-bar-labels-legend-table.ts`, `scripts/run-r7-grouped-bar-manual-formulas.ts`, `scripts/run-r7-grouped-bar-sorting-annotations.ts`, `scripts/run-r7-grouped-bar-xlsx-conditional.ts`, `scripts/run-r7-grouped-bar-xlsx-formats-formulas.ts`, `scripts/run-r7-grouped-bar-xlsx-inputs-update.ts`, `scripts/run-r7-grouped-bar-xlsx-path-recovery.ts`, `scripts/run-r7-label-collision.ts`, `scripts/run-r7-license-deactivation.ts`, `scripts/run-r7-license-expiry-session.ts`, `scripts/run-r7-license-expiry.ts`, `scripts/run-r7-license-invalid-key.ts`, `scripts/run-r7-license-role-probe.ts`, `scripts/run-r7-license-transitions.ts`, `scripts/run-r7-microsoft-excel-copy-paste.ts`, `scripts/run-r7-opened-microsoft-excel-workbook.ts`, `scripts/run-r7-opened-workbook.ts`, `scripts/run-r7-percent-annotation-delete.ts`, `scripts/run-r7-percent-annotation-edit.ts`, `scripts/run-r7-percent-annotation-lines.ts`, `scripts/run-r7-percent-axis-visibility.ts`, `scripts/run-r7-percent-close-without-save.ts`, `scripts/run-r7-percent-core.ts`, `scripts/run-r7-percent-crash-recovery.ts`, `scripts/run-r7-percent-data-table.ts`, `scripts/run-r7-percent-data-undo-redo.ts`, `scripts/run-r7-percent-enterprise-session.ts`, `scripts/run-r7-percent-external-legend.ts`, `scripts/run-r7-percent-formulas.ts`, `scripts/run-r7-percent-free-watermark.ts`, `scripts/run-r7-percent-gap-connector.ts`, `scripts/run-r7-percent-grid.ts`, `scripts/run-r7-percent-invalid-key.ts`, `scripts/run-r7-percent-label-format.ts`, `scripts/run-r7-percent-label-layout.ts`, `scripts/run-r7-percent-legend-item.ts`, `scripts/run-r7-percent-legend.ts`, `scripts/run-r7-percent-license-expiry-session.ts`, `scripts/run-r7-percent-opened-workbook.ts`, `scripts/run-r7-percent-scale-range.ts`, `scripts/run-r7-percent-visual.ts`, `scripts/run-r7-percent-xlsx-break-restore.ts`, `scripts/run-r7-percent-xlsx-color-hash.ts`, `scripts/run-r7-percent-xlsx-format-matrix.ts`, `scripts/run-r7-percent-xlsx-formulas.ts`, `scripts/run-r7-percent-xlsx-lifecycle.ts`, `scripts/run-r7-percent-xlsx-local-link.ts`, `scripts/run-r7-percent-xlsx-path-change.ts`, `scripts/run-r7-regression.ts`, `scripts/run-r7-rounding-selection.ts`, `scripts/run-r7-rounding.ts`, `scripts/run-r7-scale-break-decision.ts`, `scripts/run-r7-stack-rules.ts`, `scripts/run-r7-transitions.ts`, `scripts/run-r7-visual-regression.ts`, `scripts/run-r7-xlsx-color-hash.ts`, `scripts/run-r7-xlsx-conditional.ts`, `scripts/run-r7-xlsx-formats.ts`, `scripts/run-r7-xlsx-formulas.ts`, `scripts/run-r7-xlsx-number-boundaries.ts`, `scripts/run-r7-xlsx-number-matrix.ts` |
| `SLIDER_ROUNDING_LEGACY_CHART_TYPE` | `scripts/run-r7-rounding.ts` |
| `SLIDER_ROUNDING_PHASE` | `scripts/run-r7-rounding.ts` |
| `SLIDER_SCALE_BREAK_CHART_NAME` | `scripts/run-r7-grouped-bar-axes.ts`, `scripts/run-r7-scale-break-decision.ts` |
| `SLIDER_SCALE_BREAK_CHART_TYPE` | `scripts/run-r7-grouped-bar-axes.ts`, `scripts/run-r7-scale-break-decision.ts` |
| `SLIDER_STYLE_CHART_NAME` | `scripts/run-r7-grouped-bar-column-style.ts` |
| `SLIDER_STYLE_CHART_TYPE` | `scripts/run-r7-grouped-bar-column-style.ts` |
| `SLIDER_XLSX_CHART_NAME` | `scripts/run-r7-grouped-bar-xlsx-formats-formulas.ts`, `scripts/run-r7-grouped-bar-xlsx-inputs-update.ts` |
| `SLIDER_XLSX_CHART_TYPE` | `scripts/run-r7-grouped-bar-xlsx-formats-formulas.ts`, `scripts/run-r7-grouped-bar-xlsx-inputs-update.ts`, `scripts/run-r7-percent-xlsx-format-matrix.ts`, `scripts/run-r7-percent-xlsx-lifecycle.ts` |
| `SLIDER_XLSX_COLOR_CHART_TYPE` | `scripts/run-r7-percent-xlsx-color-hash.ts` |
| `SLIDER_XLSX_FORMULA_CHART_NAME` | `scripts/run-r7-grouped-bar-xlsx-formats-formulas.ts` |
| `SLIDER_XLSX_FORMULA_CHART_TYPE` | `scripts/run-r7-grouped-bar-xlsx-formats-formulas.ts`, `scripts/run-r7-percent-xlsx-formulas.ts` |

## Критерий завершения configuration inventory

1. Сопоставить каждый entry с фактическими specs, выбранными env/CLI values, role/phase/fixture и порядком session cleanup; aliases дедуплицировать, сохранив entry traceability.
2. Выполнить configuration-specific collection без GUI, получить expanded names и отличия от primary336; зафиксировать неизвестные/зависящие от payload варианты.
3. Для каждого применимого варианта создать собственный Mac basis, реализовать adapter/native действия, выполнить и сохранить disk/restart/user-visible evidence. Недоступные original fixtures, COM replacement, лицензии и неподтверждённые expected маркировать BLOCKED/ORACLE_REQUIRED, не product FAIL и не PASS.
4. Отдельно учитывать вложенные `BAR_SCENARIOS` и coverage obligations из reuse assessments. Публиковать Mac verdict с явными denominator/numerator для primary cases, configurations и внутренних сценариев, без их смешивания.
