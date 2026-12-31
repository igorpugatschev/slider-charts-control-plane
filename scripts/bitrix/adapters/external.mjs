/** Внешние источники: общая база адаптеров (`identity`, уровни чтения, transport) и `external:`-URL. */
import {buildSources,canonicalUrl,hashOf,normalizeText,sha256} from '../source-model.mjs';

export const ADAPTER_CONTRACT='bitrix-source-adapters-v1';
// Уровни не сворачиваются в один флаг: metadata != node != coverage != export != semantic.
export const READ_LEVELS=Object.freeze(['METADATA','NODE','FULL_COVERAGE','EXPORTED_IMAGE','SEMANTIC']);
export const LEVEL_STATES=Object.freeze(['NOT_READ','READ','BLOCKED','NOT_APPLICABLE']);
export const REFUSAL_CODES=Object.freeze(['ACCESS_DENIED','AUTH_REQUIRED','NOT_FOUND','TOO_LARGE','MIME_MISMATCH','REDIRECT_BLOCKED','UNSUPPORTED','NETWORK_ERROR']);
export const DEFAULT_MAX_BYTES=8*1024*1024;
export const MAX_REDIRECTS=3;
export const INVENTORY_KINDS=Object.freeze(['WIKI_PAGE','FIGMA_FILE','FIGMA_NODE','EXTERNAL_URL']);

const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const schemeOf=value=>/^([a-z][a-z\d+.-]*):/i.exec(String(value??'').trim())?.[1]?.toLowerCase()??null;
const urlOf=source=>typeof source==='string'?source:source?.url??source?.provenance?.url??null;
const decoder=new TextDecoder('utf-8');

/** Типизированный отказ вместо исключения: наружу не выходит ни один throw. */
export const refusal=(code,detail=null)=>({status:'REFUSED',refusal:{code,detail}});
export const decodeText=bytes=>decoder.decode(bytes??new Uint8Array());

export function levelTemplate(kind){
 const levels=Object.fromEntries(READ_LEVELS.map(level=>[level,'NOT_READ']));
 // Node и image-export существуют только у Figma; у страницы и URL их нет вовсе.
 if(kind!=='FIGMA_FILE'&&kind!=='FIGMA_NODE'){levels.NODE='NOT_APPLICABLE';levels.EXPORTED_IMAGE='NOT_APPLICABLE';}
 return levels;
}
export const readLevels=(kind,patch={})=>({...levelTemplate(kind),...patch});

/** Identity строится тем же кодом manifest v2: `figmaIdentity`/`wikiPageId` приватны в source-model. */
export function identityOf(raw){
 const canonical=canonicalUrl(raw);
 if(!canonical)return null;
 const {sources}=buildSources([{taskId:'0',links:[canonical]}]);
 const source=sources.find(item=>INVENTORY_KINDS.includes(item.kind));
 if(!source)return null;
 const identity={sourceId:source.sourceId,kind:source.kind,url:canonical,host:new URL(canonical).hostname};
 if(source.kind==='FIGMA_FILE'||source.kind==='FIGMA_NODE'){
  const [,fileKey,nodeId]=source.sourceId.split(':');
  identity.fileKey=fileKey;identity.nodeId=nodeId??null;
 }else if(source.kind==='WIKI_PAGE')identity.pageId=source.sourceId.slice('wiki:'.length);
 return identity;
}

/** Единственный вход адаптеров: HTTPS-only плюс резолв identity из Bitrix-ссылки. */
export function resolveSource(source){
 const raw=urlOf(source);
 if(typeof raw!=='string'||!raw.trim())return refusal('UNSUPPORTED','SOURCE_URL_REQUIRED');
 const scheme=schemeOf(raw);
 if(scheme&&scheme!=='https')return refusal('UNSUPPORTED','HTTPS_REQUIRED');
 const identity=identityOf(raw);
 if(!identity)return refusal('UNSUPPORTED','SOURCE_IDENTITY_UNRESOLVED');
 return {status:'OK',identity};
}

