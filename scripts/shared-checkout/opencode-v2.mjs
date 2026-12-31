import path from 'node:path';
import { createWorkspace, WorkspaceError } from './workspace.mjs';
import { readContextDigest } from './digest.mjs';

const FILE_TOOL_IDS = new Set(['read', 'write', 'edit', 'apply_patch']);
const NAMESPACE = 'shared.checkout';
const NAMESPACE_ID = 'shared_checkout';
const EMPTY_INPUT = Object.freeze({ type: 'object', properties: {}, additionalProperties: false });

function fail(code) { throw new WorkspaceError(code); }
function isObject(value) { return value !== null && typeof value === 'object' && !Array.isArray(value); }
function validatePolicy(policy) {
  if (!isObject(policy) || typeof policy.root !== 'string' || !Array.isArray(policy.allowedRoots) ||
      policy.allowedRoots.length < 1 || typeof policy.taskForSession !== 'function') fail('INVALID_POLICY');
  return Object.freeze({
    root: path.resolve(policy.root),
    stateRoot: policy.stateRoot,
    allowedRoots: Object.freeze(policy.allowedRoots.map(value => path.resolve(value))),
    taskForSession: policy.taskForSession,
  });
}
function trustedTask(policy, sessionID) {
  const task = policy.taskForSession(sessionID);
  if (!isObject(task) || typeof task.taskID !== 'string' || !Array.isArray(task.scope) || typeof task.report !== 'string') {
    fail('SESSION_NOT_ASSIGNED');
  }
  return task;
}
function workspaceFor(policy, sessionID) {
  const task = trustedTask(policy, sessionID);
  return {
    task,
    workspace: createWorkspace({
      root: policy.root, stateRoot: policy.stateRoot,
      sessionID, taskID: task.taskID, allowedRoots: policy.allowedRoots,
    }),
  };
}
function exactBase64(value) {
  if (typeof value !== 'string' || value.length > 24 * 1024 * 1024 ||
      !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)) fail('INVALID_CONTENT');
  const bytes = Buffer.from(value, 'base64');
  if (bytes.toString('base64') !== value) fail('INVALID_CONTENT');
  return bytes;
}
function result(value) { return { content: JSON.stringify(value) }; }
function annotate(error, file) {
  if (error instanceof WorkspaceError && error.code === 'STALE_BASE') {
    error.path = file;
    error.recovery = 'reread current bytes and revision before retry';
  }
  throw error;
}
async function assertPermission(ctx, context, action, resources) {
  await ctx.permission.assert({
    sessionID: context.sessionID,
    agent: context.agent,
    source: { type: 'tool', messageID: context.messageID, id: context.id },
    action, resources, save: resources,
  });
}
const pathSchema = {
  type: 'string', minLength: 1, maxLength: 1000,
  description: 'Repository-relative path. Identity and root come from trusted runtime policy.',
};
const revisionSchema = { type: 'string', pattern: '^(?:ABSENT|sha256:[a-f0-9]{64}:(?:0|[1-9]\\d*))$' };

