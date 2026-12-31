import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {parseArgs, main} from '../../bitrix-context.mjs';
import {openStore} from '../../slider-context/store.mjs';

const scope = 'task:slider-diagram:889901';

function card(text, overrides = {}) {
  return {
    taskId: '889901',
    groupId: 16,
    title: 'Задача 889901',
    description: text,
    chat: {status: 'COMPLETE', messages: [], pages: 1, terminal: true},
    relations: {status: 'COMPLETE', items: []},
    attachments: {status: 'COMPLETE', items: [], contentRead: false},
    links: [],
    coverage: {parent: 'COMPLETE', children: 'COMPLETE', related: 'COMPLETE', gantt: 'COMPLETE', files: 'COMPLETE'},
    collectedAt: '2026-11-06T10:00:00Z',
    ...overrides
  };
}

function dependencies(text, overrides) {
  return {
    open: async () => ({session: {id: 'fake'}, close: async () => {}}),
    read: async () => card(text, overrides)
  };
}

async function withHome(run) {
  const home = mkdtempSync(path.join(tmpdir(), 'slider-capture-'));
  try {
    await run(home);
  } finally {
    rmSync(home, {recursive: true, force: true});
  }
}

const captureArgs = home => ['fetch', '889901', '--context-home', home, '--scope', scope, '--session-id', 'sess-test'];

test('захват включается только полным набором из трёх параметров', () => {
  assert.throws(() => parseArgs(['fetch', '1', '--scope', scope]), /INVALID_CAPTURE_ARGS/);
  assert.throws(() => parseArgs(['fetch', '1', '--context-home', '/tmp/x', '--scope', scope]), /INVALID_CAPTURE_ARGS/);
  assert.throws(() => parseArgs(['get', '/tmp/manifest.json', '--context-home', '/tmp/x', '--scope', scope, '--session-id', 's']), /INVALID_ARGS/);
  assert.throws(() => parseArgs(['fetch', '1', '--context-home', '/tmp/x', '--scope', 'other:scope', '--session-id', 's']), /INVALID_CAPTURE_ARGS/);
  const parsed = parseArgs(['fetch', '1', '--context-home', '/tmp/x', '--scope', scope, '--session-id', 's']);
  assert.equal(parsed.action, 'fetch');
});

test('успешный fetch оставляет receipt и ревизию памяти без копии текста карточки', async () => {
  await withHome(async home => {
    const {exitCode, result} = await main(captureArgs(home), dependencies('Требование из карточки'));
    assert.equal(exitCode, 0);
    const receipt = result.contextReceipt;
    assert.equal(receipt.status, 'CAPTURED');
    assert.equal(receipt.scopeId, scope);
    assert.ok(receipt.storeId && receipt.collectionRevisionId && receipt.snapshotId && receipt.eventId);

    const store = await openStore({home});
    try {
      const listed = await store.listContext({scopeId: scope});
      assert.equal(listed.items.length, 1);
      assert.equal(listed.items[0].kind, 'collection');
      const item = await store.read({itemId: `collection:${result.runId}`});
      assert.equal(item.text.includes('Требование из карточки'), false);
      assert.ok(item.text.includes('bitrix:group16:task:889901'));
      const source = await store.getSource({sourceId: 'bitrix:group16:task:889901'});
      assert.equal(source.freshness, 'FRESH');
      assert.equal(source.gap, null);
    } finally {
      store.close();
    }
    const manifest = path.join('.reports', 'bitrix-context', '889901', result.runId, 'manifest.json');
    rmSync(path.dirname(path.dirname(manifest)), {recursive: true, force: true});
  });
});

test('неполная коллекция закрывает попытку типизированным gap и не создаёт snapshot', async () => {
  await withHome(async home => {
    const incomplete = dependencies('Требование', {
      chat: {status: 'PARTIAL', messages: [], pages: 1, terminal: false}
    });
    const {exitCode, result} = await main(captureArgs(home), incomplete);
    assert.equal(exitCode, 2);
    assert.equal(result.contextReceipt.status, 'INCOMPLETE');
    assert.ok(result.contextReceipt.gap);
    assert.equal(result.contextReceipt.snapshotId, undefined);

    const store = await openStore({home});
    try {
      const source = await store.getSource({sourceId: 'bitrix:group16:task:889901'});
      assert.equal(source.freshness, 'UNKNOWN');
      assert.ok(source.gap);
      const listed = await store.listContext({scopeId: scope});
      assert.equal(listed.items.length, 0);
      assert.equal(listed.revision, 0);
    } finally {
      store.close();
    }
    rmSync(path.join('.reports', 'bitrix-context', '889901'), {recursive: true, force: true});
  });
});

test('повторный fetch добавляет новую ревизию коллекции, сохраняя прежнюю', async () => {
  await withHome(async home => {
    const first = await main(captureArgs(home), dependencies('Требование А'));
    const second = await main(captureArgs(home), dependencies('Требование Б'));
    assert.notEqual(first.result.contextReceipt.collectionRevisionId, second.result.contextReceipt.collectionRevisionId);

    const store = await openStore({home});
    try {
      const listed = await store.listContext({scopeId: scope});
      assert.equal(listed.items.length, 2);
      const source = await store.getSource({sourceId: 'bitrix:group16:task:889901'});
      assert.equal(source.freshness, 'FRESH');
    } finally {
      store.close();
    }
    rmSync(path.join('.reports', 'bitrix-context', '889901'), {recursive: true, force: true});
  });
});
