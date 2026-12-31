# Повторный white-box аудит хранения и миграции 28554

08.10.2026. Source basis core `dc11d699`, desktop `b3ad513d`, framework
`4ff9cf7`; installed payload → source commit `UNKNOWN`. Исторические квитанции
не являются новым прогоном. Audit не меняет прежние BUG/verdict документы.

## Классификация

Актуализация ROOT08.10: nativeOLE repeat1791448400922 PASS58.4s, exactdisk3OLE
и restart native editor3models. OLE-001 NOT_REPRODUCED_NATIVE_SCENARIO; ранние
NOT_RUN и ошибки подготовки ниже исторические. SDK data IDs/hashes/image refs
различны; отсутствующее binary поле не аттестуется как уникальное.

| Кандидат | Вывод повторного чтения |
| --- | --- |
| OLE-001 / 28428 | `INSUFFICIENT_EVIDENCE` для полностью native пользовательского пути: storage corruption в историческом ZIP подтверждён, но `AddSlide()` и DOM Save оставляют seam/SDK identity риск |
| MIGRATION-001 / 28580 | `CONFIRMED_PRODUCT_DEFECT`: обязательный оригинальный Mac tags input не конвертируется штатной командой; current source принимает только name+title |
| MIGRATION-002 / 28686 | `CONFIRMED_PRODUCT_DEFECT` дополнительного сохранения; два размера/fit PASS; synthetic разрешён пользователем и явно аттестован synthetic |
| FONT-001 / 28812 | `CONFIRMED_PRODUCT_DEFECT`: обязательный Р‑7, действительный полный embedded EOT, в используемом UI списке семейства нет |

## Source и evidence

SocratiCode health OK; core/desktop/framework green, watchers active.
Context search и linked source search выполнены. Symbols/flow
`getAllMSOfficeCharts` подтверждают recognition → data/size/position → render →
OLE. Generic `filter` в AST ошибочно разрешён к чужому файлу; exact source
использован для действительного пути. Graph migration: семь imports.
Graph R7FontService подтверждает main/table/services consumers, хотя impact
возвращает 0: это AST gap. Host bridge и PPTX serializer — `DYNAMIC_RUNTIME`.

Core `src/r7-specific/plugins/migrate-from-ms-office/plugin.ts:99–110` требует
name `SLIDERAIWATERFALLCHART` и непустой title; `:117` берёт data из title.
`updateAllCharts:222–287` выполняет render, create, Delete и recalculate.
`src/r7-specific/utils/r7Utils.ts:331+` для positional slide создаёт OLE через
Api.CreateOleObject/AddObject/SetPosition. Точный installed dirty-state root
cause не установлен. Native Ctrl+S и disabled File Save historical table
квитанций поддерживают дополнительный durability verdict.

Core `src/r7-specific/services/r7FontService.ts:46–55` получает host font list,
фильтрует, добавляет Nunito и кеширует. Embedded EOT path обнаружен в
ms-office-specific; работа этого пути в Р‑7 не подтверждена.
Полный EOT fixture: 165742 bytes, TTF165548, flags0, magic0x504C;
независимый FontFace.load PASS без регистрации в document.fonts/Windows.

Независимый read-only .NET ZipFile audit historical
`bar-rounded-selection-1791277627433.pptx`: slide1/2/3 ссылаются на один
`oleObject1.bin` 10752 bytes и один image1.png. Historical memory модели
all/single/subset различаются. Однако SDK binary identity не записана.
`embedded-font-complete-1791274703214.pptx`: один embeddedFont и связанный
font1.fntdata165742 bytes. Table migration PPTX остаётся с preview image и
без OLE. Коммерческие original данные не публиковались.

## Новый минимальный native ретест OLE-001

Отдельный spec:
`charts-autotests/tests/r7-desktop/multiple-charts-native-identity-release.spec.ts`.
Он использует собственный временный PPTX, три bar с различными значениями и
all/single/subset style. API seam разрешён исключительно для fixture data/style.
Все create/save menu действия — trusted CDP mouse по видимым hit-tested целям;
добавление слайда — Ctrl+M; host Save — Ctrl+S. Restart navigation — native
Home/Down в панели миниатюр и двойной клик OLE по обратимо проверенным SDK
координатам. Нет AddSlide/goToPage/asc_startEditCurrentOleObject/DOM.click.

Записываются title/load/actual slide count/page, полные модели, object IDs,
SDK OLE identifiers, hash m_sData, hash m_sBinaryData если доступен, image refs.
Отсутствие binary identifier остаётся UNKNOWN, его уникальность не выдумывается.
После первого и третьего OLE проверяются новый mtime и точные disk models;
после restart — полные host/editor модели. Ephemeral IDs до/после restart
не сравниваются как устойчивый контракт.

Запуск основным агентом из charts-autotests:

```powershell
$env:SLIDER_R7_RUNNER_ENABLED='true'
npx playwright test --project=r7-desktop tests/r7-desktop/multiple-charts-native-identity-release.spec.ts --workers=1
```

Продуктовый verdict этого нового spec до запуска — `NOT_RUN`.
Первый native запуск остановился до создания первой диаграммы:
`multiple-charts-native-identity-1791447146826.json`, `TESTABILITY_GAP`
видимого `bar_mono.svg` wrapper. Это ошибка/пробел подготовки сценария,
не подтверждение OLE дефекта. Source ChartsListItem.svelte:16–18 подтверждает
данный selector, поэтому speculative замена на bar.svg не выполнена.
В spec добавлен read-only failureCreateDom: frame paths/rectangles,
img paths/visibility/hit targets и button descriptors. Повтор должен сначала
установить actual create/login/frame state, затем дойти до storage проверок.
Actual DOM повторной квитанции1791447611228 установил причину: сохранённый
выбор line автоматически прокрутил ChartsList; bar wrapper y=−1830.40625,
hit отсутствует. Это state подготовка теста, не дефект продукта. Исправлен
native сценарий: bounded CDP mouseWheel вверх по actual scroll container,
read-only scrollTop progress и visible hit проверка перед trusted bar click.
DOM scrollTo и API выбора типа не используются.
Проверки подготовки: `npx tsc --noEmit` и точечный eslint.
Обновление обеих собственных codemap выполняет основной агент последовательно
при включении нового spec в итоговый commit; worker генераторы не запускал.
