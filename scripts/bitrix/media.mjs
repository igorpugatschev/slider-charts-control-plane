// Определение типа вложения по сигнатуре байтов: Content-Type от сервера не является
// доказательством типа, он только сравнивается с фактической сигнатурой.
export const MAGIC_SIGNATURES = [
  {mime: 'image/png', bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]},
  {mime: 'image/jpeg', bytes: [0xff, 0xd8, 0xff]},
  {mime: 'image/gif', bytes: [0x47, 0x49, 0x46, 0x38]},
  {mime: 'application/pdf', bytes: [0x25, 0x50, 0x44, 0x46, 0x2d]},
  {mime: 'video/mp4', bytes: [0x00, 0x00, 0x00], offset: 4, ascii: 'ftyp'}
];

export const IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/gif', 'image/webp']);
export const VIDEO_MIMES = new Set(['video/mp4', 'video/quicktime', 'video/webm']);
export const ARCHIVE_MIMES = new Set(['application/zip']);

export function sniffMime(buffer) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  if (bytes.length >= 12 && bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) return 'video/mp4';
  if (bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) return 'application/zip';
  for (const signature of MAGIC_SIGNATURES) {
    if (signature.ascii) continue;
    if (bytes.length < signature.bytes.length) continue;
    if (signature.bytes.every((value, index) => bytes[index] === value)) return signature.mime;
  }
  const head = Buffer.from(bytes.slice(0, 16)).toString('latin1');
  if (head.startsWith('RIFF') && head.slice(8, 12) === 'WEBP') return 'image/webp';
  if (head.includes('ftyp')) return 'video/mp4';
  return 'application/octet-stream';
}

export function mediaKind(mime) {
  if (IMAGE_MIMES.has(mime)) return 'image';
  if (VIDEO_MIMES.has(mime)) return 'video';
  if (ARCHIVE_MIMES.has(mime)) return 'archive';
  return 'other';
}

// MATERIALIZED != READ: скачивание подтверждает только байты.
// Изображение считается просмотренным только после отдельного inspection receipt,
// видео — только когда записаны просмотренные интервалы.
export function inspectionReceipt({mime, sha256, intervals = [], observations = [], byteSize = null}) {
  const kind = mediaKind(mime);
  if (kind === 'image') {
    if (observations.length === 0) {
      return {status: 'NOT_INSPECTED', kind, sha256, required: 'нужно наблюдение по изображению'};
    }
    return {status: 'INSPECTED', kind, sha256, observations};
  }
  if (kind === 'video') {
    const covered = intervals.length > 0 && intervals.every(item => Number.isFinite(item.from) && Number.isFinite(item.to) && item.to > item.from);
    if (!covered) return {status: 'NOT_INSPECTED', kind, sha256, byteSize, required: 'нужны просмотренные интервалы'};
    return {status: 'INSPECTED', kind, sha256, byteSize, intervals, note: 'thumbnail не считается просмотром'};
  }
  return {status: 'NOT_APPLICABLE', kind, sha256};
}
