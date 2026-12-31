import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { createDigestPublisher, installGuardedTools } from '../../shared-checkout/opencode-v2.mjs';
import { readContextDigest } from '../../shared-checkout/digest.mjs';
import { createWorkspace } from '../../shared-checkout/workspace.mjs';

const repoRoot = fileURLToPath(new URL('../../../', import.meta.url));
const fixtureBase = path.join(repoRoot, '.reports/environment-unification-orchestration/shared-checkout-sc3a/fixtures');

function effectiveID(tool) {
  const clean = value => String(value).replace(/[^A-Za-z0-9_-]/g, '_');
  return tool.options?.namespace ? `${clean(tool.options.namespace)}_${clean(tool.name)}` : clean(tool.name);
}

function cloneTool(tool) {
  return { ...tool, input: structuredClone(tool.input), options: tool.options ? { ...tool.options } : undefined };
}

function createToolDomain(baseline) {
  const transforms = [];
  let generation = 0;
  const build = () => {
    const tools = new Map(baseline.map(tool => [effectiveID(tool), Object.freeze({ id: effectiveID(tool), ...cloneTool(tool) })]));
    const namespaces = new Map();
    for (const transform of transforms.filter(item => !item.disposed)) {
      const editor = {
        list: () => [...tools.values()],
        get: id => tools.get(id),
        namespace: value => namespaces.set(value.name.replace(/[^A-Za-z0-9_-]/g, '_'), Object.freeze({ ...value })),
        add: tool => tools.set(effectiveID(tool), Object.freeze({ id: effectiveID(tool), ...cloneTool(tool) })),
        update: (id, update) => {
          const found = tools.get(id); if (!found) return;
          const draft = cloneTool(found); delete draft.id; update(draft);
          tools.set(id, Object.freeze({ id, ...draft }));
        },
        remove: id => tools.delete(id),
      };
      const returned = transform.callback(editor);
      assert.equal(returned, undefined, 'V2 tool transform callback must be synchronous');
    }
    generation += 1;
    return Object.freeze({ generation, tools: Object.freeze([...tools.values()]), namespaces: Object.freeze([...namespaces.values()]) });
  };
  let current = build();
  return {
    async transform(callback) {
      const entry = { callback, disposed: false }; transforms.push(entry); current = build();
      return { async dispose() { if (entry.disposed) return; entry.disposed = true; current = build(); } };
    },
    async reload() { current = build(); },
    async list() { return current.tools; },
    snapshot() { return current; },
  };
}

async function fixture(t) {
  await fs.mkdir(fixtureBase, { recursive: true });
  const root = await fs.mkdtemp(path.join(fixtureBase, 'tools-'));
  await fs.mkdir(path.join(root, 'work'), { recursive: true });
  const stateRoot = path.join(root, '.reports/shared-checkout/v1');
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const tasks = new Map([
    ['ses_a', { taskID: 'task-a', scope: ['work/**'], report: '.reports/a.md' }],
    ['ses_b', { taskID: 'task-b', scope: ['work/**'], report: '.reports/b.md' }],
    ['ses_c', { taskID: 'task-c', scope: ['work/**'], report: '.reports/c.md' }],
  ]);
  const policy = Object.freeze({ root, stateRoot, allowedRoots: Object.freeze([root]), taskForSession: sessionID => tasks.get(sessionID) });
  return { root, stateRoot, policy, tasks };
}

function executorContext(sessionID, signal = new AbortController().signal) {
  return { sessionID, messageID: 'msg-1', id: 'call-1', agent: 'build', signal };
}

function tool(snapshot, id) {
  const found = snapshot.tools.find(item => item.id === id);
  assert.ok(found, `missing tool ${id}`);
  return found;
}
function payload(value) { return JSON.parse(value.content); }

