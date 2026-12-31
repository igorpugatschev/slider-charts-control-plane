import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {PassThrough,Writable} from 'node:stream';
import {spawn as spawnNode} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
import {createMcpServer, serveStdio, TOOL_DEFINITIONS} from '../../bitrix/mcp.mjs';

const fetchPayload=(status='COLLECTED',extra={})=>({status,manifestPath:'.reports/bitrix/context/run/manifest.json',generatedAt:new Date().toISOString(),runId:randomUUID(),...extra});
const bundle=()=>({schemaVersion:1,rootTaskId:28554,status:'PARTIAL',generatedAt:new Date().toISOString(),runId:randomUUID(),tasks:[],edges:[],gaps:[],requirementsReadiness:'NOT_ASSESSED'});
const request=(name,args={},id=1)=>({jsonrpc:'2.0',id,method:'tools/call',params:{name,arguments:args}});
const payload=result=>JSON.parse(result.result.content[0].text);
function child(){const value=new EventEmitter();value.stdout=new PassThrough();value.stderr=new PassThrough();value.killCount=0;value.kill=()=>{value.killCount++;return true;};return value;}
function harness(responses=[],options={}){
 const calls=[];
 const spawn=(command,args,settings)=>{
  const value=child();calls.push({command,args,settings,child:value});const next=responses.shift()??{value:fetchPayload(),code:0};
  queueMicrotask(()=>{if(next.error)value.emit('error',Object.assign(Error('SECRET_DO_NOT_ECHO'),{code:'ENOENT'}));if(next.stderr)value.stderr.write(next.stderr);if(next.value!==undefined)value.stdout.write(typeof next.value==='string'?next.value:JSON.stringify(next.value));value.emit('exit',next.code??0,next.signal??null);setImmediate(()=>value.emit('close',next.code??0,next.signal??null));});
  return value;
 };
 return {calls,server:createMcpServer({spawn,...options})};
}

