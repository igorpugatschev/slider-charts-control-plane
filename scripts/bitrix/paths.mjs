import {lstat,mkdir,readFile,realpath} from 'node:fs/promises';
import path from 'node:path';import {fileURLToPath} from 'node:url';
import {inspectTaskContext} from './context.mjs';
import {MANIFEST_CONTRACT,inspectSources} from './source-model.mjs';
export const ROOT=fileURLToPath(new URL('../../',import.meta.url));
export async function reportPath(candidate,{root=ROOT}={}){
 const base=path.join(root,'.reports'),target=path.resolve(root,candidate),relative=path.relative(base,target);
 if(!relative||relative.startsWith('..')||path.isAbsolute(relative))throw Error('OUTPUT_SCOPE_BLOCKED');
 await mkdir(base,{recursive:true});
 let current=base;
 for(const part of ['',...relative.split(path.sep)]){
  if(part)current=path.join(current,part);
  try{if((await lstat(current)).isSymbolicLink())throw Error('OUTPUT_SYMLINK_BLOCKED');}catch(error){if(error.code==='ENOENT')break;throw error;}
 }
 const [baseReal,rootReal]=await Promise.all([realpath(base),realpath(root)]),inside=path.relative(rootReal,baseReal);
 if(!inside||inside.startsWith('..')||path.isAbsolute(inside))throw Error('OUTPUT_SCOPE_BLOCKED');
 return target;
}
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const text=value=>typeof value==='string'&&Boolean(value.trim());
const taskId=value=>typeof value==='string'&&/^[1-9]\d*$/.test(value)&&Number.isSafeInteger(Number(value));
const edgeKey=edge=>JSON.stringify([edge.from,edge.to,edge.kind,edge.source]);
const gapKey=gap=>JSON.stringify([gap.code,gap.taskId,gap.source??null,gap.url??null]);
function headerValid(bundle){
 if(!object(bundle)||!taskId(String(bundle.rootTaskId))||!['COLLECTED','PARTIAL'].includes(bundle.status)||bundle.requirementsReadiness!=='NOT_ASSESSED')return false;
 const v2=bundle.schemaVersion===2&&bundle.contract===MANIFEST_CONTRACT&&bundle.inventoryStatus===bundle.status;
 if(!v2&&(bundle.schemaVersion!==1||bundle.collectionContract!=='bitrix-ajax-graph-v1'))return false;
 if(!['tasks','edges','gaps','contentGaps'].every(key=>Array.isArray(bundle[key])))return false;
 return typeof bundle.generatedAt==='string'&&/^\d{4}-\d\d-\d\dT/.test(bundle.generatedAt)&&Number.isFinite(Date.parse(bundle.generatedAt))&&typeof bundle.runId==='string'&&/^[a-f\d]{8}-[a-f\d]{4}-[1-8][a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i.test(bundle.runId);
}
function inspectCards(tasks){
 const ids=new Set(),inspected=[];
 for(const task of tasks){
  if(!object(task)||!taskId(task.taskId)||ids.has(task.taskId))throw Error('INVALID_MANIFEST_TASKS');
  const inspection=inspectTaskContext(task,task.taskId);if(inspection.cardErrors.length)throw Error('INVALID_MANIFEST_TASKS');
  ids.add(task.taskId);inspected.push({task,inspection});
 }
 return {ids,inspected};
}
function inspectEdges(edges,ids){
 const keys=new Set();
 for(const edge of edges){
  if(!object(edge)||!taskId(edge.from)||!taskId(edge.to)||!text(edge.kind)||!text(edge.source)||!ids.has(edge.from))throw Error('INVALID_MANIFEST_EDGES');
  const key=edgeKey(edge);if(keys.has(key))throw Error('INVALID_MANIFEST_EDGES');keys.add(key);
 }
 return keys;
}
function inspectGaps(gaps){
 for(const gap of gaps)if(!object(gap)||typeof gap.code!=='string'||!/^[A-Z][A-Z0-9_]{0,79}$/.test(gap.code)||gap.taskId!==undefined&&!taskId(gap.taskId))throw Error('INVALID_MANIFEST_GAPS');
}
function validateCollected(bundle,{ids,inspected},edges){
 if(!ids.size||!ids.has(String(bundle.rootTaskId))||bundle.gaps.length)throw Error('MANIFEST_COVERAGE_UNPROVEN');
 const expectedEdges=new Set(),content=new Set(bundle.contentGaps.map(gapKey));
 for(const {task,inspection}of inspected){
  if(inspection.gaps.length||!object(task.coverage)||['parent','children','related','gantt','files'].some(key=>task.coverage[key]!=='COMPLETE'))throw Error('MANIFEST_CONTEXT_UNPROVEN');
  for(const ref of inspection.references){
   if(!ids.has(ref.id))throw Error('MANIFEST_GRAPH_UNCLOSED');
   expectedEdges.add(edgeKey({from:task.taskId,to:ref.id,kind:ref.kind,source:ref.source}));
  }
  if(inspection.contentGaps.some(gap=>!content.has(gapKey(gap))))throw Error('MANIFEST_CONTENT_GAPS_UNPROVEN');
 }
 if(edges.size!==expectedEdges.size||[...edges].some(key=>!expectedEdges.has(key)))throw Error('MANIFEST_GRAPH_UNCLOSED');
}
export function validateBundle(bundle){
 if(!headerValid(bundle))throw Error('INVALID_MANIFEST');
 if(bundle.schemaVersion===2){
  const ids=inspectSources(bundle.sources);
  for(const task of bundle.tasks)if(!ids.has('bitrix:group16:task:'+String(task.taskId)))throw Error('MANIFEST_SOURCE_MISSING');
 }
 const cards=inspectCards(bundle.tasks),edges=inspectEdges(bundle.edges,cards.ids);
 inspectGaps(bundle.gaps);inspectGaps(bundle.contentGaps);
 if(bundle.status==='COLLECTED')validateCollected(bundle,cards,edges);
 return bundle;
}
export async function readBundle(candidate,options){
 const file=await reportPath(candidate,options);if(path.basename(file)!=='manifest.json')throw Error('INVALID_MANIFEST_PATH');
 return validateBundle(JSON.parse(await readFile(file,'utf8')));
}
