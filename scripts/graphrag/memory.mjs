import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import {lookup} from '../qa-knowledge/lookup.mjs';
import {ROOT,repositoryPaths} from '../graphify/paths.mjs';
import {readBundle} from '../bitrix/paths.mjs';

const catalog=JSON.parse(readFileSync(join(ROOT,'configs/graphrag/memory.json')));
export function git(cwd,...args){
  return execFileSync('git',args,{cwd,encoding:'utf8',stdio:['ignore','pipe','ignore'],windowsHide:true}).trim();
}
function root(name){
  try {return repositoryPaths(name).source;}
  catch {return join(ROOT,'.reports','missing',name);}
}
function safeLink(value){
  return /^https:\/\/(?:gitlab\.example\.internal|tracker\.example\.internal)\/[\w./%-]+(?:\?IM_TASK=chat\d+&IM_MESSAGE=\d+)?$/.test(value);
}
export function wikiRecord(row,gaps){
  const {reference,last_verified:date,...rest}=row;
  const valid=/^\d{4}-\d\d-\d\d$/.test(date)&&Number.isFinite(Date.parse(date))&&
    new Date(date).toISOString().startsWith(date)&&safeLink(reference);
  if(!valid) gaps.push(`INVALID_SOURCE_OR_DATE:${row.id}`);
  return {...rest,date,reference:safeLink(reference)?reference:null,
    statement:row.statement.replace(/https?:\/\/\S+/g,'[ссылка]'),
    applies_to:row.applies_to.replace(/https?:\/\/\S+/g,'[ссылка]'),
    trusted:valid&&row.status==='accepted'};
}
async function bitrix(task,file,gaps){
  if(!file){gaps.push('bitrix:NOT_READ');return;}
  try {
    const b=await readBundle(file);
    if(!b.tasks.some(t=>t.taskId===task)) throw Error();
    if(b.status!=='COLLECTED'||b.contentGaps?.length) gaps.push('bitrix:PARTIAL');
    return {id:`bitrix:group16:task:${task}`,status:b.status,requirements:'NOT_ASSESSED',
      gaps:b.gaps.length,contentGaps:b.contentGaps?.length??0};
  } catch {gaps.push('bitrix:INVALID_OR_MISSING');}
}
export async function memory(query,file,roots={docs:root('slider-charts-qa-docs'),tests:root('charts-autotests')}){
  const {items,gaps,freshness}=await lookup(query,{details:true,roots});
  const wiki=items.filter(i=>i.source==='docs').map(i=>wikiRecord(i,gaps));
  const cases=items.filter(i=>i.source==='tests'&&(!query.caseId||query.caseId===i.id));
  const history=items.filter(i=>i.source==='context');
  const groups=catalog.filter(g=>query.taskId?g.task===query.taskId:query.caseId?
    g.records.some(r=>r.id===query.caseId):g.feature===query.featureId);
  const facts=[],reports=[],acceptance=[];
  const tasks=new Set(groups.map(g=>g.task));
  if(query.taskId) tasks.add(query.taskId);
  const sha=freshness.tests.sha;
  if(sha) {
    const files=git(roots.tests,'ls-tree','-rz',sha,'--','docs/qa','docs/bugs','docs/qa-tasks').split('\0');
    const texts=new Map();
    for(const entry of files){
      const match=/^100(?:644|755) blob ([a-f0-9]+)\t([\s\S]+\.md)$/.exec(entry);
      if(!match) continue;
      const [,blob,path]=match;
      const name=path.slice(path.lastIndexOf('/')+1);
      if(![...tasks].some(id=>new RegExp(`(?:^|[-_. ])${id}(?!\\d)`).test(name))) continue;
      const report={repo:'charts-autotests',sha,path,blob,kind:'reference'};
      reports.push(report);
      try {
        const text=git(roots.tests,'show',`${sha}:${path}`);
        texts.set(path,text);
        const id=/^\*\*([A-Z][A-Z0-9-]{1,80}-\d{8})\.\*\*/m.exec(text)?.[1];
        if(id) report.protocolId=id;
      } catch {gaps.push(`UNREADABLE_REPORT:${path}`);}
    }
    for(const {records,blobs,...scope} of groups) for(const {hosts,...record} of records){
      if(query.caseId&&record.id!==query.caseId) continue;
      const evidence=reports.find(r=>r.path===record.path);
      if(!evidence||!texts.get(record.path)?.includes(record.basis)){
        gaps.push(`BROKEN_LINK:${record.id}`);continue;
      }
      if(blobs?.[record.path]!==evidence.blob){
        gaps.push(`EVIDENCE_CHANGED:${record.id}`);continue;
      }
      for(const host of hosts) facts.push({...evidence,...scope,...record,host});
    }
  }
  for(const row of wiki){
    if(!row.reference?.startsWith('https://gitlab.example.internal/autotests/charts-autotests/')) continue;
    const match=row.reference.match(/\/-\/blob\/(main|[0-9a-f]{7,40})\/(.+)$/);
    if(!sha||!match){
      row.trusted=false;gaps.push(`UNVERIFIED_LINK:${row.id}`);continue;
    }
    try {
      const path=decodeURIComponent(match[2]);
      if(git(roots.tests,'cat-file','-t',`${match[1]==='main'?sha:match[1]}:${path}`)!=='blob') throw Error();
    } catch {row.trusted=false;gaps.push(`BROKEN_LINK:${row.id}`);}
  }
  const control=git(ROOT,'rev-parse','HEAD');
  const lines=git(ROOT,'show',`${control}:PROJECT_STATUS.md`).split('\n');
  for(const task of tasks) lines.forEach((line,i)=>{
    if(new RegExp(`^## .*задача ${task} принят[аы]`).test(line))
      acceptance.push({task,kind:'decision',basis:line.slice(3),repo:'slider-charts-control-plane',path:'PROJECT_STATUS.md',line:i+1,sha:control});
  });
  if(!facts.length) gaps.push('NO_STRUCTURED_RESULTS');
  if(gaps.includes('NOT_FOUND')) gaps.splice(gaps.indexOf('NOT_FOUND'),1,'qa-knowledge:NOT_FOUND');
  const card=query.taskId?await bitrix(query.taskId,file,gaps):undefined;
  return {query,control,freshness,wiki,cases,reports,facts,acceptance,history,card,gaps};
}
