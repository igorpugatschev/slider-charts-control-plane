import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {ROOT} from '../../graphify/paths.mjs';

test('неподтверждённый контракт не даёт доверенного ребра',()=>{
  const r=spawnSync(process.execPath,['scripts/graphrag.mjs','contracts','webview'],{
    cwd:ROOT,encoding:'utf8',env:{...process.env,GRAPHIFY_PYTHON:'missing-python'}
  });
  assert.equal(r.status,1);
  const result=JSON.parse(r.stdout);
  assert.deepEqual(result.edges,[]);
  assert.equal(result.rejected[0].id,'webview');
});
