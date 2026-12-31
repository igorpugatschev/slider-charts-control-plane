import test from 'node:test';import assert from 'node:assert/strict';
import {collectContext} from '../../bitrix/context.mjs';
import {validateBundle} from '../../bitrix/paths.mjs';
import {buildManifestV2,buildSources,inspectSources,canonicalUrl,normalizeText,MANIFEST_CONTRACT} from '../../bitrix/source-model.mjs';

const coverage={parent:'COMPLETE',children:'COMPLETE',related:'COMPLETE',gantt:'COMPLETE',files:'COMPLETE'};
const card=(id,patch={})=>({taskId:String(id),groupId:16,title:'Задача '+id,description:'',chat:{status:'COMPLETE',messages:[],pages:1,terminal:true},relations:{status:'COMPLETE',items:[]},attachments:{status:'COMPLETE',items:[],contentRead:false},links:[],coverage,collectedAt:'2026-11-06T09:00:00Z',...patch});
const manifest=async(cards,patch={})=>{
 const bundle=await collectContext({task:'1',readTask:async id=>cards.find(value=>value.taskId===String(id))??card(id)});
 return buildManifestV2({...bundle,...patch},{runId:'e45480af-b71b-4de6-8a98-14de909694c2',generatedAt:'2026-11-06T09:00:00Z'});
};
const byId=(sources,id)=>sources.find(source=>source.sourceId===id);

test('одинаковый инвентарь даёт одинаковые source hashes независимо от collectedAt',async()=>{
 const first=await manifest([card(1,{description:'Требование',collectedAt:'2026-11-06T09:00:00Z'})]);
 const second=await manifest([card(1,{description:'Требование',collectedAt:'2026-11-07T23:59:59Z'})]);
 assert.deepEqual(first.sources,second.sources);
 assert.equal(first.schemaVersion,2);assert.equal(first.contract,MANIFEST_CONTRACT);assert.equal(first.inventoryStatus,'COLLECTED');
 assert.equal(first.requirementsReadiness,'NOT_ASSESSED');
});

test('описание и карточка различаются по source ID, текст не зависит от переводов строк',async()=>{
 const first=await manifest([card(1,{description:'Строка 1\r\nСтрока 2  \r\n'})]);
 const second=await manifest([card(1,{description:'Строка 1\nСтрока 2\n'})]);
 const description=byId(first.sources,'bitrix:group16:task:1:description');
 assert.ok(byId(first.sources,'bitrix:group16:task:1'));
 assert.equal(description.kind,'BITRIX_TASK_DESCRIPTION');assert.equal(description.required,true);
 assert.equal(description.contentSha256,byId(second.sources,'bitrix:group16:task:1:description').contentSha256);
 assert.equal(normalizeText('a\r\n b  '),'a\n b');
});

test('сообщение и его вложение имеют разные source ID и разную привязку',async()=>{
 const value=await manifest([card(1,{chat:{status:'COMPLETE',messages:[{id:'8',text:'см. файл',attachments:[{id:'9',name:'Схема.pptx'}]}],pages:1,terminal:true},attachments:{status:'COMPLETE',items:[{id:'9',name:'Схема.pptx',source:'CHAT_ATTACHMENT'}],contentRead:false}})]);
 const message=byId(value.sources,'bitrix:group16:task:1:message:8');
 const attachment=byId(value.sources,'bitrix:group16:task:1:message:8:attachment:9');
 assert.equal(message.kind,'BITRIX_MESSAGE');assert.deepEqual(message.provenance,{taskId:'1',messageId:'8'});
 assert.equal(attachment.kind,'BITRIX_MESSAGE_ATTACHMENT');assert.deepEqual(attachment.provenance,{taskId:'1',messageId:'8',fileId:'9'});
 assert.notEqual(message.sourceId,attachment.sourceId);
});

test('без прочитанных байтов contentSha256 отсутствует, а не подменяется метаданными',async()=>{
 const value=await manifest([card(1,{attachments:{status:'COMPLETE',items:[{id:'7',name:'Модель.pptx'}],contentRead:false}})],{});
 const source=byId(value.sources,'bitrix:group16:task:1:attachment:7');
 assert.equal(source.kind,'BITRIX_ATTACHMENT');assert.equal(source.contentSha256,null);
 assert.match(source.metadataSha256,/^[a-f\d]{64}$/);
 assert.equal(source.materialization.status,'NOT_REQUESTED');
});