/** Один запрос: bounded redirects, HTTPS-only, allowlist хоста, лимит байтов, MIME. */
export async function request(url,{fetchImpl=null,headers={},accept=null,maxBytes=DEFAULT_MAX_BYTES,allowHosts=null}={}){
 if(typeof fetchImpl!=='function')return refusal('UNSUPPORTED','FETCH_IMPL_REQUIRED');
 const allowed=Array.isArray(allowHosts)?allowHosts:[];
 let current=url;
 for(let hop=0;;hop+=1){
  let target;
  try{target=new URL(current);}catch{return refusal('UNSUPPORTED','URL_INVALID');}
  if(target.protocol!=='https:')return refusal('UNSUPPORTED','HTTPS_REQUIRED');
  if(allowed.length&&!allowed.includes(target.hostname))return refusal('ACCESS_DENIED','HOST_NOT_ALLOWED');
  let response;
  try{response=await fetchImpl(target.href,{redirect:'manual',headers});}
  catch{return refusal('NETWORK_ERROR','REQUEST_FAILED');}
  const status=Number(response?.status??0);
  if(status>=300&&status<400){
   const location=response?.headers?.get?.('location')??null;
   if(!location)return refusal('REDIRECT_BLOCKED','LOCATION_MISSING');
   if(hop>=MAX_REDIRECTS)return refusal('REDIRECT_BLOCKED','TOO_MANY_REDIRECTS');
   let next;
   try{next=new URL(location,target.href);}catch{return refusal('REDIRECT_BLOCKED','LOCATION_INVALID');}
   if(next.protocol!=='https:')return refusal('REDIRECT_BLOCKED','HTTPS_REQUIRED');
   if(allowed.length&&!allowed.includes(next.hostname))return refusal('REDIRECT_BLOCKED','HOST_NOT_ALLOWED');
   current=next.href;continue;
  }
  if(status===401)return refusal('AUTH_REQUIRED','HTTP_401');
  if(status===403)return refusal('ACCESS_DENIED','HTTP_403');
  if(status===404||status===410)return refusal('NOT_FOUND','HTTP_'+status);
  if(status<200||status>=300)return refusal('NETWORK_ERROR','HTTP_'+status);
  const contentType=String(response?.headers?.get?.('content-type')??'').toLowerCase();
  if(accept&&!accept.some(type=>contentType.startsWith(type)))return refusal('MIME_MISMATCH',contentType||'MISSING');
  const declared=Number(response?.headers?.get?.('content-length')??NaN);
  if(Number.isFinite(declared)&&declared>maxBytes)return refusal('TOO_LARGE','CONTENT_LENGTH');
  let bytes;
  try{bytes=new Uint8Array(await response.arrayBuffer());}catch{return refusal('NETWORK_ERROR','BODY_UNREADABLE');}
  if(bytes.length>maxBytes)return refusal('TOO_LARGE','BODY_LENGTH');
  return {status:'OK',url:target.href,contentType,bytes,sha256:sha256(bytes),header:name=>String(response?.headers?.get?.(name)??'')};
 }
}

export function parseJson(fetched){
 try{return {status:'OK',value:JSON.parse(decodeText(fetched.bytes))};}
 catch{return refusal('MIME_MISMATCH','JSON_INVALID');}
}

