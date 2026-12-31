# Источник скилла ub-mode

- Репозиторий: `https://github.com/unclebob/ub-mode`, ветка `master`.
- Файлы: `SKILL.md`, `README.md` (в репозитории вендора других файлов нет).
- SHA256 `SKILL.md`: `4120873db2e3681ea9b7de4d7105fc9d3406657c9ada91ce77b9b3c4962f3202` (98 строк).
- SHA256 `README.md`: `1c8e56902f538453bb79674193e632bb1076624bcde0a00516d97410a18a6bd9`.
- Установлено 27.10.2026 по прямому поручению пользователя.
- `SKILL.md` и `README.md` — байт-в-байт копии upstream: английский оригинал третьей
  стороны хранится как цитата внешнего источника, без правок. Discovery-зеркало
  `.agents/skills/ub-mode/` байт-в-байт равно канону (проверяется
  `node scripts/check-codex-skills.js`).
- Сопутствующие инструменты `crapper`, `dryer`, `mutator`, `uml-viewer` в этом
  окружении не установлены; соответствующие шаги скилла пропускаются по прямому
  указанию пользователя. Изучены исходники инструментов (27.10.2026):

  | Инструмент | Репозиторий | Язык, лицензия | Что делает | Совместимость с проектом |
  | --- | --- | --- | --- | --- |
  | `crapper` | `unclebob/crapper` | Python, 0BSD | CRAP = CC² × (1−coverage)³ + CC по функциям; TypeScript через treesitter; вывод `.metrics/crap.edn`; `--threshold`, `--changed`, `--no-coverage`, `--use-existing-coverage` | подходит: покрытие даёт встроенный coverage Playwright (`--coverage`, lcov) без новых зависимостей |
  | `dryer` | `unclebob/dryer` | Python, 0BSD | Jaccard-сходство структурных отпечатков; TypeScript поддерживается; вывод `.metrics/dry.edn`; `--threshold` (дефолт 0.82), `--min-lines` (4), `--min-nodes` (20), `--changed` | подходит: дублирование в `src` и `shared-tests` |
  | `mutator` | `unclebob/mutator` | Python, 0BSD | мутационное тестирование; TypeScript поддерживается; требует `crapper` рядом (`../crapper`) и свой `--test-command`; выход 3 при выжившем мутанте | пилот только на новом Linux-адаптере: наш unit-набор под Playwright Test, совместимость неочевидна — вердикт с receipt'ом |
  | `uml-viewer` | `unclebob/uml-viewer` | Clojure, лицензия не указана | интерактивный UML поверх `.metrics/*.edn` | не берём: нужны Clojure CLI, Java 21+, tmux и запуск Grok; структуру и зависимости закрывают `docs/codemap` и Graphify |

  Условия установки при положительном решении: закрепление конкретного коммита
  каждого инструмента (как закреплён Graphify 0.9.94), размещение вне
  репозиториев проекта, чтобы их `.venv` и `.metrics` не попадали в наши
  деревья, явные пути анализа (`src`, `shared-tests`) вместо обхода дерева —
  иначе в анализ попадут `framework-tests`/`product-tests` со спек-файлами.
  Первый прогон — измерение базовой линии, порог выбирается по факту.

  Фактическое внедрение (27.10.2026, по решению пользователя): `crapper`
  закреплён на `6fd92c4c9bcc`, `dryer` на `66ff6d21a42c`, оба 0BSD, установлены
  в каталог `../ub-tools` рядом с репозиториями (переопределяется
  `UB_TOOLS_DIR`) с собственными venv на Python 3.12. Гейты
  подключены в `charts-autotests`: `npm run qa:quality` и
  `npm run qa:quality:changed`, чистая логика в `src/quality/gates.ts` с
  unit-тестом, скрипт `scripts/qa-quality-gates.ts`. Две особенности Windows:
  вывод требует `PYTHONIOENCODING=utf-8` и `PYTHONUTF8=1` (иначе падает даже
  `--help` на символе «−» в формуле CRAP), а грамматики tree-sitter ставятся
  вручную в `%LOCALAPPDATA%\tree-sitter-language-pack\v1.22.1\libs` — встроенный
  клиент рвёт загрузку 22 МБ по таймауту на медленном канале. Базовая линия и
  политика гейта — в
  [документе о гейтах](../../../docs/slider-diagram-autotests/ub-quality-gates-baseline-2026-10-27.md).

- Команда `/ub-mode` для OpenCode описана в `.opencode/command/ub-mode.md`; сам
  скилл подхватывается из `.agents/skills/ub-mode/SKILL.md`.
- Обновление: заменить файлы канона и зеркала свежими копиями upstream, сохранить
  байт-в-байт равенство канона и зеркала, затем прогнать
  `node scripts/check-codex-skills.js` и `node scripts/check-agent-prompt-regression.js`.