test('V2 transform replaces every builtin file mutator and snapshots stay executable and immutable', async t => {
  const { policy } = await fixture(t);
  const baseline = [
    { name: 'read', description: 'raw read', input: {}, execute: async () => ({ content: 'RAW_READ' }) },
    { name: 'write', description: 'raw write', input: {}, execute: async () => ({ content: 'RAW_WRITE' }) },
    { name: 'edit', description: 'raw edit', input: {}, execute: async () => ({ content: 'RAW_EDIT' }) },
    { name: 'apply_patch', description: 'raw patch', input: {}, execute: async () => ({ content: 'RAW_PATCH' }) },
    { name: 'shell', description: 'explicit bypass', input: {}, execute: async () => ({ content: 'SHELL' }) },
  ];
  const domain = createToolDomain(baseline);
  const before = domain.snapshot();
  const permissions = [];
  const registration = await installGuardedTools({
    tool: domain,
    permission: { assert: async input => permissions.push(input) },
  }, { policy });
  const after = domain.snapshot();

  assert.notEqual(before, after);
  assert.equal(await tool(before, 'write').execute({}, executorContext('ses_a')).then(x => x.content), 'RAW_WRITE');
  for (const id of ['read', 'write', 'edit', 'apply_patch']) assert.match(tool(after, id).description, /CAS/);
  for (const id of ['shared_checkout_register', 'shared_checkout_status', 'shared_checkout_delete', 'shared_checkout_digest']) tool(after, id);
  assert.equal(tool(after, 'shell').description, 'explicit bypass');
  assert.throws(() => { after.tools.push('x'); }, TypeError);

  await tool(after, 'shared_checkout_register').execute({ sessionID: 'forged', root: 'forged' }, executorContext('ses_a'));
  const written = payload(await tool(after, 'write').execute({ path: 'work/a.txt', expectedRevision: 'ABSENT', contentBase64: Buffer.from('A').toString('base64') }, executorContext('ses_a')));
  const read = payload(await tool(after, 'read').execute({ path: 'work/a.txt' }, executorContext('ses_a')));
  assert.equal(Buffer.from(read.contentBase64, 'base64').toString(), 'A');
  assert.equal(read.revision, written.revision);
  assert.ok(permissions.some(item => item.action === 'edit'));
  assert.ok(permissions.some(item => item.action === 'read'));

  await domain.reload();
  const reloaded = domain.snapshot();
  for (const id of ['read', 'write', 'edit', 'apply_patch', 'shared_checkout_digest']) {
    assert.equal(reloaded.tools.filter(item => item.id === id).length, 1, `${id} duplicated after reload`);
  }

  await registration.dispose(); await registration.dispose();
  const disposed = domain.snapshot();
  assert.equal(tool(disposed, 'write').description, 'raw write');
  assert.equal(tool(after, 'write').description.includes('CAS'), true, 'captured snapshot remains executable after disposal');
});

test('guarded edit/apply_patch use actual CAS write path; stale, secret, denied root and permission denial preserve bytes', async t => {
  const { policy, root } = await fixture(t);
  await fs.writeFile(path.join(root, 'work/api-token.sample'), 'DUMMY_NON_SECRET_SAMPLE');
  const domain = createToolDomain([]);
  let deny = false;
  await installGuardedTools({
    tool: domain,
    permission: { assert: async () => { if (deny) { const error = new Error('permission denied'); error.name = 'Tool.Error'; throw error; } } },
  }, { policy });
  const snapshot = domain.snapshot();
  await tool(snapshot, 'shared_checkout_register').execute({}, executorContext('ses_a'));
  const initial = payload(await tool(snapshot, 'write').execute({ path: 'work/shared.txt', expectedRevision: 'ABSENT', contentBase64: Buffer.from('alpha').toString('base64') }, executorContext('ses_a')));
  const edited = payload(await tool(snapshot, 'edit').execute({ path: 'work/shared.txt', expectedRevision: initial.revision, oldText: 'alpha', newText: 'beta' }, executorContext('ses_a')));
  await assert.rejects(
    tool(snapshot, 'apply_patch').execute({ path: 'work/shared.txt', expectedRevision: initial.revision, oldText: 'beta', newText: 'stale' }, executorContext('ses_a')),
    error => error.code === 'STALE_BASE' && error.path === 'work/shared.txt' && /reread/.test(error.recovery),
  );
  assert.equal(await fs.readFile(path.join(root, 'work/shared.txt'), 'utf8'), 'beta');
  await assert.rejects(tool(snapshot, 'write').execute({ path: 'work/.env', expectedRevision: 'ABSENT', contentBase64: 'eA==' }, executorContext('ses_a')), error => error.code === 'SECRET_PATH_BLOCKED');
  await assert.rejects(tool(snapshot, 'read').execute({ path: 'work/api-token.sample' }, executorContext('ses_a')), error => error.code === 'SECRET_PATH_BLOCKED');
  await assert.rejects(tool(snapshot, 'write').execute({ path: '../outside.txt', expectedRevision: 'ABSENT', contentBase64: 'eA==' }, executorContext('ses_a')), error => error.code === 'PATH_OUTSIDE_ROOT');
  deny = true;
  await assert.rejects(tool(snapshot, 'write').execute({ path: 'work/denied.txt', expectedRevision: 'ABSENT', contentBase64: 'eA==' }, executorContext('ses_a')), /permission denied/);
  await assert.rejects(fs.access(path.join(root, 'work/denied.txt')));
  assert.notEqual(edited.revision, initial.revision);
});

