import test from 'node:test';import assert from 'node:assert/strict';
import {AjaxSession,readChat,readTaskContext,safeUrl,safeText} from '../../bitrix/api.mjs';
import {parseArgs} from '../../bitrix-context.mjs';

test('чат: полная пагинация, дедупликация и доказанная пустая история',async()=>{
 const calls=[],pages=[{messages:[{id:3,text:'новое'}],files:[],hasPrevPage:true},{messages:[{id:3,text:'новое'},{id:1,text:'старое'}],files:[],hasNextPage:false}];
 const session={action:async(...args)=>{calls.push(args);return pages.shift();}};
 const r=await readChat(session,42);assert.equal(r.chat.terminal,true);assert.deepEqual(r.chat.messages.map(m=>m.id),['1','3']);assert.equal(calls[1][1]['filter[lastId]'],3);
 const empty=await readChat({action:async()=>({messages:[],files:[],hasPrevPage:false})},42);assert.deepEqual(empty.chat.messages,[]);
});
test('чат: неизвестная схема, отсутствующий terminal, застрявший cursor и page cap не успех',async()=>{
 for(const page of [{messages:[],files:[]},{messages:{},files:[],hasPrevPage:false},{messages:[{id:1}],files:[],hasPrevPage:false}])await assert.rejects(()=>readChat({action:async()=>page},1));
 await assert.rejects(()=>readChat({action:async()=>({messages:[{id:2,text:'x'}],files:[],hasPrevPage:true,hasNextPage:true})},1,3),/CURSOR_STALLED/);
 await assert.rejects(()=>readChat({action:async()=>({messages:[{id:2,text:'x'}],files:[],hasPrevPage:true})},1,1),/PAGE_LIMIT/);
});
test('API: запрет write methods, однократный csrf refresh, serial shared session',async()=>{
 const payloads=[];let active=0,max=0,attempt=0;
 const session=new AjaxSession({request:{post:async(url,options)=>{payloads.push({url,options});max=Math.max(max,++active);await new Promise(r=>setTimeout(r,2));active--;return {ok:()=>true,headers:()=>({'x-bitrix-new-csrf':'LOCAL_SECRET'}),json:async()=>attempt++===0?{status:'error',errors:[{code:'invalid_csrf'}]}:{status:'success',data:{id:1}}};}}},{});
 await assert.rejects(()=>session.action('tasks.v2.Task.update',{}),/NOT_READONLY/);assert.equal(payloads.length,0);
 await Promise.all([session.action('tasks.v2.Task.get',{task:{id:1}}),session.action('tasks.v2.Task.get',{task:{id:2}})]);
 assert.equal(max,1);assert.equal(payloads.length,3);assert.equal(payloads[1].options.headers['X-Bitrix-Csrf-Token'],'LOCAL_SECRET');
});
test('карточка: собственная group/id, ссылки/файлы и явно неполный child discovery',async()=>{
 const task={id:4,group:{id:16},title:'Тест',description:'',chatId:8,fileIds:[77],parentId:2,subTaskIds:[],dependsOn:[3]};
 const session={action:async action=>action.startsWith('tasks')?task:{messages:[],files:[],hasPrevPage:false},children:async()=>{throw Error('unavailable');}};
 const result=await readTaskContext(session,'4');assert.equal(result.relations.status,'PARTIAL');assert.equal(result.attachments.items[0].id,'77');assert.equal(result.attachments.contentRead,false);assert.equal(result.chat.status,'COMPLETE');
 await assert.rejects(()=>readTaskContext({...session,action:async()=>({...task,id:99})},'4'),/ID_MISMATCH/);
 await assert.rejects(()=>readTaskContext({...session,action:async()=>({...task,group:{id:17}})},'4'),/GROUP_OUT_OF_SCOPE/);
});
test('секретные query и credential URL не сохраняются как ссылки контекста',()=>{
 assert.equal(safeUrl(''),null);assert.equal(safeUrl('javascript:alert(1)'),null);
 assert.equal(safeUrl('https://u:secret@example.com/file?auth=SECRET#x'),'https://example.com/file');
 assert.equal(safeText('Файл https://example.com/a?auth=SECRET'), 'Файл https://example.com/a');
});
test('CLI: строгие границы и отсутствие произвольных флагов',()=>{
 assert.equal(parseArgs(['fetch','4','--max-depth','0']).options['--max-depth'],'0');
 for(const args of [['fetch','4','--max-tasks','0'],['fetch','4','--max-depth','17'],['fetch','4','--concurrency','9'],['get','x','--profile','x'],['fetch','4','--write','true']])assert.throws(()=>parseArgs(args));
});
test('related/Gantt читаются отдельно, пустые или отсутствующие ids не полный контекст',async()=>{
 const card={id:4,group:{id:16},title:'Тест',description:'',chatId:8,fileIds:null,parentId:null,subTaskIds:null,dependsOn:null,containsRelatedTasks:true,containsGanttLinks:true};
 const session={action:async action=>action==='tasks.v2.Task.get'?card:action.includes('Relation')?{ids:[7]}:{messages:[],files:[],hasPrevPage:false},children:async()=>[]};
 const good=await readTaskContext(session,'4');assert.equal(good.relations.status,'COMPLETE');assert.deepEqual(good.relations.items.map(x=>x.kind),['related','gantt']);assert.equal(good.coverage.files,'COMPLETE');
 const bad=await readTaskContext({...session,action:async action=>action.includes('Relation')?{tasks:[]}:session.action(action)},'4');assert.equal(bad.relations.status,'PARTIAL');assert.ok(bad.transportGaps.includes('RELATED_DISCOVERY_INCOMPLETE'));
 const missing=await readTaskContext({...session,action:async action=>action==='tasks.v2.Task.get'?{...card,fileIds:undefined,containsGanttLinks:undefined}:session.action(action)},'4');assert.equal(missing.coverage.gantt,'PARTIAL');
});
test('children: more=true не обрывается устаревшим total и duplicate pages не полный список',async()=>{
 const pages=[{data:{tasks:[{id:1}]},more:true,total:1,next:1},{data:{tasks:[{id:2}]},more:false,total:2,next:null}];
 const session=new AjaxSession({}, {evaluate:async()=>pages.shift()});assert.deepEqual(await session.children('4',3),['1','2']);
 const stalled=new AjaxSession({}, {evaluate:async()=>({data:{tasks:[{id:1}]},more:true,total:100,next:50})});await assert.rejects(()=>stalled.children('4',3),/CHILD_/);
});
