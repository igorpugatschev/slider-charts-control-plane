// Один и тот же QA-gate для standalone OpenCode и Codex.
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createRequire } from 'node:module';
import { runOwnedCli } from '../../scripts/graphify-freshness-hook.mjs';
import { opencodeV2Plugin } from '../../scripts/opencode/plugin-compat.mjs';
import { createTelemetryObserver } from '../../scripts/agent-telemetry/observer.mjs';
const require = createRequire(import.meta.url);
const { loadHookConfig } = require('../../scripts/codex-hooks/lib/config.js');
const { classifyPathAccess } = require('../../scripts/codex-hooks/lib/path-policy.js');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

export function createChartsHooks({ directory = root, run = runOwnedCli, observer = createTelemetryObserver() } = {}) {
  const config = loadHookConfig(path.join(root, 'configs/codex-hooks.slider-diagram.json'), { localDefaults: true, repoRoot: root });
  const observe = async (method, input) => {
    try { await observer[method](input); } catch { /* Изолирован только collector, не QA-gate. */ }
  };
  return {
    'chat.message': async () => {
      // Ошибка gate не маскируется и не превращается в успешный prompt.
      try {
        await run("node", [path.join(root, 'scripts/codex-hooks/run-codex-hook.js'), '--phase', 'pre-task'], { cwd: root });
      } catch(e) { throw new Error(`QA pre-task failed: ${e.stdout || e.stderr || e.message}`); }
    },
    'tool.execute.before': async (input, output) => {
      const tool = input.tool?.split('.').pop();
      const args = output.args ?? input.args ?? {};
      const operation = ['edit','write','apply_patch'].includes(tool) ? 'write' : ['read'].includes(tool) ? 'read' : null;
      if (!operation) {
        await observe('before', input);
        return;
      }
      const paths = [args.filePath, args.file_path, args.path].filter(p => typeof p === 'string');
      if (tool === 'apply_patch' && typeof args.patchText === 'string') {
        for (const match of args.patchText.matchAll(/^\*\*\* (?:Add|Update|Delete) File: (.+)$/gm)) paths.push(match[1]);
        for (const match of args.patchText.matchAll(/^\*\*\* Move to: (.+)$/gm)) paths.push(match[1]);
      }
      if (!paths.length) throw new Error('QA path gate: целевой путь не определён');
      for (const file of paths) {
        const target = path.isAbsolute(file) ? file : path.resolve(directory,file);
        const result = classifyPathAccess(target, operation, config);
        if (!result.allowed) throw new Error(`QA path gate: ${result.reason}`);
      }
      await observe('before', input);
    },
    'tool.execute.after': async input => { await observe('after', input); },
    'session.step': async event => { await observe('step', event); },
    dispose: async () => { await observe('close'); },
  };
}
export const ChartsQa = async context => createChartsHooks({ directory: context.directory ?? root });
export default opencodeV2Plugin('slider.charts-qa', ChartsQa);
