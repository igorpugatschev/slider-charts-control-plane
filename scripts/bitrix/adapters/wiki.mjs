/** Wiki-адаптер: canonical page ID из manifest v2, title, body hash, revision и typed access gaps. */
import {hashOf,sha256} from '../source-model.mjs';
import {DEFAULT_MAX_BYTES,baseInspection,bodyOf,countHeadings,decodeText,readLevels,refusal,request,resolveSource,titleOf} from './external.mjs';

const WIKI_ACCEPT=Object.freeze(['text/html','application/xhtml+xml','text/plain']);

async function fetchPage(identity,context){
 return request(identity.url,{fetchImpl:context.fetchImpl,headers:context.headers??{},accept:context.accept??WIKI_ACCEPT,
  maxBytes:context.maxBytes??DEFAULT_MAX_BYTES,allowHosts:context.allowHosts??[identity.host]});
}
const revisionGaps=revision=>revision?[]:[{code:'REVISION_UNAVAILABLE',reason:'HEADER_ABSENT'}];

async function discover(source,context={}){
 const resolved=resolveSource(source);
 if(resolved.status!=='OK')return resolved;
 const {identity}=resolved;
 if(identity.kind!=='WIKI_PAGE')return refusal('UNSUPPORTED','WRONG_ADAPTER');
 const fetched=await fetchPage(identity,context);
 if(fetched.status!=='OK')return fetched;
 const text=decodeText(fetched.bytes);
 const revision=fetched.header('x-wiki-revision')||null;
 const metadata={pageId:identity.pageId,title:titleOf(text),revision,url:identity.url};
 return {status:'DISCOVERED',sourceId:identity.sourceId,kind:identity.kind,
  levels:readLevels(identity.kind,{METADATA:'READ'}),
  metadata,metadataSha256:hashOf(metadata),contentSha256:null,
  provenance:context.provenance??null,accessGaps:revisionGaps(revision)};
}

async function materialize(source,context={}){
 const resolved=resolveSource(source);
 if(resolved.status!=='OK')return resolved;
 const {identity}=resolved;
 if(identity.kind!=='WIKI_PAGE')return refusal('UNSUPPORTED','WRONG_ADAPTER');
 // METADATA-скоуп отделяет чтение реквизитов от чтения тела страницы.
 if(context.scope==='METADATA')return discover(source,context);
 const fetched=await fetchPage(identity,context);
 if(fetched.status!=='OK')return fetched;
 const text=decodeText(fetched.bytes);
 const revision=fetched.header('x-wiki-revision')||null;
 const body=bodyOf(text);
 const metadata={pageId:identity.pageId,title:titleOf(text),revision,url:identity.url};
 const levels=readLevels(identity.kind,{METADATA:'READ',FULL_COVERAGE:'READ'});
 const contentSha256=sha256(body);
 return {status:'MATERIALIZED',sourceId:identity.sourceId,kind:identity.kind,levels,
  metadata,metadataSha256:hashOf(metadata),contentSha256,accessGaps:revisionGaps(revision),
  artifact:{sourceId:identity.sourceId,kind:identity.kind,mime:fetched.contentType,bytes:fetched.bytes,sha256:fetched.sha256,
   levels,metadata,contentSha256}};
}

function inspect(source,artifact){
 const checked=baseInspection(artifact);
 if(checked.status!=='OK')return checked;
 const body=bodyOf(checked.text);
 // Структурная разметка не заменяет semantic read: SEMANTIC остаётся NOT_READ.
 return {status:'INSPECTED',sourceId:artifact.sourceId??null,kind:artifact.kind??'WIKI_PAGE',
  levels:{...checked.levels,SEMANTIC:'NOT_READ'},semantic:'NOT_ASSESSED',
  inspection:{...checked.inspection,title:titleOf(checked.text),revision:artifact.metadata?.revision??null,
   headings:countHeadings(checked.text),bodySha256:sha256(body)},next:'ASSESSMENT_REQUIRED'};
}

async function refresh(source,context={}){
 const previous=context.previous??context.artifact??null;
 const current=await materialize(source,context);
 if(current.status!=='MATERIALIZED')return current;
 const before=previous?.contentSha256??null;
 if(!before)return {...current,status:'CHANGED',reason:'NO_PREVIOUS'};
 // Metadata сравниваем только при наличии прошлого значения: отсутствие — не изменение.
 const changed=before!==current.contentSha256||(previous.metadataSha256!==undefined&&previous.metadataSha256!==current.metadataSha256);
 return {...current,status:changed?'CHANGED':'UNCHANGED'};
}

export const wikiAdapter=Object.freeze({name:'wiki',kind:'WIKI_PAGE',identityPrefixes:Object.freeze(['wiki']),discover,materialize,inspect,refresh});
