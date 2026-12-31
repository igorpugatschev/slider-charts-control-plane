#!/usr/bin/env node
// Единый переносимый вход в Graphify; конфиг настраивается отдельно от запуска.
import fs from 'node:fs/promises';
import { realpathSync } from 'node:fs';
import { runOwnedCli } from './graphify-freshness-hook.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT, resolveExecutable, validateGraph, declaration } from './graphify/paths.mjs';
export { resolveExecutable, validateGraph } from './graphify/paths.mjs';
function sections(root, node) {
  return Object.entries({ graphify: { command: JSON.stringify(node), args: JSON.stringify([path.join(root, declaration.launcher)]), cwd: JSON.stringify(root), enabled: 'true', startup_timeout_sec: '240', tool_timeout_sec: '240' } }).map(([name, fields]) => ({ header: `[mcp_servers.${name}]`, block: Object.entries(fields).map(([k,v]) => `${k} = ${v}\n`).join('') }));
}
async function tomlWriter(request) {
  const python = path.join(path.dirname(realpathSync(resolveExecutable('graphify'))), process.platform === 'win32' ? 'python.exe' : 'python');
  return (await runOwnedCli(python, [path.join(ROOT, 'scripts/graphify/toml_writer.py')], { input: JSON.stringify(request) })).stdout;
}
export async function configureText(original, root = ROOT, node = process.execPath) {
  return tomlWriter({ mode: 'text', original, sections: sections(root,node) });
}
export function configureHooks(original = {}, root = ROOT, node = process.execPath) {
  const config = structuredClone(original);
  config.hooks ??= {};
  const command = `${JSON.stringify(node)} ${JSON.stringify(path.join(root, 'scripts/graphify-freshness-hook.mjs'))} --ensure slider-charts-control-plane`;
  const previous = config.hooks.UserPromptSubmit ?? [];
  config.hooks.UserPromptSubmit = previous.map(group => ({ ...group, hooks: (group.hooks ?? []).filter(hook => !hook.command?.includes('graphify-freshness-hook.mjs')) })).filter(group => group.hooks.length);
  config.hooks.UserPromptSubmit.push({ hooks: [{ type: 'command', command, timeout: 180, statusMessage: 'Graphify: проверка свежести' }] });
  return config;
}
async function main() {
  const [mode] = process.argv.slice(2);
  if (mode === '--configure') {
    const file = path.join(ROOT, '.codex/config.toml');
    await fs.mkdir(path.dirname(file), { recursive: true });
    let original = ''; try { original = await fs.readFile(file, 'utf8'); } catch (e) { if (e.code !== 'ENOENT') throw e; }
    const hooksFile = path.join(ROOT, '.codex/hooks.json');
    let hooks = {}; try { hooks = JSON.parse(await fs.readFile(hooksFile, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; }
    const updatedHooks = JSON.stringify(configureHooks(hooks), null, 2) + '\n';
    await tomlWriter({ mode: 'write', config_path: file, sections: sections(ROOT,process.execPath) });
    const previousHooks = JSON.stringify(hooks, null, 2) + '\n';
    if (updatedHooks !== previousHooks) {
      if (Object.keys(hooks).length) await fs.writeFile(`${hooksFile}.before-graphify-${Date.now()}`, previousHooks, { mode: 0o600 });
      const temporary = `${hooksFile}.${process.pid}.tmp`;
      await fs.writeFile(temporary, updatedHooks, { mode: 0o600 }); await fs.rename(temporary,hooksFile);
    }
    console.log('Graphify включён, переподключите MCP');
  } else if (mode === '--check') {
    console.log(JSON.stringify({ executable: resolveExecutable('graphify-mcp'), nodes: validateGraph(path.join(ROOT, declaration.graph_directory, 'graph.json')) }));
  } else if (!mode) {
    const { serve } = await import('./graphify-mcp-proxy.mjs'); await serve();
  } else throw new Error('Использование: run-graphify-mcp.mjs [--configure|--check]');
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { await main(); } catch (e) { console.error(e.stderr || e.stdout || e.message); process.exitCode = 1; }
}
