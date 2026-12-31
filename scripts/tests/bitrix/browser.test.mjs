import test from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,mkdir,access} from 'node:fs/promises';import path from 'node:path';import os from 'node:os';
import {openBitrixBrowser} from '../../bitrix/browser.mjs';
import {runInNewContext} from 'node:vm';
async function fixture(){const root=await mkdtemp(path.join(os.tmpdir(),'bitrix-browser-'));return path.join(root,'own-profile');}
function runtime(profile,{close=async()=>{},authenticated=true,url='https://tracker.example.internal/workgroups/group/16/tasks/task/view/4/'}={}){
 const page={goto:async()=>{},waitForFunction:async()=>{},evaluate:async()=>authenticated,url:()=>url};
 return {chromium:{launchPersistentContext:async value=>{assert.equal(value,profile);await mkdir(profile);return {pages:()=>[page],close,request:{}};}}};
}
test('собственная profile lease освобождается только после подтверждённого close',async()=>{
 const profile=await fixture();let finish,closed=0;
 const browser=await openBitrixBrowser({taskId:'4',profile},runtime(profile,{close:async()=>{await new Promise(r=>{finish=r;});closed++;}}));
 const closing=browser.close();await access(profile+'.intake-lock');assert.equal(closed,0);finish();await closing;assert.equal(closed,1);await assert.rejects(()=>access(profile+'.intake-lock'));
});
test('ошибка cleanup сохраняет lock, active profile не заимствуется',async()=>{
 const profile=await fixture();const browser=await openBitrixBrowser({taskId:'4',profile},runtime(profile,{close:async()=>{throw Error('sensitive vendor payload');}}));
 await assert.rejects(()=>browser.close(),/^Error: BROWSER_CLEANUP_FAILED$/);await access(profile+'.intake-lock');
 let calls=0;await assert.rejects(()=>openBitrixBrowser({taskId:'4',profile},{chromium:{launchPersistentContext:async()=>{calls++;}}}),/PROFILE_BUSY/);assert.equal(calls,0);
});
test('неизвестный auth host отклоняется до ввода credentials, затем session закрывается',async()=>{
 const profile=await fixture();let closed=0;
 await assert.rejects(()=>openBitrixBrowser({taskId:'4',profile,env:{BITRIX24_LOGIN:'synthetic',BITRIX24_PASSWORD:'LOCAL_TEST_ONLY'}},runtime(profile,{authenticated:false,url:'https://evil.example/',close:async()=>{closed++;}})),/^Error: AUTH_HOST_BLOCKED$/);
 assert.equal(closed,1);await assert.rejects(()=>access(profile+'.intake-lock'));
});
test('redirect во время locator readiness не получает credentials',async()=>{
 const profile=await fixture();let current='https://auth2.bitrix24.net/',fills=0;
 const input={isVisible:async()=>true,fill:async()=>{fills++;}};
 const page={goto:async()=>{},waitForFunction:async()=>{},evaluate:async()=>false,url:()=>current,locator:()=>({count:async()=>{current='https://evil.example/';return 1;},nth:()=>input}),getByRole:()=>({count:async()=>0})};
 const fake={chromium:{launchPersistentContext:async()=>{await mkdir(profile);return {pages:()=>[page],close:async()=>{},request:{}};}}};
 await assert.rejects(()=>openBitrixBrowser({taskId:'4',profile,env:{BITRIX24_LOGIN:'synthetic',BITRIX24_PASSWORD:'LOCAL_TEST_ONLY'}},fake),/AUTH_HOST_BLOCKED/);assert.equal(fills,0);
});
test('readiness принимает видимое поле autocomplete=username без name и type=email',async()=>{
 const profile=await fixture();let checked=false;
 const page={goto:async()=>{},evaluate:async()=>true,url:()=> 'https://tracker.example.internal/workgroups/group/16/tasks/task/view/4/',
  waitForFunction:async predicate=>{
   const document={querySelectorAll:selector=>selector.includes('input[autocomplete="username"]')?[{getBoundingClientRect:()=>({width:200})}]:[]};
   assert.equal(runInNewContext(`(${predicate.toString()})()`,{document}),true);checked=true;
  }};
 const fake={chromium:{launchPersistentContext:async()=>{await mkdir(profile);return {pages:()=>[page],close:async()=>{},request:{}};}}};
 const browser=await openBitrixBrowser({taskId:'4',profile},fake);await browser.close();assert.equal(checked,true);
});
