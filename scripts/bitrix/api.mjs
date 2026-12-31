// Read-only API, проверенный по web-control-plane 9e417484 (project61).
export const PORTAL='https://tracker.example.internal';
const allowed=new Set(['tasks.v2.Task.get','tasks.v2.Task.Relation.Related.list','tasks.v2.Task.Relation.Gantt.Dependence.list','im.v2.Chat.Message.list','im.v2.Chat.Message.tail','disk.file.get']);
export const safeUrl=value=>{try{if(!value)return null;const u=new URL(value,PORTAL);if(!['https:','http:'].includes(u.protocol))return null;u.search='';u.hash='';u.username='';u.password='';return u.href;}catch{return null;}};
export const safeText=value=>String(value).replace(/https?:\/\/[^\s<>"\]]+/g,url=>safeUrl(url)??'[URL]');
const list=(v,name)=>{if(Array.isArray(v))return v;throw Error('SCHEMA_'+name);};
const id=v=>{if(!/^\d+$/.test(String(v))||Number(v)<1)throw Error('SCHEMA_ID');return String(v);};

export class AjaxSession{
 constructor(context,page){this.context=context;this.page=page;this.csrf=null;this.lane=Promise.resolve();}
 action(action,payload,{form=false}={}){
  if(!allowed.has(action))return Promise.reject(Error('METHOD_NOT_READONLY'));
  const next=this.lane.then(()=>this.request(action,payload,form));this.lane=next.catch(()=>{});return next;
 }
 async request(action,payload,form){
  for(let attempt=0;attempt<2;attempt++){
   const headers={Referer:PORTAL+'/', 'X-Requested-With':'XMLHttpRequest'};
   if(this.csrf)headers['X-Bitrix-Csrf-Token']=this.csrf;
   if(form)Object.assign(headers,{'BX-Ajax':'true','X-Bitrix-Site-Id':'s1'});
   const response=await this.context.request.post(PORTAL+'/bitrix/services/main/ajax.php?action='+action,{headers,...(form?{form:payload}:{data:payload}),timeout:30000,maxRedirects:0});
   if(!response.ok())throw Error('HTTP_'+response.status());
   const renewed=response.headers()['x-bitrix-new-csrf'];if(renewed)this.csrf=renewed;
   let body;try{body=await response.json();}catch{throw Error('API_NON_JSON');}
   if(attempt===0&&body.errors?.some(e=>e.code==='invalid_csrf'))continue;
   if(body.status!=='success'||!body.data||typeof body.data!=='object')throw Error('API_READ_FAILED');
   return body.data;
  }
  throw Error('CSRF_REFRESH_FAILED');
 }
 async children(taskId,maxPages){
  const rows=[];let start=0;
  for(let page=0;page<maxPages;page++){
   const answer=await this.page.evaluate(async({taskId,start})=>{
    if(!globalThis.BX?.rest?.callMethod)throw Error('REST_UNAVAILABLE');
    let timer;try{return await Promise.race([
     (async()=>{const r=await BX.rest.callMethod('tasks.task.list',{filter:{PARENT_ID:taskId},select:['ID','GROUP_ID'],start});if(r.error?.())throw Error('REST_READ_FAILED');return {data:r.data(),more:typeof r.more==='function'?r.more():null,next:r.answer?.next??null,total:typeof r.total==='function'?r.total():null};})(),
     new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('REST_READ_TIMEOUT')),20000);})
    ]);}finally{clearTimeout(timer);}
   },{taskId,start});
   const batch=list(answer.data?.tasks??answer.data,'CHILDREN'),previous=rows.length;
   for(const item of batch){const key=id(item.id??item.ID);if(!rows.includes(key))rows.push(key);}
   const knownTotal=Number.isSafeInteger(answer.total)&&answer.total>=0;
   if(answer.more===false){if(knownTotal&&rows.length!==answer.total)throw Error('CHILD_TOTAL_CONFLICT');return rows;}
   if(answer.more!==true&&knownTotal&&rows.length===answer.total)return rows;
   if(rows.length===previous)throw Error('CHILD_CURSOR_STALLED');
   const next=Number(answer.next);if(!Number.isSafeInteger(next)||next<=start)throw Error('CHILD_PAGINATION_UNPROVEN');start=next;
  }
  throw Error('CHILD_PAGE_LIMIT');
 }
}

