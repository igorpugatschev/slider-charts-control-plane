import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdir, mkdtemp} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {PORTAL} from '../../bitrix/api.mjs';
import {downloadCandidate} from '../../bitrix/intake-media.mjs';

test('downloadCandidate ждёт async body ответа Playwright', async () => {
  const bytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
  const session = {context: {request: {get: async () => ({
    status: () => 200,
    headers: () => ({'content-type': 'image/png', 'content-disposition': "attachment; filename=shot.png"}),
    body: async () => bytes
  })}}};
  const blobDir = path.join(await mkdtemp(path.join(os.tmpdir(), 'bitrix-media-')), 'blobs');
  await mkdir(blobDir, {recursive: true});
  const result = await downloadCandidate(session, {
    source: 'CHAT_FILE', object_id: '1', name: null, href: `${PORTAL}/bitrix/tools/disk/uf.php?attachedId=1&action=download&ncc=1`
  }, {maxBytes: 1000, referer: PORTAL + '/', blobDir});
  assert.equal(result.status, 'downloaded');
  assert.equal(result.size_bytes, bytes.length);
  assert.match(result.local_path, /^blobs\/[a-f0-9]{64}\.bin$/);
});
