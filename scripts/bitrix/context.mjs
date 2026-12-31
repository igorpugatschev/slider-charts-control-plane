/** Независимый от исполнителя сбор context inventory. Transport передаётся явно. */
const PORTAL='https://tracker.example.internal';
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const text=value=>typeof value==='string'&&value.trim().length>0;
const integer=(value,min,max)=>Number.isSafeInteger(value)&&value>=min&&value<=max;
const positiveId=value=>{
  if(typeof value==='number')return Number.isSafeInteger(value)&&value>0?String(value):null;
  return typeof value==='string'&&/^[1-9]\d*$/.test(value)&&Number.isSafeInteger(Number(value))?value:null;
};
const validUrl=(value,base)=>{try{return new URL(value,base);}catch{return null;}};
const portalUrl=url=>url&&url.origin===PORTAL&&url.protocol==='https:'&&!url.username&&!url.password;

/** Только ID или каноническая ссылка входной карточки группы16. */
export function parseTask(value){
  const id=positiveId(value);if(id)return id;
  const url=typeof value==='string'?validUrl(value):null;
  const match=portalUrl(url)&&!url.search&&!url.hash?/^\/workgroups\/group\/16\/tasks\/task\/view\/([1-9]\d*)\/?$/.exec(url.pathname):null;
  if(match&&positiveId(match[1]))return match[1];
  throw Error('BITRIX_TASK_INVALID');
}
function validateOptions(options){
  if(typeof options.readTask!=='function'||!integer(options.maxDepth,0,16)||!integer(options.maxTasks,1,200)||!integer(options.concurrency,1,8))throw Error('BITRIX_CONTEXT_INVALID_OPTIONS');
}
function cardProblems(task,id){
  if(!object(task))return ['TASK_SCHEMA_INVALID'];
  const problems=[];
  if(positiveId(task.taskId)!==id)problems.push('TASK_ID_MISMATCH');
  if(task.groupId!==16)problems.push('TASK_GROUP_MISMATCH');
  if(!text(task.title))problems.push('TASK_TITLE_MISSING');
  if(typeof task.description!=='string')problems.push('TASK_DESCRIPTION_MISSING');
  if(typeof task.collectedAt!=='string'||!/^\d{4}-\d\d-\d\dT/.test(task.collectedAt)||!Number.isFinite(Date.parse(task.collectedAt)))problems.push('TASK_COLLECTION_TIME_INVALID');
  return problems;
}
function chatProblems(chat){
  if(!object(chat))return ['CHAT_SCHEMA_INVALID'];
  const problems=[];
  if(chat.status!=='COMPLETE')problems.push('CHAT_INCOMPLETE');
  if(chat.terminal!==true)problems.push('CHAT_TERMINAL_UNPROVEN');
  if(!integer(chat.pages,1,Number.MAX_SAFE_INTEGER))problems.push('CHAT_PAGINATION_INVALID');
  if(!Array.isArray(chat.messages)||chat.messages.some(message=>!object(message)||typeof message.text!=='string'))problems.push('CHAT_MESSAGES_SCHEMA_INVALID');
  return problems;
}
function relationProblems(relations){
  if(!object(relations))return ['RELATIONS_SCHEMA_INVALID'];
  const problems=[];
  if(relations.status!=='COMPLETE')problems.push('RELATIONS_INCOMPLETE');
  if(!Array.isArray(relations.items)||relations.items.some(item=>!object(item)||!positiveId(item.id)||!text(item.kind)||!text(item.source)))problems.push('RELATIONS_ITEMS_SCHEMA_INVALID');
  return problems;
}
function attachmentProblems(attachments){
  if(!object(attachments))return ['ATTACHMENTS_SCHEMA_INVALID'];
  const problems=[];
  if(attachments.status!=='COMPLETE')problems.push('ATTACHMENTS_INVENTORY_INCOMPLETE');
  if(!Array.isArray(attachments.items)||attachments.items.some(item=>!object(item)||!text(String(item.id??''))))problems.push('ATTACHMENTS_ITEMS_SCHEMA_INVALID');
  if(typeof attachments.contentRead!=='boolean')problems.push('ATTACHMENTS_CONTENT_STATE_INVALID');
  return problems;
}
function sectionProblems(task){
  return [...chatProblems(task.chat),...relationProblems(task.relations),...attachmentProblems(task.attachments),...(!Array.isArray(task.links)?['LINKS_SCHEMA_INVALID']:[])];
}
function taskUrlId(url){
  if(!portalUrl(url))return null;
  const routes=[/^\/workgroups\/group\/[1-9]\d*\/tasks\/task\/view\/([1-9]\d*)\/?$/,/^\/(?:company\/personal\/user\/[1-9]\d*\/)?tasks\/task\/view\/([1-9]\d*)\/?$/];
  for(const route of routes){const match=route.exec(url.pathname);if(match)return positiveId(match[1]);}
  return null;
}
function textLinks(value){
  const absolute=[...value.matchAll(/https?:\/\/[^\s<>"'\[\]]+/gi)].map(match=>match[0]);
  const relative=[...value.matchAll(/(?:href\s*=\s*["']|\[url=\s*["']?)(\/[^\s<>"'\[\]]+)/gi)].map(match=>match[1]);
  return [...absolute,...relative].map(url=>url.replace(/[.,;)}]+$/,''));
}
function referenceUrl(value,source,kind='link'){
  const direct=positiveId(value);if(direct)return {id:direct,kind,source};
  const url=typeof value==='string'?validUrl(value,value.startsWith('/')?PORTAL:undefined):null;
  if(!url||!['http:','https:'].includes(url.protocol))return {problem:'LINK_REFERENCE_INVALID',source};
  const id=taskUrlId(url);if(id)return {id,kind,source};
  return {external:url.origin+url.pathname,source};
}
function normalizedLink(value,index){
  const source=object(value)&&text(value.source)?value.source:'links:'+index;
  if(typeof value==='string')return referenceUrl(value,source);
  if(!object(value))return {problem:'LINK_REFERENCE_INVALID',source};
  const kind=text(value.kind)?value.kind:'link';
  if(value.id!==undefined){
    const id=positiveId(value.id);if(!id)return {problem:'LINK_REFERENCE_INVALID',source};
    if(value.url!==undefined){const url=referenceUrl(value.url,source,kind);if(url.id!==id)return {problem:'LINK_TARGET_CONFLICT',source};}
    return {id,kind,source};
  }
  return referenceUrl(value.url,source,kind);
}
function references(task){
  const refs=[];
  if(object(task.relations)&&Array.isArray(task.relations.items))for(const item of task.relations.items){
    if(object(item)&&positiveId(item.id)&&text(item.kind)&&text(item.source))refs.push({id:positiveId(item.id),kind:item.kind,source:item.source});
  }
  for(const link of textLinks(task.description))refs.push(referenceUrl(link,'description'));
  if(object(task.chat)&&Array.isArray(task.chat.messages))task.chat.messages.forEach((message,index)=>{
    if(object(message)&&typeof message.text==='string')for(const link of textLinks(message.text))refs.push(referenceUrl(link,'chat:'+(message.id??index)));
  });
  if(Array.isArray(task.links))task.links.forEach((link,index)=>refs.push(normalizedLink(link,index)));
  return refs;
}
function addContentGaps(task,id,contentGaps){
  const attachments=task.attachments;
  if(!object(attachments)||attachments.status!=='COMPLETE'||!Array.isArray(attachments.items))contentGaps.push({code:'ATTACHMENT_INVENTORY_INCOMPLETE',taskId:id});
  else if(attachments.items.length&&attachments.contentRead!==true)contentGaps.push({code:'ATTACHMENT_CONTENT_NOT_READ',taskId:id});
}
function addTransportGaps(task,id,gaps){
  if(task.transportGaps===undefined)return;
  if(!Array.isArray(task.transportGaps)||task.transportGaps.some(value=>typeof value!=='string'||!/^[A-Z][A-Z0-9_]{0,79}$/.test(value))){gaps.push({code:'TRANSPORT_SCHEMA_INVALID',taskId:id});return;}
  for(const reason of task.transportGaps)gaps.push({code:'TRANSPORT_GAP',taskId:id,reason});
}
/** Тот же чистый oracle схемы/ссылок для проверки сохранённого manifest. */
export function inspectTaskContext(task,id){
  const cardErrors=cardProblems(task,id),gaps=cardErrors.map(code=>({code,taskId:id})),contentGaps=[];
  if(cardErrors.length)return {cardErrors,gaps,contentGaps,references:[]};
  for(const code of sectionProblems(task))gaps.push({code,taskId:id});
  addTransportGaps(task,id,gaps);addContentGaps(task,id,contentGaps);
  const refs=references(task);
  for(const ref of refs){
    if(ref.problem)gaps.push({code:ref.problem,taskId:id,source:ref.source});
    if(ref.external)contentGaps.push({code:'EXTERNAL_REFERENCE_NOT_READ',taskId:id,source:ref.source,url:ref.external});
  }
  return {cardErrors,gaps,contentGaps,references:refs.filter(ref=>ref.id)};
}
/** Сырые URL-ссылки карточки для source-aware модели: description, чат и links. */
export function contextLinks(task){
 const urls=[...textLinks(task.description??'')];
 if(object(task.chat)&&Array.isArray(task.chat.messages))for(const message of task.chat.messages)if(object(message)&&typeof message.text==='string')urls.push(...textLinks(message.text));
 if(Array.isArray(task.links))for(const link of task.links){
  if(typeof link==='string')urls.push(link);
  else if(object(link)&&typeof link.url==='string')urls.push(link.url);
 }
 return urls;
}
async function readFrontier(frontier,readTask,concurrency){
  const results=new Array(frontier.length);let cursor=0;
  const worker=async()=>{
    while(cursor<frontier.length){
      const index=cursor++;
      try{results[index]={status:'fulfilled',value:await readTask(frontier[index].id)};}
      catch(error){results[index]={status:'rejected',errorType:error instanceof Error?error.name:'UnknownError'};}
    }
  };
  // Каждый worker резервирует отдельный ID до await; все siblings завершаются.
  await Promise.allSettled(Array.from({length:Math.min(concurrency,frontier.length)},worker));
  return results;
}
function appendEdge(ref,node,edges,seenEdges){
  const edge={from:node.id,to:ref.id,kind:ref.kind,source:ref.source};
  const key=JSON.stringify(edge);if(!seenEdges.has(key)){seenEdges.add(key);edges.push(edge);}
}
function enqueueReference(ref,node,state,next){
  if(ref.problem){state.gaps.push({code:ref.problem,taskId:node.id,source:ref.source});return;}
  if(ref.external){state.contentGaps.push({code:'EXTERNAL_REFERENCE_NOT_READ',taskId:node.id,source:ref.source,url:ref.external});return;}
  appendEdge(ref,node,state.edges,state.seenEdges);
  if(state.scheduled.has(ref.id))return;
  const code=node.depth>=state.maxDepth?'MAX_DEPTH_REACHED':state.scheduled.size>=state.maxTasks?'MAX_TASKS_REACHED':null;
  if(code){state.gaps.push({code,taskId:node.id,targetId:ref.id,source:ref.source});return;}
  state.scheduled.add(ref.id);next.push({id:ref.id,depth:node.depth+1});
}
function consumeRecord(result,node,state,next){
  if(!result||result.status!=='fulfilled'){state.gaps.push({code:'READ_TASK_FAILED',taskId:node.id,errorType:result?.errorType??'WorkerError'});return;}
  const cardErrors=cardProblems(result.value,node.id);
  if(cardErrors.length){for(const code of cardErrors)state.gaps.push({code,taskId:node.id});return;}
  let task;
  try{task=structuredClone(result.value);}catch{state.gaps.push({code:'TASK_SCHEMA_INVALID',taskId:node.id});return;}
  task.taskId=node.id;state.tasks.push(task);
  for(const code of sectionProblems(task))state.gaps.push({code,taskId:node.id});
  addTransportGaps(task,node.id,state.gaps);
  addContentGaps(task,node.id,state.contentGaps);
  for(const ref of references(task))enqueueReference(ref,node,state,next);
}
/** BFS ограничен явными depth/count/concurrency. COLLECTED — только полнота получения. */
export async function collectContext({task,readTask,maxDepth=8,maxTasks=100,concurrency=3}={}){
  validateOptions({readTask,maxDepth,maxTasks,concurrency});const rootTaskId=parseTask(task);
  const state={tasks:[],edges:[],gaps:[],contentGaps:[],scheduled:new Set([rootTaskId]),seenEdges:new Set(),maxDepth,maxTasks};
  let frontier=[{id:rootTaskId,depth:0}];
  while(frontier.length){
    const results=await readFrontier(frontier,readTask,concurrency);const next=[];
    for(let index=0;index<frontier.length;index++)consumeRecord(results[index],frontier[index],state,next);
    frontier=next;
  }
  return {schemaVersion:1,rootTaskId,status:state.gaps.length?'PARTIAL':'COLLECTED',requirementsReadiness:'NOT_ASSESSED',tasks:state.tasks,edges:state.edges,gaps:state.gaps,contentGaps:state.contentGaps,limits:{maxDepth,maxTasks,concurrency}};
}
