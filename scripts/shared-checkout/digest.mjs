import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { WorkspaceError } from './workspace.mjs';

export const DIGEST_CONTRACT = 'shared-checkout-digest-v1';

function fail(code) { throw new WorkspaceError(code); }
function rootID(root) { return crypto.createHash('sha256').update(root).digest('hex').slice(0, 24); }

const CURSOR_TTL_MS = 24 * 60 * 60 * 1000;
function cursorDirectory(workspace) { return path.join(workspace.stateRoot, 'digest-cursors'); }
function encodeCursor(root, id) {
  return Buffer.from(JSON.stringify({ contract: DIGEST_CONTRACT, root: rootID(root), id })).toString('base64url');
}

async function decodeCursor(workspace, cursor) {
  if (cursor === undefined) return [];
  if (typeof cursor !== 'string' || cursor.length > 512 || !/^[A-Za-z0-9_-]+$/.test(cursor)) fail('INVALID_CURSOR');
  let value;
  try { value = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')); }
  catch { fail('INVALID_CURSOR'); }
  if (value?.contract !== DIGEST_CONTRACT || value.root !== rootID(workspace.root) ||
      typeof value.id !== 'string' || !/^[a-f0-9-]{36}$/.test(value.id)) fail('INVALID_CURSOR');
  let stored;
  try {
    const file = path.join(cursorDirectory(workspace), `${value.id}.json`);
    if ((await fs.stat(file)).size > 16 * 1024 * 1024) fail('INVALID_CURSOR');
    stored = JSON.parse(await fs.readFile(file, 'utf8'));
  }
  catch { fail('INVALID_CURSOR'); }
  if (stored?.contract !== 'shared-checkout-cursor-v1' || stored.root !== rootID(workspace.root) ||
      stored.sessionID !== workspace.identity?.sessionID || stored.taskID !== workspace.identity?.taskID ||
      !Array.isArray(stored.acknowledged) || stored.acknowledged.length > 100_000 ||
      stored.acknowledged.some(id => typeof id !== 'string' || !/^[a-f0-9]{64}-\d{16}\.json$/.test(id))) fail('INVALID_CURSOR');
  return stored.acknowledged;
}

async function storeCursor(workspace, acknowledged) {
  if (acknowledged.length > 100_000) fail('CURSOR_TOO_LARGE');
  const directory = cursorDirectory(workspace);
  await fs.mkdir(directory, { recursive: true, mode: 0o700 });
  const id = crypto.randomUUID();
  const target = path.join(directory, `${id}.json`);
  const temporary = `${target}.${process.pid}.tmp`;
  await fs.writeFile(temporary, `${JSON.stringify({
    contract: 'shared-checkout-cursor-v1', root: rootID(workspace.root),
    sessionID: workspace.identity?.sessionID, taskID: workspace.identity?.taskID,
    acknowledged, createdAt: new Date().toISOString(),
  })}\n`, { flag: 'wx', mode: 0o600 });
  await fs.rename(temporary, target);
  const now = Date.now();
  for (const name of await fs.readdir(directory)) {
    if (!/^[a-f0-9-]{36}\.json$/.test(name) || name === `${id}.json`) continue;
    try {
      if (now - (await fs.stat(path.join(directory, name))).mtimeMs > CURSOR_TTL_MS) await fs.rm(path.join(directory, name), { force: true });
    } catch { /* Concurrent cursor cleanup is best-effort. */ }
  }
  return encodeCursor(workspace.root, id);
}

export async function readContextDigest(workspace, options = {}) {
  const limit = options.limit ?? 50;
  const taskLimit = options.taskLimit ?? 100;
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) fail('INVALID_LIMIT');
  if (!Number.isSafeInteger(taskLimit) || taskLimit < 1 || taskLimit > 100) fail('INVALID_LIMIT');
  const seen = await decodeCursor(workspace, options.cursor);
  const [page, status] = await Promise.all([workspace.changes({ seen, limit }), workspace.status()]);
  const cursor = await storeCursor(workspace, page.acknowledged);
  return Object.freeze({
    contract: DIGEST_CONTRACT,
    cursor,
    hasMore: page.hasMore,
    changes: Object.freeze(page.events.map(event => Object.freeze({
      eventID: event.id,
      path: event.path,
      revision: event.revision,
      generation: event.generation,
      owner: Object.freeze({ sessionID: event.owner.sessionID, taskID: event.owner.taskID }),
      changedAt: event.changedAt,
      rereadRequired: true,
    }))),
    taskHasMore: status.tasks.length > taskLimit,
    tasks: Object.freeze(status.tasks.slice(0, taskLimit).map(task => Object.freeze({
      taskID: task.taskID,
      owner: Object.freeze({ sessionID: task.owner.sessionID }),
      paths: Object.freeze([...task.scope]),
      status: task.effectiveStatus,
      report: task.report,
    }))),
    issueHasMore: status.issues.length > taskLimit,
    issues: Object.freeze(status.issues.slice(0, taskLimit).map(issue => Object.freeze({ code: issue.code, record: issue.record }))),
  });
}
