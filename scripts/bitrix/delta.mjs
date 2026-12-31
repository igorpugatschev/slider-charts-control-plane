/** Delta между двумя intake-снимками: только изменения источников, без интерпретации требований. */
import {MANIFEST_CONTRACT,inspectSources} from './source-model.mjs';

export const DELTA_CONTRACT='bitrix-source-delta-v1';
export const DELTA_CATEGORIES=Object.freeze(['ADDED','CHANGED','REMOVED','UNCHANGED','METADATA_ONLY','MATERIALIZATION_CHANGED']);

const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);

/** Категория одного источника. Приоритет: bytes → metadata → materialization. */
function categoryOf(previous,current){
 if(!previous)return 'ADDED';
 if(!current)return 'REMOVED';
 if(previous.contentSha256!==current.contentSha256)return 'CHANGED';
 if(previous.metadataSha256!==current.metadataSha256)return 'METADATA_ONLY';
 if(previous.materialization?.status!==current.materialization?.status)return 'MATERIALIZATION_CHANGED';
 return 'UNCHANGED';
}

function indexSources(manifest,label){
 try{inspectSources(manifest.sources);}catch{throw Error('DELTA_MANIFEST_INVALID');}
 const index=new Map();
 for(const source of manifest.sources)index.set(source.sourceId,source);
 if(index.size!==manifest.sources.length)throw Error('DELTA_MANIFEST_INVALID');
 return index;
}

/** Проверка, что два снимка относятся к одному порталу, задаче и совместимой схеме. */
export function assertComparable(current,previous){
 for(const [manifest,label] of [[current,'current'],[previous,'previous']]){
  if(!object(manifest)||!Array.isArray(manifest.sources))throw Error('DELTA_MANIFEST_INVALID');
  if(manifest.schemaVersion!==2||manifest.contract!==MANIFEST_CONTRACT)throw Error('DELTA_SCHEMA_UNSUPPORTED');
  if(typeof manifest.portal!=='string'||!manifest.portal)throw Error('DELTA_PORTAL_UNKNOWN');
 }
 if(current.portal!==previous.portal)throw Error('DELTA_PORTAL_MISMATCH');
 if(String(current.rootTaskId)!==String(previous.rootTaskId))throw Error('DELTA_ROOT_TASK_MISMATCH');
}

/** Сравнивает манифесты и возвращает invalidation set без домыслов о требованиях. */
export function compareManifests(current,previous,{previousSha256=null}={}){
 assertComparable(current,previous);
 const currentIndex=indexSources(current,'current'),previousIndex=indexSources(previous,'previous');
 const ids=[...new Set([...previousIndex.keys(),...currentIndex.keys()])].sort();
 const counts=Object.fromEntries(DELTA_CATEGORIES.map(category=>[category,0]));
 const changedSourceIds=[],addedSourceIds=[],removedSourceIds=[],metadataOnlySourceIds=[],materializationChangedSourceIds=[];
 const sources=[];
 for(const sourceId of ids){
  const before=previousIndex.get(sourceId)??null,after=currentIndex.get(sourceId)??null;
  const category=categoryOf(before,after);
  counts[category]+=1;
  const required=after?after.required===true:before.required===true;
  if(category==='CHANGED')changedSourceIds.push(sourceId);
  else if(category==='ADDED')addedSourceIds.push(sourceId);
  else if(category==='REMOVED')removedSourceIds.push(sourceId);
  else if(category==='METADATA_ONLY')metadataOnlySourceIds.push(sourceId);
  else if(category==='MATERIALIZATION_CHANGED')materializationChangedSourceIds.push(sourceId);
  sources.push({sourceId,category,required,
   previousContentSha256:before?.contentSha256??null,currentContentSha256:after?.contentSha256??null,
   previousMetadataSha256:before?.metadataSha256??null,currentMetadataSha256:after?.metadataSha256??null,
   previousMaterializationStatus:before?.materialization?.status??null,currentMaterializationStatus:after?.materialization?.status??null});
 }
 const reviewRequired=[...changedSourceIds,...addedSourceIds,...removedSourceIds].filter(sourceId=>{
  const after=currentIndex.get(sourceId),before=previousIndex.get(sourceId);
  return (after?after.required===true:before.required===true);
 });
 return {
  contract:DELTA_CONTRACT,
  rootTaskId:String(current.rootTaskId),
  portal:current.portal,
  previousRunId:previous.runId??null,
  currentRunId:current.runId??null,
  previousSha256,
  counts,
  hasChanges:ids.some(sourceId=>sources.find(item=>item.sourceId===sourceId).category!=='UNCHANGED'),
  sources,
  addedSourceIds,
  changedSourceIds,
  removedSourceIds,
  metadataOnlySourceIds,
  materializationChangedSourceIds,
  staleAssessmentRefs:[],
  requiresContextReview:reviewRequired.length>0
 };
}
