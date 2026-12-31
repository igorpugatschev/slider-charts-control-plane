import {readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {ROOT,declaration,repositoryPaths} from '../graphify/paths.mjs';

export const projects = declaration.repositories;
export function search(name, questions, baseline=false) {
  const {graph,...source} = inspect(name,false,true);
  if(!graph) return {source,results:[]};
  const r = spawnSync(python,['-X','utf8',join(ROOT,'scripts/graphify_search.py')],{
    input:JSON.stringify({nodes:graph.nodes,questions,baseline}),encoding:'utf8',maxBuffer:32*1024*1024,windowsHide:true
  });
  if(r.status!==0) throw Error();
  const nodes = new Map(graph.nodes.map(n=>[n.id,n]));
  const results = JSON.parse(r.stdout).map(({ids,status})=>({status,total:ids.length,
    hits:ids.slice(0,questions.length>1?ids.length:10).map(id=>{
      const n = nodes.get(id);
      return {id,path:n.source_file,line:n.source_location};
    })}));
  return {source,results};
}
export const python = process.env.GRAPHIFY_PYTHON || join(ROOT,'.venv',process.platform==='win32'?'Scripts/python.exe':'bin/python');
// Дедлайном обновления и очисткой дерева процессов управляет graphify-workspace.
const run = (cmd,args) => spawnSync(cmd,args,{cwd:ROOT,encoding:'utf8',windowsHide:true});
export function versions() {
  const version = (cmd,args) => {
    const r = run(cmd,args);
    return r.status===0 ? r.stdout.trim().match(/\d+\.\d+[\w.-]*/)?.[0] : null;
  };
  return {node:process.versions.node,git:version('git',['--version']),python:version(python,['--version']),
    graphify:version(python,['-c',"import importlib.metadata as m; print(m.version('graphifyy'))"]),required:declaration.version};
}

export function inspect(name, refresh=false, load=false) {
  const start = Date.now();
  let fix = 'Проверить имя, Git-копию и source_roots в graphify.local.json';
  const result = {name,status:'FALLBACK_REQUIRED'};
  try {
    const paths = repositoryPaths(name);
    fix = 'Проверить Git и права чтения';
    const head = run('git',['-C',paths.source,'rev-parse','HEAD']);
    if(head.status!==0) throw Error();
    result.sha = head.stdout.trim();
    fix = 'Создать .venv и установить requirements-tools.txt';
    if(!existsSync(python)) throw Error();
    fix = `Проверить зависимости и выполнить node scripts/graphrag.mjs ensure ${name}`;
    const check = run(process.execPath,['scripts/graphify-workspace.mjs',refresh?'--ensure':'--check',name]);
    if(check.status!==0) throw Error();
    const registry = JSON.parse(readFileSync(join(ROOT,declaration.workspace_directory,'registry.json')));
    const entry = registry.repositories.find(r=>r.name===name);
    const read = (file,sha) => {
      const data = readFileSync(file);
      if(createHash('sha256').update(data).digest('hex')!==sha) throw Error();
      return JSON.parse(data);
    };
    if(entry.source_sha!==result.sha || entry.source_root!==paths.source || entry.graph!==paths.graph) throw Error();
    const health = read(entry.health_file,entry.health_sha256);
    const graph = load ? read(paths.graph,entry.graph_sha256) : undefined;
    return {...result,status:'CURRENT',dirty:entry.dirty,fingerprint:entry.source_fingerprint.sha256,
      extraction:entry.extraction_status,counts:health.input_accounting?.counts,nodes:entry.nodes,
      ms:Date.now()-start,graph};
  } catch {
    return {...result,fix,ms:Date.now()-start};
  }
}
