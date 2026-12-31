import test from 'node:test';
import assert from 'node:assert/strict';

test('первые пять позиций отделены от полноты всей подборки и отказов',async()=>{
  const {metrics}=await import('../../graphrag/evaluate.mjs').catch(()=>({}));
  assert.ok(metrics);
  const m=metrics([
    {expected:['a','b','c','d','e','f'],hits:['x','a','b','c','d','e','f'],status:'OK'},
    {expected:['NO_MATCH'],hits:[],status:'AMBIGUOUS'},
    {expected:['AMBIGUOUS'],hits:['a','b'],status:'AMBIGUOUS'}
  ]);
  assert.equal(m.recall5,4/6);
  assert.equal(m.mrr5,0.5);
  assert.equal(m.full,1);
  assert.equal(m.refusal,0.5);
});
