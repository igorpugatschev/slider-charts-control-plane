# Правила ведения документации

## Золотое правило
Документация в `docs/` — живой артефакт. Всегда отражает реальное состояние.

## Цветовое кодирование (PUML-диаграммы)

| Stereotype | Цвет | Значение |
|-----------|------|---------|
| `<<P0>>` | `#A9D18E` (зелёный) | Критический: auth, dashboard, health |
| `<<P1>>` | `#FFD966` (жёлтый) | Высокий: CRUD, sharing, export, PPTX, security |
| `<<P2>>` | `#F4B183` (оранжевый) | Средний: extended, boundary, notifications |
| `<<P3>>` | `#E6B8B7` (розовый) | Низкий: templates, analytics, payments |
| `<<NONE>>` | `#D9D9D9` (серый) | Нет покрытия |

## Синхронизация QA-документации

1. QA_Test_Cases_And_Data.md — первичный источник
2. QA_Functional_Checklist.md — синхронно с #1
3. QA_Regression_Checklist.md — перед регрессом
4. Traceability Matrix — после регресса
5. diagrams_coverage_analysis.md — после QA-документации

## Валидация PUML
- Нет дубликатов псевдонимов (`as X` ≠ `package "X"`)
- component, НЕ rectangle
- `skinparam` сразу после `@startuml`
- Все `note` привязаны к существующим элементам

## Префиксы коммитов
- `docs:` — общая документация
- `docs(puml):` — PUML-диаграммы
- `docs(coverage):` — отчёты покрытия
- `docs(qa):` — QA-чеклисты
- `docs(bug):` — баг-репорты
