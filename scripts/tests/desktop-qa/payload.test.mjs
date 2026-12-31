import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { comparePayload } from '../../desktop-qa/compare-payload.mjs';

test('сравнение обнаруживает замену, лишний файл и пустой каталог', () => {
  const root=mkdtempSync(path.join(tmpdir(),'desktop-qa-test-'));
  try {
    const a=path.join(root,'a'),b=path.join(root,'b');mkdirSync(a);mkdirSync(b);
    assert.throws(()=>comparePayload(a,b));
    writeFileSync(path.join(a,'script.js'),'one');writeFileSync(path.join(b,'script.js'),'one');
    assert.equal(comparePayload(a,b).matched,true);
    writeFileSync(path.join(b,'script.js'),'two');
    assert.deepEqual(comparePayload(a,b).differences,['script.js']);
    writeFileSync(path.join(b,'old.js'),'old');
    assert.deepEqual(comparePayload(a,b).differences,['old.js','script.js']);
    writeFileSync(path.join(b,'.env'),'placeholder');assert.throws(()=>comparePayload(a,b));
  } finally {rmSync(root,{recursive:true,force:true});}
});
