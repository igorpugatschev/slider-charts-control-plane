#!/usr/bin/env node

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { buildMarkdownGraph } from "./codemap/markdown-graph.mjs";

// Путь карты определяется расположением собственного генератора, а не cwd.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const codemapDir = path.join(root, "docs", "codemap");
const jsonPath = path.join(codemapDir, "codemap.json");
const htmlPath = path.join(codemapDir, "codemap.html");
const lockPath = path.join(codemapDir, "codemap.lock");
const generatedAt = new Date().toISOString();
const commit = git(["rev-parse", "HEAD"]).trim();
const tracked = git(["ls-files", "--cached", "--others", "--exclude-standard", "-z"])
  .split("\0")
  .filter(Boolean)
  .filter(file => !file.startsWith("docs/codemap/"));
const model = JSON.parse(await readFile(jsonPath, "utf8"));

model.generated_at = generatedAt;
model.generated_from_commit = commit;
// Управляющий цикл desktop-задач включается при совместной генерации карты.
if (!model.nodes.some(node => node.id === 'desktop-task-cycle')) {
  model.scope.push('scripts/desktop-qa/');
  model.nodes.push({id:'desktop-task-cycle',path:'scripts/desktop-qa',
    role:'Валидация состояния задачи, сравнение файлов плагина и контракт владельца процесса',
    entrypoints:['validate-state.mjs','compare-payload.mjs'],
    tests:['scripts/tests/desktop-qa/state.test.mjs','scripts/tests/desktop-qa/payload.test.mjs'],
    constraints:['Продуктовые файлы только читаются','Runtime-интеграция требует отдельного подтверждения'],
    evidence:[{path:'scripts/desktop-qa/validate-state.mjs',symbol:'export function validate'},
      {path:'scripts/desktop-qa/compare-payload.mjs',symbol:'export function comparePayload'}]});
  model.edges.push({from:'desktop-agent-layer',to:'desktop-task-cycle',type:'calls',
    evidence:[{path:'agents/slider-diagram-autotests/prompts/desktop-qa-task-loop.md',symbol:'node scripts/desktop-qa/validate-state.mjs'}]});
}
const taskCycle = model.nodes.find(node => node.id === 'desktop-task-cycle');
taskCycle.role = 'Состояние задачи, проверка пакета и последовательный запуск существующих GUI-тестов';
if (!taskCycle.entrypoints.includes('run-tests.mjs')) {
  taskCycle.entrypoints.push('run-tests.mjs');
  taskCycle.tests.push('scripts/tests/desktop-qa/runner.test.mjs');
  taskCycle.evidence.push({path:'scripts/desktop-qa/run-tests.mjs',symbol:'export function run'});
}
if (!model.nodes.some(node => node.id === "codemap-generator")) {
  model.scope.push("scripts/generate-codemap.mjs");
  model.nodes.push({
    id: "codemap-generator",
    path: "scripts/generate-codemap.mjs",
    role: "Собственный генератор карты управляющего репозитория",
    entrypoints: ["node scripts/generate-codemap.mjs"],
    tests: [],
    constraints: ["Изменяет только docs/codemap этого репозитория"],
    evidence: [{ path: "scripts/generate-codemap.mjs", symbol: "fileURLToPath(import.meta.url)" }],
  });
  model.edges.push({
    from: "governance", to: "codemap-generator", type: "calls",
    evidence: [{ path: "AGENTS.md", symbol: "node scripts/generate-codemap.mjs" }],
  });
  model.flows.push({
    trigger: "Обновление карты управляющего проекта",
    steps: ["governance", "codemap-generator"],
    outcome: "Согласованные codemap.html, codemap.json и codemap.lock управляющего проекта",
  });
}
if (!model.nodes.some(node => node.id === "markdown-link-graph")) {
  model.scope.push("scripts/codemap/");
  model.nodes.push({
    id: "markdown-link-graph",
    path: "scripts/codemap",
    role: "Полный граф явных ссылок между Markdown и связанными файлами",
    entrypoints: ["buildMarkdownGraph"],
    tests: ["scripts/tests/codemap/markdown-graph.test.mjs"],
    constraints: ["Связи только по реальным ссылкам; изолированные документы видны"],
    evidence: [{ path: "scripts/codemap/markdown-graph.mjs", symbol: "export function buildMarkdownGraph" }],
  });
  model.edges.push({
    from: "codemap-generator", to: "markdown-link-graph", type: "calls",
    evidence: [{ path: "scripts/generate-codemap.mjs", symbol: "buildMarkdownGraph(root, tracked)" }],
  });
}
model.document_graph = buildMarkdownGraph(root, tracked);
validateModel(model);

