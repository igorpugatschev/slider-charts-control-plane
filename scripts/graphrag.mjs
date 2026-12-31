import {inspect,projects,versions,search} from './graphrag/sources.mjs';
import {memory} from './graphrag/memory.mjs';
import {contracts} from './graphrag/contracts.mjs';
import {impact} from './graphrag/impact.mjs';
import {evaluate} from './graphrag/evaluate.mjs';

const [command,...args] = process.argv.slice(2);
function main() {
  if(command==='evaluate'&&!args.length){
    const answer=evaluate();
    if(answer.error) process.exitCode=1;
    return answer;
  }
  if(command==='impact' && args[0]==='--task' && /^[1-9]\d{0,14}$/.test(args[1]) &&
    (args.length===2 || (args.length===3 && args[2]==='--first'))) return impact(args[1],args[2]==='--first');
  if(command==='contracts'){
    const answer=contracts(args);
    if(answer.rejected.length) process.exitCode=1;
    return answer;
  }
  if(command==='task' && (args.length===1 || (args.length===3 && args[1]==='--manifest')))
    return memory({taskId:args[0]},args[2]);
  if(command==='feature' && args.length===1) return memory({featureId:args[0]});
  if(command==='case' && args.length===1) return memory({caseId:args[0]});
  if(command==='search' && projects.includes(args[0]) && args[1]) {
    const answer = search(args[0],[args.slice(1).join(' ')]);
    if(!answer.results.length) process.exitCode=1;
    return answer;
  }
  if(['doctor','bootstrap','status','ensure'].includes(command)) {
    if(command==='ensure' && !args.length) throw Error();
    const names = args.length ? [...new Set(args)] : projects;
    if(names.some(n=>!projects.includes(n))) throw Error();
    const runtime = versions();
    // У извлечения уже есть два рабочих процесса. Не совмещаем тяжёлые сборки.
    const sources = names.map(name=>inspect(name,['bootstrap','ensure'].includes(command)));
    const gaps = sources.filter(s=>s.status!=='CURRENT').map(s=>s.name);
    if(runtime.graphify!==runtime.required) gaps.push('Проверить .venv и requirements-tools.txt');
    if(gaps.length) process.exitCode=1;
    return {runtime,sources,gaps};
  }
  throw Error();
}
try { console.log(JSON.stringify(await main(),null,2)); }
catch { console.error('Проверьте команду и аргументы: docs/slider-diagram-autotests/graphrag.md'); process.exitCode=2; }
