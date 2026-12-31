// Адресный hook: обслуживает кэш; stdout backend MCP остаётся JSON-RPC.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT, declaration, repositoryPaths } from './graphify/paths.mjs';
import { runOwnedProcess } from './graphify/owned-process.mjs';
export function runOwnedCli(command, args, { cwd, env, timeout = 180000, cleanupGraceMs = 2000, signal, input, onStdout, onStderr } = {}) {
  return runOwnedProcess(command, args, {
    cwd, env, timeoutMs: timeout, cleanupGraceMs, signal, input, onStdout, onStderr, phase: 'external-supervisor',
  });
}
export function graphifyFailureDetails(error) {
  for (const text of [error?.stderr, error?.stdout]) {
    const lines = String(text ?? '').split(/\r?\n/).reverse();
    for (const line of lines) {
      try {
        const parsed = JSON.parse(line.trim());
        if (parsed?.reason_code) return parsed;
      } catch { /* diagnostic text, not a receipt */ }
    }
  }
  return {
    status: 'FALLBACK_REQUIRED',
    reason_code: error?.reason_code ?? 'GRAPHIFY_REFRESH_FAILED',
    phase: error?.phase ?? 'refresh',
    cleanup: error?.cleanup ?? 'UNKNOWN',
    message: error?.message ?? String(error),
  };
}
export function formatGraphifyFailure(error) {
  return `FALLBACK_REQUIRED: ${JSON.stringify(graphifyFailureDetails(error))}`;
}
export function selectRepository(projectPath, root = ROOT, config = declaration) {
  if (!projectPath) return 'slider-charts-control-plane';
  const wanted = path.resolve(projectPath);
  const name = config.repositories.find(name => path.resolve(root, config.workspace_directory, name) === wanted);
  if (!name) throw new Error('project_path не зарегистрирован: используйте центральный registry');
  return name;
}
export async function ensureFresh(name = 'slider-charts-control-plane', { root = ROOT, timeout = 180000, cleanupGraceMs = 2000, signal } = {}) {
  repositoryPaths(name, root);
  const result = await runOwnedCli(process.execPath, [path.join(root, 'scripts/graphify-workspace.mjs'), '--ensure', name], {
    cwd: root,
    env: { ...process.env, GRAPHIFY_REFRESH_TIMEOUT_MS: String(timeout), GRAPHIFY_CLEANUP_GRACE_MS: String(cleanupGraceMs) },
    timeout: timeout + cleanupGraceMs + 5000,
    cleanupGraceMs,
    signal,
  });
  return result.stdout;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [flag, name] = process.argv.slice(2);
  if (flag !== '--ensure' || !name) { console.error('Использование: --ensure <repo>'); process.exitCode = 1; }
  else try { process.stdout.write(await ensureFresh(name)); }
  catch (error) { console.error(formatGraphifyFailure(error)); process.exitCode = 1; }
}