export async function readChat(session,chatId,maxPages=100,{includeDownloadHref=false}={}){
 let page=await session.action('im.v2.Chat.Message.list',{chatId:Number(chatId),limit:50},{form:true});
 const messages=new Map(),files=new Map();let previousCursor=Infinity;
 for(let count=1;count<=maxPages;count++){
  for(const m of list(page.messages,'MESSAGES')){
   const key=id(m.id);if(typeof m.text!=='string')throw Error('SCHEMA_MESSAGE_TEXT');
   messages.set(key,{id:key,text:safeText(m.text),authorId:m.authorId??m.author_id??null,date:m.date??m.dateCreate??null});
  }
  const fileMessageIds=new Map();
  for(const m of list(page.messages,'MESSAGES'))for(const fileId of (m.params?.FILE_ID??[]))fileMessageIds.set(String(fileId),String(m.id));
  for(const f of list(page.files,'FILES')){
   const key=id(f.id),raw=String(f.urlDownload??f.urlShow??'');
   files.set(key,{id:key,name:String(f.name??''),url:safeUrl(raw),messageId:fileMessageIds.get(key)??null,...(includeDownloadHref?{downloadHref:raw}:{}),contentRead:false});
  }
  const hasMore=count===1?page.hasPrevPage:page.hasNextPage;
  if(typeof hasMore!=='boolean')throw Error('CHAT_TERMINAL_UNPROVEN');
  if(!hasMore)return {chat:{status:'COMPLETE',terminal:true,pages:count,messages:[...messages.values()].sort((a,b)=>Number(a.id)-Number(b.id))},files:[...files.values()]};
  const cursor=Math.min(...[...messages.keys()].map(Number));if(!Number.isFinite(cursor)||cursor>=previousCursor)throw Error('CHAT_CURSOR_STALLED');previousCursor=cursor;
  if(count===maxPages)break;
  page=await session.action('im.v2.Chat.Message.tail',{chatId:Number(chatId),'filter[lastId]':cursor,'order[id]':'DESC',limit:50},{form:true});
 }
 throw Error('CHAT_PAGE_LIMIT');
}

export async function readTaskContext(session,taskId,{maxPages=100}={}){
 const task=await session.action('tasks.v2.Task.get',{task:{id:Number(taskId)}});
 if(id(task.id)!==String(taskId))throw Error('TASK_ID_MISMATCH');
 const group=id(task.groupId??task.group?.id??task.group?.ID);if(group!=='16')throw Error('TASK_GROUP_OUT_OF_SCOPE');
 if(typeof task.title!=='string'||!task.title.trim()||typeof task.description!=='string')throw Error('TASK_CARD_INCOMPLETE');
 const gaps=[];let chat={status:'PARTIAL',terminal:false,pages:0,messages:[]},files=[];
 try{({chat,files}=await readChat(session,id(task.chatId),maxPages));}catch{gaps.push('CHAT_INCOMPLETE');}
 const relations=[];
 for(const [kind,values]of [['parent',task.parentId?[task.parentId]:[]],['subtask',task.subTaskIds??[]],['dependency',task.dependsOn??[]]]){
  for(const value of list(values,'RELATIONS'))relations.push({id:id(value?.id??value),kind,source:'task.'+kind});
 }
 let relationsStatus='COMPLETE';const coverage={parent:'COMPLETE',children:'COMPLETE',related:'COMPLETE',gantt:'COMPLETE',files:'COMPLETE'};
 try{for(const child of await session.children(taskId,maxPages))relations.push({id:child,kind:'subtask',source:'tasks.task.list.PARENT_ID'});}catch{relationsStatus=coverage.children='PARTIAL';gaps.push('CHILDREN_DISCOVERY_INCOMPLETE');}
 // Современный UI RelationService отдельно запрашивает withIds: true. DTO
 // containsRelatedTasks нельзя считать доказательством прочитанного списка.
 for(const [flag,kind,method]of [['containsRelatedTasks','related','Task.Relation.Related.list'],['containsGanttLinks','gantt','Task.Relation.Gantt.Dependence.list']]){
 if(task[flag]===true){
  try{
   const response=await session.action('tasks.v2.'+method,{taskId:Number(taskId),withIds:true,withCompleted:true,withSubTasks:true,navigation:{size:50}});
   const ids=list(response.ids,'RELATED_IDS');if(!ids.length)throw Error('RELATED_FLAG_CONFLICT');
   for(const value of ids)relations.push({id:id(value),kind,source:method+'.withIds'});
  }catch{relationsStatus=coverage[kind]='PARTIAL';gaps.push(kind.toUpperCase()+'_DISCOVERY_INCOMPLETE');}
 }else if(task[flag]!==false){relationsStatus=coverage[kind]='PARTIAL';gaps.push(kind.toUpperCase()+'_COVERAGE_UNPROVEN');}
 }
 if(!Object.hasOwn(task,'parentId')||!Object.hasOwn(task,'dependsOn')){relationsStatus=coverage.parent='PARTIAL';gaps.push('RELATION_FIELDS_MISSING');}
 if(!Object.hasOwn(task,'fileIds')){coverage.files='PARTIAL';gaps.push('TASK_FILES_FIELD_MISSING');}
 const fileIds=list(task.fileIds??[],'TASK_FILES');
 for(const value of fileIds){const key=id(value);if(!files.some(f=>f.id===key))files.push({id:key,name:null,url:null,contentRead:false,source:'TASK_FILE_ID'});}
 return {taskId:String(taskId),groupId:16,title:safeText(task.title),description:safeText(task.description),chat,relations:{status:relationsStatus,items:relations},attachments:{status:coverage.files,items:files,contentRead:false},links:[],coverage,collectedAt:new Date().toISOString(),transportGaps:gaps};
}
