#!/usr/bin/env node
// E2: fail-closed cross-repo overlay по замороженному контракту.
// Читает два registry-графа и E-contract.frozen.json; любое несоответствие —
// reject с явной причиной. Графы не изменяются; overlay — отдельный
// детерминированный артефакт. Это статическая literal protocol surface,
// не runtime IPC/COM/host lifecycle доказательство.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

const SHA256 = (data) => createHash('sha256').update(data).digest('hex');

// Этап 1: registry/identity/freshness/hash каждой стороны против контракта.
function sideProblems(contract, entries) {
  const problems = [];
  for (const [repo, side] of Object.entries(contract.sides)) {
    const entry = entries.get(repo);
    if (!entry) { problems.push(`${repo}: отсутствует в registry`); continue; }
    if (entry.status !== 'READY') problems.push(`${repo}: status=${entry.status}`);
    if (entry.freshness_status !== 'CURRENT') problems.push(`${repo}: freshness=${entry.freshness_status}`);
    if (entry.dirty) problems.push(`${repo}: dirty source`);
    if (entry.source_sha !== side.source_sha) problems.push(`${repo}: source_sha ${entry.source_sha} != frozen ${side.source_sha}`);
    const fpEntry = entry.source_fingerprint?.sha256;
    if (fpEntry !== side.source_fingerprint?.sha256) problems.push(`${repo}: fingerprint ${fpEntry} != frozen`);
    const liveHash = SHA256(fs.readFileSync(entry.graph));
    if (liveHash !== entry.graph_sha256) problems.push(`${repo}: live graph hash != registry ${entry.graph_sha256}`);
    if (entry.graph_sha256 !== side.graph_sha256) problems.push(`${repo}: registry graph hash != frozen`);
  }
  return problems;
}

const REPO_OF_SIDE = { core: 'slider-charts-core', office: 'slider-charts-ms-office' };

// Проверка одного anchor-узла: существование, строка, файл.
export function anchorNodeProblems(direction, repo, nodes, side, key) {
  const problems = [];
  const nodeId = side[key];
  if (!nodeId) return problems;
  const node = nodes.get(nodeId);
  if (!node) { problems.push(`${direction}/${repo}: узел ${nodeId} отсутствует в графе`); return problems; }
  const expectedLine = `L${key === 'handler_node' ? side.handler_line : side.line}`;
  if (node.source_location !== expectedLine) problems.push(`${direction}/${repo}/${nodeId}: ${node.source_location} != ${expectedLine}`);
  if (node.source_file !== side.file) problems.push(`${direction}/${repo}/${nodeId}: file ${node.source_file} != ${side.file}`);
  return problems;
}

// Проверка literal protocol surface в текущем исходнике стороны.
function literalProblems(direction, repo, entry, side) {
  const problems = [];
  const filePath = path.join(entry.source_root, side.file);
  if (!fs.existsSync(filePath)) return [`${direction}/${repo}: исходник ${side.file} недоступен`];
  const line = fs.readFileSync(filePath, 'utf8').split('\n')[side.surface_line - 1] || '';
  if (!line.includes(side.literal)) problems.push(`${direction}/${repo}: literal surface L${side.surface_line} не совпадает`);
  return problems;
}

// Этап 2: anchors обеих сторон — узлы, строки, файлы, literal поверхность.
function anchorEdges(contract, entries) {
  const problems = [];
  const edges = [];
  for (const [direction, payload] of Object.entries(contract.anchors)) {
    const endpoints = [];
    for (const sideName of ['core', 'office']) {
      const side = payload[sideName];
      if (!side) continue;
      const repo = REPO_OF_SIDE[sideName];
      const entry = entries.get(repo);
      const graph = JSON.parse(fs.readFileSync(entry.graph, 'utf8'));
      const nodes = new Map(graph.nodes.map(node => [node.id, node]));
      for (const key of ['node', 'handler_node']) problems.push(...anchorNodeProblems(direction, repo, nodes, side, key));
      if (side.node) {
        problems.push(...literalProblems(direction, repo, entry, side));
        endpoints.push({ node: side.node, file: side.file, surface_line: side.surface_line, literal: side.literal });
      }
    }
    if (!problems.length) edges.push({ direction, description: payload.description, endpoints });
  }
  return { problems, edges };
}

export function computeOverlay({ contractPath, registryPath }) {
  const contract = JSON.parse(fs.readFileSync(contractPath, 'utf8'));
  // E3: fail-closed миграция схемы — поддерживается только schema_version 1.
  if (contract.schema_version !== 1) {
    return { status: 'REJECT', reason: `contract schema_version ${contract.schema_version ?? 'отсутствует'} != 1; поддерживается только 1` };
  }
  const registry = JSON.parse(fs.readFileSync(registryPath, 'utf8'));
  const entries = new Map(registry.repositories.map(entry => [entry.name, entry]));
  const problems = [...sideProblems(contract, entries)];
  if (problems.length) return { status: 'REJECT', reason: problems.join('; ') };
  const proof = anchorEdges(contract, entries);
  if (proof.problems.length) return { status: 'REJECT', reason: proof.problems.join('; ') };
  return { status: 'OK', overlay: buildOverlay(contract, proof.edges) };
}

// Этап 3: детерминированный артефакт из доказанных рёбер.
function buildOverlay(contract, edges) {
  return {
    schema_version: 1,
    contract_id: contract.contract_id,
    statement: contract.statement,
    generated_from: Object.fromEntries(Object.entries(contract.sides).map(([repo, side]) => [repo, {
      source_sha: side.source_sha, graph_sha256: side.graph_sha256, nodes: side.nodes,
    }])),
    edges,
  };
}

function main() {
  const [contractPath, registryPath, outPath] = process.argv.slice(2);
  if (!contractPath || !registryPath || !outPath) {
    console.error('Использование: node scripts/graphify-overlay.mjs <contract.frozen.json> <registry.json> <overlay-out.json>');
    process.exitCode = 2;
    return;
  }
  const result = computeOverlay({ contractPath, registryPath });
  if (result.status !== 'OK') {
    console.error(JSON.stringify({ status: 'REJECT', reason: result.reason }));
    process.exitCode = 1;
    return;
  }
  const payload = JSON.stringify(result.overlay, null, 2) + '\n';
  const previous = fs.existsSync(outPath) ? fs.readFileSync(outPath, 'utf8') : null;
  fs.writeFileSync(outPath, payload);
  console.log(JSON.stringify({ status: 'OK', overlay: outPath, byte_stable: previous === null || previous === payload, edges: result.overlay.edges.length }));
}

if (process.argv[1] && process.argv[1].endsWith('graphify-overlay.mjs')) main();
