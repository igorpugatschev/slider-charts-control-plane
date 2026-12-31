// E2 overlay: fail-closed контрактная сборка cross-repo overlay на literal-фикстурах.
// Графы только читаются; overlay — отдельный детерминированный артефакт.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { computeOverlay } from '../../graphify-overlay.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

const CORE_FILE = 'src/mediator.ts';
const OFFICE_FILE = 'Service/Comm.cs';
const LITERALS = {
  send: 'window.chrome.webview.postMessage(JSON.stringify(command));',
  receiveWeb: "window.chrome.webview.addEventListener('message', handler);",
  receiveHost: 'webview.WebMessageReceived += OnMessageReceived;',
  sendHost: '_webView.PostWebMessageAsJson(JsonConvert.SerializeObject(message));',
};
const ANCHORS = {
  'core->office': {
    description: 'web->host JSON строка',
    core: { node: 'core_postcommand', file: CORE_FILE, line: 3, surface_line: 4, literal: LITERALS.send },
    office: { node: 'office_setwebview', file: OFFICE_FILE, line: 2, surface_line: 3, literal: LITERALS.receiveHost, handler_node: 'office_onmessagereceived', handler_line: 8 },
  },
  'office->core': {
    description: 'host->web JSON',
    office: { node: 'office_sendmessage', file: OFFICE_FILE, line: 6, surface_line: 12, literal: LITERALS.sendHost },
    core: { node: 'core_constructor', file: CORE_FILE, line: 7, surface_line: 8, literal: LITERALS.receiveWeb, handler_node: 'core_handler', handler_line: 6 },
  },
};

