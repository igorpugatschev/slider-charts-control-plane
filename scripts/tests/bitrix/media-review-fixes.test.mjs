import test from 'node:test';
import assert from 'node:assert/strict';
import {readChat, readTaskContext} from '../../bitrix/api.mjs';
import {linkedChatIds} from '../../bitrix/rest.mjs';
import {toMaterializationStatus} from '../../bitrix/materialize.mjs';

const task = {id: 7, group: {id: 16}, title: 'Тест', description: '', chatId: 8, fileIds: [], parentId: null, subTaskIds: [], dependsOn: []};
const chatPage = {
  messages: [{id: 1, text: 'IM_DIALOG=chat999', params: {FILE_ID: ['55']}}],
  files: [{id: 55, name: 'a.png', urlDownload: 'https://tracker.example.internal/disk/download?ncc=1&session=SECRET123'}],
  hasPrevPage: false
};
const stubSession = {
  action: async (name) => name === 'tasks.v2.Task.get' ? task : chatPage,
  children: async () => []
};

test('C1: task context не содержит подписанный downloadHref', async () => {
  const result = await readTaskContext(stubSession, '7');
  assert.equal(JSON.stringify(result).includes('downloadHref'), false);
  assert.equal(JSON.stringify(result).includes('SECRET123'), false);
  assert.equal(new URL(result.attachments.items[0].url).search, '');
});

test('C1: raw downloadHref доступен только в явном режиме readChat', async () => {
  const raw = await readChat({action: async () => chatPage}, 8, 100, {includeDownloadHref: true});
  assert.match(raw.files[0].downloadHref, /session=SECRET123/);
});

test('I1: access_denied 401 переводится в AUTH_REQUIRED', () => {
  assert.equal(toMaterializationStatus({status: 'access_denied', httpStatus: 401}), 'AUTH_REQUIRED');
  assert.equal(toMaterializationStatus({status: 'access_denied', httpStatus: 403}), 'ACCESS_DENIED');
});

test('I2: linkedChatIds находит чат из текста сообщения', () => {
  assert.deepEqual(linkedChatIds(task, 'IM_DIALOG=chat999'), [999]);
});

test('I3: readChat связывает файл с messageId из params.FILE_ID', async () => {
  const result = await readChat({action: async () => chatPage}, 8);
  assert.equal(result.files[0].messageId, '1');
});
