#!/usr/bin/env node
// Реальные read-only MCP-запросы для сессий, открытых до подключения Graphify.
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import path from 'node:path';
import { ROOT, declaration, repositoryPaths } from './graphify/paths.mjs';
import { stopBackend } from './graphify-mcp-proxy.mjs';

const [tool, repo, json = '{}'] = process.argv.slice(2);
const allowed = ['graph_stats', 'query_graph', 'get_node', 'get_neighbors', 'shortest_path'];
if (!allowed.includes(tool) || !repo || process.argv.length > 5) {
  console.error('Использование: node scripts/graphify-query.mjs <read-only-tool> <репозиторий> [JSON-аргументы]');
  process.exitCode = 1;
} else {
  let child, lines, timer;
  const pending = new Map();
  let serial = 0;
  try {
    const args = JSON.parse(json);
    if (!args || typeof args !== 'object' || Array.isArray(args) || 'project_path' in args) throw new Error('project_path задаётся только выбранным репозиторием');
    const { projectPath } = repositoryPaths(repo);
    child = spawn(process.execPath, [path.join(ROOT, declaration.launcher)], { cwd: ROOT, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    const fail = error => { for (const call of pending.values()) call.reject(error); pending.clear(); };
    child.on('error', fail);
    child.stdin.on('error', fail);
    child.on('exit', code => fail(new Error(`Graphify MCP exit ${code}`)));
    child.stderr.pipe(process.stderr);
    lines = createInterface({ input: child.stdout });
    lines.on('line', line => {
      try {
        const message = JSON.parse(line);
        const call = pending.get(message.id);
        if (!call) return;
        pending.delete(message.id);
        message.error ? call.reject(new Error(JSON.stringify(message.error))) : call.resolve(message.result);
      } catch (error) { fail(error); }
    });
    timer = setTimeout(() => fail(new Error('Graphify MCP timeout')), 240000);
    const request = (method, params) => new Promise((resolve, reject) => {
      const id = ++serial;
      pending.set(id, { resolve, reject });
      child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
    });
    await request('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'graphify-project-cli', version: '1' } });
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
    const inventory = await request('tools/list', {});
    if (!inventory.tools.some(item => item.name === tool)) throw new Error(`MCP tool недоступен: ${tool}`);
    const result = await request('tools/call', { name: tool, arguments: { ...args, project_path: projectPath } });
    console.log(JSON.stringify({ client_pid: process.pid, backend_proxy_pid: child.pid, tool, repository: repo, project_path: projectPath, result }));
    if (result.isError) process.exitCode = 1;
  } catch (error) { console.error(error.message); process.exitCode = 1; }
  finally { clearTimeout(timer); lines?.close(); await stopBackend(child); }
}
