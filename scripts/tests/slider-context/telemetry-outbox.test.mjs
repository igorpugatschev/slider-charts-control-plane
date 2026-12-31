import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, mkdirSync, rmSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {startService} from '../../slider-context/service.mjs';
import {ContextClient} from '../../slider-context/client.mjs';
import {setEnabled, openTelemetry} from '../../agent-telemetry/telemetry.mjs';
import {drainOutbox, resolveReference} from '../../agent-telemetry/outbox.mjs';

async function fixture(run) {
  const base = new URL('../../../.reports/agent-telemetry/tests/', import.meta.url);
  const baseDir = fileURLToPath(base);
  mkdirSync(baseDir, {recursive: true});
  const home = mkdtempSync(path.join(baseDir, 'outbox-'));
  const service = await startService({home: path.join(home, 'memory')});
  const client = new ContextClient({url: service.url, token: service.token, timeoutMs: 1000});
  setEnabled(true, path.join(home, 'telemetry'));
  const telemetry = await openTelemetry({home: path.join(home, 'telemetry')});
  try { await run({client, telemetry, service}); }
  finally { telemetry.close(); await service.close(); rmSync(home, {recursive: true, force: true}); }
}

const append = client => client.append({operationId: randomUUID(), sessionId: 's', scopeId: 'task:slider-diagram:990001', itemId: 'req', kind: 'requirement', content: 'secret-canary', provenance: 'test', expectedRevision: 0});

test('commit памяти ставит reference в outbox, ACK только после telemetry commit', async () => {
  await fixture(async ({client, telemetry}) => {
    const receipt = await append(client);
    const pending = await client.pendingTelemetry();
    assert.deepEqual(pending.references, [{storeId: receipt.storeId, eventId: receipt.eventId}]);
    const result = await drainOutbox({client, telemetry});
    assert.equal(result.status, 'DELIVERED');
    assert.equal((await client.health()).pendingOutbox, 0);
    assert.equal(telemetry.health().references, 1);
    const persisted = telemetry.db.prepare('SELECT * FROM slider_context_references').get();
    assert.deepEqual(Object.keys(persisted).sort(), ['event_id', 'store_id']);
    assert.equal(JSON.stringify(persisted).includes('secret-canary'), false);
  });
});

test('потерянный ACK оставляет outbox, retry не дублирует reference', async () => {
  await fixture(async ({client, telemetry}) => {
    await append(client);
    const lostAck = {pendingTelemetry: () => client.pendingTelemetry(), ackTelemetry: async () => { throw Object.assign(new Error(), {code: 'CLIENT_UNAVAILABLE'}); }};
    assert.equal((await drainOutbox({client: lostAck, telemetry})).status, 'UNAVAILABLE');
    assert.equal((await client.health()).pendingOutbox, 1);
    assert.equal(telemetry.health().references, 1);
    assert.equal((await drainOutbox({client, telemetry})).status, 'DELIVERED');
    assert.equal(telemetry.health().references, 1);
  });
});

test('отказ telemetry не откатывает память и не ACKает outbox', async () => {
  await fixture(async ({client}) => {
    const receipt = await append(client);
    const telemetry = {registerReference() { throw new Error('secret-canary'); }};
    assert.equal((await drainOutbox({client, telemetry})).status, 'UNAVAILABLE');
    assert.equal((await client.health()).pendingOutbox, 1);
    assert.equal((await client.read({itemId: 'req', revisionId: receipt.revisionId})).text, 'secret-canary');
    assert.equal((await drainOutbox({client, telemetry: null})).status, 'DISABLED');
  });
});

test('resolver различает UNKNOWN, EXPIRED, AUTH_BLOCKED, UNAVAILABLE', async () => {
  await fixture(async ({client, telemetry, service}) => {
    const receipt = await append(client);
    assert.equal((await resolveReference({client, reference: receipt})).status, 'RESOLVED');
    assert.equal((await resolveReference({client, reference: {storeId: receipt.storeId, eventId: randomUUID()}})).status, 'UNKNOWN');
    assert.equal((await resolveReference({client, reference: {storeId: randomUUID(), eventId: receipt.eventId}})).status, 'UNKNOWN');
    const intruder = new ContextClient({url: service.url, token: 'not-a-token'});
    assert.equal((await resolveReference({client: intruder, reference: receipt})).status, 'AUTH_BLOCKED');
    assert.equal((await resolveReference({client: null, reference: receipt})).status, 'UNAVAILABLE');
    assert.equal((await resolveReference({client: {resolveTelemetryReference: async () => ({status: 'EXPIRED'})}, reference: receipt})).status, 'EXPIRED');
    assert.equal(telemetry.health().references, 0);
  });
});

test('ACK идемпотентен и не создаёт новое событие памяти', async () => {
  await fixture(async ({client}) => {
    const receipt = await append(client);
    const ref = {storeId: receipt.storeId, eventId: receipt.eventId};
    const first = await client.ackTelemetry(ref), second = await client.ackTelemetry(ref);
    assert.equal(second.replayed, true);
    assert.equal(first.deliveredAt, second.deliveredAt);
    assert.equal((await client.health()).events, 1);
  });
});