await writeFile(jsonPath, `${JSON.stringify(model, null, 2)}\n`, "utf8");

const html = await readFile(htmlPath, "utf8");
const compact = JSON.stringify(model).replaceAll("<", "\\u003c").replaceAll(">", "\\u003e");
const nextHtml = html
  .replace(
    /<div class="meta">[\s\S]*?<\/div>/,
    `<div class="meta">Сгенерировано ${generatedAt} · commit ${commit} · slider-charts-control-plane/main</div>`,
  )
  .replace(
    /<script id="codemap-data" type="application\/json">[\s\S]*?<\/script>/,
    `<script id="codemap-data" type="application/json">${compact}</script>`,
  )
  .replace(
    /types=\{[^;]+\},positions=\[[^;]+\];let zoom=/,
    `types=${JSON.stringify(moduleTypes(model.nodes))},positions=${JSON.stringify(modulePositions(model.nodes.length))};let zoom=`,
  );
if (nextHtml === html) throw new Error("codemap.html не содержит обновляемые meta/data блоки");
await writeFile(htmlPath, nextHtml, "utf8");

const previousLock = JSON.parse(await readFile(lockPath, "utf8"));
const moduleNames = [...new Set([
  ...Object.keys(previousLock.module_fingerprints).map(name => name.replace(/\/+$/, "")),
  "scripts/desktop-qa",
])].sort();
const moduleFingerprints = Object.fromEntries(
  moduleNames.map((moduleName) => [moduleName, fingerprintModule(moduleName, tracked)]),
);
const staleModules = moduleNames.filter((moduleName) =>
  previousLock.module_fingerprints[moduleName] !== moduleFingerprints[moduleName]
);
console.log(`Изменённые модули до генерации: ${staleModules.length ? staleModules.join(", ") : "нет"}`);
const dirtyAuthoredPaths = git(["status", "--porcelain"])
  .split(/\r?\n/)
  .filter(Boolean)
  .map((line) => line.slice(3).replaceAll('"', ""))
  .filter((file) => !file.startsWith("docs/codemap/"));
const lock = {
  current_commit: commit,
  working_tree_dirty: dirtyAuthoredPaths.length > 0,
  generated_at: generatedAt,
  scanned_scope: model.scope,
  excluded_directories: previousLock.excluded_directories,
  fingerprint_algorithm: "sha256(path UTF-8 + NUL + current file bytes + NUL), files sorted lexicographically",
  module_fingerprints: moduleFingerprints,
  generated_from_commit: commit,
  included_untracked_authored_paths: dirtyAuthoredPaths.filter((file) => !tracked.includes(file)),
  dirty_authored_paths: dirtyAuthoredPaths,
  included_path_count: tracked.length,
};
await writeFile(lockPath, `${JSON.stringify(lock, null, 2)}\n`, "utf8");
console.log(`codemap: ${model.nodes.length} nodes, ${model.edges.length} edges, ${model.flows.length} flows`);
console.log(`Markdown: ${model.document_graph.summary.markdown_files} файлов, ${model.document_graph.summary.links} связей, ${model.document_graph.summary.unresolved_links} неразрешённых ссылок`);

