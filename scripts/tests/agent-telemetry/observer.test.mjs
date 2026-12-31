import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createTelemetryObserver} from '../../agent-telemetry/observer.mjs';
import {createChartsHooks} from '../../../.opencode/plugins/charts-qa.js';
import {opencodeV2Plugin} from '../../opencode/plugin-compat.mjs';

test('выключенный observer не открывает store и не читает args/results', async () => {
  const observer = createTelemetryObserver({enabled: () => false, open: () => { throw new Error('нельзя открывать'); }});
  const event = {sessionID: 's', tool: 'read', callID: 'c'};
  Object.defineProperty(event, 'args', {get() { throw new Error('нельзя читать args'); }});
  await observer.before(event);
  await observer.after(event);
  assert.equal(observer.health().written, 0);
});

test('пары по session+callID, отсутствующая пара и ошибка без текстов', async () => {
  let time = 1;
  const records = [];
  const observer = createTelemetryObserver({enabled: () => true, now: () => time, open: async () => ({record: e => records.push(e), close() {}})});
  await observer.before({sessionID: 's', tool: 'shell', callID: 'c'});
  time = 16;
  await observer.after({sessionID: 's', tool: 'shell', callID: 'c', status: 'error'});
  await observer.after({sessionID: 'other', tool: 'read', callID: 'c', status: 'completed'});
  assert.equal(records[0].durationMs, 15);
  assert.equal(records[0].pairing, 'COMPLETE');
  assert.equal(records[0].status, 'error');
  assert.equal(records[1].pairing, 'INCOMPLETE');
  assert.equal(records[1].durationMs, undefined);
  assert.equal(JSON.stringify(records).includes('command'), false);
  assert.equal(observer.health().pending, 0);
});

test('отказ collector не меняет tool result и не скрывает pre-task/path gate', async () => {
  const observer = createTelemetryObserver({enabled: () => true, open: async () => { throw new Error('secret-canary'); }});
  const hooks = createChartsHooks({observer, run: async () => { throw new Error('gate failed'); }});
  const input = {sessionID: 's', tool: 'shell', callID: 'c'};
  const output = {output: 'secret-canary', metadata: {original: true}};
  await hooks['tool.execute.before'](input, {args: {command: 'secret-canary'}});
  await hooks['tool.execute.after'](input, output);
  assert.deepEqual(output, {output: 'secret-canary', metadata: {original: true}});
  assert.equal(observer.health().failed, 1);
  await assert.rejects(hooks['chat.message'](), /gate failed/);
  await assert.rejects(hooks['tool.execute.before']({tool: 'write'}, {args: {}}), /QA path gate/);
});

test('V2 compat передаёт callID и failed terminal event без изменения результата', async () => {
  const seen = [], registered = {};
  const plugin = opencodeV2Plugin('test', async () => ({
    'tool.execute.before': async input => seen.push(input),
    'tool.execute.after': async input => seen.push(input)
  }));
  await plugin.setup({location: {directory: '.'}, tool: {hook: async (name, fn) => { registered[name] = fn; }}});
  const before = {sessionID: 's', tool: 'read', callID: 'c', input: {path: 'secret-canary'}};
  await registered['execute.before'](before);
  const after = {sessionID: 's', tool: 'read', callID: 'c', status: 'error', error: {message: 'secret-canary'}};
  await registered['execute.after'](after);
  assert.equal(seen[0].callID, 'c');
  assert.equal(seen[1].status, 'error');
  assert.deepEqual(after.error, {message: 'secret-canary'});
});

test('dispose фиксирует незавершённый before, очередь и pending ограничены', async () => {
  const records = [];
  const observer = createTelemetryObserver({enabled: () => true, maxPending: 2, open: async () => ({record: e => records.push(e), close() {}})});
  for (const callID of ['a', 'b', 'c']) await observer.before({sessionID: 's', tool: 'read', callID});
  assert.equal(observer.health().pending, 2);
  await observer.close();
  assert.equal(records.length, 3);
  assert.ok(records.every(e => e.pairing === 'INCOMPLETE' && e.durationMs === undefined));
});

const sha256Hex = value => createHash('sha256').update(value).digest('hex');
const canonicalJson = value => Array.isArray(value)
  ? `[${value.map(canonicalJson).join(',')}]`
  : value && typeof value === 'object'
    ? `{${Object.keys(value).filter(key => value[key] !== undefined).sort().map(key => `${JSON.stringify(key)}:${canonicalJson(value[key])}`).join(',')}}`
    : JSON.stringify(value);

test('v2-поля: хэши корреляции и входов, service bitrix, соль сессии', async () => {
  const records = [];
  const observer = createTelemetryObserver({enabled: () => true, open: async () => ({record: e => records.push(e), close() {}})});
  const args = {command: 'node scripts/bitrix-context.mjs fetch 28554', workdir: 'C:/x'};
  await observer.before({sessionID: 'ses-a', tool: 'shell', callID: 'c1', messageID: 'msg_1', agent: 'build', args});
  await observer.after({sessionID: 'ses-a', tool: 'shell', callID: 'c1', messageID: 'msg_1', agent: 'build', status: 'completed', args});
  const first = records[0];
  assert.equal(first.service, 'bitrix');
  assert.equal(first.messageHash, sha256Hex('msg_1'));
  assert.equal(first.agentHash, sha256Hex('build'));
  assert.equal(first.traceHash, sha256Hex('ses-a\0msg_1'));
  assert.equal(first.argHash, sha256Hex(`ses-a\0shell\0${canonicalJson(args)}`));
  assert.equal(first.shapeHash, sha256Hex('shell\0command,workdir'));
  assert.equal(JSON.stringify(first).includes('bitrix-context.mjs'), false);
  await observer.before({sessionID: 'ses-b', tool: 'shell', callID: 'c2', args});
  await observer.after({sessionID: 'ses-b', tool: 'shell', callID: 'c2', status: 'completed', args});
  assert.notEqual(records[1].argHash, first.argHash);
  assert.equal(records[1].traceHash, sha256Hex('ses-b'));
});

