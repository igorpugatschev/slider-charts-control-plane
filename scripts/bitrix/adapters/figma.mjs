/** Figma-адаптер: identity файла и узла, раздельные уровни metadata/node/coverage/export. */
import {hashOf} from '../source-model.mjs';
import {DEFAULT_MAX_BYTES,baseInspection,parseJson,readLevels,refusal,request,resolveSource} from './external.mjs';

const API_HOST='api.figma.com';
const API_ACCEPT=Object.freeze(['application/json']);
const IMAGE_ACCEPT=Object.freeze(['image/png','image/jpeg','image/webp','image/svg+xml']);
const API_MAX_BYTES=32*1024*1024;

const tokenOf=context=>{
 const token=context.credentials?.figmaToken??context.figmaToken??null;
 return typeof token==='string'&&token?token:null;
};
const apiUrl=path=>'https://'+API_HOST+path;
const enc=value=>encodeURIComponent(value);

/** Запрос к Figma API: токен обязателен, хост и редиректы ограничены api.figma.com. */
async function apiRequest(path,context){
 const token=tokenOf(context);
 if(!token)return refusal('AUTH_REQUIRED','FIGMA_TOKEN_REQUIRED');
 return request(apiUrl(path),{fetchImpl:context.fetchImpl,headers:{'x-figma-token':token},accept:API_ACCEPT,
  maxBytes:context.maxBytes??API_MAX_BYTES,allowHosts:[API_HOST]});
}
const nodeSummary=document=>({id:document?.id??null,name:document?.name??null,type:document?.type??null});

async function discover(source,context={}){
 const resolved=resolveSource(source);
 if(resolved.status!=='OK')return resolved;
 const {identity}=resolved;
 if(identity.kind!=='FIGMA_FILE'&&identity.kind!=='FIGMA_NODE')return refusal('UNSUPPORTED','WRONG_ADAPTER');
 const fetched=await apiRequest('/v1/files/'+enc(identity.fileKey)+'?depth=1',context);
 if(fetched.status!=='OK')return fetched;
 const payload=parseJson(fetched);
 if(payload.status!=='OK')return payload;
 // Кэш допустим только по полному ID: nodeId без fileKey неоднозначен.
 return {status:'DISCOVERED',sourceId:identity.sourceId,kind:identity.kind,cacheKey:identity.sourceId,
  levels:readLevels(identity.kind,{METADATA:'READ'}),
  metadata:{fileKey:identity.fileKey,nodeId:identity.nodeId,name:payload.value.name??null,
   version:payload.value.version??null,lastModified:payload.value.lastModified??null},
  metadataSha256:hashOf({fileKey:identity.fileKey,nodeId:identity.nodeId,name:payload.value.name??null,
   version:payload.value.version??null,lastModified:payload.value.lastModified??null}),
  contentSha256:null,provenance:context.provenance??null};
}

async function exportImage(identity,context){
 if(!identity.nodeId)return refusal('UNSUPPORTED','NODE_ID_REQUIRED');
 const format=String(context.export).toLowerCase();
 const fetched=await apiRequest('/v1/images/'+enc(identity.fileKey)+'?ids='+enc(identity.nodeId)+'&format='+enc(format),context);
 if(fetched.status!=='OK')return fetched;
 const payload=parseJson(fetched);
 if(payload.status!=='OK')return payload;
 const link=payload.value.images?.[identity.nodeId]??null;
 if(!link)return refusal('NOT_FOUND','IMAGE_URL_MISSING');
 // Хост изображения выдает сам Figma API, поэтому allowlist здесь не сужаем; HTTPS обязателен.
 const image=await request(link,{fetchImpl:context.fetchImpl,accept:context.imageAccept??IMAGE_ACCEPT,
  maxBytes:context.maxBytes??DEFAULT_MAX_BYTES,allowHosts:[]});
 if(image.status!=='OK')return image;
 const metadata={fileKey:identity.fileKey,nodeId:identity.nodeId,format,mime:image.contentType};
 const levels=readLevels(identity.kind,{METADATA:'READ',EXPORTED_IMAGE:'READ'});
 return {status:'MATERIALIZED',sourceId:identity.sourceId,kind:identity.kind,cacheKey:identity.sourceId,levels,
  metadata,metadataSha256:hashOf(metadata),contentSha256:image.sha256,
  artifact:{sourceId:identity.sourceId,kind:identity.kind,mime:image.contentType,bytes:image.bytes,sha256:image.sha256,
   levels,metadata,contentSha256:image.sha256}};
}

