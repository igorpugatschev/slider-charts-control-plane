#!/usr/bin/env node
// Явный integration smoke: требует построенных графов, модель/API не вызывает.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const config = JSON.parse(fs.readFileSync(path.join(root, "configs/mcp/graphify.json"), "utf8"));
const registry = JSON.parse(fs.readFileSync(path.join(root, config.workspace_directory, "registry.json"), "utf8"));
const entries = config.repositories.map(name => {
  const entry = registry.repositories.find(item => item.name === name);
  assert.equal(entry?.status, "READY", `Нужен READY граф ${name}; выполните scripts/graphify-workspace.mjs --refresh ${name}`);
  return entry;
});
const defaultGraph = path.resolve(root, config.graph_directory, "graph.json");
const defaultEntry = entries.find(entry => path.resolve(entry.graph) === defaultGraph);
assert.ok(defaultEntry, "Default-граф отсутствует в реестре");

const child = spawn(process.execPath, [path.join(root, config.launcher)], {
  cwd: root, stdio: ["pipe", "pipe", "pipe"], windowsHide: true,
});
const pending = new Map();
let serial = 0;
let stderr = "";
function rejectPending(error) {
  for (const call of pending.values()) { clearTimeout(call.timer); call.reject(error); }
  pending.clear();
}
child.stderr.on("data", data => { stderr = (stderr + data.toString()).slice(-3000); });
child.on("error", rejectPending);
child.on("exit", code => rejectPending(new Error(`MCP завершился с кодом ${code}: ${stderr}`)));
const lines = createInterface({ input: child.stdout });
lines.on("line", line => {
  let message;
  try { message = JSON.parse(line); }
  catch { rejectPending(new Error("stdout MCP содержит невалидный JSON")); return; }
  const call = pending.get(message.id);
  if (!call) return;
  pending.delete(message.id);
  clearTimeout(call.timer);
  message.error ? call.reject(new Error(JSON.stringify(message.error))) : call.resolve(message.result);
});
function request(method, params) {
  return new Promise((resolve, reject) => {
    const id = ++serial;
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`MCP timeout: ${method}; ${stderr}`)); }, 180000);
    pending.set(id, { resolve, reject, timer });
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
  });
}
async function tool(name, args) {
  const result = await request("tools/call", { name, arguments: args });
  assert.ok(!result.isError, JSON.stringify(result));
  return (result.content ?? []).filter(block => block.type === "text").map(block => block.text).join("\n");
}
function nodeCount(text) { return Number(/^Nodes: (\d+)/m.exec(text)?.[1]); }

try {
  await request("initialize", { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "graphify-workspace-smoke", version: "1" } });
  child.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n");
  const inventory = await request("tools/list", {});
  for (const name of ["graph_stats", "get_node"]) assert.ok(inventory.tools.some(tool => tool.name === name), `Нет инструмента ${name}`);
  let failed = 0;
  for (const entry of entries) {
    try {
      const actualCount = nodeCount(await tool("graph_stats", { project_path: entry.project_path }));
      Object.assign(entry, JSON.parse(fs.readFileSync(path.join(root, config.workspace_directory, "registry.json"), "utf8")).repositories.find(item => item.name === entry.name));
      assert.equal(actualCount, entry.nodes);
      const graph = JSON.parse(fs.readFileSync(entry.graph, "utf8"));
      const source = graph.nodes.find(node => node.source_file && node.file_type === "code") ?? graph.nodes.find(node => node.source_file);
      assert.ok(source, "В графе нет source evidence");
      assert.ok((await tool("get_node", { project_path: entry.project_path, node_id: source.id })).includes(source.id));
      const known = {
        'slider-charts-control-plane': 'sourceSnapshot',
        'charts-autotests': 'runSubprocess',
        'slider-charts-qa-docs': 'conditional-formatting.md',
        'slider-charts-core': 'BarChartDataService',
        'slider-charts-ms-office': 'ThisAddIn_Startup',
        'slider-charts-office-js': 'sendUrlToServer',
        'slider-charts-server': 'LOCAL_SERVER_PORT_WS',
        'slider-charts-installers': 'wait_for_registration',
      }[entry.name];
      assert.ok(graph.nodes.some(node => String(node.label).includes(known)), `Нет известного символа ${known}`);
      // В обоих хостах VSTO обработчик называется ThisAddIn_Startup.
      const files = entry.name === 'slider-charts-ms-office'
        ? ['ExcelAddIn1/ThisAddIn.cs', 'PowerPointAddIn4/ThisAddIn.cs'] : [null];
      for (const file of files) {
        const question = file ? `${file}::${known}` : entry.name === 'slider-charts-qa-docs' ? 'search: conditional formatting' : known;
        const answer = await tool('query_graph', { project_path: entry.project_path, question, depth: 1, token_budget: 1500 });
        assert.ok(answer.includes(known) && (!file || answer.includes(file)), `query_graph не вернул ${question}: ${answer.slice(0,200)}`);
      }
      const neighbors = await tool('get_neighbors', { project_path: entry.project_path, node_id: source.id });
      assert.ok(neighbors.length > 0);
      const document = graph.nodes.find(node => node.id.startsWith("doc:"));
      if (entry.document_nodes > 0) {
        assert.ok(document, "В receipt есть Markdown, но нет узлов документов");
        assert.ok((await tool("get_node", { project_path: entry.project_path, node_id: document.id })).includes(document.id));
      }
      console.log(`${entry.name}: MCP PASS (${entry.nodes} узлов)`);
    } catch (error) { failed += 1; console.error(`${entry.name}: FAIL — ${error.message}`); }
  }
  const finalCount = nodeCount(await tool("graph_stats", {}));
  const finalDefault = JSON.parse(fs.readFileSync(path.join(root, config.workspace_directory, "registry.json"), "utf8")).repositories.find(entry => entry.name === defaultEntry.name);
  assert.equal(finalCount, finalDefault.nodes, "Default-граф изменился после переключения проектов");
  console.log(`GRAPHIFY WORKSPACE MCP: ${failed ? "FAIL" : "PASS"} projects=${entries.length} failed=${failed}`);
  process.exitCode = failed ? 1 : 0;
} catch (error) {
  console.error(`GRAPHIFY WORKSPACE MCP: FAIL — ${error.message}`);
  process.exitCode = 1;
} finally {
  rejectPending(new Error("MCP smoke завершён"));
  child.stdin.end();
  await new Promise(resolve => {
    if (child.exitCode !== null || child.signalCode !== null) { resolve(); return; }
    const timer = setTimeout(() => { child.kill(); resolve(); }, 3000);
    child.once("exit", () => { clearTimeout(timer); resolve(); });
  });
  lines.close();
}
