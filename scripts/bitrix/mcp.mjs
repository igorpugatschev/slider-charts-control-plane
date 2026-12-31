#!/usr/bin/env node
/** Тонкий read-only MCP: бизнес-логика, profile/auth и границы файлов остаются в CLI. */
import {spawn as nodeSpawn} from 'node:child_process';
import {StringDecoder} from 'node:string_decoder';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

const root=fileURLToPath(new URL('../../',import.meta.url));
const taskPattern='^(?:[1-9][0-9]*|https://tracker\\.example\\.internal/workgroups/group/16/tasks/task/view/[1-9][0-9]*/)$';
const taskSchema={anyOf:[{type:'integer',minimum:1,maximum:Number.MAX_SAFE_INTEGER},{type:'string',pattern:taskPattern}]};
const numericTaskSchema={anyOf:[{type:'integer',minimum:1,maximum:Number.MAX_SAFE_INTEGER},{type:'string',pattern:'^[1-9][0-9]*$'}]};
const pathSchema={type:'string',minLength:1,maxLength:4096};
const annotations={readOnlyHint:true,destructiveHint:false,openWorldHint:true};
const schema=(properties,required)=>({type:'object',properties,required,additionalProperties:false});
const definition=(name,description,inputSchema)=>({name,description,inputSchema,annotations:{...annotations}});
export const TOOL_DEFINITIONS=[
 definition('slider_context_fetch_task','Собрать карточку и связанные задачи; PARTIAL явно сохраняет пробелы.',schema({task:taskSchema,maxDepth:{type:'integer',minimum:0,maximum:16},maxTasks:{type:'integer',minimum:1,maximum:200},concurrency:{type:'integer',minimum:1,maximum:8}},['task'])),
 definition('slider_bitrix_get_task','Прочитать одну задачу и инвентарь её связей без рекурсивного обхода.',schema({task:taskSchema},['task'])),
 definition('slider_context_get_manifest','Прочитать полный manifest из разрешённой CLI области .reports.',schema({path:pathSchema},['path'])),
 definition('slider_context_get_task_from_manifest','Прочитать одну карточку большого manifest, сохранив общий статус сбора.',schema({path:pathSchema,task:numericTaskSchema},['path','task'])),
 definition('slider_context_validate_completeness','Проверить полноту метаданных; это не подтверждение готовности требований.',schema({path:pathSchema},['path']))
];
const record=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const nonempty=value=>typeof value==='string'&&value.trim().length>0&&!value.includes('\0');
const positive=value=>(typeof value==='number'||typeof value==='string')&&Number.isSafeInteger(Number(value))&&Number(value)>0&&/^[1-9][0-9]*$/.test(String(value));
const uuid=value=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
const timestamp=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}T/.test(value)&&Number.isFinite(Date.parse(value));
const rpcError=(id,code,message)=>({jsonrpc:'2.0',id,error:{code,message}});
const rpcResult=(id,result)=>({jsonrpc:'2.0',id,result});
const toolResult=(value,isError=false)=>({content:[{type:'text',text:JSON.stringify(value)}],isError});
const blocked=code=>toolResult({status:'BLOCKED',code},true);
function validTask(value){
 if(typeof value==='number')return positive(value);
 if(typeof value!=='string'||!new RegExp(taskPattern).test(value))return false;
 return positive(value.startsWith('https:')?value.split('/').at(-2):value);
}
function validArguments(tool,args){
 const input=tool.inputSchema;
 if(!record(args)||Object.keys(args).some(key=>!Object.hasOwn(input.properties,key))||input.required.some(key=>!Object.hasOwn(args,key)))return false;
 for(const [key,value] of Object.entries(args)){
  const rule=input.properties[key];
  if(key==='task'){if(tool.name==='slider_context_get_task_from_manifest'?!positive(value):!validTask(value))return false;}
  else if(rule.type==='string'){if(!nonempty(value)||value.length>rule.maxLength)return false;}
  else if(!Number.isSafeInteger(value)||value<rule.minimum||value>rule.maximum)return false;
 }
 return true;
}
function commandArguments(name,args){
 if(name==='slider_context_get_task_from_manifest')return ['get',args.path,'--task',String(args.task)];
 if(name==='slider_context_get_manifest')return ['get',args.path];
 if(name==='slider_context_validate_completeness')return ['validate',args.path];
 const argv=['fetch',String(args.task)];
 if(name==='slider_bitrix_get_task')return [...argv,'--max-depth','0','--max-tasks','1'];
 for(const [key,flag] of [['maxDepth','--max-depth'],['maxTasks','--max-tasks'],['concurrency','--concurrency']])if(Object.hasOwn(args,key))argv.push(flag,String(args[key]));
 return argv;
}
/** Без timeout/kill: завершение одного CLI не разрешает уничтожать browser descendants. */
async function executeCli(argv,options){
 return new Promise(resolve=>{
  let child;
  try{child=options.spawn(process.execPath,[options.cliPath,...argv],{cwd:options.cwd,env:{...options.env},shell:false,windowsHide:true,stdio:['ignore','pipe','pipe']});}
  catch{return resolve({failure:'CLI_SPAWN_FAILED'});}
  let bytes=0,stdout='',overflow=false,failure;
  const decoder=new StringDecoder('utf8');
  child.on('error',()=>{failure='CLI_SPAWN_FAILED';});
  child.stdout.on('error',()=>{failure='CLI_STDOUT_FAILED';});
  child.stderr.on('error',()=>{failure='CLI_STDERR_FAILED';});
  child.stdout.on('data',chunk=>{
   const data=Buffer.isBuffer(chunk)?chunk:Buffer.from(chunk);bytes+=data.length;
   if(bytes>options.maxOutputBytes){overflow=true;return;}
   if(!overflow)stdout+=decoder.write(data);
  });
  // stderr дренируется и не копируется в protocol/logs: там могут находиться auth-данные.
  child.stderr.on('data',()=>{});
  child.once('close',(code,signal)=>{stdout+=decoder.end();resolve({code,signal,stdout,failure:failure??(overflow?'CLI_OUTPUT_LIMIT':undefined)});});
 });
}
function validFetch(value,code,started){
 if(code===1)return value.status==='BLOCKED'&&nonempty(value.code);
 return (code===0&&value.status==='COLLECTED'||code===2&&value.status==='PARTIAL')&&nonempty(value.manifestPath)&&timestamp(value.generatedAt)&&Date.parse(value.generatedAt)>=started-100&&uuid(value.runId);
}
function validBundle(value){
 return value.schemaVersion===1&&positive(value.rootTaskId)&&['COLLECTED','PARTIAL'].includes(value.status)&&timestamp(value.generatedAt)&&uuid(value.runId)&&Array.isArray(value.tasks)&&Array.isArray(value.edges)&&Array.isArray(value.gaps)&&value.requirementsReadiness==='NOT_ASSESSED';
}
function validSelectedTask(value,expected){
 return value.status==='TASK_CONTEXT'&&positive(value.taskId)&&String(value.taskId)===String(expected)&&['COLLECTED','PARTIAL'].includes(value.manifestStatus)&&record(value.task)&&positive(value.task.taskId)&&String(value.task.taskId)===String(expected)&&value.requirementsReadiness==='NOT_ASSESSED';
}
function validPayload(command,value,code,started,selectedTask){
 if(!record(value))return false;
 if(command==='fetch')return validFetch(value,code,started);
 if(code===1&&value.status==='BLOCKED')return nonempty(value.code);
 if(command==='get')return code===0&&(selectedTask===undefined?validBundle(value):validSelectedTask(value,selectedTask));
 return value.requirementsReadiness==='NOT_ASSESSED'&&(code===0&&value.status==='COMPLETE_METADATA'||code===2&&value.status==='INCOMPLETE'||code===1&&value.status==='INVALID');
}
async function callCli(name,args,options){
 const argv=commandArguments(name,args),started=Date.now();
 const result=await executeCli(argv,options);
 if(result.failure)return blocked(result.failure);
 if(result.signal||![0,1,2].includes(result.code))return blocked('CLI_EXIT_FAILED');
 let value;
 try{value=JSON.parse(result.stdout.trim());}catch{return blocked('CLI_JSON_INVALID');}
 if(!validPayload(argv[0],value,result.code,started,name==='slider_context_get_task_from_manifest'?args.task:undefined))return blocked('CLI_CONTRACT_INVALID');
 return toolResult(value,result.code===1);
}
function requestId(value){return typeof value==='string'||Number.isSafeInteger(value)||value===null;}
function validRequest(message){return record(message)&&message.jsonrpc==='2.0'&&typeof message.method==='string'&&(!Object.hasOwn(message,'id')||requestId(message.id));}
function validInitialize(params){
 if(!record(params)||!nonempty(params.protocolVersion)||params.protocolVersion.length>32)return false;
 if(Object.keys(params).some(key=>!['protocolVersion','capabilities','clientInfo'].includes(key)))return false;
 if(params.capabilities!==undefined&&!record(params.capabilities))return false;
 return params.clientInfo===undefined||record(params.clientInfo)&&nonempty(params.clientInfo.name)&&nonempty(params.clientInfo.version);
}
function simpleResponse(message){
 if(message.method==='initialize'){
  if(!validInitialize(message.params))return rpcError(message.id,-32602,'Некорректные параметры initialize.');
  return rpcResult(message.id,{protocolVersion:'2024-11-05',capabilities:{tools:{listChanged:false}},serverInfo:{name:'slider-context',version:'1.0.0'}});
 }
 if(['ping','tools/list'].includes(message.method)&&message.params!==undefined&&(!record(message.params)||Object.keys(message.params).length))return rpcError(message.id,-32602,'Метод не принимает параметры.');
 if(message.method==='ping')return rpcResult(message.id,{});
 if(message.method==='tools/list')return rpcResult(message.id,{tools:TOOL_DEFINITIONS});
 return rpcError(message.id,-32601,'Метод не найден.');
}
/** Вся CLI-очередь общая: команды с одним browser profile не исполняются одновременно. */
export function createMcpServer(options={}){
 const config={spawn:nodeSpawn,cwd:root,cliPath:path.join(root,'scripts/bitrix-context.mjs'),env:{...process.env},maxOutputBytes:1024*1024,...options};
 if(!Number.isSafeInteger(config.maxOutputBytes)||config.maxOutputBytes<1)throw Error('MCP_INVALID_OUTPUT_LIMIT');
 let queue=Promise.resolve();
 function enqueue(action){const running=queue.then(action);queue=running.catch(()=>undefined);return running;}
 return {async handle(message){
  if(!validRequest(message))return rpcError(record(message)&&requestId(message.id)?message.id:null,-32600,'Некорректный JSON-RPC запрос.');
  if(!Object.hasOwn(message,'id'))return undefined;
  if(message.method!=='tools/call')return simpleResponse(message);
  const params=message.params,tool=record(params)&&TOOL_DEFINITIONS.find(value=>value.name===params.name);
  if(!tool||Object.keys(params).some(key=>!['name','arguments'].includes(key))||!validArguments(tool,params.arguments))return rpcError(message.id,-32602,'Неизвестный инструмент или некорректные аргументы.');
  const result=await enqueue(()=>callCli(tool.name,params.arguments,config));
  return rpcResult(message.id,result);
 }};
}
async function writeMessage(output,value){
 if(value===undefined)return;
 await new Promise((resolve,reject)=>{output.write(JSON.stringify(value)+'\n',error=>error?reject(error):resolve());});
}
function dispatcher(server,output){
 const pending=new Set(),failures=[];let writing=Promise.resolve();
 function write(value){const running=writing.then(()=>writeMessage(output,value));writing=running.catch(()=>undefined);return running;}
 function dispatch(message){
  const id=record(message)&&requestId(message.id)?message.id:null;
  if(pending.size>=64)return write(Object.hasOwn(message??{},'id')?rpcError(id,-32000,'Очередь JSON-RPC занята.'):undefined);
  const running=Promise.resolve().then(()=>server.handle(message)).catch(()=>Object.hasOwn(message??{},'id')?rpcError(id,-32603,'Внутренняя ошибка сервера.'):undefined).then(write);
  const observed=running.then(()=>{pending.delete(observed);},error=>{failures.push(error);pending.delete(observed);});pending.add(observed);
 }
 async function settle(error){
  if(error)failures.push(error);await Promise.all([...pending]);await writing;
  if(failures.length)throw new AggregateError(failures,'MCP_STDIO_FAILED');
 }
 return {dispatch,write,settle};
}
/** Bounded line parser сохраняет UTF8 между chunks и восстанавливается после большой строки. */
export async function serveStdio({server=createMcpServer(),input=process.stdin,output=process.stdout,maxMessageBytes=64*1024}={}){
 if(!Number.isSafeInteger(maxMessageBytes)||maxMessageBytes<1)throw Error('MCP_INVALID_MESSAGE_LIMIT');
 const decoder=new StringDecoder('utf8'),transport=dispatcher(server,output);let line='',bytes=0,discard=false;
 async function consume(text){
  const pieces=text.split('\n');
  for(let index=0;index<pieces.length;index++){
   const piece=pieces[index];bytes+=Buffer.byteLength(piece);
   if(bytes>maxMessageBytes){line='';discard=true;}else if(!discard)line+=piece;
   if(index===pieces.length-1)continue;
   if(discard)await transport.write(rpcError(null,-32600,'Превышен размер JSON-RPC сообщения.'));
   else if(line.trim()){
    let message;
    try{message=JSON.parse(line);}catch{await transport.write(rpcError(null,-32700,'Некорректный JSON.'));line='';bytes=0;continue;}
    await transport.dispatch(message);
   }
   line='';bytes=0;discard=false;
  }
 }
 let failure;
 try{
  for await(const chunk of input)await consume(decoder.write(Buffer.isBuffer(chunk)?chunk:Buffer.from(chunk)));
  await consume(decoder.end());
  if(line||discard)await consume('\n');
 }catch(error){failure=error;}
 await transport.settle(failure);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
 try{await serveStdio();}catch{process.stderr.write('slider-context: stdio transport завершился с ошибкой.\n');process.exitCode=1;}
}