function validateModel(value) {
  const nodeIds = new Set(value.nodes.map((node) => node.id));
  if (nodeIds.size !== value.nodes.length) throw new Error("codemap содержит повторяющиеся node id");
  for (const node of value.nodes) {
    const nodePath = path.join(root, node.path);
    if (!existsSync(nodePath)) throw new Error(`node path не существует: ${node.path}`);
    for (const evidence of node.evidence) validateEvidence(evidence);
  }
  for (const edge of value.edges) {
    if (!nodeIds.has(edge.from) || !nodeIds.has(edge.to)) {
      throw new Error(`edge ссылается на неизвестный node: ${edge.from} -> ${edge.to}`);
    }
    for (const evidence of edge.evidence) validateEvidence(evidence);
  }
  for (const flow of value.flows) {
    for (const step of flow.steps) {
      if (!nodeIds.has(step)) throw new Error(`flow ${flow.id ?? flow.trigger} ссылается на ${step}`);
    }
  }
  const documentIds = new Set(value.document_graph.nodes.map(node => node.id));
  for (const node of value.document_graph.nodes) {
    if (!existsSync(path.join(root, node.path))) throw new Error(`document path не существует: ${node.path}`);
  }
  for (const edge of value.document_graph.edges) {
    if (!documentIds.has(edge.from) || !documentIds.has(edge.to)) {
      throw new Error(`document edge ссылается на отсутствующий узел: ${edge.from} -> ${edge.to}`);
    }
    for (const evidence of edge.evidence) {
      const line = readFileSync(path.join(root, evidence.path), "utf8").split(/\r?\n/)[evidence.line - 1];
      if (!line?.includes(evidence.text)) throw new Error(`Markdown evidence устарело: ${evidence.path}:${evidence.line}`);
    }
  }
  if (value.document_graph.unresolved.length) {
    throw new Error(`Неразрешённые Markdown-ссылки: ${JSON.stringify(value.document_graph.unresolved)}`);
  }
  if (value.document_graph.summary.isolated_active_markdown.length) {
    throw new Error(`Изолированные рабочие документы: ${value.document_graph.summary.isolated_active_markdown.join(", ")}`);
  }
}

function validateEvidence(evidence) {
  const evidencePath = path.join(root, evidence.path);
  if (!existsSync(evidencePath)) throw new Error(`evidence path не существует: ${evidence.path}`);
  const statContent = readFileSync(evidencePath, "utf8");
  if (evidence.symbol !== "unknown" && !statContent.includes(evidence.symbol)) {
    throw new Error(`evidence symbol не найден: ${evidence.path} -> ${evidence.symbol}`);
  }
}

function fingerprintModule(moduleName, files) {
  const selected = files
    .filter((file) => moduleName === "root" ? !file.includes("/") : file.startsWith(`${moduleName}/`))
    .sort();
  const hash = createHash("sha256");
  for (const file of selected) {
    hash.update(file, "utf8");
    hash.update(Buffer.from([0]));
    hash.update(readFileSync(path.join(root, file)));
    hash.update(Buffer.from([0]));
  }
  return hash.digest("hex");
}

function moduleTypes(nodes) {
  const configured = {
    governance: "config",
    "desktop-agent-layer": "agent",
    "desktop-docs": "docs",
    "hook-layer": "service",
    "delegation-router": "service",
    "subagent-orchestrator": "agent",
    "qa-methodology": "agent",
    "context-artifacts": "config",
    "workspace-config": "config",
    "control-tests": "test",
  };
  return Object.fromEntries(nodes.map((node) => [node.id, configured[node.id] ?? "docs"]));
}

function modulePositions(count) {
  const columns = 4;
  return Array.from({ length: count }, (_, index) => [
    30 + (index % columns) * 260,
    20 + Math.floor(index / columns) * 160,
  ]);
}

function git(args) {
  return execFileSync(
    "git",
    ["-c", `safe.directory=${root.replaceAll("\\", "/")}`, ...args],
    { cwd: root, encoding: "utf8" },
  );
}