async function materialize(source,context={}){
 const resolved=resolveSource(source);
 if(resolved.status!=='OK')return resolved;
 const {identity}=resolved;
 if(identity.kind!=='FIGMA_FILE'&&identity.kind!=='FIGMA_NODE')return refusal('UNSUPPORTED','WRONG_ADAPTER');
 if(context.export)return exportImage(identity,context);
 const scope=context.scope??(identity.nodeId?'NODE':'FULL_COVERAGE');
 if(scope==='NODE'){
  if(!identity.nodeId)return refusal('UNSUPPORTED','NODE_ID_REQUIRED');
  const fetched=await apiRequest('/v1/files/'+enc(identity.fileKey)+'/nodes?ids='+enc(identity.nodeId),context);
  if(fetched.status!=='OK')return fetched;
  const payload=parseJson(fetched);
  if(payload.status!=='OK')return payload;
  const node=payload.value.nodes?.[identity.nodeId]??null;
  if(!node)return refusal('NOT_FOUND','NODE_MISSING');
  const metadata={fileKey:identity.fileKey,nodeId:identity.nodeId,...nodeSummary(node.document),lastModified:payload.value.lastModified??null};
  const levels=readLevels(identity.kind,{METADATA:'READ',NODE:'READ'});
  // Выбранный узел не означает полного покрытия дизайна.
  const contentSha256=hashOf(node.document??null);
  return {status:'MATERIALIZED',sourceId:identity.sourceId,kind:identity.kind,cacheKey:identity.sourceId,levels,
   metadata,metadataSha256:hashOf(metadata),contentSha256,
   artifact:{sourceId:identity.sourceId,kind:identity.kind,mime:fetched.contentType,bytes:fetched.bytes,sha256:fetched.sha256,
    document:node.document??null,levels,metadata,contentSha256}};
 }
 const fetched=await apiRequest('/v1/files/'+enc(identity.fileKey),context);
 if(fetched.status!=='OK')return fetched;
 const payload=parseJson(fetched);
 if(payload.status!=='OK')return payload;
 const document=payload.value.document??null;
 const metadata={fileKey:identity.fileKey,nodeId:identity.nodeId,name:payload.value.name??null,
  version:payload.value.version??null,lastModified:payload.value.lastModified??null,
  topLevelNodes:Array.isArray(document?.children)?document.children.length:0};
 const levels=readLevels(identity.kind,{METADATA:'READ',FULL_COVERAGE:'READ'});
 const contentSha256=hashOf(document);
 return {status:'MATERIALIZED',sourceId:identity.sourceId,kind:identity.kind,cacheKey:identity.sourceId,levels,
  metadata,metadataSha256:hashOf(metadata),contentSha256,
  artifact:{sourceId:identity.sourceId,kind:identity.kind,mime:fetched.contentType,bytes:fetched.bytes,sha256:fetched.sha256,
   document,levels,metadata,contentSha256}};
}

function inspect(source,artifact){
 const checked=baseInspection(artifact);
 if(checked.status!=='OK')return checked;
 const nodes=[];
 const walk=node=>{
  if(node===null||typeof node!=='object')return;
  nodes.push(nodeSummary(node));
  if(Array.isArray(node.children))for(const child of node.children)walk(child);
 };
 walk(artifact.document??null);
 // Экспорт картинки и разбор дерева узлов не являются semantic inspection.
 return {status:'INSPECTED',sourceId:artifact.sourceId??null,kind:artifact.kind??'FIGMA_FILE',
  levels:{...checked.levels,SEMANTIC:'NOT_READ'},semantic:'NOT_ASSESSED',
  inspection:{...checked.inspection,...nodeSummary(artifact.document??null),
   nodeCount:nodes.length,textNodes:nodes.filter(item=>item.type==='TEXT').length,nodes:nodes.slice(0,50)},
  next:'ASSESSMENT_REQUIRED'};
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

export const figmaAdapter=Object.freeze({name:'figma',kind:'FIGMA_FILE',identityPrefixes:Object.freeze(['figma']),discover,materialize,inspect,refresh});
