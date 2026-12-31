#!/usr/bin/env node
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CONTRACT, SCHEMA_VERSION, WorkspaceError, createWorkspace,
} from './workspace.mjs';
import { commitExact } from './git.mjs';
import { runWithProvenance } from './provenance.mjs';

const require = createRequire(import.meta.url);
const { loadHookConfig } = require('../codex-hooks/lib/config.js');
const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const configPath = path.join(projectRoot, 'configs/codex-hooks.slider-diagram.json');
const RETRY_CODES = new Set(['STALE_BASE', 'HEAD_CHANGED', 'FOREIGN_STAGED', 'LEASE_BUSY', 'TASK_BUSY', 'CANCELLED']);
const ACTIONS = new Set(['status', 'register', 'read', 'write', 'delete', 'commit', 'test-run']);
const COMMON = new Set(['--root', '--session', '--task']);
const OPTIONS = {
  status: new Set(['--root']),
  register: new Set([...COMMON, '--scope', '--report', '--ttl-ms', '--status']),
  read: new Set([...COMMON, '--path']),
  write: new Set([...COMMON, '--path', '--expected', '--content-base64', '--wait-ms', '--recovery-grace-ms']),
  delete: new Set([...COMMON, '--path', '--expected', '--wait-ms', '--recovery-grace-ms']),
  commit: new Set([...COMMON, '--head', '--inputs-base64', '--message-base64', '--wait-ms', '--recovery-grace-ms']),
  'test-run': new Set([...COMMON, '--inputs-base64', '--command-base64']),
};

function fail(code) { throw new WorkspaceError(code); }
function envelope(command, status, body = {}) {
  return { contract: CONTRACT, schemaVersion: SCHEMA_VERSION, command: command ?? 'unknown', status, ...body };
}
function integer(value, minimum, maximum, code = 'INVALID_ARGUMENT') {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) fail(code);
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < minimum || number > maximum) fail(code);
  return number;
}
function exactBase64(value) {
  if (typeof value !== 'string' || value.length > 2 * 1024 * 1024 || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)) fail('INVALID_CONTENT');
  const bytes = Buffer.from(value, 'base64');
  if (bytes.toString('base64') !== value) fail('INVALID_CONTENT');
  return bytes;
}
function base64Json(value) {
  const bytes = exactBase64(value);
  if (bytes.length > 1024 * 1024) fail('INPUT_TOO_LARGE');
  try { return JSON.parse(bytes.toString('utf8')); }
  catch { fail('INVALID_CONTENT'); }
}

function parse(argv) {
  const [action, ...rest] = argv;
  if (!ACTIONS.has(action)) fail('CLI_USAGE');
  const values = new Map();
  for (let index = 0; index < rest.length; index += 2) {
    const flag = rest[index], value = rest[index + 1];
    if (!OPTIONS[action].has(flag) || value === undefined || !flag.startsWith('--')) fail('CLI_USAGE');
    if (flag !== '--scope' && values.has(flag)) fail('CLI_USAGE');
    const current = values.get(flag) ?? [];
    current.push(value); values.set(flag, current);
  }
  const one = flag => values.get(flag)?.[0];
  if (!one('--root')) fail('CLI_USAGE');
  if (action !== 'status' && (!one('--session') || !one('--task'))) fail('CLI_USAGE');
  return { action, values, one };
}

function writableRoots() {
  const config = loadHookConfig(configPath, { localDefaults: true, repoRoot: projectRoot });
  return Object.values(config.workspace)
    .filter(workspace => ['read-write', 'full'].includes(workspace.access))
    .map(workspace => workspace.path);
}

async function execute(parsed) {
  const root = path.resolve(parsed.one('--root'));
  const sessionID = parsed.one('--session') ?? 'status-reader';
  const taskID = parsed.one('--task') ?? 'status-reader';
  const workspace = await createWorkspace({ root, sessionID, taskID, allowedRoots: writableRoots() });
  const action = parsed.action;
  if (action === 'status') return envelope(action, 'OK', await workspace.status());
  if (action === 'register') {
    const record = await workspace.register({
      scope: parsed.values.get('--scope'), report: parsed.one('--report'),
      ttlMs: parsed.one('--ttl-ms') === undefined ? undefined : integer(parsed.one('--ttl-ms'), 1, 86_400_000),
      status: parsed.one('--status'),
    });
    return envelope(action, 'OK', { task: record });
  }
  if (action === 'read') {
    const result = await workspace.read(parsed.one('--path'));
    return envelope(action, 'OK', { path: result.path, revision: result.revision, contentBase64: result.bytes?.toString('base64') ?? null });
  }
  if (action === 'commit') {
    const result = await commitExact(workspace, {
      expectedHead: parsed.one('--head'), inputs: base64Json(parsed.one('--inputs-base64')),
      message: exactBase64(parsed.one('--message-base64')).toString('utf8'),
      waitMs: parsed.one('--wait-ms') === undefined ? undefined : integer(parsed.one('--wait-ms'), 0, 60_000),
      recoveryGraceMs: parsed.one('--recovery-grace-ms') === undefined ? undefined : integer(parsed.one('--recovery-grace-ms'), 0, 86_400_000),
    });
    return envelope(action, 'OK', { result, commit: result.commit, parent: result.parent, paths: result.paths, revisions: result.revisions });
  }
  if (action === 'test-run') {
    const command = base64Json(parsed.one('--command-base64'));
    if (!command || typeof command !== 'object' || Array.isArray(command)) fail('INVALID_COMMAND');
    const result = await runWithProvenance(workspace, {
      inputs: base64Json(parsed.one('--inputs-base64')),
      executable: command.executable, args: command.args, cwd: command.cwd,
    });
    return envelope(action, 'OK', { result });
  }
  const options = {
    expectedRevision: parsed.one('--expected'),
    waitMs: parsed.one('--wait-ms') === undefined ? undefined : integer(parsed.one('--wait-ms'), 0, 60_000),
    recoveryGraceMs: parsed.one('--recovery-grace-ms') === undefined ? undefined : integer(parsed.one('--recovery-grace-ms'), 0, 86_400_000),
  };
  if (action === 'write') options.bytes = exactBase64(parsed.one('--content-base64'));
  const result = action === 'write'
    ? await workspace.write(parsed.one('--path'), options)
    : await workspace.delete(parsed.one('--path'), options);
  return envelope(action, 'OK', result);
}

export async function main(argv = process.argv.slice(2)) {
  let action = 'unknown';
  try {
    const parsed = parse(argv); action = parsed.action;
    const result = await execute(parsed);
    process.stdout.write(`${JSON.stringify(result)}\n`);
    if (action === 'test-run' && result.result.status !== 'PASS') process.exitCode = 3;
  } catch (error) {
    const code = error instanceof WorkspaceError ? error.code : 'INTERNAL_ERROR';
    process.stdout.write(`${JSON.stringify(envelope(action, 'ERROR', { code }))}\n`);
    process.exitCode = RETRY_CODES.has(code) ? 2 : 1;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
