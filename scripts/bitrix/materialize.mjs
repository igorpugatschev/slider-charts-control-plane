import {createHash} from 'node:crypto';
import {chmodSync, existsSync, mkdirSync, realpathSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {sniffMime, ARCHIVE_MIMES, mediaKind} from './media.mjs';

export const MATERIALIZE_CONTRACT = 'bitrix-attachment-materialization-v1';
export const DEFAULT_MAX_BYTES = 64 * 1024 * 1024;
export const MAX_REDIRECTS = 3;
// Скачивание разрешено только с хоста портала: внешние адреса не материализуются,
// иначе файл из карточки мог бы увести загрузчик на произвольный сервер.
export const ALLOWED_HOSTS = new Set(['tracker.example.internal']);

export class MaterializeError extends Error {
  constructor(code, message) {
    super(message || code);
    this.name = 'MaterializeError';
    this.code = code;
  }
}

export const MATERIALIZE_STATUSES = [
  'NOT_REQUESTED', 'DISCOVERED', 'MATERIALIZED', 'ACCESS_DENIED', 'AUTH_REQUIRED',
  'NOT_FOUND', 'TOO_LARGE', 'MIME_MISMATCH', 'SIGNATURE_MISMATCH', 'UNSUPPORTED',
  'REDIRECT_BLOCKED', 'PATH_BLOCKED', 'DOWNLOAD_FAILED'
];

export function assertDownloadable(rawUrl) {
  let url;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new MaterializeError('PATH_BLOCKED', `некорректный URL: ${rawUrl}`);
  }
  if (url.protocol !== 'https:') throw new MaterializeError('PATH_BLOCKED', `разрешён только https: ${rawUrl}`);
  if (!ALLOWED_HOSTS.has(url.hostname)) throw new MaterializeError('PATH_BLOCKED', `хост вне allowlist: ${url.hostname}`);
  return url;
}

export function safeAttachmentName({attachmentId, fileName}) {
  const base = path.basename(String(fileName ?? 'attachment'));
  const cleaned = base.replace(/[^\p{L}\p{N}._\- ]+/gu, '_').replace(/^\.+/, '').trim() || 'attachment';
  const id = String(attachmentId ?? 'unknown').replace(/[^\p{L}\p{N}._\-]+/gu, '_');
  return `${id}-${cleaned}`.slice(0, 120);
}

const STATUS_BY_HTTP = new Map([[401, 'AUTH_REQUIRED'], [403, 'ACCESS_DENIED'], [404, 'NOT_FOUND'], [410, 'NOT_FOUND']]);

async function readLimited(response, maxBytes) {
  const declared = Number(response.headers.get('content-length') ?? '');
  if (Number.isFinite(declared) && declared > maxBytes) throw new MaterializeError('TOO_LARGE', `${declared} > ${maxBytes}`);
  const chunks = [];
  let size = 0;
  if (!response.body) return new Uint8Array(0);
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > maxBytes) throw new MaterializeError('TOO_LARGE', `поток больше ${maxBytes} байт`);
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

export async function download({url, fetchImpl = globalThis.fetch, maxBytes = DEFAULT_MAX_BYTES} = {}) {
  let current = assertDownloadable(url);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const response = await fetchImpl(current.toString(), {redirect: 'manual'});
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) throw new MaterializeError('DOWNLOAD_FAILED', 'редирект без location');
      const next = new URL(location, current);
      if (!ALLOWED_HOSTS.has(next.hostname) || next.protocol !== 'https:') {
        throw new MaterializeError('REDIRECT_BLOCKED', `редирект за пределы allowlist: ${next.hostname}`);
      }
      current = next;
      continue;
    }
    const mapped = STATUS_BY_HTTP.get(response.status);
    if (mapped) throw new MaterializeError(mapped, `HTTP ${response.status}`);
    if (!response.ok) throw new MaterializeError('DOWNLOAD_FAILED', `HTTP ${response.status}`);
    const bytes = await readLimited(response, maxBytes);
    if (bytes.length === 0) throw new MaterializeError('DOWNLOAD_FAILED', 'пустой ответ');
    const declaredMime = (response.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
    const detectedMime = sniffMime(bytes);
    if (declaredMime && detectedMime !== 'application/octet-stream' && declaredMime !== detectedMime) {
      const declaredIsArchive = ARCHIVE_MIMES.has(declaredMime);
      if (!declaredIsArchive) throw new MaterializeError('SIGNATURE_MISMATCH', `${declaredMime} != ${detectedMime}`);
    }
    return {bytes, mime: detectedMime === 'application/octet-stream' ? (declaredMime || detectedMime) : detectedMime, declaredMime, finalUrl: current.toString()};
  }
  throw new MaterializeError('REDIRECT_BLOCKED', `больше ${MAX_REDIRECTS} редиректов`);
}