test('initialize, ping и read-only tools не вызывают CLI',async()=>{
 const {server,calls}=harness();const initialized=await server.handle({jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2024-11-05',clientInfo:{name:'контроль',version:'1'},capabilities:{}}});
 assert.equal(initialized.result.protocolVersion,'2024-11-05');assert.equal((await server.handle({jsonrpc:'2.0',id:2,method:'ping'})).result.constructor,Object);
 assert.equal(await server.handle({jsonrpc:'2.0',method:'notifications/initialized'}),undefined);
 const listed=await server.handle({jsonrpc:'2.0',id:3,method:'tools/list'});assert.equal(listed.result.tools.length,5);assert.deepEqual(listed.result.tools,TOOL_DEFINITIONS);
 assert.ok(listed.result.tools.every(tool=>tool.annotations.readOnlyHint===true&&tool.inputSchema.additionalProperties===false));assert.equal(calls.length,0);
});

test('fetch использует literal argv, env-copy, shell:false и свежий JSON',async()=>{
 const env={BITRIX_PROFILE:'LOCAL_ONLY'};const {server,calls}=harness([],{env});
 const result=await server.handle(request('slider_context_fetch_task',{task:28554,maxDepth:2,maxTasks:20,concurrency:3}));
 assert.equal(payload(result).status,'COLLECTED');assert.equal(result.result.isError,false);
 assert.equal(calls[0].command,process.execPath);assert.match(calls[0].args[0],/bitrix-context\.mjs$/);
 assert.deepEqual(calls[0].args.slice(1),['fetch','28554','--max-depth','2','--max-tasks','20','--concurrency','3']);assert.equal(calls[0].settings.shell,false);assert.notEqual(calls[0].settings.env,env);assert.equal(calls[0].settings.env.BITRIX_PROFILE,'LOCAL_ONLY');assert.equal(calls[0].settings.timeout,undefined);
});

test('битрикс get_task читает одну задачу и сохраняет инвентарь связей',async()=>{
 const url='https://tracker.example.internal/workgroups/group/16/tasks/task/view/28554/';const {server,calls}=harness([{code:2,value:fetchPayload('PARTIAL')}]);const response=await server.handle(request('slider_bitrix_get_task',{task:url}));assert.deepEqual(calls[0].args.slice(1),['fetch',url,'--max-depth','0','--max-tasks','1']);assert.equal(payload(response).status,'PARTIAL');assert.equal(response.result.isError,false);
});

test('PARTIAL exit2 — явные данные, BLOCKED exit1 — tool error',async()=>{
 const {server}=harness([{code:2,value:fetchPayload('PARTIAL')},{code:1,value:{status:'BLOCKED',code:'AUTH_REQUIRED'}}]);
 const partial=await server.handle(request('slider_context_fetch_task',{task:'28554'}));assert.equal(partial.result.isError,false);assert.equal(payload(partial).status,'PARTIAL');
 const blocked=await server.handle(request('slider_context_fetch_task',{task:'28554'}));assert.equal(blocked.result.isError,true);assert.equal(payload(blocked).status,'BLOCKED');
});

test('get читает полный PARTIAL bundle без превращения в COLLECTED',async()=>{
 const data=bundle();const {server,calls}=harness([{code:0,value:data}]);const response=await server.handle(request('slider_context_get_manifest',{path:'.reports/bitrix/run/manifest.json'}));assert.deepEqual(payload(response),data);assert.equal(response.result.isError,false);assert.deepEqual(calls[0].args.slice(1),['get','.reports/bitrix/run/manifest.json']);
});

test('validate сохраняет COMPLETE_METADATA, INCOMPLETE и INVALID',async()=>{
 const statuses=[['COMPLETE_METADATA',0,false],['INCOMPLETE',2,false],['INVALID',1,true]];const {server}=harness(statuses.map(([status,code])=>({code,value:{status,requirementsReadiness:'NOT_ASSESSED'}})));
 for(const [status,,isError] of statuses){const response=await server.handle(request('slider_context_validate_completeness',{path:'.reports/bitrix/run/manifest.json'}));assert.equal(payload(response).status,status);assert.equal(response.result.isError,isError);}
});

test('строгая схема не передаёт auth/profile/CLI options и опасные task',async()=>{
 const {server,calls}=harness();const invalid=[{task:0},{task:-1},{task:1.5},{task:'0'},{task:'28554 && whoami'},{task:'https://user:pass@example.com/workgroups/group/16/tasks/task/view/28554/'},{task:28554,profilePath:'auth'},{task:28554,maxDepth:-1},{task:28554,maxTasks:0},{task:28554,concurrency:0},{task:28554,concurrency:99}];
 for(const args of invalid){const response=await server.handle(request('slider_context_fetch_task',args));assert.equal(response.error.code,-32602);}
 assert.equal(calls.length,0);
});

test('unknown tool/method, некорректный запрос и уведомление не исполняют CLI',async()=>{
 const {server,calls}=harness();assert.equal((await server.handle(request('missing',{task:1}))).error.code,-32602);assert.equal((await server.handle({jsonrpc:'2.0',id:3,method:'unknown'})).error.code,-32601);assert.equal((await server.handle({id:4,method:'ping'})).error.code,-32600);assert.equal(await server.handle({jsonrpc:'2.0',method:'unknown'}),undefined);assert.equal(calls.length,0);
});

test('некорректный/пустой/старый/неполный stdout никогда не проходит',async()=>{
 const values=['', 'log\n'+JSON.stringify(fetchPayload()), '{}',fetchPayload('COLLECTED',{generatedAt:'2020-01-01T00:00:00.000Z'}),fetchPayload('COLLECTED',{runId:'old'}),fetchPayload('PARTIAL'),fetchPayload('COLLECTED',{manifestPath:''})];
 const {server}=harness(values.map(value=>({code:0,value})));
 for(const value of values){void value;const result=await server.handle(request('slider_context_fetch_task',{task:28554}));assert.equal(result.result.isError,true);assert.equal(payload(result).status,'BLOCKED');}
});

test('spawn error/signal/неожиданный exit не раскрывает stderr',async()=>{
 const {server}=harness([{code:1,error:true,stderr:'SECRET_DO_NOT_ECHO'},{code:null,signal:'SIGTERM',value:fetchPayload()},{code:7,value:fetchPayload()}]);
 for(let i=0;i<3;i++){const result=await server.handle(request('slider_context_fetch_task',{task:28554}));assert.equal(result.result.isError,true);assert.ok(!JSON.stringify(result).includes('SECRET_DO_NOT_ECHO'));}
});

test('переполнение stdout — ошибка, child не уничтожается',async()=>{
 const {server,calls}=harness([{code:0,value:fetchPayload()}],{maxOutputBytes:8});const response=await server.handle(request('slider_context_fetch_task',{task:28554}));assert.equal(response.result.isError,true);assert.equal(calls[0].child.killCount,0);
});

test('ответ ждёт close, команды одной shared profile исполняются последовательно',async()=>{
 const calls=[];const spawn=()=>{const value=child();calls.push(value);return value;};const server=createMcpServer({spawn});let completed=false;
 const first=server.handle(request('slider_context_fetch_task',{task:1},1)).then(value=>{completed=true;return value;});const second=server.handle(request('slider_context_fetch_task',{task:2},2));
 await new Promise(resolve=>setImmediate(resolve));assert.equal(calls.length,1);calls[0].stdout.write(JSON.stringify(fetchPayload()));calls[0].emit('exit',0,null);await new Promise(resolve=>setImmediate(resolve));assert.equal(completed,false);assert.equal(calls.length,1);
 calls[0].emit('close',0,null);assert.equal((await first).id,1);await new Promise(resolve=>setImmediate(resolve));assert.equal(calls.length,2);calls[1].stdout.write(JSON.stringify(fetchPayload()));calls[1].emit('close',0,null);assert.equal((await second).id,2);
});

test('ошибка первой команды не теряет следующую в очереди',async()=>{
 const {server,calls}=harness([{code:0,value:'not JSON'},{code:0,value:fetchPayload()}]);const results=await Promise.all([server.handle(request('slider_context_fetch_task',{task:1},1)),server.handle(request('slider_context_fetch_task',{task:2},2))]);assert.equal(results[0].result.isError,true);assert.equal(results[1].result.isError,false);assert.equal(calls.length,2);
});

test('newline JSON-RPC выдерживает chunkedUTF8/CRLF/несколько сообщений и не отвечает notifications',async()=>{
 const input=new PassThrough(),output=new PassThrough();let collected='';output.on('data',chunk=>{collected+=chunk.toString();});const {server}=harness();const running=serveStdio({server,input,output});
 const data=Buffer.from(JSON.stringify({jsonrpc:'2.0',id:'русский',method:'ping'})+'\r\n'+JSON.stringify({jsonrpc:'2.0',method:'notifications/initialized'})+'\n'+JSON.stringify({jsonrpc:'2.0',id:2,method:'tools/list'})+'\n');
 for(let offset=0;offset<data.length;offset+=3)input.write(data.subarray(offset,offset+3));input.end();await running;
 const messages=collected.trim().split('\n').map(line=>JSON.parse(line));assert.equal(messages.length,2);assert.equal(messages[0].id,'русский');assert.equal(messages[1].id,2);
});

test('malformed JSON и oversized line дают протокольную ошибку без эха',async()=>{
 const input=new PassThrough(),output=new PassThrough();let collected='';output.on('data',chunk=>{collected+=chunk.toString();});const {server}=harness();const running=serveStdio({server,input,output,maxMessageBytes:128});input.end('not-json\n'+JSON.stringify({jsonrpc:'2.0',id:2,method:'SECRET_DO_NOT_ECHO'.repeat(30)})+'\n'+JSON.stringify({jsonrpc:'2.0',id:3,method:'ping'})+'\n');await running;
 const responses=collected.trim().split('\n').map(line=>JSON.parse(line));assert.deepEqual(responses.map(value=>value.error?.code??0),[-32700,-32600,0]);assert.ok(!collected.includes('SECRET_DO_NOT_ECHO'));
});

test('initialize согласует поддерживаемую версию и отклоняет неверные service params',async()=>{
 const {server,calls}=harness();const response=await server.handle({jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-06-18',clientInfo:{name:'новый клиент',version:'1'},capabilities:{}}});assert.equal(response.result.protocolVersion,'2024-11-05');
 for(const method of ['ping','tools/list'])assert.equal((await server.handle({jsonrpc:'2.0',id:2,method,params:{profilePath:'LOCAL_ONLY'}})).error.code,-32602);
 assert.equal((await server.handle({jsonrpc:'2.0',id:3,method:'initialize',params:{protocolVersion:'2024-11-05',capabilities:[],clientInfo:{name:'контроль',version:'1'}}})).error.code,-32602);assert.equal(calls.length,0);
});

test('stdio отвечает ping во время CLI, сохраняя очередь tools и ожидание close на EOF',async()=>{
 const calls=[];const server=createMcpServer({spawn:()=>{const value=child();calls.push(value);return value;}});const input=new PassThrough(),output=new PassThrough();let collected='';output.on('data',chunk=>{collected+=chunk.toString();});let stopped=false;const running=serveStdio({server,input,output}).then(()=>{stopped=true;});
 input.write(JSON.stringify(request('slider_context_fetch_task',{task:1},1))+'\n'+JSON.stringify({jsonrpc:'2.0',id:2,method:'ping'})+'\n');
 try{await new Promise(resolve=>setImmediate(resolve));await new Promise(resolve=>setImmediate(resolve));assert.equal(calls.length,1);assert.equal(JSON.parse(collected.trim()).id,2);input.end();await new Promise(resolve=>setImmediate(resolve));assert.equal(stopped,false);}
 finally{calls[0].stdout.write(JSON.stringify(fetchPayload()));calls[0].emit('close',0,null);input.end();await running;}
 assert.deepEqual(collected.trim().split('\n').map(line=>JSON.parse(line).id),[2,1]);
});

test('ошибка protocol output не оставляет CLI незавершённым',async()=>{
 const calls=[];const server=createMcpServer({spawn:()=>{const value=child();calls.push(value);return value;}});
 const input=new PassThrough(),output=new Writable({write(_chunk,_encoding,callback){callback(Error('разрыв канала'));}});output.on('error',()=>{});
 let settled=false;const running=serveStdio({server,input,output});const checked=assert.rejects(running,/MCP_STDIO_FAILED/).then(()=>{settled=true;});
 input.end(JSON.stringify(request('slider_context_fetch_task',{task:1},1))+'\n'+JSON.stringify({jsonrpc:'2.0',id:2,method:'ping'})+'\n');
 await new Promise(resolve=>setImmediate(resolve));assert.equal(calls.length,1);assert.equal(settled,false);calls[0].stdout.write(JSON.stringify(fetchPayload()));calls[0].emit('close',0,null);await checked;assert.equal(calls[0].killCount,0);
});

test('обычный Node запускает настоящий stdio entrypoint без CLI/browser',async()=>{
 const launched=spawnNode(process.execPath,[fileURLToPath(new URL('../../bitrix/mcp.mjs',import.meta.url))],{shell:false,windowsHide:true,stdio:['pipe','pipe','pipe']});
 let stdout='',stderr='';launched.stdout.setEncoding('utf8');launched.stderr.setEncoding('utf8');launched.stdout.on('data',chunk=>{stdout+=chunk;});launched.stderr.on('data',chunk=>{stderr+=chunk;});
 const closed=new Promise((resolve,reject)=>{launched.on('error',reject);launched.on('close',(code,signal)=>resolve({code,signal}));});
 launched.stdin.end(JSON.stringify({jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2024-11-05',capabilities:{},clientInfo:{name:'Node smoke',version:'1'}}})+'\n'+JSON.stringify({jsonrpc:'2.0',method:'notifications/initialized'})+'\n'+JSON.stringify({jsonrpc:'2.0',id:2,method:'ping'})+'\n');
 assert.deepEqual(await closed,{code:0,signal:null});assert.equal(stderr,'');const lines=stdout.trim().split('\n').map(line=>JSON.parse(line));assert.deepEqual(lines.map(value=>value.id),[1,2]);assert.equal(lines[0].result.protocolVersion,'2024-11-05');
});

const selectedTask=(extra={})=>({status:'TASK_CONTEXT',taskId:'28554',manifestStatus:'PARTIAL',task:{taskId:'28554',title:'Карточка'},requirementsReadiness:'NOT_ASSESSED',...extra});
test('выбор карточки из manifest сохраняет PARTIAL и literal get --task',async()=>{
 const data=selectedTask();const {server,calls}=harness([{code:0,value:data},{code:1,value:{status:'BLOCKED',code:'TASK_NOT_FOUND'}}]);const args={path:'.reports/bitrix/run/manifest.json',task:'28554'};
 const response=await server.handle(request('slider_context_get_task_from_manifest',args));assert.deepEqual(payload(response),data);assert.equal(response.result.isError,false);assert.deepEqual(calls[0].args.slice(1),['get',args.path,'--task','28554']);
 const absent=await server.handle(request('slider_context_get_task_from_manifest',args));assert.equal(absent.result.isError,true);assert.equal(payload(absent).code,'TASK_NOT_FOUND');
});

test('selected task требует строгие path/числовой ID без дополнительных аргументов',async()=>{
 const {server,calls}=harness();const name='slider_context_get_task_from_manifest',base={path:'.reports/bitrix/run/manifest.json',task:28554};
 const invalid=[{...base,task:[28554]},{...base,task:null},{...base,task:true},{...base,task:0},{...base,task:-1},{...base,task:1.2},{...base,task:'00'},{...base,task:Number.MAX_SAFE_INTEGER+1},{...base,task:'https://tracker.example.internal/workgroups/group/16/tasks/task/view/28554/'},{...base,path:''},{...base,path:'x\0y'},{...base,path:'x'.repeat(4097)},{...base,authPath:'profile'},{path:base.path},{task:28554}];
 for(const args of invalid)assert.equal((await server.handle(request(name,args))).error.code,-32602);assert.equal(calls.length,0);
});

test('selected wrapper не принимает чужой ID, пропуски/несовпадения status и не обходит outputlimit',async()=>{
 const values=[selectedTask({taskId:[28554]}),selectedTask({task:{taskId:[28554]}}),selectedTask({taskId:28555}),selectedTask({task:{taskId:28555}}),selectedTask({task:null}),selectedTask({task:[]}),selectedTask({manifestStatus:'PASS'}),selectedTask({requirementsReadiness:'READY'}),selectedTask({status:'COLLECTED'}),selectedTask({task:{title:'нет ID'}})];
 const {server}=harness(values.map(value=>({code:0,value})));for(const value of values){void value;assert.equal((await server.handle(request('slider_context_get_task_from_manifest',{path:'.reports/bitrix/run/manifest.json',task:28554}))).result.isError,true);}
 const limited=harness([{code:0,value:selectedTask()}],{maxOutputBytes:8});assert.equal((await limited.server.handle(request('slider_context_get_task_from_manifest',{path:'.reports/bitrix/run/manifest.json',task:28554}))).result.isError,true);
});
