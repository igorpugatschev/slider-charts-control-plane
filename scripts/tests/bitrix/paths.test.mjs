import test from 'node:test';import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,symlink} from 'node:fs/promises';import path from 'node:path';import os from 'node:os';
import {reportPath,readBundle,validateBundle} from '../../bitrix/paths.mjs';
test('артефакты: traversal, symlink и чужой JSON не являются manifest',async()=>{
 const root=await mkdtemp(path.join(os.tmpdir(),'bitrix-path-'));await mkdir(path.join(root,'.reports'));
 await assert.rejects(()=>reportPath('../outside/manifest.json',{root}),/SCOPE/);
 const outside=await mkdtemp(path.join(os.tmpdir(),'bitrix-outside-'));await symlink(outside,path.join(root,'.reports','alias'),process.platform==='win32'?'junction':'dir');
 await assert.rejects(()=>reportPath('.reports/alias/manifest.json',{root}),/SYMLINK/);
 await writeFile(path.join(root,'.reports','manifest.json'),JSON.stringify({cookies:['DO_NOT_OUTPUT']}));
 await assert.rejects(()=>readBundle('.reports/manifest.json',{root}),/INVALID_MANIFEST/);
 assert.throws(()=>validateBundle({schemaVersion:1,status:'COLLECTED'}),/INVALID_MANIFEST/);
});

test('несовпадающий realpath корня не превращает файл внутри scope в OUTPUT_SCOPE_BLOCKED',async()=>{
 const real=await mkdtemp(path.join(os.tmpdir(),'bitrix-real-'));await mkdir(path.join(real,'.reports'));
 await writeFile(path.join(real,'.reports','manifest.json'),JSON.stringify({cookies:['DO_NOT_OUTPUT']}));
 const aliasRoot=await mkdtemp(path.join(os.tmpdir(),'bitrix-alias-')),alias=path.join(aliasRoot,'root');
 await symlink(real,alias,process.platform==='win32'?'junction':'dir');
 await assert.rejects(()=>readBundle('.reports/manifest.json',{root:alias}),/INVALID_MANIFEST/);
 const outside=await mkdtemp(path.join(os.tmpdir(),'bitrix-escape-'));
 await writeFile(path.join(outside,'manifest.json'),'{}');
 await assert.rejects(()=>reportPath(path.relative(alias,path.join(outside,'manifest.json')),{root:alias}),/SCOPE/);
 await symlink(outside,path.join(real,'.reports','alias'),process.platform==='win32'?'junction':'dir');
 await assert.rejects(()=>reportPath('.reports/alias/manifest.json',{root:alias}),/SYMLINK/);
});

const card=(id,patch={})=>({taskId:String(id),groupId:16,title:'Задача '+id,description:'',chat:{status:'COMPLETE',messages:[],pages:1,terminal:true},relations:{status:'COMPLETE',items:[]},attachments:{status:'COMPLETE',items:[],contentRead:false},links:[],coverage:{parent:'COMPLETE',children:'COMPLETE',related:'COMPLETE',gantt:'COMPLETE',files:'COMPLETE'},collectedAt:'2026-10-29T10:00:00Z',...patch});
const bundle=patch=>({schemaVersion:1,collectionContract:'bitrix-ajax-graph-v1',rootTaskId:'1',status:'COLLECTED',tasks:[card(1)],edges:[],gaps:[],contentGaps:[],generatedAt:'2026-10-29T10:00:00Z',runId:'e45480af-b71b-4de6-8a98-14de909694c2',requirementsReadiness:'NOT_ASSESSED',...patch});

test('COLLECTED tampered card с PARTIAL chat и незамкнутым edge не получает COMPLETE_METADATA',()=>{
  const value=bundle({tasks:[{taskId:'1',coverage:card(1).coverage,chat:{status:'PARTIAL',terminal:false}}],edges:[{from:'1',to:'99',kind:'related',source:'test'}]});
  assert.throws(()=>validateBundle(value),/MANIFEST/);
});
test('COLLECTED требует полную нормализованную карточку, terminal и inventory',()=>{
  assert.equal(validateBundle(bundle()).status,'COLLECTED');
  for(const patch of [{title:undefined},{description:undefined},{groupId:122},{collectedAt:null},{chat:{status:'PARTIAL',messages:[],pages:1,terminal:false}},{chat:{status:'COMPLETE',messages:[],pages:0,terminal:true}},{relations:{status:'PARTIAL',items:[]}},{attachments:{status:'PARTIAL',items:[],contentRead:false}},{links:{}},{links:[{}]},{transportGaps:['UNPROVEN_RESOURCE']},{coverage:undefined}])assert.throws(()=>validateBundle(bundle({tasks:[card(1,patch)]})),/MANIFEST/);
});
test('COLLECTED проверяет unique IDs, root, closure и provenance из карточек',()=>{
  const edge={from:'1',to:'2',kind:'related',source:'task.related'};
  const first=card(1,{relations:{status:'COMPLETE',items:[{id:'2',kind:'related',source:'task.related'}]}});
  assert.equal(validateBundle(bundle({tasks:[first,card(2)],edges:[edge]})).status,'COLLECTED');
  for(const patch of [{tasks:[card(1),card(1)]},{tasks:[card(2)]},{edges:[edge]},{tasks:[first],edges:[]},{tasks:[first,card(2)],edges:[]},{tasks:[first,card(2)],edges:[{...edge,source:'invented'}]},{tasks:[first,card(2)],edges:[edge,edge]}])assert.throws(()=>validateBundle(bundle(patch)),/MANIFEST/);
});
test('contentGaps обязателен и не теряет непрочитанные файлы/внешние ссылки',()=>{
  assert.throws(()=>validateBundle(bundle({contentGaps:undefined})),/MANIFEST/);
  const file=card(1,{attachments:{status:'COMPLETE',items:[{id:'7'}],contentRead:false}});
  assert.throws(()=>validateBundle(bundle({tasks:[file]})),/MANIFEST/);
  assert.equal(validateBundle(bundle({tasks:[file],contentGaps:[{code:'ATTACHMENT_CONTENT_NOT_READ',taskId:'1'}]})).status,'COLLECTED');
  const wiki=card(1,{links:['https://wiki.example/page']});assert.throws(()=>validateBundle(bundle({tasks:[wiki]})),/MANIFEST/);
  assert.equal(validateBundle(bundle({tasks:[wiki],contentGaps:[{code:'EXTERNAL_REFERENCE_NOT_READ',taskId:'1',source:'links:0',url:'https://wiki.example/page'}]})).status,'COLLECTED');
});
test('PARTIAL сохраняется с неполными sections, missing target и даже недоступным root',()=>{
  const partial=card(1,{chat:{status:'PARTIAL',messages:[],pages:0,terminal:false},relations:{status:'PARTIAL',items:[{id:'2',kind:'subtask',source:'task.children'}]},attachments:{status:'PARTIAL',items:[],contentRead:false},coverage:{parent:'COMPLETE',children:'PARTIAL',related:'PARTIAL',gantt:'PARTIAL',files:'PARTIAL'}});
  const value=bundle({status:'PARTIAL',tasks:[partial],edges:[{from:'1',to:'2',kind:'subtask',source:'task.children'}],gaps:[{code:'READ_TASK_FAILED',taskId:'2'}]});
  assert.equal(validateBundle(value).status,'PARTIAL');assert.equal(validateBundle(bundle({status:'PARTIAL',tasks:[],gaps:[{code:'READ_TASK_FAILED',taskId:'1'}]})).status,'PARTIAL');
  assert.throws(()=>validateBundle({...value,tasks:[partial,partial]}),/MANIFEST/);
});
