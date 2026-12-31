# Slider Diagram autotests workspace map

## Назначение

Рабочие зоны Codex и OpenCode для Slider Diagram. Пути указаны от корня
`slider-charts-control-plane`. Перед каждой задачей синхронизируйте три
QA-репозитория и проверьте [общую память проекта](qa-knowledge.md).

## Зоны

| Зона | Путь | Доступ | Назначение |
| --- | --- | --- | --- |
| slider-charts-control-plane | `.` | read-write | Правила, инструкции и QA-методология |
| charts-autotests | `../charts-autotests` | full access | Проект автотестов Slider Diagram |
| slider-charts-qa-docs | `../slider-charts-qa-docs` | read-write | Общая QA-вики, каталог функций и ссылки на тесты |
| slider-charts-ms-office | `../slider-charts-ms-office` | read-only/update-only | Desktop source: C#/.NET Framework 4.8, VSTO, PowerPoint/Excel, WebView2 |
| slider-charts-core | `../slider-charts-core` | read-only/update-only | Chart editor/core: TypeScript/Svelte/Sass, Chart.js |
| slider-charts-office-js | `../slider-charts-office-js` | read-only/update-only | Office.js, в том числе на Mac |
| slider-charts-server | `../slider-charts-server` | read-only/update-only | Сервер и обмен с клиентами |
| slider-charts-installers | `../slider-charts-installers` | read-only/update-only | Сборка и установка пакетов |

## Ветки

Три QA-репозитория находятся в группе GitLab `autotests`, рабочая ветка
`main`. Для исходников группы `diagram` сверяйте ветку и SHA с версией
проверяемого продукта.

## Политика source repos

На Windows, Linux и macOS [индексируйте всю пятёрку](../../README.md#продуктовые-исходники).
В задаче запрашивайте только графы функции и её зависимостей.
Во всех пяти продуктах разрешены только:

- read-only анализ исходников;
- `git status`;
- `git fetch`;
- `git pull`, если рабочее дерево чистое и нужно обновить состояние с remote.

Любые тесты, вспомогательные fixtures, mocks, adapters, docs и CI для
автоматизации создаются в `charts-autotests`.

Рабочие изменения `charts-autotests` коммитить и пушить только в `main`,
если пользователь явно не попросил другую ветку.

## Политика agent-facing артефактов

Prompts, agent settings, внутренние Codex runbook-и, control-plane трекеры и
отчеты feature audit loop хранятся только в `slider-charts-control-plane`.

`charts-autotests` не должен содержать agent-facing инструкции. Это чистый
проект автотестов, который можно передать команде без внутреннего слоя
управления Codex.

## Секреты

Не читать и не выводить значения `.env`, `.env.local`, `auth.json`,
`local-secrets.env`, SSH/key/token файлов. Для схемы допустимо читать
`.env.local.example` и другие example-файлы без секретных значений.
