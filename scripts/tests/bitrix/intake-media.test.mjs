import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyResponse, parseContentDisposition} from '../../bitrix/intake-media.mjs';

test('parseContentDisposition: filename* UTF-8 приоритетнее filename', () => {
  assert.equal(parseContentDisposition("attachment; filename*=UTF-8''%D0%B2%D0%B8%D0%B4%D0%B5%D0%BE.mp4; filename=fallback.mp4"), 'видео.mp4');
});

test('classifyResponse: 200 + JSON error -> access_denied', () => {
  const result = classifyResponse({status: 200, contentType: 'application/json', body: Buffer.from('{"status":"error","errors":[{"message":"denied"}]}')});
  assert.equal(result.status, 'access_denied');
  assert.equal(result.reason, 'denied');
});

test('classifyResponse: HTML -> blocked_html_response, oversize -> skipped_oversize', () => {
  assert.equal(classifyResponse({status: 200, contentType: 'text/html', body: Buffer.from('<html>')}).status, 'blocked_html_response');
  assert.equal(classifyResponse({status: 200, contentType: 'video/mp4', body: Buffer.alloc(11), maxBytes: 10}).status, 'skipped_oversize');
});
