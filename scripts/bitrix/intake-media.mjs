// Скачивание вложений Bitrix в изолированный evidence-каталог; только read-only сессия.
import {createHash, randomUUID} from 'node:crypto';
import {mkdir, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {PORTAL, readChat} from './api.mjs';
import {mediaKind, sniffMime} from './media.mjs';
import {linkedChatIds, markerFileIds, openBitrixRest, resolveAttachmentUrl} from './rest.mjs';

const CONTENT_DISPOSITION_PARAM = /filename\*?\s*=\s*(?:"([^"]*)"|([^;]+))/gi;

function decodeRfc5987(value) {
  const [charset, encoded] = value.split("''");
  if (!encoded) return decodeURIComponent(value);
  return decodeURIComponent(encoded);
}

export function parseContentDisposition(header) {
  if (!header) return null;
  let plain = null;
  let encoded = null;
  for (const match of String(header).matchAll(CONTENT_DISPOSITION_PARAM)) {
    const raw = (match[1] ?? match[2] ?? '').trim();
    if (!raw) continue;
    if (/^filename\*$/i.test(match[0].slice(0, match[0].indexOf('=')))) encoded = decodeRfc5987(raw);
    else plain = decodeURIComponent(raw);
  }
  return encoded ?? plain;
}

export function classifyResponse({status, contentType = '', body = Buffer.alloc(0), maxBytes = Infinity} = {}) {
  const code = typeof status === 'function' ? status() : Number(status);
  const mime = String(contentType).split(';')[0].trim().toLowerCase();
  if (code === 401 || code === 403) return {status: 'access_denied', httpStatus: code};
  if (code === 404 || code === 410) return {status: 'not_found', httpStatus: code};
  if (code !== 200) return {status: 'failed_http', httpStatus: code};
  if (mime.includes('json')) {
    let payload;
    try { payload = JSON.parse(body.toString('utf8')); } catch { return {status: 'failed_unexpected_json'}; }
    if (payload?.status === 'error') {
      const reason = (payload.errors ?? []).map(item => item?.message).filter(Boolean).join('; ').slice(0, 200);
      return {status: 'access_denied', reason};
    }
    return {status: 'failed_unexpected_json'};
  }
  if (mime.includes('html')) return {status: 'blocked_html_response'};
  if (body.length > maxBytes) return {status: 'skipped_oversize', size_bytes: body.length};
  if (!body.length) return {status: 'failed_empty'};
  return {status: 'downloaded', size_bytes: body.length, mime};
}

const safeName = (value, id) => {
  const stem = String(value ?? '').replace(/\\/g, '/').split('/').pop().replace(/[^\p{L}\p{N}._\- ]+/gu, '_').replace(/^\.+/, '').trim() || 'attachment';
  return `${String(id).replace(/[^\d]/g, '') || 'unknown'}-${stem}`.slice(0, 120);
};

const canonicalHref = (href) => {
  const url = new URL(href);
  return url.origin + url.pathname;
};

export async function downloadCandidate(session, candidate, {maxBytes, referer, blobDir}) {
  const entry = {...candidate, status: 'skipped_no_download_url', local_path: null};
  if (!candidate.href) return entry;
  try {
    const url = new URL(candidate.href);
    if (url.origin !== PORTAL) return {...entry, status: 'blocked_foreign_host'};
    const response = await session.context.request.get(candidate.href, {headers: {Referer: referer}, timeout: 180000, maxRedirects: 3});
    const headers = response.headers();
    const body = await response.body();
    const result = classifyResponse({status: () => response.status(), contentType: headers['content-type'] ?? '', body, maxBytes});
    Object.assign(entry, result, {href: canonicalHref(candidate.href)});
    if (result.status === 'downloaded') {
      const discovered = parseContentDisposition(headers['content-disposition']);
      const name = candidate.name || discovered || `attachment_${candidate.object_id}`;
      const declaredMime = (headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
      const detected = sniffMime(body);
      const sha256 = createHash('sha256').update(body).digest('hex');
      const file = path.join(blobDir, `${sha256}.bin`);
      await writeFile(file, body, {mode: 0o600, flag: 'wx'}).catch(error => { if (error.code !== 'EEXIST') throw error; });
      Object.assign(entry, {
        name, sha256, size_bytes: body.length, content_type: declaredMime,
        media_kind: mediaKind(detected === 'application/octet-stream' ? declaredMime : detected),
        local_path: `blobs/${sha256}.bin`, sniffed_mime: detected
      });
    }
  } catch {
    return {...entry, status: 'failed_network'};
  }
  return entry;
}

export async function fetchTaskMedia(taskId, {open = openBitrixRest, profile, envPath, channel, outputDir, maxBytes = 64 * 1024 * 1024} = {}) {
  const runId = randomUUID();
  const runDir = path.join(outputDir, String(taskId), runId);
  const blobDir = path.join(runDir, 'blobs');
  await mkdir(blobDir, {recursive: true, mode: 0o700});
  const opened = await open({taskId: String(taskId), profile, envPath, channel});
  const {session} = opened;
  try {
    const task = await session.action('tasks.v2.Task.get', {task: {id: Number(taskId)}});
    if (Number(task.id) !== Number(taskId)) throw Error('TASK_ID_MISMATCH');
    const ownChatId = Number(task.chatId ?? 0);
    const own = await readChat(session, ownChatId, 100, {includeDownloadHref: true});
    const messages = own.chat.messages ?? [];
    const candidates = [];
    const seen = new Set();
    const add = (candidate) => {
      const key = `${candidate.source}:${candidate.object_id}`;
      if (seen.has(key)) return;
      seen.add(key);
      candidates.push(candidate);
    };
    for (const file of own.files ?? []) {
      if (file.downloadHref) add({source: 'CHAT_FILE', object_id: file.id, name: file.name, href: file.downloadHref, message_id: file.messageId ?? null, chat_id: ownChatId});
    }
    const markerIds = markerFileIds(task.description, ...messages.map(item => item.text));
    const fileIds = [...new Set([...(task.fileIds ?? []).map(String), ...markerIds])];
    for (const fileId of fileIds) {
      const resolved = await resolveAttachmentUrl(session, fileId);
      add({source: 'TASK_FILE', object_id: fileId, name: null, href: resolved.href, message_id: null, resolve_status: resolved.resolveStatus});
    }
    for (const linkedId of linkedChatIds(task.description, ...messages.map(item => item.text), ...(task.links ?? []).map(link => typeof link === 'string' ? link : link?.url))) {
      if (linkedId === ownChatId) continue;
      try {
        const linked = await readChat(session, linkedId, 100, {includeDownloadHref: true});
        for (const file of linked.files ?? []) if (file.downloadHref) add({source: 'LINKED_CHAT', object_id: file.id, name: file.name, href: file.downloadHref, message_id: file.messageId ?? null, chat_id: linkedId});
      } catch {
        add({source: 'LINKED_CHAT', object_id: `chat${linkedId}`, name: null, href: null, message_id: null, note: 'chat_unavailable'});
      }
    }
    const files = [];
    for (const candidate of candidates) files.push(await downloadCandidate(session, candidate, {maxBytes, referer: PORTAL + '/', blobDir}));
    const manifest = {schemaVersion: 1, taskId: String(taskId), runId, fetchedAt: new Date().toISOString(), output_dir: runDir, files};
    await writeFile(path.join(runDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', {mode: 0o600});
    return manifest;
  } finally {
    await opened.close();
  }
}
