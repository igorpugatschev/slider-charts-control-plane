import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, mkdtempSync, readdirSync, rmSync, statSync, readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {
  assertDownloadable, safeAttachmentName, download, writeBlob, materializeSource,
  materializeManifest, MaterializeError, DEFAULT_MAX_BYTES
} from '../../bitrix/materialize.mjs';
import {sniffMime, inspectionReceipt, mediaKind} from '../../bitrix/media.mjs';

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);

function response(body, {status = 200, headers = {}} = {}) {
  const buffer = body instanceof Uint8Array ? body : Uint8Array.from(body);
  return new Response(buffer, {status, headers});
}

function withBlobDir(run) {
  const base = mkdtempSync(path.join(tmpdir(), 'bitrix-materialize-'));
  try {
    return run({base, blobDir: path.join(base, 'blobs')});
  } finally {
    rmSync(base, {recursive: true, force: true});
  }
}

const attachment = (extra = {}) => ({
  sourceId: 'bitrix:group16:task:1:message:10:attachment:501',
  kind: 'BITRIX_MESSAGE_ATTACHMENT',
  required: true,
  provenance: {taskId: '1', messageId: '10', attachmentId: '501', url: 'https://tracker.example.internal/bitrix/services/main/ajax.php?action=disk.api.file.download&fileId=501'},
  metadataSha256: 'a'.repeat(64),
  contentSha256: null,
  materialization: {status: 'DISCOVERED'},
  ...extra
});

test('allowlist: только https и только хост портала', () => {
  assert.throws(() => assertDownloadable('http://tracker.example.internal/file'), error => error.code === 'PATH_BLOCKED');
  assert.throws(() => assertDownloadable('https://example.com/file'), error => error.code === 'PATH_BLOCKED');
  assert.equal(assertDownloadable('https://tracker.example.internal/file').hostname, 'tracker.example.internal');
});

test('редирект за пределы allowlist блокируется', async () => {
  const fetchImpl = async () => response(new Uint8Array(), {status: 302, headers: {location: 'https://example.com/x'}});
  await assert.rejects(
    () => download({url: 'https://tracker.example.internal/a', fetchImpl}),
    error => error.code === 'REDIRECT_BLOCKED'
  );
});

test('превышение размера отклоняется до записи', async () => {
  const big = new Uint8Array(DEFAULT_MAX_BYTES + 1);
  const fetchImpl = async () => response(big, {headers: {'content-type': 'image/png'}});
  await assert.rejects(
    () => download({url: 'https://tracker.example.internal/a', fetchImpl, maxBytes: 64}),
    error => error.code === 'TOO_LARGE'
  );
});

test('подмена типа блокируется по сигнатуре', async () => {
  const fetchImpl = async () => response(PNG, {headers: {'content-type': 'application/pdf'}});
  await assert.rejects(
    () => download({url: 'https://tracker.example.internal/a', fetchImpl}),
    error => error.code === 'SIGNATURE_MISMATCH'
  );
});

test('успешное скачивание даёт MATERIALIZED, sha256 байтов и файл 600', async () => {
  await withBlobDir(async ({blobDir}) => {
    const fetchImpl = async () => response(PNG, {headers: {'content-type': 'image/png'}});
    const updated = await materializeSource(attachment(), {fetchImpl, blobDir});
    const expected = createHash('sha256').update(PNG).digest('hex');
    assert.equal(updated.materialization.status, 'MATERIALIZED');
    assert.equal(updated.contentSha256, expected);
    assert.equal(updated.materialization.mime, 'image/png');
    assert.equal(updated.materialization.mediaKind, 'image');
    assert.equal(updated.materialization.reviewed, false);
    const file = path.join(blobDir, `${expected}.bin`);
    // Windows не хранит POSIX-биты: проверяем их только на POSIX-платформах.
    if (process.platform !== 'win32') assert.equal(statSync(file).mode & 0o777, 0o600);
    assert.deepEqual(new Uint8Array(readFileSync(file)), PNG);
  });
});

test('повторное скачивание тех же байтов не создаёт дубль blob', async () => {
  await withBlobDir(async ({blobDir}) => {
    const fetchImpl = async () => response(PNG, {headers: {'content-type': 'image/png'}});
    const first = await materializeSource(attachment(), {fetchImpl, blobDir});
    const second = await materializeSource(attachment(), {fetchImpl, blobDir});
    assert.equal(first.materialization.deduplicated, false);
    assert.equal(second.materialization.deduplicated, true);
    assert.deepEqual(readdirSync(blobDir), [`${first.contentSha256}.bin`]);
  });
});

