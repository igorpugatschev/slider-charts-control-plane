import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash, randomUUID} from 'node:crypto';
import {mkdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {compareManifests, assertComparable, DELTA_CONTRACT} from '../../bitrix/delta.mjs';
import {buildManifestV2, MANIFEST_CONTRACT, PORTAL_URL} from '../../bitrix/source-model.mjs';
import {collectContext} from '../../bitrix/context.mjs';

const HASH=value=>createHash('sha256').update(String(value)).digest('hex');

const source=(sourceId,{kind='BITRIX_MESSAGE',required=true,metadata=null,content=null,status='DISCOVERED',provenance={taskId:'1'}}={})=>({
  sourceId,kind,required,
  provenance,
  metadataSha256:HASH(metadata??`meta:${sourceId}`),
  contentSha256:content===null?null:HASH(content),
  materialization:{status}
});

const manifest=(sources,{portal=PORTAL_URL,rootTaskId='1',schemaVersion=2,contract=MANIFEST_CONTRACT,runId='run-1'}={})=>({
  schemaVersion,contract,rootTaskId,portal,runId,
  status:'COLLECTED',inventoryStatus:'COLLECTED',requirementsReadiness:'NOT_ASSESSED',
  generatedAt:'2026-11-06T00:00:00.000Z',collectionContract:'bitrix-ajax-graph-v1',
  sources,tasks:[],edges:[],gaps:[],contentGaps:[],limits:{}
});

const byId=(result,sourceId)=>result.sources.find(item=>item.sourceId===sourceId);

test('категории источников: added, removed, changed, metadata-only, materialization, unchanged',()=>{
  const previous=manifest([
    source('a',{content:'aaa'}),
    source('b',{content:'bbb'}),
    source('c',{content:'ccc'}),
    source('d',{content:'ddd'}),
    source('e',{content:'eee'})
  ]);
  const current=manifest([
    source('a',{content:'aaa'}),                       // UNCHANGED
    source('b',{content:'bbb2'}),                      // CHANGED
    source('c',{content:'ccc',metadata:'meta:c2'}),    // METADATA_ONLY
    source('d',{content:'ddd',status:'MATERIALIZED'}), // MATERIALIZATION_CHANGED
    source('f',{content:'fff'})                        // ADDED (e исчез → REMOVED)
  ]);
  const result=compareManifests(current,previous);
  assert.equal(result.contract,DELTA_CONTRACT);
  assert.equal(byId(result,'a').category,'UNCHANGED');
  assert.equal(byId(result,'b').category,'CHANGED');
  assert.equal(byId(result,'c').category,'METADATA_ONLY');
  assert.equal(byId(result,'d').category,'MATERIALIZATION_CHANGED');
  assert.equal(byId(result,'e').category,'REMOVED');
  assert.equal(byId(result,'f').category,'ADDED');
  assert.deepEqual(result.counts,{
    ADDED:1,CHANGED:1,REMOVED:1,UNCHANGED:1,METADATA_ONLY:1,MATERIALIZATION_CHANGED:1
  });
  assert.equal(result.hasChanges,true);
});

test('изменение contentSha256 приоритетнее metadata и materialization',()=>{
  const previous=manifest([source('a',{content:'aaa',status:'DISCOVERED'})]);
  const current=manifest([source('a',{content:'zzz',metadata:'meta:other',status:'MATERIALIZED'})]);
  assert.equal(byId(compareManifests(current,previous),'a').category,'CHANGED');
});

test('порядок источников не влияет на результат delta',()=>{
  const left=[source('a',{content:'aaa'}),source('b',{content:'bbb'}),source('c',{content:'ccc'})];
  const right=[source('c',{content:'ccc'}),source('a',{content:'aaa'}),source('b',{content:'bbb'})];
  const previous=manifest(left);
  const forward=compareManifests(manifest(right),previous);
  const backward=compareManifests(manifest([...right].reverse()),manifest([...left].reverse()));
  assert.deepEqual(forward,backward);
  assert.deepEqual(forward.sources.map(item=>item.sourceId),['a','b','c']);
});

test('изменение одного сообщения не инвалидирует несвязанные источники',()=>{
  const previous=manifest([
    source('bitrix:group16:task:1',{kind:'BITRIX_TASK',content:'task'}),
    source('bitrix:group16:task:1:message:10',{content:'m10'}),
    source('bitrix:group16:task:1:message:11',{content:'m11'}),
    source('bitrix:group16:task:1:message:12',{content:'m12'})
  ]);
  const current=manifest([
    source('bitrix:group16:task:1',{kind:'BITRIX_TASK',content:'task'}),
    source('bitrix:group16:task:1:message:10',{content:'m10'}),
    source('bitrix:group16:task:1:message:11',{content:'m11-edited'}),
    source('bitrix:group16:task:1:message:12',{content:'m12'})
  ]);
  const result=compareManifests(current,previous);
  assert.deepEqual(result.changedSourceIds,['bitrix:group16:task:1:message:11']);
  assert.equal(byId(result,'bitrix:group16:task:1:message:10').category,'UNCHANGED');
  assert.equal(byId(result,'bitrix:group16:task:1:message:12').category,'UNCHANGED');
  assert.equal(result.requiresContextReview,true);
});

test('удаление required source требует context review, необязательного — нет',()=>{
  const requiredRemoved=compareManifests(
    manifest([source('a',{content:'aaa'})]),
    manifest([source('a',{content:'aaa'}),source('b',{content:'bbb'})])
  );
  assert.deepEqual(requiredRemoved.removedSourceIds,['b']);
  assert.equal(requiredRemoved.requiresContextReview,true);

  const optionalRemoved=compareManifests(
    manifest([source('a',{content:'aaa'})]),
    manifest([source('a',{content:'aaa'}),source('w',{kind:'WIKI_PAGE',required:false,content:'wiki'})])
  );
  assert.deepEqual(optionalRemoved.removedSourceIds,['w']);
  assert.equal(optionalRemoved.requiresContextReview,false);
});

test('metadata-only и materialization-изменения не требуют review сами по себе',()=>{
  const previous=manifest([source('a',{content:'aaa'})]);
  const current=manifest([source('a',{content:'aaa',metadata:'meta:other',status:'MATERIALIZED'})]);
  const result=compareManifests(current,previous);
  assert.equal(byId(result,'a').category,'METADATA_ONLY');
  assert.equal(result.requiresContextReview,false);
  assert.equal(result.hasChanges,true);
  assert.deepEqual(result.staleAssessmentRefs,[]);
});

test('идентичный снимок не даёт изменений',()=>{
  const snapshot=manifest([source('a',{content:'aaa'}),source('b',{content:'bbb'})]);
  const result=compareManifests(snapshot,snapshot);
  assert.equal(result.hasChanges,false);
  assert.equal(result.requiresContextReview,false);
  assert.equal(result.counts.UNCHANGED,2);
});

test('previousSha256 возвращается как передан и не подменяется',()=>{
  const snapshot=manifest([source('a',{content:'aaa'})]);
  const result=compareManifests(snapshot,snapshot,{previousSha256:'f'.repeat(64)});
  assert.equal(result.previousSha256,'f'.repeat(64));
  assert.equal(compareManifests(snapshot,snapshot).previousSha256,null);
});

test('guard: чужой портал и другой root task отклоняются',()=>{
  const snapshot=manifest([source('a',{content:'aaa'})]);
  assert.throws(()=>compareManifests(snapshot,manifest([source('a')],{portal:'https://tracker.example.internal'})),/DELTA_PORTAL_MISMATCH/);
  assert.throws(()=>compareManifests(snapshot,manifest([source('a')],{rootTaskId:'2'})),/DELTA_ROOT_TASK_MISMATCH/);
});

test('guard: неизвестный портал и неподдерживаемая схема отклоняются',()=>{
  const snapshot=manifest([source('a',{content:'aaa'})]);
  assert.throws(()=>assertComparable(snapshot,manifest([source('a')],{portal:''})),/DELTA_PORTAL_UNKNOWN/);
  assert.throws(()=>assertComparable(snapshot,manifest([source('a')],{schemaVersion:1})),/DELTA_SCHEMA_UNSUPPORTED/);
  assert.throws(()=>assertComparable(snapshot,manifest([source('a')],{contract:'other-contract'})),/DELTA_SCHEMA_UNSUPPORTED/);
});

test('guard: дубликат sourceId внутри манифеста не сравнивается',()=>{
  const previous=manifest([source('a',{content:'aaa'})]);
  const duplicated=manifest([source('a',{content:'aaa'}),source('a',{content:'zzz'})]);
  assert.throws(()=>compareManifests(duplicated,previous),/DELTA_MANIFEST_INVALID/);
});

test('guard: невалидный источник не даёт частичного результата',()=>{
  const previous=manifest([source('a',{content:'aaa'})]);
  const broken=manifest([{sourceId:'a',kind:'UNKNOWN_KIND',required:true,provenance:{},metadataSha256:'x',contentSha256:null,materialization:{status:'DISCOVERED'}}]);
  assert.throws(()=>compareManifests(broken,previous),/DELTA_MANIFEST_INVALID/);
});

test('CLI delta: сравнивает два манифеста и проверяет SHA предыдущего снимка',async()=>{
  const root=fileURLToPath(new URL('../../..',import.meta.url));
  const taskId='999001';
  const taskDir=path.join(root,'.reports','bitrix-context',taskId);
  const previousDir=path.join(taskDir,'previous-run');
  const currentDir=path.join(taskDir,'current-run');
  const cardFor=text=>({taskId,groupId:16,title:'Задача '+taskId,description:text,chat:{status:'COMPLETE',messages:[],pages:1,terminal:true},relations:{status:'COMPLETE',items:[]},attachments:{status:'COMPLETE',items:[],contentRead:false},links:[],coverage:{parent:'COMPLETE',children:'COMPLETE',related:'COMPLETE',gantt:'COMPLETE',files:'COMPLETE'},collectedAt:'2026-11-06T09:00:00Z'});
  const build=async text=>{
    const bundle=await collectContext({task:taskId,readTask:async()=>cardFor(text)});
    return buildManifestV2(bundle,{runId:randomUUID(),generatedAt:'2026-11-06T09:00:00Z'});
  };
  try{
    mkdirSync(previousDir,{recursive:true});
    mkdirSync(currentDir,{recursive:true});
    const previous=await build('Требование А');
    const current=await build('Требование Б');
    assert.notEqual(current.sources.find(item=>item.sourceId===`bitrix:group16:task:${taskId}:description`).contentSha256,previous.sources.find(item=>item.sourceId===`bitrix:group16:task:${taskId}:description`).contentSha256);
    const previousPath=path.join(previousDir,'manifest.json');
    const currentPath=path.join(currentDir,'manifest.json');
    writeFileSync(previousPath,JSON.stringify(previous));
    writeFileSync(currentPath,JSON.stringify(current));
    const previousSha256=createHash('sha256').update(readFileSync(previousPath)).digest('hex');

    const ok=spawnSync(process.execPath,['scripts/bitrix-context.mjs','delta',currentPath,'--previous',previousPath,'--previous-sha256',previousSha256],{cwd:root,encoding:'utf8'});
    assert.equal(ok.status,0,ok.stdout+ok.stderr);
    const result=JSON.parse(ok.stdout);
    assert.equal(result.contract,DELTA_CONTRACT);
    assert.deepEqual(result.changedSourceIds,[`bitrix:group16:task:${taskId}:description`]);
    assert.equal(result.previousSha256,previousSha256);
    assert.equal(result.currentManifestSha256,createHash('sha256').update(readFileSync(currentPath)).digest('hex'));

    const mismatch=spawnSync(process.execPath,['scripts/bitrix-context.mjs','delta',currentPath,'--previous',previousPath,'--previous-sha256','f'.repeat(64)],{cwd:root,encoding:'utf8'});
    assert.equal(mismatch.status,1);
    assert.match(mismatch.stdout,/DELTA_PREVIOUS_HASH_MISMATCH/);

    const missingFlag=spawnSync(process.execPath,['scripts/bitrix-context.mjs','delta',currentPath],{cwd:root,encoding:'utf8'});
    assert.equal(missingFlag.status,1);
    assert.match(missingFlag.stdout,/INVALID_ARGS/);
  }finally{
    rmSync(taskDir,{recursive:true,force:true});
  }
});
