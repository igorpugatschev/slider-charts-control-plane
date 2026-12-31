import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync, statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {openStore, ContextStoreError} from '../../slider-context/store.mjs';

const repoRoot=fileURLToPath(new URL('../../..',import.meta.url));
const storeModule=path.join(repoRoot,'scripts','slider-context','store.mjs');

const withHome=async run=>{
  const home=mkdtempSync(path.join(tmpdir(),'slider-context-'));
  const store=await openStore({home});
  try{return await run({home,store});}
  finally{
    try{store.close();}catch{/* уже закрыт */}
    rmSync(home,{recursive:true,force:true});
  }
};

const append=(store,overrides={})=>store.append({
  operationId:`op-${Math.random().toString(16).slice(2)}`,
  sessionId:'session-1',
  scopeId:'task:slider-diagram:1',
  itemId:'item-a',
  kind:'NOTE',
  content:'текст',
  metadata:{},
  provenance:'test',
  expectedRevision:0,
  ...overrides
});

test('home создаётся с правами 700, база 600, store identity сохраняется между открытиями',async()=>{
  const home=mkdtempSync(path.join(tmpdir(),'slider-context-'));
  try{
    const first=await openStore({home});
    const storeId=first.health().storeId;
    assert.match(storeId,/^[0-9a-f-]{36}$/);
    first.close();
    if (process.platform !== 'win32') {
      assert.equal(statSync(home).mode&0o777,0o700);
      assert.equal(statSync(path.join(home,'context.sqlite3')).mode&0o777,0o600);
    }
    const second=await openStore({home});
    assert.equal(second.health().storeId,storeId);
    assert.equal(second.health().journalMode,'wal');
    second.close();
  }finally{
    rmSync(home,{recursive:true,force:true});
  }
});

test('append создаёт ревизии, read отдаёт последнюю и конкретную',async()=>{
  await withHome(async({store})=>{
    const first=append(store,{content:'первая'});
    assert.equal(first.ordinal,1);
    assert.equal(first.scopeRevision,1);
    assert.equal(first.replayed,false);
    const second=append(store,{content:'вторая',expectedRevision:first.scopeRevision});
    assert.equal(second.ordinal,2);
    assert.equal(second.revisionId>first.revisionId,true);

    const latest=store.read({itemId:'item-a'});
    assert.equal(latest.text,'вторая');
    assert.equal(latest.revisionId,second.revisionId);
    const pinned=store.read({itemId:'item-a',revisionId:first.revisionId});
    assert.equal(pinned.text,'первая');
    assert.throws(()=>store.read({itemId:'missing'}),/ITEM_NOT_FOUND/);
  });
});

test('точный повтор операции возвращает прежний receipt и не добавляет ревизию',async()=>{
  await withHome(async({store})=>{
    const operationId='operation-fixed';
    const first=append(store,{operationId});
    const replay=append(store,{operationId});
    assert.equal(replay.replayed,true);
    assert.equal(replay.revisionId,first.revisionId);
    assert.equal(store.listContext({scopeId:'task:slider-diagram:1'}).items.length,1);
    assert.equal(store.listContext({scopeId:'task:slider-diagram:1'}).revision,1);
  });
});

test('тот же operationId с другим payload даёт IDEMPOTENCY_CONFLICT',async()=>{
  await withHome(async({store})=>{
    const operationId='operation-fixed';
    append(store,{operationId,content:'первая'});
    assert.throws(()=>append(store,{operationId,content:'другая'}),error=>error instanceof ContextStoreError&&error.code==='IDEMPOTENCY_CONFLICT');
    assert.equal(store.listContext({scopeId:'task:slider-diagram:1'}).revision,1);
  });
});

test('устаревшая expectedRevision даёт REVISION_CONFLICT и не добавляет ревизию',async()=>{
  await withHome(async({store})=>{
    const first=append(store,{content:'первая'});
    assert.throws(()=>append(store,{content:'вторая',expectedRevision:first.scopeRevision+5}),error=>error.code==='REVISION_CONFLICT');
    const context=store.listContext({scopeId:'task:slider-diagram:1'});
    assert.equal(context.revision,1);
    assert.equal(context.items.length,1);
    assert.equal(store.read({itemId:'item-a'}).text,'первая');
  });
});

test('смена kind у существующего item отклоняется',async()=>{
  await withHome(async({store})=>{
    const first=append(store,{kind:'NOTE'});
    assert.throws(()=>append(store,{kind:'REQUIREMENT',expectedRevision:first.scopeRevision}),error=>error.code==='ITEM_KIND_CONFLICT');
  });
});