test('внешние ссылки стабильны, а session-параметры не попадают в ID и provenance',async()=>{
 const signed='https://wiki.example/page?b=2&a=1&sessid=SECRET&_esd=TOKEN#frag';
 const first=await manifest([card(1,{description:'[url='+signed+']Wiki[/url]'})]);
 const second=await manifest([card(1,{description:'https://wiki.example/page?a=1&b=2'})]);
 const external=first.sources.find(source=>source.kind==='WIKI_PAGE');
 assert.ok(external);assert.equal(external.sourceId,second.sources.find(source=>source.kind==='WIKI_PAGE').sourceId);
 assert.equal(external.contentSha256,null);assert.equal(external.required,false);
 assert.ok(!JSON.stringify(first.sources).includes('SECRET'));
 assert.equal(canonicalUrl(signed),'https://wiki.example/page?a=1&b=2');
});

test('Figma file и node различаются, неизвестная внешняя ссылка хешируется',async()=>{
 const value=await manifest([card(1,{description:'https://www.figma.com/file/abcdefghijkl/%D0%9C%D0%B0%D0%BA%D0%B5%D1%82?node-id=12-34 https://example.com/page'})]);
 const node=value.sources.find(source=>source.kind==='FIGMA_NODE');
 assert.equal(node.sourceId,'figma:abcdefghijkl:12-34');
 assert.ok(value.sources.find(source=>source.kind==='EXTERNAL_URL').sourceId.startsWith('external:'));
});

test('общая внешняя ссылка двух карточек даёт один источник, а не конфликт',()=>{
  const link='https://www.figma.com/design/example-figma-file-key-2/Slider';
  const build=tasks=>buildManifestV2({rootTaskId:'1',status:'COLLECTED',tasks,edges:[],gaps:[],contentGaps:[],limits:{}},{runId:'e45480af-b71b-4de6-8a98-14de909694c2',generatedAt:'2026-11-06T09:00:00Z'});
  const value=build([card(1,{description:link}),card(2,{description:link+'?sessid=X'})]);
  const figma=value.sources.filter(source=>source.kind==='FIGMA_FILE');
  assert.equal(figma.length,1);
   assert.deepEqual(figma[0].provenance,{url:'https://www.figma.com/design/example-figma-file-key-2/'});
});
test('переименование Figma-файла и варианты URL не меняют источник файла или узла',()=>{
  const key='example-figma-file-key';
  const tasks=[
    card(1,{description:`https://www.figma.com/design/${key}/Old-name https://www.figma.com/file/${key}/Old-name?node-id=12%3A34`}),
    card(2,{description:`https://www.figma.com/design/${key}/New-name?t=share https://www.figma.com/design/${key}/New-name?node-id=12-34`})
  ];
  const first=buildSources(tasks),second=buildSources([...tasks].reverse());
  assert.deepEqual(first.duplicates,[]);
  assert.deepEqual(first.sources,second.sources);
  assert.equal(first.sources.filter(source=>source.kind==='FIGMA_FILE').length,1);
  assert.equal(first.sources.filter(source=>source.kind==='FIGMA_NODE').length,1);
});
test('v2 проходит path validation, v1 читается и не получает readiness',async()=>{
 const v2=await manifest([card(1)]);
 assert.equal(validateBundle(v2).status,'COLLECTED');
 assert.equal(validateBundle({...v2,schemaVersion:1,contract:undefined,inventoryStatus:undefined}).status,'COLLECTED');
 const withoutSources=validateBundle({...v2});
 assert.throws(()=>validateBundle({...v2,sources:undefined}),/INVALID_MANIFEST/);
 assert.equal(withoutSources.requirementsReadiness,'NOT_ASSESSED');
 assert.throws(()=>validateBundle({...v2,contract:'other'}),/INVALID_MANIFEST/);
 assert.throws(()=>validateBundle({...v2,sources:[]}),/MANIFEST_SOURCE_MISSING/);
});

test('конфликт source ID и неизвестный статус materialization отклоняются',()=>{
 assert.throws(()=>buildManifestV2({rootTaskId:'1',status:'COLLECTED',tasks:[card(1,{chat:{status:'COMPLETE',messages:[{id:'8',text:'a'},{id:'8',text:'b'}],pages:1,terminal:true}})],edges:[],gaps:[],contentGaps:[],limits:{}},{runId:'e45480af-b71b-4de6-8a98-14de909694c2',generatedAt:'2026-11-06T09:00:00Z'}),/SOURCE_ID_CONFLICT/);
 assert.throws(()=>inspectSources([{sourceId:'x',kind:'BITRIX_TASK',required:true,provenance:{},metadataSha256:'a'.repeat(64),contentSha256:null,materialization:{status:'DONE'}}]),/INVALID_MANIFEST_SOURCES/);
 assert.throws(()=>inspectSources([{sourceId:'x',kind:'UNKNOWN',required:true,provenance:{},metadataSha256:'a'.repeat(64),contentSha256:null,materialization:{status:'NOT_REQUESTED'}}]),/INVALID_MANIFEST_SOURCES/);
});