export function writeBlob({blobDir, sha256, bytes}) {
  mkdirSync(blobDir, {recursive: true, mode: 0o700});
  const root = realpathSync(blobDir);
  const target = path.join(root, `${sha256}.bin`);
  const relative = path.relative(root, target);
  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new MaterializeError('PATH_BLOCKED', 'blob вне каталога materialization');
  }
  if (existsSync(target)) return {file: target, deduplicated: true};
  writeFileSync(target, bytes, {mode: 0o600, flag: 'wx'});
  try {
    chmodSync(target, 0o600);
  } catch {
    // Windows ACL: проверяется отдельно, chmod не фатален.
  }
  return {file: target, deduplicated: false};
}

export async function materializeSource(source, {fetchImpl = globalThis.fetch, maxBytes = DEFAULT_MAX_BYTES, blobDir} = {}) {
  if (!blobDir) throw new MaterializeError('PATH_BLOCKED', 'нужен каталог blobDir');
  const url = source?.provenance?.url ?? null;
  if (!url) return {...source, materialization: {...source.materialization, status: 'UNSUPPORTED', reason: 'NO_URL'}};
  try {
    const {bytes, mime} = await download({url, fetchImpl, maxBytes});
    if (ARCHIVE_MIMES.has(mime)) {
      // Архивы не распаковываются: содержимое не считается прочитанным автоматически.
      return {...source, materialization: {...source.materialization, status: 'UNSUPPORTED', reason: 'ARCHIVE_NOT_EXTRACTED', mime}};
    }
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    const {file, deduplicated} = writeBlob({blobDir, sha256, bytes});
    return {
      ...source,
      contentSha256: sha256,
      materialization: {
        ...source.materialization,
        status: 'MATERIALIZED',
        mime,
        mediaKind: mediaKind(mime),
        byteSize: bytes.length,
        file: path.basename(file),
        sha256,
        deduplicated,
        reviewed: false
      }
    };
  } catch (error) {
    const code = error instanceof MaterializeError ? error.code : 'DOWNLOAD_FAILED';
    if (code === 'TOO_LARGE' || code === 'MIME_MISMATCH' || code === 'SIGNATURE_MISMATCH') {
      return {...source, materialization: {...source.materialization, status: code, reason: error.message}};
    }
    return {...source, materialization: {...source.materialization, status: code, reason: error.message}};
  }
}

const ATTACHMENT_KINDS = new Set(['BITRIX_ATTACHMENT', 'BITRIX_MESSAGE_ATTACHMENT']);

export function toMaterializationStatus(value) {
  const entry = typeof value === 'string' ? {status: value} : (value ?? {});
  switch (entry.status) {
    case 'downloaded': return 'MATERIALIZED';
    case 'access_denied': return entry.httpStatus === 401 ? 'AUTH_REQUIRED' : 'ACCESS_DENIED';
    case 'not_found': return 'NOT_FOUND';
    case 'blocked_html_response':
    case 'failed_unexpected_json':
    case 'skipped_no_download_url': return 'UNSUPPORTED';
    case 'skipped_oversize': return 'TOO_LARGE';
    case 'failed_http':
      if (entry.httpStatus === 401) return 'AUTH_REQUIRED';
      if (entry.httpStatus === 403) return 'ACCESS_DENIED';
      if (entry.httpStatus === 404 || entry.httpStatus === 410) return 'NOT_FOUND';
      return 'DOWNLOAD_FAILED';
    default: return 'DOWNLOAD_FAILED';
  }
}

