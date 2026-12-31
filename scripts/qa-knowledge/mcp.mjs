import {serveStdio} from '../bitrix/mcp.mjs';
import {lookup} from './lookup.mjs';

const tools=[
  {name:'knowledge_status',description:'Проверить доступность и ревизии источников QA.',
    inputSchema:{type:'object',properties:{},additionalProperties:false}},
  {name:'knowledge_bundle',description:'Найти ссылки на записи QA, сценарии и этапы задачи.',
    inputSchema:{type:'object',properties:{featureId:{type:'string'},caseId:{type:'string'},taskId:{type:'string'},phase:{type:'string'}},additionalProperties:false}}
];

async function handle(request){
  if(!request||!Object.hasOwn(request,'id'))return;
  const {id,method,params}=request;
  const reply={jsonrpc:'2.0',id};
  const error=(code,message)=>({...reply,error:{code,message}});
  if(request.jsonrpc!=='2.0')return error(-32600,'Неверный запрос');
  if(method==='initialize')return {...reply,result:{protocolVersion:'2024-11-05',capabilities:{tools:{}},serverInfo:{name:'qa-knowledge',version:'1.0.0'}}};
  if(method==='ping')return {...reply,result:{}};
  if(method==='tools/list')return {...reply,result:{tools}};
  if(method!=='tools/call')return error(-32601,'Неизвестный метод');
  const tool=tools.find(t=>t.name===params?.name);
  const args=params?.arguments??{};
  if(!tool||typeof args!=='object'||Array.isArray(args)||Object.keys(args).some(k=>!Object.hasOwn(tool.inputSchema.properties,k)))
    return error(-32602,'Неверные параметры');
  try {
    const data=await lookup(args);
    return {...reply,result:{content:[{type:'text',text:JSON.stringify(data)}]}};
  } catch(e){
    if(e.message==='INVALID_QUERY')return error(-32602,'Неверные параметры');
    throw e;
  }
}
await serveStdio({server:{handle}});