test('two trusted sessions write different files, third reader sees both; aborted signal is propagated', async t => {
  const { policy } = await fixture(t);
  const domain = createToolDomain([]);
  await installGuardedTools({ tool: domain, permission: { assert: async () => {} } }, { policy });
  const snapshot = domain.snapshot();
  for (const sessionID of ['ses_a', 'ses_b', 'ses_c']) await tool(snapshot, 'shared_checkout_register').execute({}, executorContext(sessionID));
  await Promise.all([
    tool(snapshot, 'write').execute({ path: 'work/a.txt', expectedRevision: 'ABSENT', contentBase64: 'QQ==' }, executorContext('ses_a')),
    tool(snapshot, 'write').execute({ path: 'work/b.txt', expectedRevision: 'ABSENT', contentBase64: 'Qg==' }, executorContext('ses_b')),
  ]);
  const [a, b] = (await Promise.all([
    tool(snapshot, 'read').execute({ path: 'work/a.txt' }, executorContext('ses_c')),
    tool(snapshot, 'read').execute({ path: 'work/b.txt' }, executorContext('ses_c')),
  ])).map(payload);
  assert.equal(Buffer.from(a.contentBase64, 'base64').toString(), 'A');
  assert.equal(Buffer.from(b.contentBase64, 'base64').toString(), 'B');
  const controller = new AbortController(); controller.abort();
  await assert.rejects(tool(snapshot, 'write').execute({ path: 'work/c.txt', expectedRevision: 'ABSENT', contentBase64: 'Qw==' }, executorContext('ses_a', controller.signal)), error => error.code === 'CANCELLED');
});

test('guarded status bounds registry output and reports remaining tasks', async t => {
  const { policy, tasks } = await fixture(t);
  const domain = createToolDomain([]);
  await installGuardedTools({ tool: domain, permission: { assert: async () => {} } }, { policy });
  const snapshot = domain.snapshot();
  for (let index = 0; index < 101; index += 1) {
    const sessionID = `ses_status_${index}`;
    tasks.set(sessionID, { taskID: `task-status-${index}`, scope: ['work/**'], report: `.reports/status-${index}.md` });
    await tool(snapshot, 'shared_checkout_register').execute({}, executorContext(sessionID));
  }
  const value = payload(await tool(snapshot, 'shared_checkout_status').execute({}, executorContext('ses_status_0')));
  assert.equal(value.tasks.length, 100);
  assert.equal(value.taskHasMore, true);
});

test('context digest is content-free, attributes exact owners, and bounded cursor replays without loss', async t => {
  const { root, stateRoot } = await fixture(t);
  const make = (sessionID, taskID) => createWorkspace({ root, stateRoot, sessionID, taskID, allowedRoots: [root] });
  const a = make('ses_a', 'task-a'), b = make('ses_b', 'task-b'), c = make('ses_c', 'task-c');
  await Promise.all([
    a.register({ scope: ['work/**'], report: '.reports/a.md' }),
    b.register({ scope: ['work/**'], report: '.reports/b.md' }),
    c.register({ scope: ['work/**'], report: '.reports/c.md' }),
  ]);
  await a.write('work/a.txt', { expectedRevision: 'ABSENT', bytes: Buffer.from('PRIVATE_A') });
  await b.write('work/b.txt', { expectedRevision: 'ABSENT', bytes: Buffer.from('PRIVATE_B') });
  await a.write('work/c.txt', { expectedRevision: 'ABSENT', bytes: Buffer.from('PRIVATE_C') });

  const first = await readContextDigest(c, { limit: 2 });
  assert.equal(first.changes.length, 2); assert.equal(first.hasMore, true); assert.ok(first.cursor);
  assert.deepEqual(first.changes.map(x => x.owner.sessionID), ['ses_a', 'ses_b']);
  assert.ok(!JSON.stringify(first).includes('PRIVATE_'));
  const replay = await readContextDigest(c, { limit: 2 });
  assert.deepEqual(replay.changes, first.changes);
  const second = await readContextDigest(c, { cursor: first.cursor, limit: 2 });
  assert.equal(second.changes.length, 1); assert.equal(second.hasMore, false);
  assert.equal(second.changes[0].path, 'work/c.txt');
  assert.ok(second.tasks.every(item => ['ACTIVE', 'WAITING', 'DONE', 'FAILED', 'ABANDONED', 'STALE'].includes(item.status)));
  const latest = await c.read('work/a.txt');
  assert.equal(latest.bytes.toString(), 'PRIVATE_A', 'digest itself did not claim or perform reread');
  await assert.rejects(readContextDigest(a, { cursor: first.cursor, limit: 2 }), error => error.code === 'INVALID_CURSOR');
});