export function titleOf(text){
 const og=/<meta[^>]+property=["']og:title["'][^>]*content=["']([^"']*)["']/i.exec(String(text??''));
 if(og)return og[1].trim();
 const title=/<title[^>]*>([\s\S]*?)<\/title>/i.exec(String(text??''));
 return title?title[1].trim():null;
}
export const countHeadings=text=>(String(text??'').match(/<h[1-6][\s>]/gi)??[]).length;
/** Текстовая проекция без тегов: сравнение содержимого не зависит от разметки окружения. */
export const bodyOf=html=>normalizeText(String(html??'').replace(/<(script|style)[\s\S]*?<\/\1>/gi,' ').replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/[ \t]+/g,' ').trim());

/** Проверка целостности артефакта и его структуры без интерпретации требований. */
export function baseInspection(artifact){
 if(!object(artifact))return refusal('UNSUPPORTED','ARTIFACT_REQUIRED');
 const bytes=artifact.bytes??null;
 const expected=artifact.sha256??null;
 if(!bytes)return refusal('UNSUPPORTED','ARTIFACT_BYTES_REQUIRED');
 if(expected&&sha256(bytes)!==expected)return refusal('UNSUPPORTED','ARTIFACT_HASH_MISMATCH');
 return {status:'OK',text:decodeText(bytes),levels:artifact.levels??levelTemplate(artifact.kind),
  inspection:{mime:artifact.mime??null,bytes:bytes.length,bytesSha256:expected,contentSha256:artifact.contentSha256??null}};
}

function scopeDecisionOf(identity,context){
 const decisions=Array.isArray(context.scopeDecisions)?context.scopeDecisions:[];
 const decision=decisions.find(item=>object(item)&&(item.sourceId===identity.sourceId||item.url===identity.url));
 if(!decision)return null;
 if(typeof decision.approver!=='string'||!decision.approver)return 'INVALID';
 if(typeof decision.decision!=='string'||!decision.decision)return 'INVALID';
 return decision;
}

function discover(source,context={}){
 const resolved=resolveSource(source);
 if(resolved.status!=='OK')return resolved;
 const {identity}=resolved;
 if(identity.kind!=='EXTERNAL_URL')return refusal('UNSUPPORTED','WRONG_ADAPTER');
 const inventory={sourceId:identity.sourceId,kind:identity.kind,url:identity.url,host:identity.host};
 // Без scope decision внешний источник остаётся только инвентарём: ни одного байта не читаем.
 return {status:'DISCOVERED',sourceId:identity.sourceId,kind:identity.kind,levels:levelTemplate(identity.kind),
  inventory,metadata:inventory,metadataSha256:hashOf(inventory),contentSha256:null,
  scopeDecision:scopeDecisionOf(identity,context),provenance:context.provenance??null,
  gaps:[{code:'EXTERNAL_INVENTORY_ONLY',reason:'SCOPE_DECISION_NOT_REQUESTED'}]};
}

async function materialize(source,context={}){
 const resolved=resolveSource(source);
 if(resolved.status!=='OK')return resolved;
 const {identity}=resolved;
 if(identity.kind!=='EXTERNAL_URL')return refusal('UNSUPPORTED','WRONG_ADAPTER');
 const decision=scopeDecisionOf(identity,context);
 if(decision===null)return refusal('UNSUPPORTED','SCOPE_DECISION_REQUIRED');
 if(decision==='INVALID')return refusal('UNSUPPORTED','SCOPE_DECISION_INVALID');
 if(decision.decision!=='ALLOW')
  return {status:'OPTIONAL',sourceId:identity.sourceId,kind:identity.kind,levels:levelTemplate(identity.kind),scopeDecision:decision,contentSha256:null,gaps:[{code:'EXTERNAL_SOURCE_OPTIONAL',reason:decision.decision}]};
 const allowHosts=Array.isArray(decision.allowHosts)&&decision.allowHosts.length?decision.allowHosts:context.allowHosts??[identity.host];
 const fetched=await request(identity.url,{fetchImpl:context.fetchImpl,headers:context.headers??{},
  accept:context.accept??['text/html','text/plain','application/json'],maxBytes:context.maxBytes??DEFAULT_MAX_BYTES,allowHosts});
 if(fetched.status!=='OK')return fetched;
 const text=decodeText(fetched.bytes);
 const metadata={title:titleOf(text),url:identity.url,host:identity.host,mime:fetched.contentType};
 const contentSha256=sha256(normalizeText(text));
 const levels=readLevels(identity.kind,{METADATA:'READ',FULL_COVERAGE:'READ'});
 return {status:'MATERIALIZED',sourceId:identity.sourceId,kind:identity.kind,levels,scopeDecision:decision,
  metadata,metadataSha256:hashOf(metadata),contentSha256,
  artifact:{sourceId:identity.sourceId,kind:identity.kind,mime:fetched.contentType,bytes:fetched.bytes,sha256:fetched.sha256,levels,metadata,contentSha256}};
}

function inspect(source,artifact){
 const checked=baseInspection(artifact);
 if(checked.status!=='OK')return checked;
 // SEMANTIC не поднимается адаптером: semantic review — решение этапа assessment.
 return {status:'INSPECTED',sourceId:artifact.sourceId??null,kind:artifact.kind??'EXTERNAL_URL',
  levels:{...checked.levels,SEMANTIC:'NOT_READ'},semantic:'NOT_ASSESSED',
  inspection:{...checked.inspection,title:titleOf(checked.text),headings:countHeadings(checked.text)},next:'ASSESSMENT_REQUIRED'};
}

async function refresh(source,context={}){
 const previous=context.previous??context.artifact??null;
 const current=await materialize(source,context);
 if(current.status!=='MATERIALIZED')return current;
 const before=previous?.contentSha256??previous?.sha256??null;
 if(!before)return {...current,status:'CHANGED',reason:'NO_PREVIOUS'};
 // Metadata сравниваем только при наличии прошлого значения: отсутствие — не изменение.
 const changed=before!==current.contentSha256||(previous.metadataSha256!==undefined&&previous.metadataSha256!==current.metadataSha256);
 return {...current,status:changed?'CHANGED':'UNCHANGED'};
}

export const externalAdapter=Object.freeze({name:'external',kind:'EXTERNAL_URL',identityPrefixes:Object.freeze(['external']),discover,materialize,inspect,refresh});
