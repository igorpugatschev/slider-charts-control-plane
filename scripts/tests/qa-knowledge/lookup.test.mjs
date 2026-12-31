import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {lookup} from '../../qa-knowledge/lookup.mjs';
import {withRuntime} from '../../slider-context/runtime.mjs';

test('новый процесс памяти находит этап прежней сессии без содержимого задачи',async t=>{
  const base=await mkdtemp(join(tmpdir(),'qa-stage-'));
  t.after(()=>rm(base,{recursive:true,force:true}));
  const options={home:join(base,'memory')};
  const common={sessionId:'old',scopeId:'task:slider-diagram:920001'};
  const saved=await withRuntime(options,async({client})=>{
    const first=await client.append({...common,operationId:'a',itemId:'sources',kind:'collection',provenance:'test',content:'личные данные',expectedRevision:0});
    const snapshot=await client.snapshot({...common,operationId:'b',expectedRevision:first.scopeRevision});
    return client.startStage({...common,operationId:'c',snapshotId:snapshot.snapshotId,phase:'context-review'});
  });
  await withRuntime(options,async({client})=>{
    const result=await lookup({taskId:'920001',phase:'context-review'},{base,client});
    assert.equal(result.items.length,1);
    assert.equal(result.items[0].id,saved.runId);
    assert.equal(result.items[0].status,'RUNNING');
    assert.ok(!JSON.stringify(result).includes('личные данные'));
  });
});

test('без удалённой вики и БД видны локальные ссылки, конфликт и неизвестный ID',async t=>{
  const base=await mkdtemp(join(tmpdir(),'qa-lookup-'));
  t.after(()=>rm(base,{recursive:true,force:true}));
  const docs=join(base,'slider-charts-qa-docs');
  const git=(...args)=>execFileSync('git',args,{cwd:docs,stdio:'pipe'});
  await mkdir(join(docs,'docs/features'),{recursive:true});
  git('init','-b','main');
  const item={id:'LINK-A',status:'accepted',case_ids:['SD-1'],statement:'Скрытая формулировка',source:'решение',applies_to:'Excel'};
  const publish=async rows=>{
    await writeFile(join(docs,'docs/features/links.md'),'```json\n'+JSON.stringify(rows)+'\n```\n');
    git('add','docs');
    git('-c','user.name=QA','-c','user.email=qa@example.invalid','commit','-m','снимок');
  };
  await publish([item,{...item,id:'LINK-B',status:'superseded'}]);
  const query={featureId:'links',taskId:'19112'};
  const result=await lookup(query,{base,client:null});
  assert.equal(result.freshness.docs.status,'UNVERIFIED');
  assert.equal(result.freshness.context.status,'UNAVAILABLE');
  assert.deepEqual(result.items.map(x=>x.status),['accepted','superseded']);
  assert.ok(!JSON.stringify(result).includes(item.statement));
  assert.ok((await lookup({caseId:'SD-2'},{base,client:null})).gaps.includes('NOT_FOUND'));
  git('remote','add','origin',join(base,'origin.git'));
  git('clone','--bare','.',join(base,'origin.git'));
  await publish([item,{...item,statement:'противоречие'}]);
  const conflict=await lookup(query,{base,client:null});
  assert.equal(conflict.freshness.docs.status,'STALE');
  assert.ok(conflict.gaps.includes('CONFLICT:LINK-A'));
  assert.ok(!conflict.items.some(x=>x.status==='accepted'));
  await assert.rejects(lookup({featureId:'../private'},{base,client:null}),/INVALID_QUERY/);
});