test('concurrent session hooks serialize local cursor: bounded pages are published once without swallowing changes', async t => {
  const { root, stateRoot, policy } = await fixture(t);
  const make = (sessionID, taskID) => createWorkspace({ root, stateRoot, sessionID, taskID, allowedRoots: [root] });
  const a = make('ses_a', 'task-a'), c = make('ses_c', 'task-c');
  await Promise.all([
    a.register({ scope: ['work/**'], report: '.reports/a.md' }),
    c.register({ scope: ['work/**'], report: '.reports/c.md' }),
  ]);
  for (const name of ['a', 'b', 'c']) await a.write(`work/${name}.txt`, { expectedRevision: 'ABSENT', bytes: Buffer.from(name) });
  const values = [];
  const removed = [];
  const publisher = createDigestPublisher({ session: { instructions: { entry: {
    put: async input => values.push(JSON.parse(input.value)),
    remove: async input => removed.push(input),
  } } } }, { policy, limit: 2 });
  const pages = await Promise.all([publisher.publish('ses_c'), publisher.publish('ses_c')]);
  assert.deepEqual(pages.map(page => page.changes.length), [2, 1]);
  assert.deepEqual(pages.flatMap(page => page.changes.map(change => change.path)), ['work/a.txt', 'work/b.txt', 'work/c.txt']);
  assert.equal(values.length, 2);
  await publisher.dispose(); await publisher.dispose();
  assert.deepEqual(removed, [{ sessionID: 'ses_c', key: 'shared_checkout/context' }]);
});

test('digest dispose ждёт pending put для всех callers и удаляет поздно опубликованную entry', async t => {
  const { root, stateRoot, policy } = await fixture(t);
  const writer = createWorkspace({ root, stateRoot, sessionID: 'ses_a', taskID: 'task-a', allowedRoots: [root] });
  const reader = createWorkspace({ root, stateRoot, sessionID: 'ses_c', taskID: 'task-c', allowedRoots: [root] });
  await Promise.all([
    writer.register({ scope: ['work/**'], report: '.reports/a.md' }),
    reader.register({ scope: ['work/**'], report: '.reports/c.md' }),
  ]);
  await writer.write('work/late.txt', { expectedRevision: 'ABSENT', bytes: Buffer.from('late') });

  let enterPut;
  let releasePut;
  const putEntered = new Promise(resolve => { enterPut = resolve; });
  const putRelease = new Promise(resolve => { releasePut = resolve; });
  let entryPresent = false;
  let removeCalls = 0;
  const publisher = createDigestPublisher({ session: { instructions: { entry: {
    put: async () => { entryPresent = true; enterPut(); await putRelease; },
    remove: async () => { entryPresent = false; removeCalls += 1; },
  } } } }, { policy, limit: 2 });

  const publishing = publisher.publish('ses_c');
  await putEntered;
  const firstDispose = publisher.dispose();
  let secondSettled = false;
  const secondDispose = publisher.dispose().then(() => { secondSettled = true; });
  await Promise.resolve();
  assert.equal(secondSettled, false, 'concurrent dispose must await the same cleanup');
  releasePut();
  await Promise.all([publishing, firstDispose, secondDispose]);
  assert.equal(entryPresent, false);
  assert.equal(removeCalls, 1);
});
