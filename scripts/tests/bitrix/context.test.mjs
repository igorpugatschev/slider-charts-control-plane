import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseTask,collectContext} from '../../bitrix/context.mjs';

const portal='https://tracker.example.internal';
const card=(id,patch={})=>({taskId:String(id),groupId:16,title:'Задача '+id,description:'',chat:{status:'COMPLETE',messages:[],pages:1,terminal:true},relations:{status:'COMPLETE',items:[]},attachments:{status:'COMPLETE',items:[],contentRead:false},links:[],collectedAt:'2026-10-29T09:00:00Z',...patch});
const relation=(id,kind='subtask',source='relations')=>({id:String(id),kind,source});
const deferred=()=>{let resolve;const promise=new Promise(done=>{resolve=done;});return {promise,resolve};};
const codes=result=>result.gaps.map(gap=>gap.code);

test('parseTask: положительный ID и точный HTTPS URL группы16',()=>{
  for(const value of [28554,'28554',portal+'/workgroups/group/16/tasks/task/view/28554/',portal+'/workgroups/group/16/tasks/task/view/28554'])assert.equal(parseTask(value),'28554');
});
test('parseTask: чужой portal, group, credentials, query и некорректные ID отклоняются',()=>{
  for(const value of [0,-1,NaN,Infinity,Number.MAX_SAFE_INTEGER+1,'','01','1.5','-1','0',null,{},portal.replace('https:','http:')+'/workgroups/group/16/tasks/task/view/2/',portal+'/workgroups/group/122/tasks/task/view/2/',portal+'/workgroups/group/16/tasks/task/view/2/?x=1',portal+'/workgroups/group/16/tasks/task/view/2/#x','https://tracker.example.internal.evil/workgroups/group/16/tasks/task/view/2/','https://user:pass@example.com/workgroups/group/16/tasks/task/view/2/'])assert.throws(()=>parseTask(value),/BITRIX_TASK_INVALID/);
});
test('COLLECTED означает получение context inventory, а не прочитанность требований',async()=>{
  const result=await collectContext({task:'1',readTask:async id=>card(id)});
  assert.equal(result.status,'COLLECTED');assert.equal(result.rootTaskId,'1');assert.equal(result.requirementsReadiness,'NOT_ASSESSED');
  assert.deepEqual(result.gaps,[]);assert.deepEqual(result.contentGaps,[]);assert.deepEqual(result.tasks.map(task=>task.taskId),['1']);
});
test('карточка с missing/mismatched полями и unknown schema не становится COLLECTED',async()=>{
  for(const patch of [{taskId:'2'},{groupId:122},{title:''},{description:undefined},{collectedAt:undefined},{chat:[]},{relations:[]},{attachments:[]},{links:{}}]){
    const result=await collectContext({task:1,readTask:async()=>card(1,patch)});assert.equal(result.status,'PARTIAL');assert.ok(result.gaps.length);
  }
  const result=await collectContext({task:1,readTask:async()=>null});assert.equal(result.status,'PARTIAL');assert.ok(codes(result).includes('TASK_SCHEMA_INVALID'));
});
test('pagination terminal, статус чата, pages и messages обязательны и проверяются отдельно',async()=>{
  for(const patch of [{terminal:false},{terminal:undefined},{status:'PARTIAL'},{pages:undefined},{pages:0},{pages:0,messages:[{id:'7',text:'x'}]},{messages:{}},{messages:[{}]}]){
    const result=await collectContext({task:1,readTask:async()=>card(1,{chat:{status:'COMPLETE',messages:[],pages:1,terminal:true,...patch}})});
    assert.equal(result.status,'PARTIAL');assert.ok(result.gaps.some(gap=>gap.code.startsWith('CHAT_')));
  }
});
test('неполные relations и attachments inventory не получают успешную коллекцию',async()=>{
  for(const patch of [{relations:{status:'PARTIAL',items:[]}},{relations:{status:'COMPLETE',items:[{id:'2'}]}},{attachments:{status:'PARTIAL',items:[],contentRead:false}},{attachments:{status:'COMPLETE',items:{},contentRead:false}}]){
    const result=await collectContext({task:1,readTask:async()=>card(1,patch)});assert.equal(result.status,'PARTIAL');assert.ok(result.gaps.length);
  }
});
test('дополнительные transport gaps не теряются при формально полных sections',async()=>{
  const result=await collectContext({task:1,readTask:async id=>card(id,{transportGaps:['TASK_FILES_UNPROVEN']})});
  assert.equal(result.status,'PARTIAL');assert.ok(result.gaps.some(gap=>gap.code==='TRANSPORT_GAP'&&gap.reason==='TASK_FILES_UNPROVEN'));
  const invalid=await collectContext({task:1,readTask:async id=>card(id,{transportGaps:{}})});assert.equal(invalid.status,'PARTIAL');assert.ok(codes(invalid).includes('TRANSPORT_SCHEMA_INVALID'));
});
test('вложения и внешние ссылки сохраняют content gaps даже при COLLECTED inventory',async()=>{
  const result=await collectContext({task:1,readTask:async()=>card(1,{attachments:{status:'COMPLETE',items:[{id:'f1',name:'Пример.pptx'}],contentRead:false},links:['https://wiki.example/page']})});
  assert.equal(result.status,'COLLECTED');assert.equal(result.requirementsReadiness,'NOT_ASSESSED');
  assert.ok(result.contentGaps.some(gap=>gap.code==='ATTACHMENT_CONTENT_NOT_READ'));assert.ok(result.contentGaps.some(gap=>gap.code==='EXTERNAL_REFERENCE_NOT_READ'));
});
test('BFS обходит циклы один раз и сохраняет provenance разных рёбер',async()=>{
  const calls=[];const readTask=async id=>{calls.push(id);return card(id,{relations:{status:'COMPLETE',items:id==='1'?[relation(2),relation(2)]:[relation(1,'parent','parentId')]},description:id==='1'?'[url='+portal+'/workgroups/group/16/tasks/task/view/2/]Связь[/url]':''});};
  const result=await collectContext({task:1,readTask});assert.equal(result.status,'COLLECTED');assert.deepEqual(calls,['1','2']);
  assert.equal(result.edges.filter(edge=>edge.from==='1'&&edge.to==='2').length,2);assert.ok(result.edges.some(edge=>edge.from==='2'&&edge.to==='1'&&edge.source==='parentId'));
});
test('ссылки description, HTML, BBCode, chat и normalized ID refs образуют общую очередь',async()=>{
  const calls=[];const root=card(1,{description:'<a href="'+portal+'/company/personal/user/77/tasks/task/view/2/">Описание</a>',chat:{status:'COMPLETE',messages:[{id:'8',text:'[url='+portal+'/workgroups/group/16/tasks/task/view/3/]Чат[/url]'}],pages:1,terminal:true},links:[{id:'4',kind:'dependency',source:'transport:link'}]});
  const result=await collectContext({task:1,readTask:async id=>{calls.push(id);return id==='1'?root:card(id);}});
  assert.equal(result.status,'COLLECTED');assert.deepEqual(calls,['1','2','3','4']);assert.ok(result.edges.some(edge=>edge.to==='3'&&edge.source==='chat:8'));assert.ok(result.edges.some(edge=>edge.to==='4'&&edge.source==='transport:link'));
});
test('внешняя ссылка с похожим task path не вызывает чтение чужого portal',async()=>{
  const calls=[];const result=await collectContext({task:1,readTask:async id=>{calls.push(id);return card(id,{description:'https://tracker.example.internal/workgroups/group/16/tasks/task/view/9/'});}});
  assert.deepEqual(calls,['1']);assert.equal(result.edges.length,0);assert.ok(result.contentGaps.some(gap=>gap.code==='EXTERNAL_REFERENCE_NOT_READ'));
});
test('relative href и BBCode сохраняют тот же portal, протокол-relative ссылка не переопределяет host',async()=>{
  const calls=[];const result=await collectContext({task:1,readTask:async id=>{calls.push(id);return card(id,id==='1'?{description:'<a href="/workgroups/group/16/tasks/task/view/2/">Ребёнок</a> [url=/company/personal/user/7/tasks/task/view/3/]Связь[/url] <a href="//foreign.example/tasks/task/view/99/">Внешний ресурс</a>',links:['/tasks/task/view/4/','https://foreign.example/workgroups/group/16/tasks/task/view/99/']}:{});}});
  assert.equal(result.status,'COLLECTED');assert.deepEqual(calls,['1','2','3','4']);assert.ok(!result.edges.some(edge=>edge.to==='99'));
});
test('invalid normalized link и конфликт URL/ID дают PARTIAL вместо пропуска',async()=>{
  for(const link of [{},null,{id:'0'},{id:'2',url:portal+'/tasks/task/view/3/'},'javascript:alert(1)']){
    const result=await collectContext({task:1,readTask:async id=>card(id,{links:[link]})});assert.equal(result.status,'PARTIAL');assert.ok(result.gaps.some(gap=>gap.code.startsWith('LINK_')));
  }
});
test('не изменяет входные карточки и сохраняет независимые snapshot copies',async()=>{
  const source=card(1,{attachments:{status:'COMPLETE',items:[{id:'f1'}],contentRead:false}});const before=structuredClone(source);
  const result=await collectContext({task:1,readTask:async()=>source});assert.deepEqual(source,before);
  source.title='Изменено после чтения';source.attachments.items[0].id='foreign';assert.equal(result.tasks[0].title,'Задача 1');assert.equal(result.tasks[0].attachments.items[0].id,'f1');
});
test('maxDepth0 оставляет root, фиксирует непосещённый edge и PARTIAL',async()=>{
  const calls=[];const result=await collectContext({task:1,maxDepth:0,readTask:async id=>{calls.push(id);return card(id,{relations:{status:'COMPLETE',items:[relation(2)]}});}});
  assert.deepEqual(calls,['1']);assert.equal(result.status,'PARTIAL');assert.ok(codes(result).includes('MAX_DEPTH_REACHED'));assert.equal(result.edges[0].to,'2');
});
test('depth boundary не блокирует уже посещённый root цикла',async()=>{
  const calls=[];const result=await collectContext({task:1,maxDepth:1,readTask:async id=>{calls.push(id);return card(id,{relations:{status:'COMPLETE',items:id==='1'?[relation(2)]:[relation(1),relation(3)]}});}});
  assert.deepEqual(calls,['1','2']);assert.equal(result.status,'PARTIAL');assert.deepEqual(result.gaps.filter(gap=>gap.code==='MAX_DEPTH_REACHED').map(gap=>gap.targetId),['3']);
});
test('maxTasks ограничивает число уникальных readTask, лимит не маскируется COMPLETE',async()=>{
  const calls=[];const result=await collectContext({task:1,maxTasks:2,readTask:async id=>{calls.push(id);return card(id,{relations:{status:'COMPLETE',items:id==='1'?[relation(2),relation(3)]:[]}});}});
  assert.deepEqual(calls,['1','2']);assert.equal(result.status,'PARTIAL');assert.ok(codes(result).includes('MAX_TASKS_REACHED'));
});
test('bounded concurrency запускает независимые nodes параллельно и дожидается всех',async()=>{
  let active=0,peak=0;const calls=[];
  const result=await collectContext({task:1,concurrency:3,readTask:async id=>{calls.push(id);active++;peak=Math.max(peak,active);await new Promise(resolve=>setImmediate(resolve));active--;return card(id,{relations:{status:'COMPLETE',items:id==='1'?[2,3,4,5,6,7].map(value=>relation(value)):[]}});}});
  assert.equal(result.status,'COLLECTED');assert.equal(active,0);assert.equal(peak,3);assert.equal(calls.length,7);
});
test('failed sibling не завершает collectContext до окончания независимого чтения',async()=>{
  const started=deferred(),finish=deferred();let complete=false;
  const running=collectContext({task:1,concurrency:2,readTask:async id=>{if(id==='1')return card(1,{relations:{status:'COMPLETE',items:[relation(2),relation(3)]}});if(id==='2')throw Error('forbidden');started.resolve();await finish.promise;return card(3);}}).then(value=>{complete=true;return value;});
  await started.promise;await Promise.resolve();assert.equal(complete,false);finish.resolve();const result=await running;
  assert.equal(result.status,'PARTIAL');assert.ok(codes(result).includes('READ_TASK_FAILED'));assert.deepEqual(result.tasks.map(task=>task.taskId),['1','3']);
});
test('invalid limits и неизвестный reader отклоняются до I/O',async()=>{
  let calls=0;const readTask=async id=>{calls++;return card(id);};
  for(const patch of [{maxDepth:-1},{maxDepth:1.5},{maxDepth:17},{maxTasks:0},{maxTasks:201},{concurrency:0},{concurrency:9},{concurrency:NaN},{readTask:null}])await assert.rejects(collectContext({task:1,readTask,...patch}),/BITRIX_CONTEXT_INVALID_OPTIONS/);
  assert.equal(calls,0);
  const upper=await collectContext({task:1,readTask,maxDepth:16,maxTasks:200,concurrency:8});assert.equal(upper.status,'COLLECTED');assert.deepEqual(upper.limits,{maxDepth:16,maxTasks:200,concurrency:8});
});
