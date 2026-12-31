# Discovery-слой skills проекта Slider Diagram

Каталог `.agents/skills/` — compatibility-source OpenCode для проектных
скиллов. Канон хранится в `agents/slider-diagram-autotests/skills/`.

Состав (только активные скиллы десктопного проекта):

- `graphify-first` — source-маршрут Graphify-first;
- `gitlab-mcp` — правила корпоративного gitlab-mcp.

Каждая запись — реальная копия каталога канона (`SKILL.md`, при наличии
`evals/evals.json`), а не symlink. Проверка идентичности зеркал канону:

```bash
node scripts/check-codex-skills.js
```

Новый проектный скилл: создай `agents/slider-diagram-autotests/skills/<id>/`
(lowercase-латиница, цифры, дефисы; `name` в frontmatter = имя каталога),
скопируй каталог в `.agents/skills/<id>/` и добавь блок в валидатор, если
нужны особые правила.

Legacy-скиллы Slider AI (`agents/slider-ai-qa/codex/skills/`, 17 шт.)
исключены из discovery 27.10.2026: они reference-only и не должны
автоактивироваться в задачах Slider Diagram. Их канон не удалён; при
необходимости читайте явно по пути канона. Историю слоя описывает
`docs/slider-ai/api-tests/qa/codex-skills-official-guidance.md`.
