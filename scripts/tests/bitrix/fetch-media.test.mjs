import test from 'node:test';
import assert from 'node:assert/strict';
import {parseArgs} from '../../bitrix-context.mjs';
import {toMaterializationStatus} from '../../bitrix/materialize.mjs';

test('parseArgs: fetch-media принимает только profile/max-bytes', () => {
  assert.equal(parseArgs(['fetch-media', '29190', '--profile', '.reports/x']).action, 'fetch-media');
  assert.throws(() => parseArgs(['fetch-media', '29190', '--max-depth', '2']), /INVALID_ARGS/);
});

test('статусы bitrix-media переводятся в MATERIALIZATION_STATUSES', () => {
  assert.equal(toMaterializationStatus('downloaded'), 'MATERIALIZED');
  assert.equal(toMaterializationStatus('skipped_oversize'), 'TOO_LARGE');
  assert.equal(toMaterializationStatus('blocked_html_response'), 'UNSUPPORTED');
  assert.equal(toMaterializationStatus({status: 'failed_http', httpStatus: 401}), 'AUTH_REQUIRED');
});