test('изменённые байты дают другой content hash', async () => {
  await withBlobDir(async ({blobDir}) => {
    const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    const a = await materializeSource(attachment(), {fetchImpl: async () => response(PNG, {headers: {'content-type': 'image/png'}}), blobDir});
    const b = await materializeSource(attachment(), {fetchImpl: async () => response(jpeg, {headers: {'content-type': 'image/jpeg'}}), blobDir});
    assert.notEqual(a.contentSha256, b.contentSha256);
    assert.equal(b.materialization.mime, 'image/jpeg');
  });
});

test('HTTP-отказы дают типизированные статусы', async () => {
  await withBlobDir(async ({blobDir}) => {
    for (const [status, expected] of [[401, 'AUTH_REQUIRED'], [403, 'ACCESS_DENIED'], [404, 'NOT_FOUND'], [500, 'DOWNLOAD_FAILED']]) {
      const updated = await materializeSource(attachment(), {blobDir, fetchImpl: async () => response(new Uint8Array(), {status})});
      assert.equal(updated.materialization.status, expected, `HTTP ${status}`);
    }
  });
});

test('архив не распаковывается и не считается прочитанным', async () => {
  await withBlobDir(async ({blobDir}) => {
    const zip = Uint8Array.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);
    const updated = await materializeSource(attachment(), {blobDir, fetchImpl: async () => response(zip, {headers: {'content-type': 'application/zip'}})});
    assert.equal(updated.materialization.status, 'UNSUPPORTED');
    assert.equal(updated.materialization.reason, 'ARCHIVE_NOT_EXTRACTED');
    assert.deepEqual(existsSync(blobDir) ? readdirSync(blobDir) : [], []);
  });
});

test('materializeManifest сохраняет provenance сообщения и не делает readiness READY', async () => {
  await withBlobDir(async ({blobDir}) => {
    const manifest = {
      sources: [
        attachment(),
        attachment({sourceId: 'bitrix:group16:task:1:attachment:777', kind: 'BITRIX_ATTACHMENT', provenance: {taskId: '1', attachmentId: '777', url: 'https://tracker.example.internal/x'}}),
        {sourceId: 'bitrix:group16:task:1', kind: 'BITRIX_TASK', required: true, provenance: {}, metadataSha256: 'b'.repeat(64), contentSha256: 'c'.repeat(64), materialization: {status: 'NOT_REQUESTED'}}
      ]
    };
    const result = await materializeManifest({manifest, blobDir, fetchImpl: async () => response(PNG, {headers: {'content-type': 'image/png'}})});
    assert.equal(result.summary.total, 2);
    assert.equal(result.summary.materialized, 2);
    assert.equal(result.summary.requirementsReadiness, 'NOT_ASSESSED');
    assert.equal(result.results[0].messageId, '10');
    assert.equal(result.results[1].messageId, null);
    assert.equal(result.sources[2].materialization.status, 'NOT_REQUESTED');
    assert.ok(result.sources.every(source => source.materialization?.reviewed !== true));
  });
});

test('media: сигнатура, вид и inspection receipt', () => {
  assert.equal(sniffMime(PNG), 'image/png');
  assert.equal(sniffMime(Uint8Array.from([0x25, 0x50, 0x44, 0x46, 0x2d])), 'application/pdf');
  assert.equal(mediaKind('image/png'), 'image');
  assert.equal(mediaKind('video/mp4'), 'video');

  const notInspected = inspectionReceipt({mime: 'image/png', sha256: 'a'.repeat(64)});
  assert.equal(notInspected.status, 'NOT_INSPECTED');

  const imageSeen = inspectionReceipt({mime: 'image/png', sha256: 'a'.repeat(64), observations: ['заголовок читается']});
  assert.equal(imageSeen.status, 'INSPECTED');

  const videoMissing = inspectionReceipt({mime: 'video/mp4', sha256: 'b'.repeat(64), byteSize: 1024});
  assert.equal(videoMissing.status, 'NOT_INSPECTED');

  const videoSeen = inspectionReceipt({mime: 'video/mp4', sha256: 'b'.repeat(64), byteSize: 1024, intervals: [{from: 0, to: 12}]});
  assert.equal(videoSeen.status, 'INSPECTED');
});

test('safeAttachmentName не пропускает путь и служебные символы', () => {
  assert.equal(safeAttachmentName({attachmentId: 501, fileName: '../../etc/passwd'}), '501-passwd');
  assert.equal(safeAttachmentName({attachmentId: 'a b', fileName: 'отчёт 2026.png'}), 'a_b-отчёт 2026.png');
  assert.ok(safeAttachmentName({attachmentId: 1, fileName: 'x'.repeat(400)}).length <= 120);
});

test('запись blob вне каталога запрещена', () => {
  assert.throws(
    () => writeBlob({blobDir: '/tmp', sha256: '../escape', bytes: PNG}),
    error => error instanceof MaterializeError && error.code === 'PATH_BLOCKED'
  );
});
