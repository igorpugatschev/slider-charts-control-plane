// Freshness перед каждым tools/call, без внешней модели и vector database.
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { ensureFresh, formatGraphifyFailure, selectRepository } from './graphify-freshness-hook.mjs';
import { ROOT, declaration, localOptions, resolveRuntime } from './graphify/paths.mjs';
import path from 'node:path';

export function backendPlan() {
  // Явный legacy override сохраняется; штатный путь — version-pinned adapter B.
  if (process.env.GRAPHIFY_MCP_EXECUTABLE || localOptions().mcp_executable) return { command: resolveRuntime().backend, args: [] };
  return {
    command: process.env.GRAPHIFY_PYTHON ?? path.join(ROOT, '.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python'),
    args: [path.join(ROOT, 'scripts/graphify_mcp.py')],
  };
}

export async function routeRequest(message, ensure, forward, reply) {
  if (message.method === 'tools/call') {
    try { await ensure(selectRepository(message.params?.arguments?.project_path)); }
    catch (error) {
      reply({ jsonrpc: '2.0', id: message.id, result: { isError: true, content: [{ type: 'text', text: formatGraphifyFailure(error) }] } });
      return;
    }
  }
  forward(message);
}

export async function stopBackend(child, graceMs = 2000) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  const done = once(child, 'exit');
  child.stdin.end();
  const term = setTimeout(() => child.kill('SIGTERM'), graceMs);
  const kill = setTimeout(() => child.kill('SIGKILL'), graceMs + 1000);
  try { await done; } finally { clearTimeout(term); clearTimeout(kill); }
}

export async function serve(options = {}) {
  const source = options.input ?? process.stdin;
  const output = options.output ?? process.stdout;
  const errorOutput = options.errorOutput ?? process.stderr;
  const ensure = options.ensure ?? ensureFresh;
  const shutdown = new AbortController();
  let child, active, queue = Promise.resolve();
  const input = createInterface({ input: source });
  const stop = () => { shutdown.abort(); active?.controller.abort(); input.close(); };
  // Эти обработчики действуют уже во время initial ensure, до запуска backend.
  input.once('close', stop);
  process.on('SIGINT', stop); process.on('SIGTERM', stop);
  const reply = data => output.write(JSON.stringify(data) + '\n');
  const ready = (async () => {
    errorOutput.write(await ensure('slider-charts-control-plane', { signal: shutdown.signal }));
    if (shutdown.signal.aborted) return;
    const backend = options.command ? { command: options.command, args: [] } : backendPlan();
    child = spawn(backend.command, options.args ?? [...backend.args, path.join(ROOT, declaration.graph_directory, 'graph.json')], {
      cwd: ROOT, env: { ...process.env, GRAPHIFY_OUT: declaration.project_graph_directory, GRAPHIFY_QUERY_LOG_DISABLE: '1', GRAPHIFY_MAX_CONTEXTS: '2', GRAPHIFY_MAX_WORKERS: '2' },
      stdio: ['pipe','pipe','pipe'], windowsHide: true,
    });
    child.stdout.pipe(output, { end: false }); child.stderr.pipe(errorOutput, { end: false });
    child.stdin.on('error', e => { errorOutput.write(e.message); stop(); });
    child.once('exit', code => { if (code && !shutdown.signal.aborted) process.exitCode = code; input.close(); });
    child.once('error', e => { errorOutput.write(e.message); process.exitCode = 1; input.close(); });
  })();
  // Cancellation и EOF обрабатываются независимо от очереди source-запросов.
  input.on('line', line => {
    if (!line.trim()) return;
    let message;
    try { message = JSON.parse(line); } catch { reply({jsonrpc:'2.0',id:null,error:{code:-32700,message:'Parse error'}}); return; }
    if (message.method === 'notifications/cancelled') {
      if (active?.id === message.params?.requestId) active.controller.abort();
      else if (child && !child.stdin.destroyed) child.stdin.write(JSON.stringify(message) + '\n');
      return;
    }
    queue = queue.then(async () => {
      await ready;
      if (shutdown.signal.aborted || !child || child.stdin.destroyed) return;
      const controller = new AbortController();
      active = { id: message.id, controller };
      try {
        await routeRequest(message, async name => errorOutput.write(await ensure(name, { signal: controller.signal })),
          data => child.stdin.write(JSON.stringify(data) + '\n'), reply);
      } finally { active = undefined; }
    });
    queue.catch(e => { if (!shutdown.signal.aborted) { errorOutput.write(e.message); process.exitCode = 1; } input.close(); });
  });
  try {
    await ready;
    if (!shutdown.signal.aborted) await once(input, 'close');
    await queue;
  } catch (e) { if (!shutdown.signal.aborted) throw e; }
  finally {
    stop(); input.close(); await stopBackend(child, options.graceMs);
    process.off('SIGINT',stop); process.off('SIGTERM',stop);
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await serve();
