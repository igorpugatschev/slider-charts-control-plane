/** Source-aware модель manifest v2: стабильные ID, раздельные hashes, provenance. */
import {createHash} from 'node:crypto';
import {contextLinks} from './context.mjs';

export const MANIFEST_CONTRACT='bitrix-source-intake-v2';
export const SOURCE_KINDS=Object.freeze(['BITRIX_TASK','BITRIX_TASK_DESCRIPTION','BITRIX_MESSAGE','BITRIX_ATTACHMENT','BITRIX_MESSAGE_ATTACHMENT','WIKI_PAGE','FIGMA_FILE','FIGMA_NODE','EXTERNAL_URL']);
export const MATERIALIZATION_STATUSES=Object.freeze(['NOT_REQUESTED','DISCOVERED','MATERIALIZED','ACCESS_DENIED','AUTH_REQUIRED','NOT_FOUND','TOO_LARGE','MIME_MISMATCH','SIGNATURE_MISMATCH','UNSUPPORTED','REDIRECT_BLOCKED','PATH_BLOCKED','DOWNLOAD_FAILED']);

export const PORTAL_URL='https://tracker.example.internal';
const PORTAL=PORTAL_URL;
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const positiveId=value=>typeof value==='string'&&/^[1-9]\d*$/.test(value)&&Number.isSafeInteger(Number(value));
const TRANSPORT_PARAMS=new Set(['sessid','_esd','clear_cache','bitrix_include_areas','backv2','back_url']);

/** Детерминированная сериализация: порядок ключей не влияет на hash. */
export function canonicalJson(value){
 if(Array.isArray(value))return '['+value.map(item=>canonicalJson(item)).join(',')+']';
 if(object(value))return '{'+Object.keys(value).filter(key=>value[key]!==undefined).sort().map(key=>JSON.stringify(key)+':'+canonicalJson(value[key])).join(',')+'}';
 return JSON.stringify(value);
}
export const sha256=value=>createHash('sha256').update(value).digest('hex');
export const hashOf=value=>sha256(canonicalJson(value));

/** Нормализация текста без transport-only эффектов. */
export function normalizeText(value){
 return String(value??'').replace(/\r\n?/g,'\n').split('\n').map(line=>line.replace(/[ \t]+$/,'')).join('\n');
}

