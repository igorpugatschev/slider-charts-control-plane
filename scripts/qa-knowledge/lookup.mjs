import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';

const run=promisify(execFile);
const workspace=fileURLToPath(new URL('../../../',import.meta.url));
async function git(cwd,...args){
  const {stdout}=await run('git',args,{cwd,timeout:10000,windowsHide:true,
    env:{...process.env,GIT_TERMINAL_PROMPT:'0',GCM_INTERACTIVE:'Never'}});
  return stdout.trim();
}

async function snapshot(dir){
  try {
    const sha=await git(dir,'rev-parse','HEAD');
    try {
      const remote=(await git(dir,'ls-remote','origin','refs/heads/main')).split(/\s/)[0];
      if(remote)return {sha,status:sha===remote?'CURRENT':'STALE'};
    } catch { /* Локальный снимок доступен и без GitLab. */ }
    return {sha,status:'UNVERIFIED'};
  } catch {return {status:'UNAVAILABLE'};}
}

function validate(query){
  const patterns={featureId:/^[a-z0-9-]{1,80}$/,caseId:/^[A-Z][A-Z0-9-]{1,99}$/,
    taskId:/^[1-9]\d{0,14}$/,phase:/^[a-z-]{1,48}$/};
  for(const [name,value] of Object.entries(query)){
    if(!Object.hasOwn(patterns,name)||typeof value!=='string'||!patterns[name].test(value))throw Error('INVALID_QUERY');
  }
}

async function pages(dir,sha,gaps,details){
  const paths=(await git(dir,'ls-tree','-r','--name-only',sha,'--','docs/features')).split('\n');
  const entries=[];
  for(const path of paths.filter(p=>/^docs\/features\/[a-z0-9-]+\.md$/.test(p))){
    try {
      const text=await git(dir,'show',`${sha}:${path}`);
      const blocks=[...text.matchAll(/^```json\r?\n([\s\S]*?)^```[ \t]*\r?$/gm)];
      if(blocks.length!==1)throw Error();
      const rows=JSON.parse(blocks[0][1]);
      if(!Array.isArray(rows)||!rows.length)throw Error();
      const page=rows.map(({id,status,case_ids,source,statement,applies_to,last_verified})=>{
        if(!/^[A-Z][A-Z0-9-]+$/.test(id)||!['accepted','observation','gap','superseded'].includes(status)||
          ![source,statement,applies_to].every(x=>typeof x==='string'&&x.trim())||
          !Array.isArray(case_ids)||!case_ids.every(x=>typeof x==='string'&&/^[A-Z][A-Z0-9-]+$/.test(x)))throw Error();
        const row={id,status,caseIds:case_ids,source:'docs',path,sha};
        if(details) Object.assign(row,{statement,applies_to,last_verified,reference:source});
        return row;
      });
      entries.push(...page);
    } catch {gaps.push(`INVALID_PAGE:${path}`);}
  }
  const seen=new Set(),conflicts=new Set();
  for(const row of entries){
    if(seen.has(row.id))conflicts.add(row.id);
    seen.add(row.id);
  }
  for(const id of conflicts)gaps.push(`CONFLICT:${id}`);
  return entries.map(row=>conflicts.has(row.id)?{...row,status:'conflict'}:row);
}

async function stages(query,client,items){
  try {
    if(client===undefined)client=(await import('../slider-context/runtime.mjs')).existingClient();
    if(!client)return {status:'UNAVAILABLE'};
    if(!query.taskId){await client.health();return {status:'AVAILABLE'};}
    const scopeId=`task:slider-diagram:${query.taskId}`;
    const result=await client.listStages({scopeId});
    for(const {runId,phase,status} of result.stages){
      if(!query.phase||query.phase===phase)items.push({id:runId,phase,status,source:'context',path:scopeId});
    }
    return {status:'AVAILABLE'};
  } catch {return {status:'UNAVAILABLE'};}
}

export async function lookup(query={}, {base=workspace,client,details=false,roots={}}={}){
  validate(query);
  const docs=roots.docs??join(base,'slider-charts-qa-docs'),tests=roots.tests??join(base,'charts-autotests');
  const items=[],gaps=[];
  const [wiki,catalog,context]=await Promise.all([snapshot(docs),snapshot(tests),stages(query,client,items)]);
  const freshness={docs:wiki,tests:catalog,context};
  for(const [key,value] of Object.entries(freshness)){
    if(!['CURRENT','AVAILABLE'].includes(value.status))gaps.push(`${key}:${value.status}`);
  }
  if(!Object.keys(query).length)return {items,gaps,freshness};
  const ids=new Set(query.caseId?[query.caseId]:[]);
  if(wiki.sha&&(query.featureId||query.caseId||details)){
    for(const row of await pages(docs,wiki.sha,gaps,details)){
      if(details&&query.taskId&&!query.featureId&&!new RegExp(`(?<!\\d)${query.taskId}(?!\\d)`).test([row.id,row.applies_to,row.statement,row.reference].join(' ')))continue;
      if(query.featureId&&row.path!==`docs/features/${query.featureId}.md`)continue;
      if(query.caseId&&!row.caseIds.includes(query.caseId))continue;
      items.push(row);
      for(const id of row.caseIds)ids.add(id);
    }
    if(!items.some(x=>x.source==='docs'))gaps.push('NO_WIKI_MATCH');
  }
  if(catalog.sha)for(const id of ids){
    try {
      const paths=await git(tests,'grep','-lz','-E',`(^|[^A-Za-z0-9-])${id}([^A-Za-z0-9-]|$)`,catalog.sha,'--','product-tests','shared-tests');
      for(const file of paths.split('\0').filter(Boolean))items.push({id,source:'tests',status:'REFERENCE',sha:catalog.sha,path:file.slice(catalog.sha.length+1)});
    } catch {gaps.push(`CASE_NOT_CONFIRMED:${id}`);}
  }
  if(!items.length)gaps.push('NOT_FOUND');
  return {items,gaps,freshness};
}
