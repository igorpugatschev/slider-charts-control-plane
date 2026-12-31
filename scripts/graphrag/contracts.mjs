import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {ROOT,repositoryPaths} from '../graphify/paths.mjs';
import {anchorNodeProblems} from '../graphify-overlay.mjs';
import {inspect} from './sources.mjs';
import {git} from './memory.mjs';

const spec=JSON.parse(readFileSync(join(ROOT,'configs/graphrag/contracts.json')));

export function endpoint(id,end,source){
  const [key,file,label,line,surface,literal]=end;
  const {name,sha,fingerprint,graph}=source;
  if(!graph||source.status!=='CURRENT') throw Error(`${name}: INDEX_UNAVAILABLE`);
  if(source.dirty||sha!==spec.revisions[key]||graph.graph.source_fingerprint.sha256!==fingerprint)
    throw Error(`${name}: SOURCE_CHANGED`);
  const matches=graph.nodes.filter(n=>n.source_file===file&&n.label===label&&n.source_location===`L${line}`);
  if(matches.length!==1) throw Error(`${name}: NODE_MISMATCH`);
  const node=matches[0].id;
  const problems=anchorNodeProblems(id,name,new Map([[node,matches[0]]]),{node,line,file},'node');
  if(problems.length) throw Error(`${name}: NODE_MISMATCH`);
  const root=repositoryPaths(name).source;
  const text=readFileSync(join(root,file),'utf8').replaceAll('\r\n','\n');
  if(text.trim()!==git(root,'show',`${sha}:${file}`)||!text.split('\n')[surface-1]?.includes(literal))
    throw Error(`${name}: LINE_MISMATCH`);
  return {name,sha,fingerprint,node,file,line,surface,literal};
}

export function contracts(ids){
  const sources=new Map(),edges=[],rejected=[];
  const selected=spec.contracts.filter(c=>!ids.length||ids.includes(c.id));
  if(ids.some(id=>!selected.some(c=>c.id===id))) throw Error();
  for(const {id,scope,ends} of selected){
    try {
      const endpoints=ends.map(end=>{
        const name=`slider-charts-${end[0]}`;
        if(!sources.has(name)) sources.set(name,inspect(name,false,true));
        return endpoint(id,end,sources.get(name));
      });
      edges.push({id,scope,endpoints,kind:'STATIC',runtime:'NOT_RUN'});
    } catch(e) {
      rejected.push({id,reason:/^slider-charts-[a-z-]+: [A-Z_]+$/.test(e.message)?e.message:'EVIDENCE_UNAVAILABLE'});
    }
  }
  return {edges,rejected};
}
