// Read-only REST/AJAX доступ для скачивания вложений: без Python и без внешнего репозитория.
import {PORTAL} from './api.mjs';
import {openBitrixBrowser} from './browser.mjs';

const normalizeFileId = (value) => {
  const raw = String(value ?? '');
  const match = /^n?(\d+)$/.exec(raw);
  if (!match) throw Error('INVALID_FILE_ID');
  return match[1];
};

export const ufDownloadUrl = (fileId) =>
  `${PORTAL}/bitrix/tools/disk/uf.php?attachedId=${normalizeFileId(fileId)}&action=download&ncc=1`;

export function markerFileIds(...texts) {
  const ids = new Set();
  for (const text of texts) {
    for (const match of String(text ?? '').matchAll(/\[disk file id=(n?\d+)/g)) ids.add(normalizeFileId(match[1]));
  }
  return [...ids];
}

export function linkedChatIds(...inputs) {
  const ids = new Set();
  const addText = (text) => {
    for (const match of String(text ?? '').matchAll(/(?:IM_DIALOG|IM_TASK|IM_HISTORY)=chat(\d+)/g)) ids.add(Number(match[1]));
  };
  for (const input of inputs) {
    if (typeof input === 'string') { addText(input); continue; }
    if (input && typeof input === 'object') {
      addText(input.description);
      for (const message of input.chat?.messages ?? []) addText(message.text);
      for (const link of input.links ?? []) addText(typeof link === 'string' ? link : link?.url);
    }
  }
  return [...ids].sort((a, b) => a - b);
}

export async function resolveAttachmentUrl(session, fileId) {
  const id = normalizeFileId(fileId);
  try {
    const data = await session.action('disk.file.get', {id});
    const raw = String(data?.DOWNLOAD_URL ?? data?.URL_DOWNLOAD ?? '');
    if (raw) {
      const href = raw.startsWith('/') ? PORTAL + raw : raw;
      return {href, resolveStatus: 'ok'};
    }
  } catch {
    // disk-модуль закрыт для сессии — ниже честный uf.php fallback.
  }
  return {href: ufDownloadUrl(id), resolveStatus: 'uf_fallback'};
}

export async function openBitrixRest({taskId, profile, envPath, channel} = {}) {
  const opened = await openBitrixBrowser({taskId, profile, envPath, channel});
  return {session: opened.session, close: opened.close, referer: PORTAL + '/'};
}
