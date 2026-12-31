import test from 'node:test';
import assert from 'node:assert/strict';
import {ufDownloadUrl, markerFileIds, linkedChatIds, resolveAttachmentUrl} from '../../bitrix/rest.mjs';

test('ufDownloadUrl: только portal и цифровой ID', () => {
  assert.match(ufDownloadUrl('97064'), /^https:\/\/tracker\.example\.internal\/bitrix\/tools\/disk\/uf\.php\?attachedId=97064&action=download&ncc=1$/);
  assert.throws(() => ufDownloadUrl('../etc/passwd'), /INVALID_FILE_ID/);
});

test('markerFileIds: n-префикс нормализуется', () => {
  assert.deepEqual(markerFileIds('[disk file id=n96092 width=600]'), ['96092']);
});

test('linkedChatIds: IM_* из описания и сообщений', () => {
  assert.deepEqual(linkedChatIds('/online/?IM_TASK=chat39980', 'IM_DIALOG=chat123'), [123, 39980]);
});

test('resolveAttachmentUrl: disk.file.get -> DOWNLOAD_URL, отказ -> uf.php', async () => {
  const ok = {action: async (name) => { assert.equal(name, 'disk.file.get'); return {DOWNLOAD_URL: '/disk/download/1'}; }};
  const resolved = await resolveAttachmentUrl(ok, '1');
  assert.equal(resolved.resolveStatus, 'ok');
  assert.equal(resolved.href, 'https://tracker.example.internal/disk/download/1');
  const denied = {action: async () => { throw Error('BITRIX REST ACTION BLOCKED'); }};
  const fallback = await resolveAttachmentUrl(denied, '2');
  assert.equal(fallback.resolveStatus, 'uf_fallback');
  assert.match(fallback.href, /attachedId=2/);
});
