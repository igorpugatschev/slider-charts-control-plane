import {lookup} from './qa-knowledge/lookup.mjs';

const [command,...args]=process.argv.slice(2);
const keys=new Map([['--feature','featureId'],['--case','caseId'],['--task','taskId'],['--phase','phase']]);
const query={};
if(!(command==='status'&&!args.length||command==='bundle'&&args.length&&args.length%2===0))
  throw Error('Использование: status | bundle --feature ID | --case ID | --task ID [--phase PHASE]');
for(let i=0;i<args.length;i+=2){
  const key=keys.get(args[i]);
  if(!key||key in query)throw Error('INVALID_QUERY');
  query[key]=args[i+1];
}
console.log(JSON.stringify(await lookup(query),null,2));
