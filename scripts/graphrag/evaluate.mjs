import {readFileSync} from 'node:fs';
import {search} from './sources.mjs';

function score({expected,hits,status}){
  if(['AMBIGUOUS','NO_MATCH'].includes(expected[0])) return {refusal:Number(status===expected[0])};
  const ranked=status==='OK'?hits:[];
  const first=ranked.slice(0,5);
  const index=first.findIndex(id=>expected.includes(id));
  const recall=list=>expected.filter(id=>list.includes(id)).length/expected.length;
  return {recall5:recall(first),mrr5:index<0?0:1/(index+1),full:recall(ranked)};
}
export function metrics(rows){
  const values=rows.map(score);
  const out={count:rows.length};
  for(const key of ['recall5','mrr5','full','refusal']){
    const nums=values.map(v=>v[key]).filter(Number.isFinite);
    if(nums.length) out[key]=nums.reduce((a,b)=>a+b,0)/nums.length;
  }
  return out;
}
function summary(rows){
  const categories={};
  for(const group of new Set(rows.map(r=>r.category)))
    categories[group]=metrics(rows.filter(r=>r.category===group));
  const misses=rows.filter(r=>{
    const s=score(r);
    return s.refusal===0||s.recall5<1;
  }).map(({group,q,expected,hits,status})=>({group,q,status,missing:expected.filter(e=>!hits.slice(0,5).includes(e))}));
  return {...metrics(rows),categories,misses};
}
const repo=k=>k==='charts-autotests'?k:`slider-charts-${k}`;
export function evaluate(){
  const data=JSON.parse(readFileSync(new URL('../../configs/graphrag/questions.json',import.meta.url)));
  const rows=[];
  for(const [split,groups] of Object.entries(data)) for(const [group,list] of Object.entries(groups)){
    const names=group.split('+').map(repo);
    for(const [q,...targets] of list){
      const category=names.length>1?'cross':targets.length>5?'collection':
        ['NO_MATCH','AMBIGUOUS'].includes(targets[0])?targets[0]:
        /^\d+$|^[A-Z]+.*-\d+$/.test(q)?'id':q.includes(' ')?'text':q.includes('/')?'path':'symbol';
      const expected=category===targets[0]?targets:targets.map((path,i)=>`${names[i%names.length]}:${path}`);
      rows.push({group,names,split,q,expected,category});
    }
  }
  const output={sources:{}};
  for(const variant of ['baseline','current']){
    const start=Date.now();
    const batch=rows.map(row=>({...row,hits:[],status:'OK'}));
    for(const name of new Set(rows.flatMap(r=>r.names))){
      const selected=batch.filter(r=>r.names.includes(name));
      const {source,results}=search(name,selected.map(r=>r.q),variant==='baseline');
      const identity=[source.sha,source.fingerprint,source.dirty];
      if(!results.length||(output.sources[name]&&output.sources[name].join()!==identity.join()))
        return {error:'SNAPSHOT_UNAVAILABLE_OR_CHANGED',name,source};
      output.sources[name]=identity;
      results.forEach(({status,hits},i)=>{
        const row=selected[i];
        if(status!=='OK') row.status=status;
        for(const {path} of hits){
          const id=`${name}:${path}`;
          if(!row.hits.includes(id)) row.hits.push(id);
        }
      });
    }
    output[variant]={ms:Date.now()-start,bytes:Buffer.byteLength(JSON.stringify(batch.map(r=>r.hits))),
      tune:summary(batch.filter(r=>r.split==='tune')),control:summary(batch.filter(r=>r.split==='control'))};
  }
  return {...output,nodePeakKiB:process.resourceUsage().maxRSS};
}
