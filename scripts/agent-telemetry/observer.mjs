import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {readConfig} from './storage-policy.mjs';
import {homedir} from 'node:os';
import path from 'node:path';

function hash(value) { return createHash('sha256').update(value).digest('hex'); }
function category(tool) {
  const name = String(tool ?? '').split('.').pop();
  if (['read', 'read_ex'].includes(name)) return 'read';
  if (['write', 'edit', 'patch', 'apply_patch'].includes(name)) return 'write';
  if (['shell', 'bash'].includes(name)) return 'shell';
  if (['glob', 'grep'].includes(name)) return 'search';
  if (['webfetch', 'websearch'].includes(name)) return 'web';
  if (name === 'skill') return 'skill';
  return 'other';
}

// Канонизация args для хэша: порядок ключей не влияет, содержимое не сохраняется.
const canonicalJson = value => {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).filter(key => value[key] !== undefined).sort().map(key => `${JSON.stringify(key)}:${canonicalJson(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value);
};

// Классификация внешних сервисов по инструменту и однозначным паттернам args
// (квалификация T1). Сами args не покидают этот вызов; нераспознанное — null.
function serviceOf(tool, args) {
  const name = String(tool ?? '').split('.').pop();
  if (name === 'webfetch' || name === 'websearch') {
    const haystack = `${args?.url ?? ''} ${args?.query ?? ''}`;
    if (/wiki\.yandex/i.test(haystack)) return 'yandex-wiki';
    if (/figma\.com/i.test(haystack)) return 'figma';
    return 'web';
  }
  if (name === 'shell' && typeof args?.command === 'string') {
    if (args.command.includes('bitrix-context.mjs') || args.command.includes('bitrix24')) return 'bitrix';
  }
  return null;
}

// v2-поля события: корреляция (trace/message/agent) и хэши входов (соль сессии).
// Чтение args нужно для хэширования (план v1.2), но ошибка доступа не ломает
// событие: поля arg_hash/shape_hash просто пропускаются (fail-open).
function enrich(input) {
  const sessionID = input.sessionID;
  const tool = String(input.tool ?? '');
  const messageID = typeof input.messageID === 'string' && input.messageID ? input.messageID : null;
  const out = {
    traceHash: messageID ? hash(`${sessionID}\0${messageID}`) : hash(sessionID),
  };
  if (messageID) out.messageHash = hash(messageID);
  if (typeof input.agent === 'string' && input.agent) out.agentHash = hash(input.agent);
  try {
    const args = input.args;
    out.service = serviceOf(tool, args);
    if (args != null && typeof args === 'object') {
      out.argHash = hash(`${sessionID}\0${tool}\0${canonicalJson(args)}`);
      out.shapeHash = hash(`${tool}\0${Object.keys(args).sort().join(',')}`);
    }
  } catch {
    // args недоступны — событие записывается без хэшей входа и сервиса.
  }
  return out;
}

// Этот модуль не импортирует node:sqlite до явного enable: runtime клиента может
// не поддерживать драйвер. Любой отказ collector остаётся вне QA-gates.
export function createTelemetryObserver({
  home = process.env.SLIDER_DIAGRAM_TELEMETRY_HOME ?? path.join(homedir(), '.local', 'state', 'slider-diagram-agent-telemetry'),
  enabled = () => readConfig(home).enabled,
  open = async () => (await import('./telemetry.mjs')).openTelemetry({home}),
  now = () => performance.now(), maxPending = 1024, maxQueue = 64
} = {}) {
  const pending = new Map();
  const modelPending = new Map();
  let queue = Promise.resolve(), queued = 0, written = 0, failed = 0, dropped = 0, closed = false;

  function active() {
    try { return !closed && enabled() === true; }
    catch { failed++; return false; }
  }

  function emit(event) {
    if (queued >= maxQueue) { dropped++; return Promise.resolve(); }
    queued++;
    const operation = queue.then(async () => {
      let store;
      try {
        if (!enabled()) return;
        store = await open();
        if (store) { store.record(event); written++; }
      } catch { failed++; }
      finally {
        try { store?.close(); } catch { failed++; }
        queued--;
      }
    });
    queue = operation.catch(() => { failed++; });
    return queue;
  }

  function incomplete(entry) { return emit({...entry.event, status: 'incomplete', pairing: 'INCOMPLETE'}); }
  const keyFor = input => typeof input.sessionID === 'string' && typeof input.callID === 'string' && input.callID
    ? hash(`${input.sessionID}\0${input.callID}`) : null;

  return {
    async before(input) {
      if (!active() || typeof input.sessionID !== 'string') return;
      const key = keyFor(input);
      if (!key) return;
      if (pending.has(key)) { await incomplete(pending.get(key)); pending.delete(key); }
      for (const [id, entry] of pending) {
        if (pending.size < maxPending && now() - entry.started < 600_000) break;
        pending.delete(id);
        await incomplete(entry);
      }
      pending.set(key, {started: now(), tool: input.tool, event: {sessionHash: hash(input.sessionID), callHash: key, kind: input.tool?.split('.').pop() === 'skill' ? 'skill' : 'tool', category: category(input.tool), ...enrich(input)}});
    },
    async after(input) {
      if (!active() || typeof input.sessionID !== 'string') return;
      const key = keyFor(input), entry = key ? pending.get(key) : null;
      if (key) pending.delete(key);
      const paired = entry && entry.tool === input.tool;
      await emit({
        sessionHash: hash(input.sessionID), ...(key ? {callHash: key} : {}),
        kind: input.tool?.split('.').pop() === 'skill' ? 'skill' : 'tool', category: category(input.tool),
        status: input.status === 'error' ? 'error' : input.status === 'cancelled' ? 'cancelled' : 'ok',
        pairing: paired ? 'COMPLETE' : 'INCOMPLETE', ...(paired ? {durationMs: Math.max(0, now() - entry.started)} : {}),
        ...enrich(input)
      });
    },
    // Model-спан: session.step.started/ended из подписки адаптера (T1).
    // usage-кумулятив session.usage.updated не дублируется (Ruling T1).
    async step(event) {
      if (!active() || !event || typeof event.data?.sessionID !== 'string') return;
      const data = event.data;
      const messageID = typeof data.assistantMessageID === 'string' && data.assistantMessageID ? data.assistantMessageID : null;
      const key = messageID ? `${data.sessionID}\0${messageID}` : data.sessionID;
      if (event.type === 'session.step.started') {
        if (modelPending.size >= maxPending) modelPending.delete(modelPending.keys().next().value);
        modelPending.set(key, {
          at: now(), messageID,
          callHash: hash(`${data.sessionID}\0${messageID}\0${data.started}`),
          modelHash: data.model ? hash(`${data.model.providerID}/${data.model.id}`) : null,
          agent: typeof data.agent === 'string' && data.agent ? data.agent : null
        });
        return;
      }
      if (event.type !== 'session.step.ended') return;
      const started = modelPending.get(key);
      if (started) modelPending.delete(key);
      const numberOr = (value) => Number.isFinite(value) ? value : null;
      const finish = typeof data.finish === 'string' && data.finish.length <= 16 ? data.finish : null;
      await emit({
        sessionHash: hash(data.sessionID),
        kind: 'model', category: 'other', status: 'ok',
        pairing: started ? 'COMPLETE' : 'INCOMPLETE',
        ...(started ? {durationMs: Math.max(0, Math.round(now() - started.at)), callHash: started.callHash} : {}),
        traceHash: hash(messageID ? `${data.sessionID}\0${messageID}` : data.sessionID),
        messageHash: hash(messageID ?? data.sessionID),
        ...(data.agent ? {agentHash: hash(data.agent)} : started?.agent ? {agentHash: hash(started.agent)} : {}),
        ...(started?.modelHash ? {modelHash: started.modelHash} : {}),
        service: 'llm',
        ...(numberOr(data.tokens?.input) !== null ? {tokensIn: numberOr(data.tokens.input)} : {}),
        ...(numberOr(data.tokens?.output) !== null ? {tokensOut: numberOr(data.tokens.output)} : {}),
        ...(numberOr(data.cost) !== null ? {costMicros: Math.round(data.cost * 1e6)} : {}),
        ...(finish ? {detail: finish} : {})
      });
    },
    health() { return {written, failed, dropped, pending: pending.size, modelPending: modelPending.size, queued}; },
    async close() {
      if (closed) return;
      if (active()) for (const entry of pending.values()) await incomplete(entry);
      pending.clear(); closed = true;
      await queue;
    }
  };
}
