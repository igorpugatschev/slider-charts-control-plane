#!/usr/bin/env node
import {mkdir,readFile,writeFile} from 'node:fs/promises';import path from 'node:path';import {randomUUID,createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {parseTask,collectContext} from './bitrix/context.mjs';
import {buildManifestV2} from './bitrix/source-model.mjs';
import {compareManifests} from './bitrix/delta.mjs';
import {openBitrixBrowser} from './bitrix/browser.mjs';
import {readTaskContext} from './bitrix/api.mjs';
import {ROOT,reportPath,readBundle,validateBundle} from './bitrix/paths.mjs';
import {ensureRuntime} from './slider-context/runtime.mjs';

const CAPTURE_FLAGS=['--context-home','--scope','--session-id'];

// Сводка коллекции для памяти: только идентификаторы и хеши источников.
// Полный текст карточки и чата в память не копируется — он остаётся в immutable-манифесте.
function collectionSummary(manifest){
 return {
  contract:manifest.contract,rootTaskId:manifest.rootTaskId,portal:manifest.portal,runId:manifest.runId,
  inventoryStatus:manifest.inventoryStatus,requirementsReadiness:manifest.requirementsReadiness,
  sources:manifest.sources.map(source=>({
   sourceId:source.sourceId,kind:source.kind,required:source.required,
   metadataSha256:source.metadataSha256,contentSha256:source.contentSha256,
   materializationStatus:source.materialization.status
  }))
 };
}

export function parseArgs(args){
 const [action,target,...flags]=args;if(!['fetch','login','get','validate','delta','materialize','readiness','fetch-media'].includes(action)||!target)throw Error('USAGE');
 const names=['--max-depth','--max-tasks','--concurrency','--profile','--env-path','--channel','--task','--previous','--previous-sha256','--context-home','--scope','--session-id','--assessment','--max-bytes','--media'];
 const options={};for(let i=0;i<flags.length;i+=2){const name=flags[i],value=flags[i+1];if(!value||!names.includes(name)||Object.hasOwn(options,name))throw Error('INVALID_ARGS');options[name]=value;}
 if(action==='validate'&&flags.length||action==='get'&&flags.length&&(flags.length!==2||flags[0]!=='--task')||!['get','delta'].includes(action)&&options['--task'])throw Error('INVALID_ARGS');
 if(action==='delta'){
  if(!options['--previous']||Object.keys(options).some(name=>!['--previous','--previous-sha256'].includes(name)))throw Error('INVALID_ARGS');
 }else if(options['--previous']!==undefined||options['--previous-sha256']!==undefined)throw Error('INVALID_ARGS');
 // readiness сравнивает decisions с текущим манифестом: без assessment сравнивать нечего.
 if(action==='readiness'){
  if(!options['--assessment']||Object.keys(options).some(name=>name!=='--assessment'))throw Error('INVALID_ARGS');
 }else if(options['--assessment']!==undefined)throw Error('INVALID_ARGS');
 if(action==='fetch-media'&&Object.keys(options).some(name=>!['--profile','--env-path','--channel','--max-bytes'].includes(name)))throw Error('INVALID_ARGS');
 if(action==='materialize'&&Object.keys(options).some(name=>!['--media'].includes(name)))throw Error('INVALID_ARGS');
 if(options['--task']&&!/^[1-9]\d*$/.test(options['--task'])||options['--previous-sha256']&&!/^[a-f\d]{64}$/.test(options['--previous-sha256']))throw Error('INVALID_ARGS');
 for(const [name,min,max]of [['--max-depth',0,16],['--max-tasks',1,200],['--concurrency',1,8],['--max-bytes',1,1024*1024*1024]])if(options[name]!==undefined&&(!/^\d+$/.test(options[name])||Number(options[name])<min||Number(options[name])>max))throw Error('INVALID_LIMIT');
 // Захват в память включается только всеми тремя параметрами сразу: половина набора дала бы
 // неполный контракт и молчаливое расхождение между манифестом и ревизией памяти.
 const capture=CAPTURE_FLAGS.filter(name=>options[name]!==undefined);
 if(capture.length&&capture.length!==CAPTURE_FLAGS.length)throw Error('INVALID_CAPTURE_ARGS');
 if(capture.length&&action!=='fetch')throw Error('INVALID_ARGS');
 if(capture.length&&(!options['--scope'].startsWith('task:slider-diagram:')||!options['--session-id'].trim()))throw Error('INVALID_CAPTURE_ARGS');
 return {action,target,options};
}
async function loadManifest(candidate){
 const file=await reportPath(candidate);if(path.basename(file)!=='manifest.json')throw Error('INVALID_MANIFEST_PATH');
 const raw=await readFile(file,'utf8');
 return {file,sha256:createHash('sha256').update(raw).digest('hex'),manifest:validateBundle(JSON.parse(raw))};
}
export async function main(args=process.argv.slice(2),dependencies={open:openBitrixBrowser,read:readTaskContext}){
 const {action,target,options}=parseArgs(args);
 if(action==='delta'){
  const current=await loadManifest(target),previous=await loadManifest(options['--previous']);
  if(options['--previous-sha256']&&options['--previous-sha256']!==previous.sha256)throw Error('DELTA_PREVIOUS_HASH_MISMATCH');
  const delta=compareManifests(current.manifest,previous.manifest,{previousSha256:previous.sha256});
  return {exitCode:0,result:{...delta,currentManifestPath:current.file,currentManifestSha256:current.sha256,previousManifestPath:previous.file}};
 }
 if(action==='readiness'){
  const current=await loadManifest(target);
  const raw=await readFile(options['--assessment'],'utf8');
  const assessment=JSON.parse(raw);
  const {computeReadiness}=await import('./bitrix/readiness.mjs');
  const readiness=computeReadiness({manifest:current.manifest,assessment});
  return {exitCode:readiness.state==='READY'?0:2,result:{...readiness,manifestPath:current.file,assessmentSha256:createHash('sha256').update(raw).digest('hex')}};
 }
 if(action==='fetch-media'){
  const task=parseTask(target);
  const {fetchTaskMedia}=await import('./bitrix/intake-media.mjs');
  const outputDir=await reportPath(path.join('.reports','bitrix-media'));
  const media=await fetchTaskMedia(task,{profile:options['--profile'],envPath:options['--env-path'],channel:options['--channel'],outputDir,maxBytes:options['--max-bytes']?Number(options['--max-bytes']):undefined});
  const counts={};for(const file of media.files)counts[file.status]=(counts[file.status]??0)+1;
  return {exitCode:0,result:{status:'MEDIA_READY',taskId:task,runId:media.runId,manifestPath:path.join(media.output_dir,'manifest.json'),summary:{total:media.files.length,counts},requirementsReadiness:'NOT_ASSESSED'}};
 }
 if(action==='materialize'){
  const current=await loadManifest(target);
  const manifestDir=path.dirname(current.file);
  const blobDir=path.join(manifestDir,'blobs');
  const {materializeManifest,applyMediaManifest}=await import('./bitrix/materialize.mjs');
  let mediaManifest=null;
  if(options['--media']){
   const mediaFile=await reportPath(options['--media']);
   if(path.basename(mediaFile)!=='manifest.json')throw Error('INVALID_MEDIA_MANIFEST_PATH');
   mediaManifest=JSON.parse(await readFile(mediaFile,'utf8'));
  }
  const materialized=await materializeManifest({manifest:current.manifest,blobDir,mediaManifest});
  const out=path.join(manifestDir,'manifest.materialized.json');
  await writeFile(out,JSON.stringify({...current.manifest,sources:materialized.sources},null,2)+'\n',{mode:0o600});
  return {exitCode:0,result:{status:'MATERIALIZED',manifestPath:out,blobDir,requirementsReadiness:materialized.summary.requirementsReadiness,summary:materialized.summary,results:materialized.results,unmatched:materialized.unmatched??[]}};
 }
 if(action==='get'||action==='validate'){
  const b=await readBundle(target);
  if(action==='get'){
   if(options['--task']){const task=b.tasks.find(t=>t.taskId===options['--task']);if(!task)throw Error('TASK_NOT_IN_MANIFEST');return {exitCode:0,result:{status:'TASK_CONTEXT',taskId:task.taskId,manifestStatus:b.status,task,requirementsReadiness:'NOT_ASSESSED'}};}
   return {exitCode:0,result:b};
  }
  const status=b.status==='COLLECTED'&&!b.gaps.length?'COMPLETE_METADATA':'INCOMPLETE';
  return {exitCode:status==='COMPLETE_METADATA'?0:2,result:{status,requirementsReadiness:'NOT_ASSESSED',taskCount:b.tasks.length,gaps:b.gaps,contentGaps:b.contentGaps??[]}};
 }
 const task=parseTask(target);
 let capture=null;
 if(CAPTURE_FLAGS.every(name=>options[name]!==undefined)){
  const runtime=await ensureRuntime({home:options['--context-home']});
  try{
   const started=await runtime.client.startRefresh({operationId:randomUUID(),sessionId:options['--session-id'],scopeId:options['--scope'],sourceId:`bitrix:group16:task:${task}`,kind:'BITRIX_TASK'});
   capture={...runtime,started};
  }catch(error){
   // Собственный сервис закрывается, иначе процесс остаётся с открытым loopback-сокетом.
   if(runtime.service)await runtime.service.close();
   throw error;
  }
 }
 const opened=await dependencies.open({taskId:task,profile:options['--profile'],envPath:options['--env-path'],channel:options['--channel'],headed:action==='login',manual:action==='login'});
 let bundle;
 try{
  if(action==='login')return {exitCode:0,result:{status:'AUTHENTICATED',taskId:task}};
  bundle=await collectContext({task,readTask:id=>dependencies.read(opened.session,id),maxDepth:Number(options['--max-depth']??8),maxTasks:Number(options['--max-tasks']??100),concurrency:Number(options['--concurrency']??3)});
 }finally{await opened.close();}
 const runId=randomUUID(),generatedAt=new Date().toISOString();
 const bundleV2=buildManifestV2(bundle,{runId,generatedAt});
 const file=await reportPath(path.join('.reports','bitrix-context',String(task),runId,'manifest.json'));
 const data=JSON.stringify(bundleV2,null,2)+'\n';await mkdir(path.dirname(file),{recursive:true,mode:0o700});await writeFile(file,data,{flag:'wx',mode:0o600});
 const manifestSha256=createHash('sha256').update(data).digest('hex');
 let receipt=null;
 if(capture){
  try{
   const client=capture.client,sessionId=options['--session-id'],scopeId=options['--scope'];
   const content=JSON.stringify(collectionSummary(bundleV2));
   if(bundleV2.status==='COLLECTED'){
    const scope=await client.listContext({scopeId});
    const appended=await client.append({operationId:randomUUID(),sessionId,scopeId,itemId:`collection:${runId}`,kind:'collection',provenance:`bitrix:manifest:${manifestSha256}`,content,expectedRevision:scope.revision});
    await client.finishRefresh({operationId:randomUUID(),sessionId,attemptId:capture.started.attemptId,status:'SUCCESS',contentSha256:createHash('sha256').update(content).digest('hex'),revisionId:appended.revisionId});
    const snapshot=await client.snapshot({operationId:randomUUID(),sessionId,scopeId,expectedRevision:appended.scopeRevision});
    receipt={status:'CAPTURED',storeId:appended.storeId,scopeId,collectionRevisionId:appended.revisionId,snapshotId:snapshot.snapshotId,eventId:appended.eventId,attemptId:capture.started.attemptId};
   }else{
    const first=bundleV2.gaps[0];
    const gap=typeof first==='string'?first:(first?.code??'INCOMPLETE_COLLECTION');
    await client.finishRefresh({operationId:randomUUID(),sessionId,attemptId:capture.started.attemptId,status:'FAILED',gap});
    receipt={status:'INCOMPLETE',scopeId,attemptId:capture.started.attemptId,gap};
   }
  }finally{
   if(capture.service)await capture.service.close();
  }
 }
 const exitCode=bundleV2.status==='COLLECTED'?0:2;
 // Успешный fetch обязан оставить квитанцию: иначе память и манифест разошлись незаметно.
 if(exitCode===0&&capture&&!receipt?.snapshotId)throw Error('CONTEXT_RECEIPT_MISSING');
 return {exitCode,result:{status:bundleV2.status,runId,generatedAt,rootTaskId:task,manifestPath:file,sha256:manifestSha256,sourceCount:bundleV2.sources.length,taskCount:bundleV2.tasks.length,edgeCount:bundleV2.edges.length,gaps:bundleV2.gaps,contentGapCount:bundleV2.contentGaps.length,requirementsReadiness:'NOT_ASSESSED',contextReceipt:receipt}};
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
 try{const {exitCode,result}=await main();console.log(JSON.stringify(result));process.exitCode=exitCode;}
 catch(error){console.log(JSON.stringify({status:'BLOCKED',code:/^[A-Z_0-9]+$/.test(error.message)?error.message:'READ_FAILED'}));process.exitCode=1;}
}
