// Реальный stdio project adapter: несколько запросов в одном процессе.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { ROOT } from '../../graphify/paths.mjs';
import { stopBackend } from '../../graphify-mcp-proxy.mjs';

test('MCP stdio: pages, tiny budgets, exact, stale, invalid, evicted, EOF cleanup', async t => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'graphify-context-'));
  const graphPath = path.join(root, 'graph.json');
  const graph = { graph: { source_sha: 'fixture', extraction_status: 'PARTIAL' }, nodes: [], links: [] };
  for (let index = 0; index < 16; index++) {
    graph.nodes.push({ id: `n${index}`, label: index < 2 ? 'shared()' : `node${index}()`, source_file: `${index}.ts`, source_location: index + 1 });
    if (index) graph.links.push({ source: 'n0', target: `n${index}`, relation: 'calls', context: 'call', confidence: 'EXTRACTED' });
  }
  graph.links.push({ source: 'n1', target: 'n0', relation: 'calls', confidence: 'INFERRED' });
  await fs.writeFile(graphPath, JSON.stringify(graph));
  const python = path.join(ROOT, '.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
  const child = spawn(python, [path.join(ROOT, 'scripts/graphify_mcp.py'), graphPath], {
    cwd: ROOT, stdio: ['pipe', 'pipe', 'pipe'], env: { ...process.env, GRAPHIFY_QUERY_LOG_DISABLE: '1' },
  });
  let errors = '', serial = 0;
  child.stderr.on('data', chunk => { errors += chunk; });
  const lines = createInterface({ input: child.stdout });
  const pending = new Map();
  lines.on('line', line => {
    const message = JSON.parse(line), entry = pending.get(message.id);
    if (!entry) return;
    pending.delete(message.id); clearTimeout(entry.timer);
    message.error ? entry.reject(new Error(JSON.stringify(message.error))) : entry.resolve(message.result);
  });
  child.on('exit', () => {
    for (const entry of pending.values()) { clearTimeout(entry.timer); entry.reject(new Error(errors)); }
    pending.clear();
  });
  t.after(async () => { lines.close(); await stopBackend(child); await fs.rm(root, { recursive: true, force: true }); });
  const request = (method, params) => new Promise((resolve, reject) => {
    const id = ++serial;
    const timer = setTimeout(() => reject(new Error('MCP timeout: ' + errors)), 20000);
    pending.set(id, { resolve, reject, timer });
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
  });
  await request('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'context-contract', version: '1' } });
  child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
  const inventory = await request('tools/list', {});
  assert.ok(inventory.tools.some(tool => tool.name === 'query_graph'));
  const query = async (question, token_budget = 1200, project_path) => {
    const result = await request('tools/call', { name: 'query_graph', arguments: { question, token_budget, depth: 1, ...(project_path ? { project_path } : {}) } });
    assert.ok(!result.isError, JSON.stringify(result));
    const text = result.content[0].text;
    assert.ok(text.length <= token_budget * 3);
    return text.startsWith('{') ? JSON.parse(text) : text;
  };
  assert.equal((await query('absent_symbol')).status, 'NO_MATCH');
  assert.equal((await query('shared')).status, 'AMBIGUOUS');
  assert.deepEqual((await query('1.ts::shared')).seeds, ['n1']);
  for (const budget of [0, 1, 10, 100]) await query('n0', budget);
  const first = await query('n0');
  assert.ok(first.next_question);
  let page = first, records = [], pages = 0;
  do {
    records.push(...page.records); pages++;
    assert.equal(page.offset, records.length - page.records.length);
    if (!page.next_question) break;
    page = await query(page.next_question);
  } while (pages < 100);
  assert.ok(pages > 1);
  assert.equal(records.length, 32);
  assert.deepEqual(records.map(record => record.record_index), Array.from({ length: 32 }, (_, index) => index));
  assert.ok(records.some(record => record.source === 'n1' && record.target === 'n0'));
  assert.deepEqual(page.counts.remaining, { edges: 0, nodes: 0 });
  assert.equal((await query('cursor:invalid')).status, 'INVALID_CURSOR');
  graph.graph.source_sha = 'changed';
  await fs.writeFile(graphPath, JSON.stringify(graph));
  assert.equal((await query(first.next_question)).status, 'STALE_CURSOR');
  for (let index = 2; index < 11; index++) await query(`n${index}`);
  assert.equal((await query(first.next_question)).status, 'EVICTED_CURSOR');
  await stopBackend(child);
  assert.notEqual(child.exitCode ?? child.signalCode, null);
});
