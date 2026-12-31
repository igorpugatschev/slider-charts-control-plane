import os from 'node:os';
import path from 'node:path';
import { readdir, lstat, realpath, statfs } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createRequire } from 'node:module';
import { observation, validateSnapshot } from './contract.mjs';
import { readBytes, readJson, readConfig, plainPath, parseJson, digest, errorCode, fail } from './safety.mjs';

const execute = promisify(execFile);
const { resolveLocalWorkspaces } = createRequire(import.meta.url)('../codex-hooks/lib/config.js');
const safeId = value => typeof value === 'string' && /^(?:@[a-z0-9_.-]+\/)?[a-z0-9_.-]{1,100}$/i.test(value);
const safeVersion = value => typeof value === 'string' && /^v?\d+\.\d+(?:\.\d+)?[a-zA-Z0-9.+_-]*$/.test(value);
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const code = error => error.code === 'ENOENT' ? 'NOT_FOUND' : errorCode(error).replace('ENV_DOCTOR_', '');
async function command(file, args, cwd) {
  const result = await execute(file, args, { cwd, windowsHide: true, timeout: 4000, maxBuffer: 256 * 1024,
    env: { ...process.env, NODE_OPTIONS: '', GIT_OPTIONAL_LOCKS: '0', npm_config_update_notifier: 'false' } });
  return result.stdout.trim();
}
async function maybeText(file) {
  try { return (await readBytes(file)).toString('utf8'); }
  catch (error) { if (error.code === 'ENOENT') return null; throw error; }
}
async function dirs(root) {
  await plainPath(root);
  const entries = await readdir(root, { withFileTypes: true });
  if (entries.length > 4000) fail('INPUT_TOO_LARGE');
  return entries.sort((a, b) => a.name.localeCompare(b.name));
}
async function repository(root) {
  const sha = await command('git', ['--no-optional-locks', '-C', root, 'rev-parse', 'HEAD'], root);
  if (!/^[a-f0-9]{40,64}$/.test(sha)) fail('PROBE_INVALID');
  const dirty = Boolean(await command('git', ['--no-optional-locks', '-C', root, 'status', '--porcelain', '--untracked-files=normal'], root));
  return { sha, dirty };
}
async function dependencies(root) {
  const lock = await readBytes(path.join(root, 'package-lock.json'));
  const manifestBytes = await readBytes(path.join(root, 'package.json'));
  const manifest = parseJson(manifestBytes);
  const data = parseJson(lock);
  if (!record(data.packages)) fail('LOCK_INVALID');
  const installed = []; let incomplete = false;
  const packages = Object.keys(data.packages).filter(Boolean).sort();
  if (packages.length > 4000) fail('INPUT_TOO_LARGE');
  for (const name of packages) {
    if (!/^node_modules\/(?:[a-zA-Z0-9_@.-]+\/)*[a-zA-Z0-9_.-]+$/.test(name) || name.split('/').includes('..')) fail('LOCK_INVALID');
    try { installed.push([name, digest(await readBytes(path.join(root, name, 'package.json'), 256 * 1024))]); }
    catch (error) { incomplete = true; installed.push([name, code(error)]); }
  }
  const selected = record(manifest.engines) ? Object.fromEntries(['node', 'npm'].filter(key => manifest.engines[key] !== undefined).map(key => [key, manifest.engines[key]])) : null;
  const nvmrc = (await maybeText(path.join(root, '.nvmrc')))?.trim() ?? null;
  return { value: { lockSha256: digest(lock), manifestSha256: digest(manifestBytes), installedSha256: digest(JSON.stringify(installed)),
    packages: packages.length, engines: selected, nvmrc }, incomplete };
}
async function npmVersion(root) {
  // Не исполнять .cmd через shell и не использовать npx (оно может устанавливать).
  if (process.platform !== 'win32') return command('npm', ['--version'], root);
  const candidates = [path.join(path.dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js'),
    ...(process.env.PATH ?? '').split(path.delimiter).filter(Boolean).map(dir => path.join(dir, 'node_modules/npm/bin/npm-cli.js'))];
  for (const candidate of candidates) {
    try { await plainPath(candidate); if ((await lstat(candidate)).isFile()) return command(process.execPath, [candidate, '--version'], root); }
    catch { /* Следующий установленный runtime, без загрузки пакета. */ }
  }
  fail('PROBE_UNAVAILABLE');
}
async function packageVersion(file) {
  const value = (await readJson(file)).version;
  if (!safeVersion(value)) fail('PROBE_INVALID');
  return value;
}
async function graphifyVersion(root) {
  const base = process.platform === 'win32' ? path.join(root, '.venv/Lib/site-packages') : path.join(root, '.venv/lib');
  const candidates = process.platform === 'win32' ? [base] : (await dirs(base)).filter(entry => entry.isDirectory() && /^python\d+\.\d+$/.test(entry.name)).map(entry => path.join(base, entry.name, 'site-packages'));
  const found = [];
  for (const site of candidates) for (const entry of await dirs(site)) {
    if (!/^graphifyy-[\d.]+\.dist-info$/.test(entry.name) || !entry.isDirectory()) continue;
    const raw = (await readBytes(path.join(site, entry.name, 'METADATA'))).toString('utf8');
    const version = /^Version: (\S+)\r?$/m.exec(raw)?.[1];
    if (!safeVersion(version)) fail('PROBE_INVALID');
    found.push(version);
  }
  if (found.length !== 1) fail(found.length ? 'VERSION_AMBIGUOUS' : 'PROBE_UNAVAILABLE');
  return found[0];
}
async function graphifyReceipt(root) {
  const data = await readJson(path.join(root, '.reports/graphify/workspace/registry.json'));
  const entries = data.repositories?.filter(entry => entry.name === 'slider-charts-control-plane');
  if (entries?.length !== 1) fail('RECEIPT_MISSING');
  const entry = entries[0];
  return { schemaVersion: entry.schema_version, freshness: entry.freshness_status ?? 'UNKNOWN',
    extraction: entry.extraction_status ?? 'UNKNOWN', sourceSha: entry.source_sha };
}
async function skillInventory(roots, inherited) {
  const items = []; let incomplete = false;
  for (const [scope, root] of roots) {
    let entries;
    try { entries = await dirs(root); }
    catch { incomplete = true; continue; }
    for (const entry of entries) {
      if (entry.name === '.system' && entry.isDirectory()) {
        const nested = await skillInventory([[`${scope}.system`, path.join(root, entry.name)]], inherited);
        items.push(...nested.value); incomplete ||= nested.incomplete; continue;
      }
      if (entry.name.startsWith('.')) continue;
      if (!safeId(entry.name)) { incomplete = true; continue; }
      if (!entry.isDirectory()) {
        incomplete = true;
        if (entry.isSymbolicLink()) items.push({ id: `${scope}.${entry.name}`, sha256: null, inherited });
        continue;
      }
      try {
        const bytes = await readBytes(path.join(root, entry.name, 'SKILL.md'), 1024 * 1024);
        items.push({ id: `${scope}.${entry.name}`, sha256: digest(bytes), inherited });
      } catch { incomplete = true; items.push({ id: `${scope}.${entry.name}`, sha256: null, inherited }); }
    }
  }
  return { value: items.sort((a, b) => a.id.localeCompare(b.id)), incomplete };
}
async function pluginFiles(root, scope, inherited) {
  const items = []; let incomplete = false;
  let entries;
  try { entries = await dirs(root); } catch { return { value: [], incomplete: true }; }
  for (const entry of entries) {
    if (!/^[a-zA-Z0-9_.-]+\.(?:js|mjs|cjs|ts)$/.test(entry.name) || !entry.isFile()) { incomplete = true; continue; }
    try { items.push({ id: `${scope}.${entry.name}`, sha256: digest(await readBytes(path.join(root, entry.name))), inherited }); }
    catch { incomplete = true; }
  }
  return { value: items, incomplete };
}
async function clientVersions(home) {
  const npmRoot = process.platform === 'win32' ? path.join(home, 'AppData/Roaming/npm/node_modules') : path.resolve(path.dirname(process.execPath), '../lib/node_modules');
  const candidates = {
    opencode: [path.join(npmRoot, 'opencode-ai/package.json'), path.join(home, '.local/share/opencode/package.json')],
    codex: [path.join(npmRoot, '@openai/codex/package.json')],
  };
  const value = []; let incomplete = false;
  for (const [id, files] of Object.entries(candidates)) {
    let version;
    for (const file of files) { try { version = await packageVersion(file); break; } catch { /* metadata unavailable */ } }
    if (version) value.push({ id, version }); else incomplete = true;
  }
  return { value, incomplete };
}
function mcpEntries(config) {
  const servers = config.mcp?.servers ?? config.mcpServers ?? config.mcp;
  if (servers === undefined) return [];
  if (!record(servers)) fail('CONFIG_INVALID');
  return Object.entries(servers).map(([id, value]) => {
    if (!safeId(id) || !record(value)) fail('CONFIG_INVALID');
    const type = value.type ?? (value.command ? 'stdio' : 'unknown');
    return { id, enabled: value.disabled !== true && value.enabled !== false, type };
  });
}
async function mcpDeclarations(root, home) {
  const value = []; let incomplete = false;
  for (const file of [path.join(home, '.config/opencode/opencode.json'), path.join(home, '.config/opencode/opencode.jsonc'), path.join(root, 'opencode.json'), path.join(root, 'opencode.jsonc')]) {
    try {
      const entries = mcpEntries(await readConfig(file));
      for (const entry of entries) {
        const index = value.findIndex(item => item.id === entry.id);
        if (index === -1) value.push(entry); else value[index] = entry;
      }
    } catch (error) { if (error.code !== 'ENOENT') incomplete = true; }
  }
  try {
    // Только имена TOML-секций, без URL/headers/env/credentials и без исполнения.
    const raw = await maybeText(path.join(home, '.codex/config.toml'));
    if (raw === null) incomplete = true;
    else for (const match of raw.matchAll(/^\[mcp_servers\.([a-zA-Z0-9_-]+)\][^\S\r\n]*\r?\n([\s\S]*?)(?=^\[|$(?![\s\S]))/gm)) {
      const flag = /^enabled\s*=\s*(true|false)\s*(?:#.*)?$/m.exec(match[2]);
      value.push({ id: `codex.${match[1]}`, enabled: flag ? flag[1] === 'true' : null, type: 'unknown' });
    }
  } catch { incomplete = true; }
  // configs/mcp содержит отдельные декларации, не обязательно подключённые клиентом.
  const source = path.join(root, 'configs/mcp');
  try {
    for (const entry of await dirs(source)) {
      if (!entry.isFile() || !/^[a-z0-9-]+\.json$/.test(entry.name) || entry.name.endsWith('.local.json')) continue;
      const declaration = await readJson(path.join(source, entry.name));
      if (safeId(declaration.name) && !value.some(item => item.id === declaration.name)) value.push({ id: declaration.name, enabled: false, type: declaration.transport ?? 'unknown' });
    }
  } catch (error) { if (error.code !== 'ENOENT') throw error; }
  return { value: value.sort((a, b) => a.id.localeCompare(b.id)), incomplete: incomplete || value.some(item => item.enabled === null) };
}
async function pluginCodeHash(root) {
  const files = []; let bytes = 0;
  async function scan(directory, relative = '', depth = 0) {
    if (depth > 12) fail('INPUT_TOO_LARGE');
    for (const entry of await dirs(directory)) {
      if (['node_modules', '.git', '.cache'].includes(entry.name)) continue;
      const next = path.join(directory, entry.name), name = relative ? `${relative}/${entry.name}` : entry.name;
      if (entry.isSymbolicLink()) fail('UNSAFE_PATH');
      if (entry.isDirectory()) { await scan(next, name, depth + 1); continue; }
      if (entry.name !== 'package.json' && !/\.(?:[cm]?js|ts)$/.test(entry.name)) continue;
      const content = await readBytes(next);
      bytes += content.length;
      if (bytes > 16 * 1024 * 1024 || files.length >= 1000) fail('INPUT_TOO_LARGE');
      files.push([name, digest(content)]);
    }
  }
  await scan(root);
  if (!files.length) fail('PROBE_UNAVAILABLE');
  return digest(JSON.stringify(files.sort((a, b) => a[0].localeCompare(b[0]))));
}
async function globalPlugins(root, home) {
  const inventories = await Promise.all([
    pluginFiles(path.join(root, '.opencode/plugins'), 'project', false),
    pluginFiles(path.join(home, '.config/opencode/plugins'), 'opencode', true),
    pluginFiles(path.join(home, '.config/opencode/plugin'), 'opencode-legacy', true),
  ]);
  const declared = new Set();
  for (const name of ['opencode.json', 'opencode.jsonc']) {
    try {
      const config = await readConfig(path.join(home, '.config/opencode', name));
      const refs = config.plugins ?? config.plugin;
      if (refs !== undefined && !Array.isArray(refs)) fail('CONFIG_INVALID');
      for (const ref of refs ?? []) {
        const match = typeof ref === 'string' && /^((?:@[a-z0-9_.-]+\/)?[a-z0-9_.-]+)(?:@[a-zA-Z0-9.+_-]+)?$/.exec(ref);
        if (!match || !safeId(match[1])) { inventories.push({ value: [], incomplete: true }); continue; }
        declared.add(match[1]);
      }
    } catch (error) { if (error.code !== 'ENOENT') inventories.push({ value: [], incomplete: true }); }
  }
  for (const id of [...declared].sort()) {
    let sha256 = null;
    for (const directory of [path.join(home, '.cache/opencode/node_modules', id), path.join(home, '.config/opencode/node_modules', id)]) {
      try { sha256 = await pluginCodeHash(directory); break; } catch { /* Без загрузки отсутствующего пакета. */ }
    }
    inventories.push({ value: [{ id, sha256, inherited: true }], incomplete: sha256 === null });
  }
  return { value: inventories.flatMap(item => item.value).sort((a, b) => a.id.localeCompare(b.id)), incomplete: inventories.some(item => item.incomplete) };
}
async function localDisk(candidate, root) {
  let existing = path.resolve(candidate);
  while (true) {
    try { existing = await realpath(existing); break; }
    catch (error) { if (error.code !== 'ENOENT' || path.dirname(existing) === existing) throw error; existing = path.dirname(existing); }
  }
  if (process.platform === 'win32') {
    if (existing.startsWith('\\\\')) return 'NETWORK';
    const output = await command('pwsh', ['-NoProfile', '-NonInteractive', '-Command',
      'Get-CimInstance Win32_LogicalDisk | Select-Object DeviceID,DriveType | ConvertTo-Json -Compress'], root);
    let disks; try { disks = JSON.parse(output); } catch { fail('PROBE_INVALID'); }
    const disk = [disks].flat().find(item => item.DeviceID?.toLowerCase() === path.parse(existing).root.slice(0, 2).toLowerCase());
    if (disk?.DriveType === 4) return 'NETWORK';
    if (disk?.DriveType === 3) return 'LOCAL';
    fail('DISK_TYPE_UNKNOWN');
  }
  if (process.platform === 'darwin') {
    const output = await command('/sbin/mount', [], root);
    const mounts = output.split('\n').map(line => / on (.+) \(([^)]+)\)$/.exec(line)).filter(Boolean)
      .filter(match => existing === match[1] || existing.startsWith(match[1].replace(/\/$/, '') + '/')).sort((a, b) => b[1].length - a[1].length);
    if (!mounts.length) fail('DISK_TYPE_UNKNOWN');
    if (/\b(?:nfs|smbfs|webdav)\b/.test(mounts[0][2])) return 'NETWORK';
    if (/\blocal\b/.test(mounts[0][2])) return 'LOCAL';
    fail('DISK_TYPE_UNKNOWN');
  }
  const type = Number((await statfs(existing)).type) >>> 0;
  if ([0x6969, 0x517b, 0xff534d42, 0xfe534d42, 0x73757245].includes(type)) return 'NETWORK';
  if ([0xef53, 0x58465342, 0x9123683e, 0x01021994, 0x794c7630, 0x2fc12fc1].includes(type)) return 'LOCAL';
  fail('DISK_TYPE_UNKNOWN');
}

export async function captureEnvironment(root) {
  root = await realpath(root);
  const home = os.homedir(), observations = {};
  async function probe(id, source, fn, kind = 'FILE') {
    try { observations[id] = observation(id, await fn(), source, kind); }
    catch (error) { observations[id] = observation(id, null, source, kind, 'DEGRADED', code(error)); }
  }
  async function inventory(id, source, fn) {
    try {
      const { value, incomplete } = await fn();
      observations[id] = observation(id, value, source, 'FILESYSTEM', incomplete ? 'DEGRADED' : 'OBSERVED', incomplete ? 'COVERAGE_INCOMPLETE' : null);
    } catch (error) { observations[id] = observation(id, null, source, 'FILESYSTEM', 'DEGRADED', code(error)); }
  }
  for (const [id, value] of Object.entries({ 'runtime.node': process.version, 'runtime.platform': process.platform, 'runtime.arch': process.arch, 'runtime.osRelease': os.release() })) observations[id] = observation(id, value, 'process', 'PROCESS');
  await probe('runtime.npm', 'process/npm', () => npmVersion(root), 'PROCESS');
  await probe('runtime.git', 'process/git', async () => {
    const output = await command('git', ['--version'], root);
    const version = /^git version (\S+)$/.exec(output)?.[1];
    if (!safeVersion(version)) fail('PROBE_INVALID');
    return version;
  }, 'PROCESS');
  let framework, frameworkError;
  // Тот же порядок приоритета, что в существующем hook resolver; без запуска hook.
  try {
    const config = await readJson(path.join(root, 'configs/codex-hooks.slider-diagram.json'));
    let override = {};
    try { override = await readJson(path.join(root, 'configs/codex-hooks.local.json')); } catch (error) { if (error.code !== 'ENOENT') throw error; }
    framework = resolveLocalWorkspaces(config, root, process.platform, override).workspace.chartsAutotests.path;
  } catch (error) { frameworkError = error; }
  const requireFramework = () => { if (!framework || frameworkError) fail('RESOLVER_UNAVAILABLE'); return framework; };
  await probe('repos.controlPlane', '$REPO', () => repository(root));
  await probe('repos.chartsAutotests', '$FRAMEWORK', () => repository(requireFramework()));
  await inventory('dependencies.framework', '$FRAMEWORK/package-lock.json', () => dependencies(requireFramework()));
  for (const [id, directory] of [['bitrix', 'bitrix-runtime'], ['playwright', 'playwright-mcp-runtime']]) await inventory(`dependencies.${id}`, `$REPO/tools/${directory}/package-lock.json`, () => dependencies(path.join(root, 'tools', directory)));
  await probe('graphify.pin', '$REPO/requirements-tools.txt', async () => {
    const raw = await readBytes(path.join(root, 'requirements-tools.txt'));
    const version = /^graphifyy(?:\[[^\]\r\n]*\])?==(\S+)\r?$/m.exec(raw.toString('utf8'))?.[1];
    if (!safeVersion(version)) fail('PIN_INVALID');
    return { version, requirementsSha256: digest(raw) };
  });
  await probe('graphify.installed', '$REPO/.venv', () => graphifyVersion(root));
  await probe('graphify.receipt', '$REPO/.reports/graphify/workspace/registry.json', () => graphifyReceipt(root));
  if (observations['graphify.receipt'].value !== null) Object.assign(observations['graphify.receipt'], { status: 'DEGRADED', reason: 'RECEIPT_NOT_REVALIDATED' });
  await inventory('clients.versions', '$HOME/client-package-metadata', () => clientVersions(home));
  await inventory('clients.mcpDeclarations', '$REPO/client-declarations', () => mcpDeclarations(root, home));
  observations['clients.mcpDeclarations'].origin.kind = 'DECLARATION';
  if (observations['clients.mcpDeclarations'].status === 'OBSERVED') observations['clients.mcpDeclarations'].status = 'DECLARED';
  observations['clients.mcpConnections'] = observation('clients.mcpConnections', null, 'process', 'POLICY', 'UNKNOWN', 'CONNECTION_NOT_PROBED');
  await inventory('skills.project', '$REPO/.agents/skills', () => skillInventory([['project', path.join(root, '.agents/skills')]], false));
  await inventory('skills.global', '$HOME/skills', () => skillInventory([
    ['codex', path.join(home, '.codex/skills')], ['agents', path.join(home, '.agents/skills')], ['opencode', path.join(home, '.config/opencode/skills')],
  ], true));
  await inventory('plugins.global', '$HOME/plugins', () => globalPlugins(root, home));
  await probe('hooks.phases', '$REPO/configs/codex-hooks.slider-diagram.json', async () => {
    const config = await readJson(path.join(root, 'configs/codex-hooks.slider-diagram.json'));
    if (!record(config.phases)) fail('CONFIG_INVALID');
    const selected = Object.fromEntries(['pre-task', 'pre-edit', 'pre-commit', 'post-task'].filter(key => Object.hasOwn(config.phases, key)).map(key => [key, config.phases[key]]));
    if (Object.values(selected).some(value => !Array.isArray(value) || value.some(item => !safeId(item)))) fail('CONFIG_INVALID');
    return { sha256: digest(JSON.stringify(selected)), phases: Object.keys(selected).filter(key => selected[key].length > 0) };
  }, 'DECLARATION');
  if (observations['hooks.phases'].status === 'OBSERVED') observations['hooks.phases'].status = 'DECLARED';
  await probe('disks.state', '$HOME/.local/state', () => localDisk(path.join(home, '.local/state'), root), 'FILESYSTEM');
  await probe('disks.reports', '$REPO/.reports', () => localDisk(path.join(root, '.reports'), root), 'FILESYSTEM');
  // Недоверенное выбранное поле конфигурации не должно попасть в snapshot.
  const { fields } = await import('./contract.mjs');
  for (const [id, item] of Object.entries(observations)) if (item.value !== null && !fields[id](item.value)) observations[id] = observation(id, null, item.origin.source, item.origin.kind, 'DEGRADED', 'PROBE_INVALID');
  return validateSnapshot({ contract: 'environment-snapshot-v1', schemaVersion: 1, capturedAt: new Date().toISOString(), hostId: digest(os.hostname()).slice(0, 16), observations });
}
