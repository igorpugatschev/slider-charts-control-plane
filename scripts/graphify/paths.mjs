// Разрешение локальных путей без переноса абсолютных настроек между ПК.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const declaration = JSON.parse(fs.readFileSync(path.join(ROOT, 'configs/mcp/graphify.json'), 'utf8'));
export function localOptions(root = ROOT) {
  const file = path.join(root, 'configs/mcp/graphify.local.json');
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
}
export function workspaceRoot(root = ROOT, options = localOptions(root)) {
  if (options.workspace_root) return fs.realpathSync(options.workspace_root);
  const common = execFileSync('git', ['-C', root, 'rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8', windowsHide: true }).trim();
  return path.dirname(path.dirname(fs.realpathSync(common)));
}
export function repositoryPaths(name, root = ROOT, config = declaration, options = localOptions(root)) {
  if (!config.repositories.includes(name) || path.basename(name) !== name || name.includes('..')) throw new Error('Репозиторий не входит в workspace');
  const source = options.source_roots?.[name] ?? (name === 'slider-charts-control-plane' ? root : path.join(workspaceRoot(root, options), name));
  const projectPath = path.resolve(root, config.workspace_directory, name);
  return { source: fs.realpathSync(source), projectPath, graph: path.join(projectPath, config.project_graph_directory, 'graph.json') };
}
export function resolveExecutable(name, { root = ROOT, home = os.homedir(), platform = process.platform, env = process.env } = {}) {
  const local = localOptions(root);
  const override = env[name === 'graphify-mcp' ? 'GRAPHIFY_MCP_EXECUTABLE' : 'GRAPHIFY_EXECUTABLE'] ?? local[name === 'graphify-mcp' ? 'mcp_executable' : 'executable'];
  const executable = platform === 'win32' ? `${name}.exe` : name;
  const candidates = override ? [override] : [path.join(root, '.venv', platform === 'win32' ? 'Scripts' : 'bin', executable), path.join(home, '.local/bin', executable), ...(env.PATH ?? '').split(platform === 'win32' ? ';' : ':').filter(Boolean).map(p => path.join(p, executable))];
  const found = candidates.find(p => fs.existsSync(p) && fs.statSync(p).isFile());
  if (!found) throw new Error(`GRAPHIFY BLOCKED: не найден ${name}; нужен локальный Python runtime`);
  return path.resolve(found);
}
export function validateGraph(file) {
  const graph = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!Array.isArray(graph.nodes) || !graph.nodes.length || !Array.isArray(graph.links ?? graph.edges)) throw new Error('Граф пуст или повреждён');
  const ids = new Set(graph.nodes.map(n => n.id));
  if (ids.size !== graph.nodes.length || graph.nodes.some(n => typeof n.id !== 'string')) throw new Error('Неуникальные ID узлов');
  for (const e of graph.links ?? graph.edges) if (!ids.has(e.source) || !ids.has(e.target)) throw new Error('Ребро ссылается на отсутствующий узел');
  return graph.nodes.length;
}

export function resolveRuntime() {
  const cli = resolveExecutable('graphify');
  const backend = resolveExecutable('graphify-mcp');
  if (path.dirname(fs.realpathSync(cli)) !== path.dirname(fs.realpathSync(backend))) throw new Error('Graphify CLI и MCP должны принадлежать одному runtime');
  return { cli, backend };
}