async function fixture(t, mutate = {}) {
  const dir = await fs.mkdtemp(path.join(root, '.reports/graphify-parity/overlay-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const coreRoot = path.join(dir, 'core');
  const officeRoot = path.join(dir, 'office');
  await fs.mkdir(path.join(coreRoot, 'src'), { recursive: true });
  await fs.mkdir(path.join(officeRoot, 'Service'), { recursive: true });
  const coreSrc = ['class Mediator {', '\tpostCommand() {', '\t\t// send', `\t\t${LITERALS.send}`, '\t}', '\thandler() {}', '\tconstructor() {', `\t\t${LITERALS.receiveWeb}`, '\t}', '}'].join('\n') + '\n';
  const officeSrc = ['class Comm {', '\tSetWebView() {', `\t\t${LITERALS.receiveHost}`, '\t}', '\tSendMessage() {', '\t\t// indirection', '\t\t// send below', '\t\t// pad', '\t\t// pad', '\t\t// pad', '\t\t// pad', `\t\t${LITERALS.sendHost}`, '\t}', '\tOnMessageReceived() {}', '}'].join('\n') + '\n';
  await fs.writeFile(path.join(coreRoot, CORE_FILE), coreSrc);
  await fs.writeFile(path.join(officeRoot, OFFICE_FILE), officeSrc);
  const node = (id, file, loc) => ({ id, label: id, source_file: file, source_location: loc });
  const graphs = {
    'slider-charts-core': {
      directed: true, nodes: [node('core_postcommand', CORE_FILE, 'L3'), node('core_handler', CORE_FILE, 'L6'), node('core_constructor', CORE_FILE, 'L7')], links: [],
    },
    'slider-charts-ms-office': {
      directed: true, nodes: [node('office_setwebview', OFFICE_FILE, 'L2'), node('office_sendmessage', OFFICE_FILE, 'L6'), node('office_onmessagereceived', OFFICE_FILE, 'L8')], links: [],
    },
  };
  const sides = {};
  const registry = { repositories: [] };
  for (const [repo, graphRoot] of [['slider-charts-core', coreRoot], ['slider-charts-ms-office', officeRoot]]) {
    const graphPath = path.join(dir, `${repo}.graph.json`);
    const payload = mutate.graph?.[repo] ? await mutate.graph[repo](graphs[repo], graphPath) : graphs[repo];
    await fs.writeFile(graphPath, JSON.stringify(payload));
    const { createHash } = await import('node:crypto');
    const graph_sha256 = createHash('sha256').update(await fs.readFile(graphPath)).digest('hex');
    const entry = {
      name: repo, source_root: graphRoot, status: 'READY', freshness_status: 'CURRENT', dirty: false,
      source_sha: 'a'.repeat(40), source_fingerprint: { algorithm: 'sha256-git-visible-v1', sha256: 'f'.repeat(64) },
      graph: graphPath, graph_sha256, nodes: payload.nodes.length,
    };
    Object.assign(entry, mutate.entry?.[repo]?.(entry) || {});
    registry.repositories.push(entry);
    sides[repo] = { source_sha: entry.source_sha, source_fingerprint: entry.source_fingerprint, dirty: entry.dirty, graph_sha256, nodes: entry.nodes, graph_path: graphPath };
  }
  const contract = {
    schema_version: 1, frozen_before_implementation: true, contract_id: 'fixture-bridge',
    statement: 'fixture', sides, anchors: ANCHORS,
    validation_criteria: { fail_closed: true },
  };
  Object.assign(contract, mutate.contract?.(contract) || {});
  const contractPath = path.join(dir, 'contract.frozen.json');
  await fs.writeFile(contractPath, JSON.stringify(contract));
  const registryPath = path.join(dir, 'registry.json');
  await fs.writeFile(registryPath, JSON.stringify(registry));
  return { dir, contractPath, registryPath };
}

test('overlay: валидный контракт даёт детерминированный overlay без изменения графов', async t => {
  const f = await fixture(t);
  const first = computeOverlay({ contractPath: f.contractPath, registryPath: f.registryPath });
  assert.equal(first.status, 'OK');
  assert.equal(first.overlay.contract_id, 'fixture-bridge');
  assert.deepEqual(first.overlay.edges.map(e => e.direction).sort(), ['core->office', 'office->core']);
  for (const edge of first.overlay.edges) {
    assert.ok(edge.endpoints.length === 2, 'два endpoint на направление');
    for (const endpoint of edge.endpoints) assert.ok(endpoint.node && endpoint.file && endpoint.surface_line && endpoint.literal);
  }
  const again = computeOverlay({ contractPath: f.contractPath, registryPath: f.registryPath });
  assert.equal(again.status, 'OK');
  assert.deepEqual(again.overlay, first.overlay, 'byte-stable при неизменных входах');
});

test('overlay: dirty/stale/hash/anchor/line/literal/sha — каждое нарушение reject с причиной', async t => {
  const cases = [
    ['dirty source', await fixture(t, { entry: { 'slider-charts-core': e => ({ ...e, dirty: true }) } })],
    ['stale freshness', await fixture(t, { entry: { 'slider-charts-core': e => ({ ...e, freshness_status: 'STALE' }) } })],
    ['graph hash drift', await fixture(t, { entry: { 'slider-charts-ms-office': e => ({ ...e, graph_sha256: '0'.repeat(64) }) } })],
    ['missing anchor node', await fixture(t, { graph: { 'slider-charts-core': async def => { const g = JSON.parse(JSON.stringify(def)); g.nodes = g.nodes.filter(n => n.id !== 'core_postcommand'); return g; } } })],
    ['anchor line drift', await fixture(t, { graph: { 'slider-charts-ms-office': async def => { const g = JSON.parse(JSON.stringify(def)); g.nodes.find(n => n.id === 'office_sendmessage').source_location = 'L99'; return g; } } })],
    ['source sha mismatch', await fixture(t, { contract: c => ({ ...c, sides: { ...c.sides, 'slider-charts-core': { ...c.sides['slider-charts-core'], source_sha: 'b'.repeat(40) } } }) })],
  ];
  for (const [label, f] of cases) {
    const result = computeOverlay({ contractPath: f.contractPath, registryPath: f.registryPath });
    assert.equal(result.status, 'REJECT', label);
    assert.ok(result.reason && result.reason.length > 0, `${label}: причина пустая`);
  }
});

test('overlay: literal surface в исходнике изменён -> reject', async t => {
  const f = await fixture(t);
  const target = path.join(f.dir, 'core', CORE_FILE);
  await fs.writeFile(target, (await fs.readFile(target, 'utf8')).replace(LITERALS.send, 'postMessage(1);'));
  const result = computeOverlay({ contractPath: f.contractPath, registryPath: f.registryPath });
  assert.equal(result.status, 'REJECT');
  assert.match(result.reason, /literal/);
});

// E3: схема версий контракта. Миграция = новая schema_version + явный reject
// старых форматов; overlay-потребители обязаны проверять schema_version вывода.
test('overlay: неподдерживаемая или отсутствующая версия схемы контракта -> reject', async t => {
  const future = await fixture(t, { contract: c => ({ ...c, schema_version: 2 }) });
  const bumped = computeOverlay({ contractPath: future.contractPath, registryPath: future.registryPath });
  assert.equal(bumped.status, 'REJECT');
  assert.match(bumped.reason, /schema_version/);

  const legacy = await fixture(t, { contract: c => ({ ...c, schema_version: undefined }) });
  const missing = computeOverlay({ contractPath: legacy.contractPath, registryPath: legacy.registryPath });
  assert.equal(missing.status, 'REJECT');
  assert.match(missing.reason, /schema_version/);
});

// E3: portable project-local вызов — CLI работает с относительными путями из
// cwd проекта, без глобальных путей; вывод побайтово равен absolute-вызову.
test('overlay: CLI с относительными путями из cwd проекта даёт тот же артефакт', { skip: process.platform === 'win32' ? 'POSIX spawn fixture; Windows NOT_RUN' : false }, async t => {
  const f = await fixture(t);
  const { execFile } = await import('node:child_process');
  const { promisify } = await import('node:util');
  const run = promisify(execFile);
  const absoluteOut = path.join(f.dir, 'overlay-absolute.json');
  await run(process.execPath, [path.join(root, 'scripts/graphify-overlay.mjs'), f.contractPath, f.registryPath, absoluteOut]);
  const relativeOut = path.join(f.dir, 'overlay-relative.json');
  await run(process.execPath, [path.join(root, 'scripts/graphify-overlay.mjs'), 'contract.frozen.json', 'registry.json', 'overlay-relative.json'], { cwd: f.dir });
  assert.equal(await fs.readFile(relativeOut, 'utf8'), await fs.readFile(absoluteOut, 'utf8'), 'относительный вызов побайтово идентичен');
  const overlay = JSON.parse(await fs.readFile(relativeOut, 'utf8'));
  assert.equal(overlay.schema_version, 1);
});
