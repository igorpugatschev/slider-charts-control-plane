import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { buildMarkdownGraph } from "../../codemap/markdown-graph.mjs";

test("граф Markdown включает реальные ссылки и показывает изолированные документы", () => {
  const root = mkdtempSync(path.join(os.tmpdir(), "codemap-links-"));
  try {
    mkdirSync(path.join(root, "docs"));
    writeFileSync(path.join(root, "README.md"), [
      "# Вход",
      "[Руководство](docs/guide.md)",
      "[Повтор](docs/guide.md)",
      "`[Red](0.00)` — пример формата, не ссылка",
      "```md",
      "[Пример, не связь](absent.md)",
      "```",
      "[Внешний](https://example.org)",
    ].join("\n"));
    writeFileSync(path.join(root, "docs", "guide.md"), "# Руководство\n[Код](../run.mjs)\n");
    writeFileSync(path.join(root, "docs", "orphan.md"), "# Без связей\n");
    writeFileSync(path.join(root, "run.mjs"), "export const run = true;\n");
    const graph = buildMarkdownGraph(root, ["README.md", "docs/guide.md", "docs/orphan.md", "run.mjs"]);
    assert.equal(graph.summary.markdown_files, 3);
    assert.equal(graph.summary.linked_files, 1);
    assert.equal(graph.summary.links, 2);
    assert.equal(graph.summary.isolated_markdown, 1);
    assert.equal(graph.summary.external_links, 1);
    assert.deepEqual(graph.unresolved, []);
    assert.equal(graph.edges.find(edge => edge.from === "README.md").evidence.length, 2);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("HTML и JSON курируемой карты содержат одинаковые узлы и связи", () => {
  const projectRoot = path.resolve(import.meta.dirname, "../../..");
  const model = JSON.parse(readFileSync(path.join(projectRoot, "docs/codemap/codemap.json"), "utf8"));
  const html = readFileSync(path.join(projectRoot, "docs/codemap/codemap.html"), "utf8");
  for (const node of model.nodes) {
    assert.ok(html.includes(`id="${node.id}"`), `узел ${node.id} отсутствует в HTML`);
  }
  for (const edge of model.edges) {
    assert.ok(html.includes(`<code>${edge.from}</code> → <code>${edge.to}</code>`),
      `связь ${edge.from} → ${edge.to} отсутствует в HTML`);
  }
});

test("каждый основной узел и каждая связь имеют строку подтверждения", () => {
  const projectRoot = path.resolve(import.meta.dirname, "../../..");
  const model = JSON.parse(readFileSync(path.join(projectRoot, "docs/codemap/codemap.json"), "utf8"));
  const verification = readFileSync(path.join(projectRoot, "docs/codemap/verification.md"), "utf8");
  for (const node of model.nodes.filter(item => item.role === "primary")) {
    assert.ok(verification.includes(`| \`${node.id}\` |`),
      `нет подтверждения основного узла ${node.id}`);
  }
  for (const edge of model.edges) {
    assert.ok(verification.includes(`| \`${edge.from} → ${edge.to}\` |`),
      `нет подтверждения связи ${edge.from} → ${edge.to}`);
  }
});
