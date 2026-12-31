import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {ROOT,repositoryPaths} from '../graphify/paths.mjs';
import {git,memory} from './memory.mjs';
import {inspect} from './sources.mjs';

const mappings=JSON.parse(readFileSync(join(ROOT,'configs/graphrag/impact.json')));
export async function impact(taskId,first){
  const result={taskId,mode:first?'FULL_RESEARCH':'RETEST',candidates:[],gaps:['DYNAMIC_RUNTIME_REQUIRED']};
  const rule=mappings.find(r=>r.task===taskId);
  if(!rule){
    result.gaps.push('UNKNOWN_REVISION_PAIR','UNKNOWN_BUILD_SHA');
    return result;
  }
  const {repo,base,head,path,test,feature,symbol,build,buildSha}=rule;
  Object.assign(result,{repo,base,head,feature,build,buildSha});
  if(!buildSha) result.gaps.push('UNKNOWN_BUILD_SHA');
  const {graph,...source}=inspect(repo,false,true);
  result.source=source;
  if(!graph||source.dirty){result.gaps.push('NO_CLEAN_GRAPH');return result;}
  try {
    const cwd=repositoryPaths(repo).source;
    git(cwd,'merge-base','--is-ancestor',head,source.sha);
    result.files=git(cwd,'diff','--name-only',base,head,'--').split('\n');
    const added=(file,value)=>git(cwd,'diff','--no-ext-diff','-U0',base,head,'--',file)
      .split('\n').some(l=>l.startsWith('+')&&l.includes(value));
    const node=graph.nodes.find(n=>n.source_file===path&&n.label===`.${symbol}()`);
    if(!node||!added(path,rule.added)||!added(test,rule.assertion)) throw Error();
    const text=git(cwd,'show',`${source.sha}:${path}`).split('\n');
    const start=Number(node.source_location.slice(1))-1;
    if(!text[start]?.includes(symbol)||!text.slice(start,start+25).some(l=>l.includes(rule.added))) throw Error();
    result.evidence={path,symbol,node:node.id,line:node.source_location,test,assertion:rule.assertion};
  } catch {result.gaps.push('DIFF_OR_SYMBOL_UNCONFIRMED');return result;}
  const {facts,gaps}=await memory({taskId});
  result.gaps.push(...gaps);
  for(const fact of facts.filter(f=>f.id===rule.caseId&&f.build===build)){
    const {platform,host,product,sha,path:report,id}=fact;
    const scope={platform,host,product,sha,report};
    result.candidates.push({...scope,priority:1,caseId:id,reason:fact.requirement},
      {...scope,priority:2,caseId:null,gap:'COVERAGE_REQUIRED',reason:rule.risk});
  }
  if(!result.candidates.length) result.gaps.push('CASE_EVIDENCE_MISSING');
  return result;
}
