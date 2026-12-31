import {mkdir,readFile,rmdir,chmod} from 'node:fs/promises';
import path from 'node:path';import os from 'node:os';import {fileURLToPath,pathToFileURL} from 'node:url';
import {PORTAL,AjaxSession} from './api.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
async function credentials(env,envPath){
 const values={...env};
 if(!values.BITRIX24_LOGIN&&!values.bitrix24_login){
  const source=envPath??path.join(os.homedir(),'.codex/local-secrets.env');
  let text='';try{text=await readFile(source,'utf8');}catch(error){if(error.code!=='ENOENT')throw Error('AUTH_SOURCE_UNAVAILABLE');}
  for(const line of text.split(/\r?\n/)){
   const m=/^\s*(bitrix24_login|bitrix24_password|BITRIX24_LOGIN|BITRIX24_PASSWORD)(?:_B64)?\s*=\s*(.*?)\s*$/.exec(line);
   if(m){let v=m[2];if((v.startsWith('"')&&v.endsWith('"'))||(v.startsWith("'")&&v.endsWith("'")))v=v.slice(1,-1);values[m[1]]=line.slice(0,line.indexOf('=')).trim().endsWith('_B64')?Buffer.from(v,'base64').toString('utf8'):v;}
  }
 }
 return {login:values.BITRIX24_LOGIN??values.bitrix24_login,password:values.BITRIX24_PASSWORD??values.bitrix24_password};
}
function authHost(url){const u=new URL(url);return u.protocol==='https:'&&[new URL(PORTAL).host,'auth2.bitrix24.net'].includes(u.host)&&!u.username&&!u.password;}
async function authenticated(page){return page.evaluate(()=>Boolean(globalThis.BX?.message&&Number(BX.message('USER_ID'))>0)).catch(()=>false);}
async function visibleOne(page,selector){const all=page.locator(selector),found=[];for(let i=0;i<await all.count();i++)if(await all.nth(i).isVisible())found.push(all.nth(i));if(found.length!==1)throw Error('AUTH_FORM_NOT_UNIQUE');return found[0];}
async function login(page,values){
 if(!values.login||!values.password)throw Error('AUTH_REQUIRED');
 if(!authHost(page.url()))throw Error('AUTH_HOST_BLOCKED');
 const input=await visibleOne(page,'input[name="USER_LOGIN"],input[name="login"],input[type="email"],input[autocomplete="username"]');if(!authHost(page.url()))throw Error('AUTH_HOST_BLOCKED');await input.fill(values.login);
 const next=page.getByRole('button',{name:/^(далее|продолжить|next|continue)$/i});if(await next.count()===1&&await next.isVisible())await next.click();
 if(!authHost(page.url()))throw Error('AUTH_HOST_BLOCKED');
 const pw=page.locator('input[type="password"]').first();await pw.waitFor({state:'visible',timeout:30000});
 const password=await visibleOne(page,'input[name="USER_PASSWORD"],input[name="password"],input[type="password"],input[autocomplete="current-password"]');if(!authHost(page.url()))throw Error('AUTH_HOST_BLOCKED');await password.fill(values.password);if(!authHost(page.url()))throw Error('AUTH_HOST_BLOCKED');await password.press('Enter');
}
/** Сессия локальна для этого ПК; клиентам не передаются credentials или cookies. */
export async function openBitrixBrowser({taskId,profile=process.env.BITRIX_PROFILE??path.join(root,'.local/bitrix/profile'),channel=process.env.BITRIX_BROWSER_CHANNEL??(process.platform==='win32'?'msedge':undefined),headed=false,manual=false,envPath,env=process.env}={},runtime={}){
 const modulePath=path.join(root,'tools/bitrix-runtime/node_modules/playwright/index.mjs');
 let chromium=runtime.chromium;if(!chromium)try{({chromium}=await import(pathToFileURL(modulePath).href));}catch{throw Error('RUNTIME_NOT_INSTALLED');}
 profile=path.resolve(profile);await mkdir(path.dirname(profile),{recursive:true,mode:0o700});
 const lock=profile+'.intake-lock';try{await mkdir(lock,{mode:0o700});}catch{throw Error('PROFILE_BUSY');}
 let context;
 try{
  context=await chromium.launchPersistentContext(profile,{headless:!headed,...(channel?{channel}:{}),viewport:{width:1400,height:900},acceptDownloads:false});
  await chmod(profile,0o700);const page=context.pages()[0]??await context.newPage();
  if(typeof context.route==='function')await context.route('**/*',async route=>{
   const request=route.request();let permitted=true;
   if(request.isNavigationRequest()&&request.frame()===page.mainFrame())try{permitted=authHost(request.url());}catch{permitted=false;}
   if(permitted)await route.continue();else await route.abort('blockedbyclient');
  });
  const taskUrl=PORTAL+'/workgroups/group/16/tasks/task/view/'+taskId+'/';
  await page.goto(taskUrl,{waitUntil:'domcontentloaded',timeout:60000}).catch(()=>{throw Error('CONNECTIVITY');});
  await page.waitForFunction(()=>Boolean(globalThis.BX?.message&&Number(BX.message('USER_ID'))>0)||[...document.querySelectorAll('input[name="USER_LOGIN"],input[name="login"],input[type="email"],input[type="password"],input[autocomplete="username"]')].some(e=>e.getBoundingClientRect().width>0),{},{timeout:30000}).catch(()=>{throw Error('AUTH_READINESS_UNPROVEN');});
  if(!await authenticated(page)){
   if(!manual)await login(page,await credentials(env,envPath));
   await page.waitForFunction(()=>Boolean(globalThis.BX?.message&&Number(BX.message('USER_ID'))>0),{},{timeout:manual?300000:60000}).catch(()=>{throw Error('AUTH_REQUIRED_OR_INTERACTIVE_CHALLENGE');});
   await page.goto(taskUrl,{waitUntil:'domcontentloaded',timeout:60000});
  }
  const final=new URL(page.url());if(final.origin!==PORTAL||!final.pathname.endsWith('/view/'+taskId+'/'))throw Error('AUTH_EXACT_TASK_NOT_PROVEN');
  return {session:new AjaxSession(context,page),close:async()=>{try{await context.close();}catch{throw Error('BROWSER_CLEANUP_FAILED');}await rmdir(lock);}};
 }catch(error){try{await context?.close();}catch{throw Error('BROWSER_CLEANUP_FAILED');}await rmdir(lock);if(/^[A-Z_]+$/.test(error.message))throw error;throw Error('BROWSER_OR_AUTH_FAILED');}
}