test('snapshot и diffSnapshots показывают добавленные, изменённые и удалённые элементы',async()=>{
  await withHome(async({store})=>{
    const scopeId='task:slider-diagram:1';
    const base=append(store,{itemId:'kept',content:'без изменений',expectedRevision:0});
    append(store,{itemId:'changed',content:'до',expectedRevision:base.scopeRevision});
    append(store,{itemId:'removed',content:'будет удалён',expectedRevision:base.scopeRevision+1});
    const before=store.snapshot({operationId:'snap-1',sessionId:'session-1',scopeId,expectedRevision:base.scopeRevision+2});
    assert.equal(before.itemCount,3);

    append(store,{itemId:'changed',content:'после',expectedRevision:before.scopeRevision});
    append(store,{itemId:'added',content:'новый',expectedRevision:before.scopeRevision+1});
    store.unlink({operationId:'unlink-1',sessionId:'session-1',scopeId,itemId:'removed',expectedRevision:before.scopeRevision+2});
    const after=store.snapshot({operationId:'snap-2',sessionId:'session-1',scopeId,expectedRevision:before.scopeRevision+3});

    const diff=store.diffSnapshots({fromSnapshotId:before.snapshotId,toSnapshotId:after.snapshotId});
    assert.deepEqual(diff.addedItemIds,['added']);
    assert.deepEqual(diff.changedItemIds,['changed']);
    assert.deepEqual(diff.unchangedItemIds,['kept']);
    assert.deepEqual(diff.removedItemIds,['removed']);
    assert.equal(diff.hasChanges,true);
    assert.equal(diff.fromScopeRevision,before.scopeRevision);
    assert.equal(diff.toScopeRevision,after.scopeRevision);
  });
});

test('diffSnapshots разных scope отклоняется',async()=>{
  await withHome(async({store})=>{
    const first=append(store,{scopeId:'task:slider-diagram:1'});
    const other=append(store,{scopeId:'task:slider-diagram:2',expectedRevision:0});
    const left=store.snapshot({operationId:'snap-a',sessionId:'session-1',scopeId:'task:slider-diagram:1',expectedRevision:first.scopeRevision});
    const right=store.snapshot({operationId:'snap-b',sessionId:'session-1',scopeId:'task:slider-diagram:2',expectedRevision:other.scopeRevision});
    assert.throws(()=>store.diffSnapshots({fromSnapshotId:left.snapshotId,toSnapshotId:right.snapshotId}),error=>error.code==='SCOPE_MISMATCH');
  });
});

test('health отражает счётчики и очередь outbox',async()=>{
  await withHome(async({store})=>{
    const first=append(store,{itemId:'a',content:'a'});
    append(store,{itemId:'b',content:'b',expectedRevision:first.scopeRevision});
    const health=store.health();
    assert.equal(health.items,2);
    assert.equal(health.revisions,2);
    assert.equal(health.scopes,1);
    assert.equal(health.events,2);
    assert.equal(health.pendingOutbox,2);
    assert.equal(health.schemaVersion,1);
  });
});

const writerSource=`
import {openStore} from ${JSON.stringify(pathToFileURL(storeModule).href)};
const [home,scopeId,itemId]=process.argv.slice(1);
const store=await openStore({home});
try{
  for(let attempt=0;attempt<400;attempt+=1){
    const {revision}=store.listContext({scopeId});
    try{
      store.append({operationId:\`op-\${itemId}-\${attempt}\`,sessionId:'writer-'+itemId,scopeId,itemId,kind:'NOTE',content:'запись '+itemId,metadata:{},provenance:'parallel-test',expectedRevision:revision});
      process.exit(0);
    }catch(error){
      if(error.code!=='REVISION_CONFLICT'&&!/SQLITE_BUSY|database is locked|busy/i.test(error.message||''))throw error;
      await new Promise(resolve=>setTimeout(resolve,5));
    }
  }
  process.exit(3);
}finally{
  store.close();
}
`;

test('восемь параллельных писателей не теряют записи и не перезаписывают друг друга',async()=>{
  const home=mkdtempSync(path.join(tmpdir(),'slider-context-'));
  const scopeId='task:slider-diagram:parallel';
  try{
    const setup=await openStore({home});
    setup.close();
    const writers=Array.from({length:8},(_,index)=>new Promise((resolve,reject)=>{
      const itemId=`item-${index}`;
      const child=spawn(process.execPath,['--input-type=module','-e',writerSource,home,scopeId,itemId],{stdio:['ignore','pipe','pipe']});
      let stderr='';
      child.stderr.on('data',chunk=>{stderr+=chunk;});
      child.on('error',reject);
      child.on('exit',code=>code===0?resolve(itemId):reject(new Error(`writer ${itemId} exited ${code}: ${stderr}`)));
    }));
    const written=await Promise.all(writers);
    const store=await openStore({home});
    try{
      const context=store.listContext({scopeId});
      assert.deepEqual(written.sort(),context.items.map(item=>item.itemId).sort());
      assert.equal(context.items.length,8);
      assert.equal(context.revision,8);
      for(const item of context.items)assert.equal(store.read({itemId:item.itemId}).text,`запись ${item.itemId}`);
    }finally{
      store.close();
    }
  }finally{
    rmSync(home,{recursive:true,force:true});
  }
});
