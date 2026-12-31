# scripts/charts-autotests

Каталог зарезервирован для helper-скриптов проекта автотестов Slider Diagram.

Базовый стек `charts-autotests` уже выбран: Node.js 20+, TypeScript и
Playwright. Исполняемые helper-скрипты добавляются после создания npm-каркаса и
фиксации базовых команд установки, запуска и CI.

Правила для будущих скриптов:

- предпочитать Windows-friendly `*.ps1`, `*.js` или `*.py`;
- поддерживать dry-run/WhatIf, если скрипт меняет файлы или окружение;
- не выводить значения секретов;
- документировать команду запуска в
  `docs/slider-diagram-autotests/windows-local-setup.md` или README
  `charts-autotests`.