test('service: figma/yandex-wiki/web для внешних обращений, NULL для нераспознанного', async () => {
  const records = [];
  const observer = createTelemetryObserver({enabled: () => true, open: async () => ({record: e => records.push(e), close() {}})});
  const call = async (tool, args) => {
    await observer.before({sessionID: 's', tool, callID: 'c-' + tool + '-' + records.length, args});
    await observer.after({sessionID: 's', tool, callID: 'c-' + tool + '-' + (records.length + 1), status: 'completed', args});
  };
  await call('webfetch', {url: 'https://www.figma.com/design/KEY/Mockup'});
  await call('websearch', {query: 'wiki.example.internal/page spec'});
  await call('webfetch', {url: 'https://example.com/x'});
  await call('glob', {pattern: 'x'});
  assert.equal(records[0].service, 'figma');
  assert.equal(records[1].service, 'yandex-wiki');
  assert.equal(records[2].service, 'web');
  assert.equal(records[3].service, null);
});

test('model-спан из session.step: COMPLETE с токенами, стоимостью и service=llm', async () => {
  let time = 100;
  const records = [];
  const observer = createTelemetryObserver({enabled: () => true, now: () => time, open: async () => ({record: e => records.push(e), close() {}})});
  await observer.step({type: 'session.step.started', data: {sessionID: 'ses-m', assistantMessageID: 'msg_9', agent: 'build', model: {id: 'glm-5.3', providerID: 'ExampleOrg'}, started: 1794221661769}});
  time = 9850;
  await observer.step({type: 'session.step.ended', data: {sessionID: 'ses-m', assistantMessageID: 'msg_9', finish: 'stop', cost: 0.000452, tokens: {input: 1840, output: 108, reasoning: 0, cache: {read: 282880, write: 0}}}});
  const model = records.find(e => e.kind === 'model');
  assert.ok(model);
  assert.equal(model.pairing, 'COMPLETE');
  assert.equal(model.durationMs, 9750);
  assert.equal(model.service, 'llm');
  assert.equal(model.tokensIn, 1840);
  assert.equal(model.tokensOut, 108);
  assert.equal(model.costMicros, 452);
  assert.equal(model.modelHash, sha256Hex('ExampleOrg/glm-5.3'));
  assert.equal(model.messageHash, sha256Hex('msg_9'));
  assert.equal(model.traceHash, sha256Hex('ses-m\0msg_9'));
  assert.equal(model.detail, 'stop');
  // session.usage.updated не дублируется отдельными событиями.
  await observer.step({type: 'session.usage.updated', data: {sessionID: 'ses-m', cost: 9, tokens: {input: 1, output: 1}}});
  assert.equal(records.filter(e => e.kind === 'model').length, 1);
  assert.equal(records.some(e => e.kind === 'usage'), false);
});

test('гигантские args не ломают событие: только конечные хэши', async () => {
  const records = [];
  const observer = createTelemetryObserver({enabled: () => true, open: async () => ({record: e => records.push(e), close() {}})});
  const huge = {command: 'x'.repeat(50 * 1024)};
  await observer.before({sessionID: 's', tool: 'shell', callID: 'big', args: huge});
  await observer.after({sessionID: 's', tool: 'shell', callID: 'big', status: 'completed', args: huge});
  assert.equal(records.length, 1);
  assert.match(records[0].argHash, /^[a-f0-9]{64}$/);
  assert.equal(records[0].argHash, sha256Hex(`s\0shell\0${canonicalJson(huge)}`));
});

test('адаптер подписывается на session.step и передаёт messageID/agent', async () => {
  const stepped = [];
  const seen = [];
  const plugin = opencodeV2Plugin('test', () => ({
    'tool.execute.before': async input => seen.push(input),
    'session.step': async event => stepped.push(event)
  }));
  const registered = {};
  let dispose = null;
  dispose = await plugin.setup({
    location: {directory: '.'},
    tool: {hook: async (name, fn) => { registered[name] = fn; }},
    event: {subscribe: async ({signal}) => (async function* () {
      yield {type: 'session.step.started', data: {sessionID: 's', assistantMessageID: 'm1'}};
    })()}
  });
  await registered['execute.before']({sessionID: 's', tool: 'read', callID: 'c', messageID: 'm1', agent: 'build', input: {path: 'x'}});
  assert.equal(seen[0].messageID, 'm1');
  assert.equal(seen[0].agent, 'build');
  // Подписка async-итератором: событие доходит после вытягивания генератора.
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(stepped.length, 1);
  assert.equal(stepped[0].type, 'session.step.started');
});
