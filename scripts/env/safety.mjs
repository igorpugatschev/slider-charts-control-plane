// Bounded metadata I/O. Ошибки никогда не содержат путь или входные bytes.
import { constants } from 'node:fs';
import { lstat, open, realpath, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';

export const digest = bytes => createHash('sha256').update(bytes).digest('hex');
export function fail(code) { throw new Error(`ENV_DOCTOR_${code}`); }
export function inside(base, target) {
  const relative = path.relative(base, target);
  return relative !== '' && !relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative);
}
export async function plainPath(file, { missing = false } = {}) {
  const absolute = path.resolve(file);
  const parts = absolute.slice(path.parse(absolute).root.length).split(path.sep).filter(Boolean);
  let current = path.parse(absolute).root;
  for (const part of parts) {
    if (/^(?:\.env(?:\..*)?|auth\.(?:json|toml)|credentials(?:\..*)?|.*(?:token|secret).*|.*\.(?:pem|key|p12|pfx))$/i.test(part)) fail('UNSAFE_PATH');
    current = path.join(current, part);
    try { if ((await lstat(current)).isSymbolicLink()) fail('UNSAFE_PATH'); }
    catch (error) { if (missing && error.code === 'ENOENT') return; throw error; }
  }
}
export async function readBytes(file, limit = 4 * 1024 * 1024) {
  await plainPath(file);
  const before = await lstat(file);
  if (!before.isFile() || before.nlink !== 1) fail('UNSAFE_INPUT');
  if (before.size > limit) fail('INPUT_TOO_LARGE');
  const handle = await open(file, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
  try {
    const start = await handle.stat();
    if (start.ino !== before.ino || start.dev !== before.dev || start.nlink !== 1 || !start.isFile()) fail('INPUT_CHANGED');
    // readFile не используется: growing input не может выделить неограниченную память.
    const buffer = Buffer.alloc(limit + 1);
    let length = 0;
    while (length < buffer.length) {
      const read = await handle.read(buffer, length, buffer.length - length, null);
      if (!read.bytesRead) break;
      length += read.bytesRead;
    }
    if (length > limit) fail('INPUT_TOO_LARGE');
    const end = await handle.stat(), after = await lstat(file);
    await plainPath(file);
    for (const stat of [end, after]) {
      if (stat.ino !== start.ino || stat.dev !== start.dev || stat.size !== start.size || stat.mtimeMs !== start.mtimeMs || stat.ctimeMs !== start.ctimeMs || stat.nlink !== 1) fail('INPUT_CHANGED');
    }
    if (length !== start.size) fail('INPUT_CHANGED');
    return buffer.subarray(0, length);
  } finally { await handle.close(); }
}

// JSON.parse допускает duplicate keys; diagnostic snapshot отвергает неоднозначность.
export function parseJson(bytes) {
  const text = bytes.toString('utf8');
  let parsed;
  try { parsed = JSON.parse(text); } catch { fail('JSON_INVALID'); }
  let index = 0;
  const whitespace = () => { while (/\s/.test(text[index] ?? '') && index < text.length) index++; };
  function string() {
    const start = index++;
    while (index < text.length) {
      if (text[index] === '\\') { index += 2; continue; }
      if (text[index++] === '"') return JSON.parse(text.slice(start, index));
    }
    fail('JSON_INVALID');
  }
  function value(depth = 0) {
    if (depth > 32) fail('JSON_INVALID');
    whitespace();
    if (text[index] === '"') { string(); return; }
    if (text[index] === '{' || text[index] === '[') {
      const object = text[index++] === '{', close = object ? '}' : ']', keys = new Set();
      whitespace();
      if (text[index] === close) { index++; return; }
      do {
        whitespace();
        if (object) {
          const key = string();
          if (keys.has(key) || ['__proto__', 'constructor', 'prototype'].includes(key)) fail('JSON_INVALID');
          keys.add(key); whitespace(); index++; // Двоеточие уже проверено JSON.parse.
        }
        value(depth + 1); whitespace();
        if (text[index] === close) { index++; return; }
        index++;
      } while (index < text.length);
    } else { while (index < text.length && !/[\s,}\]]/.test(text[index])) index++; }
  }
  value();
  return parsed;
}
export async function readJson(file) { return parseJson(await readBytes(file)); }
export async function readConfig(file) {
  if (!file.endsWith('.jsonc')) return readJson(file);
  const text = (await readBytes(file)).toString('utf8');
  let result = '', quoted = false;
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (quoted) {
      result += char;
      if (char === '\\') result += text[++index] ?? '';
      else if (char === '"') quoted = false;
    } else if (char === '"') { quoted = true; result += char; }
    else if (char === '/' && text[index + 1] === '/') {
      while (index < text.length && text[index] !== '\n') index++;
      result += '\n';
    } else if (char === '/' && text[index + 1] === '*') {
      index += 2;
      while (index < text.length && !(text[index] === '*' && text[index + 1] === '/')) index++;
      if (index >= text.length) fail('JSON_INVALID');
      index++; result += ' ';
    } else result += char;
  }
  let normalized = ''; quoted = false;
  for (let index = 0; index < result.length; index++) {
    const char = result[index];
    if (quoted) {
      normalized += char;
      if (char === '\\') normalized += result[++index] ?? '';
      else if (char === '"') quoted = false;
    } else if (char === '"') { quoted = true; normalized += char; }
    else if (char !== ',' || !/^\s*[}\]]/.test(result.slice(index + 1))) normalized += char;
  }
  return parseJson(Buffer.from(normalized));
}
export function errorCode(error) {
  const message = error?.message;
  return /^ENV_DOCTOR_[A-Z_]+$/.test(message ?? '') ? message : 'ENV_DOCTOR_READ_FAILED';
}
export async function saveSnapshot(root, candidate, snapshot) {
  const base = path.resolve(root, '.reports/env'), target = path.resolve(root, candidate);
  if (!inside(base, target) || path.extname(target) !== '.json') fail('OUTPUT_SCOPE');
  await plainPath(target, { missing: true });
  // Не создавать diagnostic outputs в отслеживаемых альтернативных путях.
  await mkdir(path.dirname(target), { recursive: true });
  await plainPath(path.dirname(target));
  const baseReal = await realpath(base);
  if (!inside(await realpath(root), baseReal)) fail('OUTPUT_SCOPE');
  const handle = await open(target, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | (constants.O_NOFOLLOW ?? 0), 0o600);
  try { await handle.writeFile(`${JSON.stringify(snapshot, null, 2)}\n`, 'utf8'); }
  finally { await handle.close(); }
  return path.relative(root, target).split(path.sep).join('/');
}