const mediaKey = (taskId, fileId, messageId) => `${taskId}|${fileId}|${messageId ?? ''}`;

export function applyMediaManifest({manifest, mediaManifest, blobRoot}) {
  if (!mediaManifest || !Array.isArray(mediaManifest.files)) return {sources: null, results: [], unmatched: []};
  const byKey = new Map();
  for (const file of mediaManifest.files) {
    byKey.set(mediaKey(mediaManifest.taskId, file.object_id, file.message_id), file);
  }
  const matchedKeys = new Set();
  const sources = [];
  const results = [];
  for (const source of manifest.sources) {
    if (!ATTACHMENT_KINDS.has(source.kind)) { sources.push(source); continue; }
    const key = mediaKey(source.provenance?.taskId, source.provenance?.fileId, source.provenance?.messageId);
    const entry = byKey.get(key);
    if (!entry) { sources.push(source); continue; }
    matchedKeys.add(key);
    const status = toMaterializationStatus(entry);
    const updated = {...source, materialization: {...source.materialization, status}};
    if (entry.reason) updated.materialization.reason = entry.reason;
    if (entry.status === 'downloaded') {
      const blob = path.join(blobRoot, entry.local_path ?? '');
      if (!existsSync(blob)) {
        updated.materialization.status = 'DOWNLOAD_FAILED';
        updated.materialization.reason = 'BLOB_MISSING';
      } else {
        updated.contentSha256 = entry.sha256;
        Object.assign(updated.materialization, {mime: entry.content_type, mediaKind: entry.media_kind, byteSize: entry.size_bytes, file: entry.local_path, sha256: entry.sha256, reviewed: false});
      }
    }
    sources.push(updated);
    results.push({sourceId: source.sourceId, status: updated.materialization.status, sha256: updated.contentSha256 ?? null, messageId: source.provenance?.messageId ?? null, attachmentId: source.provenance?.fileId ?? null, reviewed: false});
  }
  const unmatched = mediaManifest.files.filter(file => !matchedKeys.has(mediaKey(mediaManifest.taskId, file.object_id, file.message_id))).map(file => ({object_id: file.object_id, source: file.source, status: file.status, message_id: file.message_id ?? null}));
  return {sources, results, unmatched};
}

export async function materializeManifest({manifest, fetchImpl = globalThis.fetch, maxBytes = DEFAULT_MAX_BYTES, blobDir, mediaManifest} = {}) {
  if (!manifest || !Array.isArray(manifest.sources)) throw new MaterializeError('INVALID_MANIFEST', 'манифест без sources');
  const media = mediaManifest ? applyMediaManifest({manifest, mediaManifest, blobRoot: mediaManifest.output_dir ?? path.dirname(mediaManifest.manifestPath ?? blobDir)}) : {sources: null, results: [], unmatched: []};
  const handled = new Set(media.results.map(item => item.sourceId));
  const results = [...media.results];
  const sources = [];
  for (const source of media.sources ?? manifest.sources) {
    if (!ATTACHMENT_KINDS.has(source.kind)) {
      sources.push(source);
      continue;
    }
    if (handled.has(source.sourceId)) {
      sources.push(source);
      continue;
    }
    const updated = await materializeSource(source, {fetchImpl, maxBytes, blobDir});
    sources.push(updated);
    results.push({
      sourceId: source.sourceId,
      status: updated.materialization?.status,
      sha256: updated.contentSha256,
      messageId: source.provenance?.messageId ?? null,
      attachmentId: source.provenance?.attachmentId ?? null,
      reviewed: false
    });
  }
  return {
    contract: MATERIALIZE_CONTRACT,
    sources,
    results,
    unmatched: media.unmatched,
    summary: {
      total: results.length,
      materialized: results.filter(item => item.status === 'MATERIALIZED').length,
      failed: results.filter(item => item.status !== 'MATERIALIZED').length,
      // Ни один скачанный файл не делает требования прочитанными.
      requirementsReadiness: 'NOT_ASSESSED'
    }
  };
}