/** Канонический URL без credentials, fragment и session-параметров. */
export function canonicalUrl(value){
 let url;
 try{url=new URL(String(value),PORTAL);}catch{return null;}
 if(!['http:','https:'].includes(url.protocol)||url.username||url.password)return null;
 url.hash='';
 for(const key of [...url.searchParams.keys()])if(TRANSPORT_PARAMS.has(key))url.searchParams.delete(key);
 if(url.port==='443'||url.port==='80')url.port='';
 url.protocol='https:';
 url.hostname=url.hostname.toLowerCase();
 url.searchParams.sort();
 return url.href;
}
function taskViewId(url){
 if(url.origin!==PORTAL)return null;
 const routes=[/^\/workgroups\/group\/16\/tasks\/task\/view\/([1-9]\d*)\/?$/,/^\/(?:company\/personal\/user\/[1-9]\d*\/)?tasks\/task\/view\/([1-9]\d*)\/?$/];
 for(const route of routes){const match=route.exec(url.pathname);if(match)return match[1];}
 return null;
}
function figmaIdentity(url){
 if(!/(^|\.)figma\.com$/i.test(url.hostname))return null;
 const match=/^\/(?:file|design|board|proto)\/([A-Za-z0-9]{10,})\/?/.exec(url.pathname);
 if(!match)return null;
 const node=url.searchParams.get('node-id');
 return {fileKey:match[1],nodeId:node&&/^[0-9]+[:-][0-9]+$/.test(node)?node.replace(':','-'):null};
}
function wikiPageId(url){
 if(/^wiki\./i.test(url.hostname)||/\/wiki\//i.test(url.pathname))return url.hostname+url.pathname.replace(/\/+$/,'');
 return null;
}
function sourceIdFor(url){
 const figma=figmaIdentity(url);
 if(figma)return figma.nodeId?'figma:'+figma.fileKey+':'+figma.nodeId:'figma:'+figma.fileKey;
 const wiki=wikiPageId(url);
 if(wiki)return 'wiki:'+wiki;
 return 'external:'+sha256(url.href);
}
function kindOf(sourceId){
 if(sourceId.startsWith('figma:')&&sourceId.split(':').length===3)return 'FIGMA_NODE';
 if(sourceId.startsWith('figma:'))return 'FIGMA_FILE';
 if(sourceId.startsWith('wiki:'))return 'WIKI_PAGE';
 return 'EXTERNAL_URL';
}
function addSource(state,source){
 if(!source||!source.sourceId)return;
 const existing=state.get(source.sourceId);
 if(existing){if(canonicalJson(existing)!==canonicalJson(source))state.duplicates.push(source.sourceId);return;}
 state.set(source.sourceId,source);
}
const base=(sourceId,kind,required,provenance,metadata,content)=>({sourceId,kind,required,provenance,metadataSha256:hashOf(metadata),contentSha256:content===null?null:sha256(content),materialization:{status:'NOT_REQUESTED'}});

function cardSources(task,state){
 const id=String(task.taskId);
 addSource(state,base('bitrix:group16:task:'+id,'BITRIX_TASK',true,{taskId:id},
  {groupId:task.groupId,chat:{pages:task.chat?.pages,status:task.chat?.status,terminal:task.chat?.terminal},relations:{count:task.relations?.items?.length??0,status:task.relations?.status},attachments:{count:task.attachments?.items?.length??0,status:task.attachments?.status},links:Array.isArray(task.links)?task.links.length:0,coverage:task.coverage??null},
  normalizeText(canonicalJson({taskId:id,title:task.title}))));
 addSource(state,base('bitrix:group16:task:'+id+':description','BITRIX_TASK_DESCRIPTION',true,{taskId:id},{taskId:id},normalizeText(task.description)));

 const attachments=Array.isArray(task.attachments?.items)?task.attachments.items:[];
 const bound=new Set();
 for(const message of Array.isArray(task.chat?.messages)?task.chat.messages:[]){
  if(!object(message)||!positiveId(String(message.id??'')))continue;
  const messageId=String(message.id);
  addSource(state,base('bitrix:group16:task:'+id+':message:'+messageId,'BITRIX_MESSAGE',true,{taskId:id,messageId},{taskId:id,messageId},normalizeText(message.text)));
  for(const file of Array.isArray(message.attachments)?message.attachments:[]){
   const fileId=typeof file?.id==='number'?String(file.id):(positiveId(String(file?.id??''))?String(file.id):null);
   if(!fileId)continue;
   bound.add(fileId);
   const attachment=attachments.find(item=>String(item.id)===fileId);
   const content=typeof attachment?.content==='string'?normalizeText(attachment.content):typeof file.content==='string'?normalizeText(file.content):null;
   addSource(state,base('bitrix:group16:task:'+id+':message:'+messageId+':attachment:'+fileId,'BITRIX_MESSAGE_ATTACHMENT',true,{taskId:id,messageId,fileId},
    {taskId:id,messageId,fileId,name:attachment?.name??file.name??null},content));
  }
 }
 for(const item of attachments){
  const fileId=typeof item.id==='number'?String(item.id):(positiveId(String(item.id??''))?String(item.id):null);
  if(!fileId)continue;
  const messageId=item.messageId!==undefined&&positiveId(String(item.messageId))?String(item.messageId):null;
  if(messageId){
   addSource(state,base('bitrix:group16:task:'+id+':message:'+messageId+':attachment:'+fileId,'BITRIX_MESSAGE_ATTACHMENT',true,{taskId:id,messageId,fileId},
    {taskId:id,messageId,fileId,name:item.name??null},typeof item.content==='string'?normalizeText(item.content):null));
   continue;
  }
  addSource(state,base('bitrix:group16:task:'+id+':attachment:'+fileId,'BITRIX_ATTACHMENT',true,{taskId:id,fileId},
   {taskId:id,fileId,name:item.name??null,source:item.source??null,contentRead:item.contentRead===true},typeof item.content==='string'?normalizeText(item.content):null));
 }
 for(const raw of contextLinks(task)){
   let canonical=canonicalUrl(raw);
   if(!canonical)continue;
   const url=new URL(canonical);
   if(taskViewId(url))continue;
   const sourceId=sourceIdFor(url);
   const figma=figmaIdentity(url);
   // Имя файла и параметры sharing не являются identity Figma; оригинал остаётся в task.
   if(figma)canonical='https://www.figma.com/design/'+figma.fileKey+'/'+(figma.nodeId?'?node-id='+figma.nodeId:'');
  // Внешний источник идентичен себе из любой карточки: taskId в provenance делал
  // одну и ту же ссылку разных карточек конфликтом source ID.
  addSource(state,base(sourceId,kindOf(sourceId),false,{url:canonical},{url:canonical},null));
 }
}

/** Собирает v2-sources по всем карточкам bundle. Идентичный вход даёт идентичные hashes. */
export function buildSources(tasks){
 const state=new Map();state.duplicates=[];
 for(const task of tasks)cardSources(task,state);
 const sources=[...state.values()].sort((left,right)=>left.sourceId<right.sourceId?-1:left.sourceId>right.sourceId?1:0);
 return {sources,duplicates:state.duplicates};
}

/** Manifest v2 поверх собранного inventory. Заголовок v1 остаётся транспортом. */
export function buildManifestV2(bundle,{runId,generatedAt}){
 const {sources,duplicates}=buildSources(bundle.tasks);
 if(duplicates.length)throw Error('SOURCE_ID_CONFLICT');
 return {
  schemaVersion:2,
  contract:MANIFEST_CONTRACT,
  rootTaskId:String(bundle.rootTaskId),
  portal:PORTAL_URL,
  status:bundle.status,
  inventoryStatus:bundle.status,
  requirementsReadiness:'NOT_ASSESSED',
  runId,
  generatedAt,
  collectionContract:'bitrix-ajax-graph-v1',
  limits:bundle.limits,
  sources,
  tasks:bundle.tasks,
  edges:bundle.edges,
  gaps:bundle.gaps,
  contentGaps:bundle.contentGaps??[]
 };
}

/** Структурная проверка sources без интерпретации требований. */
export function inspectSources(sources){
 if(!Array.isArray(sources))throw Error('INVALID_MANIFEST_SOURCES');
 const seen=new Set();
 for(const source of sources){
  if(!object(source)||typeof source.sourceId!=='string'||!source.sourceId||!SOURCE_KINDS.includes(source.kind)||typeof source.required!=='boolean')throw Error('INVALID_MANIFEST_SOURCES');
  if(seen.has(source.sourceId))throw Error('INVALID_MANIFEST_SOURCES');seen.add(source.sourceId);
  if(!object(source.provenance)||!/^[a-z\d]{64}$/.test(String(source.metadataSha256))||source.contentSha256!==null&&!/^[a-z\d]{64}$/.test(String(source.contentSha256)))throw Error('INVALID_MANIFEST_SOURCES');
  if(!object(source.materialization)||!MATERIALIZATION_STATUSES.includes(source.materialization.status))throw Error('INVALID_MANIFEST_SOURCES');
 }
 return seen;
}