function definitions(ctx, policy) {
  const guarded = async (context, file, action, callback) => {
    const { workspace } = workspaceFor(policy, context.sessionID);
    try {
      const resolved = await workspace.resolve(file);
      await assertPermission(ctx, context, action, [resolved.absolute]);
      return await callback(workspace);
    } catch (error) { annotate(error, file); }
  };
  const writeInput = {
    type: 'object', additionalProperties: false, required: ['path', 'expectedRevision', 'contentBase64'],
    properties: { path: pathSchema, expectedRevision: revisionSchema, contentBase64: { type: 'string', maxLength: 24 * 1024 * 1024 } },
  };
  const editInput = {
    type: 'object', additionalProperties: false, required: ['path', 'expectedRevision', 'oldText', 'newText'],
    properties: {
      path: pathSchema, expectedRevision: revisionSchema,
      oldText: { type: 'string', maxLength: 8 * 1024 * 1024 },
      newText: { type: 'string', maxLength: 8 * 1024 * 1024 },
      replaceAll: { type: 'boolean' },
    },
  };
  const editExecutor = async (input, context) => guarded(context, input.path, 'edit', async workspace => {
    const current = await workspace.read(input.path);
    if (current.revision !== input.expectedRevision) {
      const error = new WorkspaceError('STALE_BASE'); error.path = input.path;
      error.recovery = 'reread current bytes and revision before retry'; throw error;
    }
    if (current.bytes === null) fail('EDIT_TARGET_ABSENT');
    const text = current.bytes.toString('utf8');
    if (!text.includes(input.oldText)) fail('EDIT_MATCH_NOT_FOUND');
    if (!input.replaceAll && text.indexOf(input.oldText) !== text.lastIndexOf(input.oldText)) fail('EDIT_MATCH_AMBIGUOUS');
    const changed = input.replaceAll ? text.replaceAll(input.oldText, input.newText) : text.replace(input.oldText, input.newText);
    return result(await workspace.write(input.path, {
      expectedRevision: input.expectedRevision, bytes: Buffer.from(changed), signal: context.signal,
    }));
  });
  return [
    {
      name: 'read', description: 'Read current bytes and CAS revision through shared-checkout guards.',
      input: { type: 'object', additionalProperties: false, required: ['path'], properties: { path: pathSchema } },
      execute: async (input, context) => guarded(context, input.path, 'read', async workspace => {
        const value = await workspace.read(input.path);
        return result({ path: value.path, revision: value.revision, contentBase64: value.bytes?.toString('base64') ?? null });
      }),
    },
    {
      name: 'write', description: 'Write exact bytes through per-file CAS; stale revisions fail without overwrite.',
      input: writeInput,
      execute: async (input, context) => guarded(context, input.path, 'edit', async workspace => result(await workspace.write(input.path, {
        expectedRevision: input.expectedRevision, bytes: exactBase64(input.contentBase64), signal: context.signal,
      }))),
    },
    { name: 'edit', description: 'Edit one text file through actual CAS read/write path.', input: editInput, execute: editExecutor },
    { name: 'apply_patch', description: 'Apply one text replacement through actual CAS read/write path.', input: editInput, execute: editExecutor },
    {
      name: 'register', description: 'Register this trusted session task; scope and identity are not model inputs.',
      input: EMPTY_INPUT, options: { namespace: NAMESPACE },
      execute: async (_input, context) => {
        const { task, workspace } = workspaceFor(policy, context.sessionID);
        await assertPermission(ctx, context, 'edit', [policy.root]);
        return result({ task: await workspace.register({
          scope: task.scope, report: task.report, ttlMs: task.ttlMs, status: task.status,
        }) });
      },
    },
    {
      name: 'status', description: 'Read bounded cooperative task status without acquiring a repository-wide lock.',
      input: EMPTY_INPUT, options: { namespace: NAMESPACE },
      execute: async (_input, context) => {
        const { workspace } = workspaceFor(policy, context.sessionID);
        await assertPermission(ctx, context, 'read', [policy.root]);
        const status = await workspace.status();
        return result({
          root: status.root,
          tasks: status.tasks.slice(0, 100),
          issues: status.issues.slice(0, 100),
          taskHasMore: status.tasks.length > 100,
          issueHasMore: status.issues.length > 100,
        });
      },
    },
    {
      name: 'delete', description: 'Delete one file through CAS using its current revision.',
      input: { type: 'object', additionalProperties: false, required: ['path', 'expectedRevision'], properties: { path: pathSchema, expectedRevision: revisionSchema } },
      options: { namespace: NAMESPACE },
      execute: async (input, context) => guarded(context, input.path, 'edit', async workspace => result(await workspace.delete(input.path, {
        expectedRevision: input.expectedRevision, signal: context.signal,
      }))),
    },
    {
      name: 'digest', description: 'Read content-free owner/path/revision/generation changes. Changed files still require reread.',
      input: {
        type: 'object', additionalProperties: false,
        properties: { cursor: { type: 'string', maxLength: 512 }, limit: { type: 'integer', minimum: 1, maximum: 100 } },
      },
      options: { namespace: NAMESPACE },
      execute: async (input, context) => {
        const { workspace } = workspaceFor(policy, context.sessionID);
        await assertPermission(ctx, context, 'read', [policy.root]);
        return result(await readContextDigest(workspace, { cursor: input.cursor, limit: input.limit }));
      },
    },
  ];
}

export async function installGuardedTools(ctx, options) {
  if (!ctx?.tool?.transform || !ctx?.permission?.assert) fail('V2_CONTEXT_REQUIRED');
  const policy = validatePolicy(options?.policy);
  const tools = definitions(ctx, policy);
  const registration = await ctx.tool.transform(editor => {
    for (const current of editor.list()) if (FILE_TOOL_IDS.has(current.id)) editor.remove(current.id);
    editor.namespace({ name: NAMESPACE, description: 'Cooperative shared-checkout coordination and content-free context.' });
    for (const tool of tools) editor.add(tool);
  });
  let disposed = false;
  return Object.freeze({
    async dispose() { if (disposed) return; disposed = true; await registration.dispose(); },
  });
}

export function createDigestPublisher(ctx, options) {
  const policy = validatePolicy(options?.policy);
  const key = options?.key ?? `${NAMESPACE_ID}/context`;
  const cursors = new Map();
  const queues = new Map();
  const sessions = new Set();
  let disposed = false;
  let disposePromise;
  async function publish(sessionID) {
    if (disposed) fail('DIGEST_PUBLISHER_DISPOSED');
    const previous = queues.get(sessionID) ?? Promise.resolve();
    const next = previous.catch(() => {}).then(async () => {
      const { workspace } = workspaceFor(policy, sessionID);
      const digest = await readContextDigest(workspace, { cursor: cursors.get(sessionID), limit: options?.limit });
      await ctx.session.instructions.entry.put({ sessionID, key, value: JSON.stringify(digest) });
      cursors.set(sessionID, digest.cursor);
      sessions.add(sessionID);
      return digest;
    });
    queues.set(sessionID, next);
    try { return await next; }
    finally { if (queues.get(sessionID) === next) queues.delete(sessionID); }
  }
  function dispose() {
    if (disposePromise) return disposePromise;
    disposed = true;
    disposePromise = (async () => {
      const publishOutcomes = await Promise.allSettled([...queues.values()]);
      const removalOutcomes = await Promise.allSettled(
        [...sessions].map(sessionID => ctx.session.instructions.entry.remove({ sessionID, key })),
      );
      const failures = [...publishOutcomes, ...removalOutcomes]
        .filter(item => item.status === 'rejected')
        .map(item => item.reason);
      if (failures.length) throw new AggregateError(failures, 'shared-checkout digest cleanup failed');
    })();
    return disposePromise;
  }
  return Object.freeze({ publish, dispose });
}
