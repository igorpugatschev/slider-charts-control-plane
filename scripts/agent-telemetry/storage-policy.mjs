import fs from 'node:fs';
import path from 'node:path';

export class TelemetryError extends Error {
  constructor(code) {
    super(code);
    this.name = 'TelemetryError';
    this.code = code;
  }
}

function stat(file) {
  try { return fs.lstatSync(file); }
  catch (error) { if (error.code !== 'ENOENT') throw error; return null; }
}

export function regularFile(file) {
  const info = stat(file);
  if (info?.isSymbolicLink()) throw new TelemetryError('FILE_IS_SYMLINK');
  if (info && (!info.isFile() || info.nlink !== 1)) throw new TelemetryError('FILE_NOT_REGULAR');
  return info;
}

export function localHome(home, {create = false} = {}) {
  if (typeof home !== 'string' || !home.trim()) throw new TelemetryError('HOME_INVALID');
  if (/^(?:\\\\|\/\/)/.test(home)) throw new TelemetryError('HOME_NOT_LOCAL');
  const resolved = path.resolve(home);
  if (/(?:^|[/\\])(?:OneDrive[^/\\]*|Dropbox|Google Drive|GoogleDrive|iCloudDrive|Nextcloud)(?:[/\\]|$)|Library[/\\](?:CloudStorage|Mobile Documents)/i.test(resolved)) {
    throw new TelemetryError('HOME_NOT_LOCAL');
  }
  let nearest = resolved;
  for (let current = resolved;; current = path.dirname(current)) {
    const info = stat(current);
    if (info?.isSymbolicLink()) throw new TelemetryError(current === resolved ? 'HOME_IS_SYMLINK' : 'HOME_ANCESTOR_IS_SYMLINK');
    if (info && !info.isDirectory()) throw new TelemetryError('HOME_NOT_DIRECTORY');
    if (info && !stat(nearest)) nearest = current;
    if (current === path.dirname(current)) break;
  }
  const networkTypes = new Set([0x6969, 0x517b, 0xff534d42, 0xfe534d42]);
  if (networkTypes.has(Number(fs.statfsSync(nearest).type) >>> 0)) throw new TelemetryError('HOME_NOT_LOCAL');
  if (create) {
    fs.mkdirSync(resolved, {recursive: true, mode: 0o700});
    if (process.platform !== 'win32') fs.chmodSync(resolved, 0o700);
  }
  return resolved;
}

export function protect(file) {
  if (regularFile(file) && process.platform !== 'win32') fs.chmodSync(file, 0o600);
}

export function readConfig(home) {
  localHome(home);
  const file = path.join(home, 'config.json');
  if (!regularFile(file)) return {schema_version: 1, enabled: false};
  if (fs.statSync(file).size > 4096) throw new TelemetryError('CONFIG_INVALID');
  let config;
  try { config = JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch { throw new TelemetryError('CONFIG_INVALID'); }
  if (config?.schema_version !== 1 || typeof config.enabled !== 'boolean') throw new TelemetryError('CONFIG_INVALID');
  return {schema_version: 1, enabled: config.enabled};
}
