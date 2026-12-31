import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createChartsHooks } from '../../../.opencode/plugins/charts-qa.js';
import plugin from '../../../.opencode/plugins/charts-qa.js';
import { runOwnedCli } from '../../graphify-freshness-hook.mjs';
import { checkPlan } from '../../run-charts-checks.mjs';
import { ROOT, repositoryPaths } from '../../graphify/paths.mjs';

test('проектный OpenCode включает общий MCP без model/provider/permissions',async()=>{
 const config=JSON.parse(await fs.readFile(new URL('../../../opencode.json',import.meta.url),'utf8'));
 assert.deepEqual(config.mcp.servers.graphify.command,['node','./scripts/run-graphify-mcp.mjs']);
 assert.equal(config.mcp.servers.graphify.protocol,'legacy');
 assert.ok(!("socraticode" in config.mcp.servers));
 assert.deepEqual(config.mcp.servers.playwright.command,['node','./scripts/run-playwright-mcp.mjs']);assert.equal(config.mcp.servers.gitlab.type,'remote');
 for(const key of ['model','provider','permission','agent'])assert.ok(!(key in config));
 for(const file of config.instructions)assert.ok((await fs.stat(path.join(ROOT,file))).isFile());
});
test('проектный OpenCode включает штатный todowrite',async()=>{
 const config=JSON.parse(await fs.readFile(new URL('../../../opencode.json',import.meta.url),'utf8'));
 assert.equal(config.experimental?.todo,true);
});
test('async prompt hook ожидает общий pre-task, ошибки не скрывает',async()=>{
 const calls=[];const hooks=createChartsHooks({run:async(...args)=>{calls.push(args);return{stdout:'PASS',stderr:''};}});
 await hooks['chat.message']();assert.equal(calls[0][0],'node');assert.ok(calls[0][1].includes('pre-task'));assert.equal(calls[0][2].cwd,ROOT);
 await assert.rejects(createChartsHooks({run:async()=>{throw new Error('gate failed');}})['chat.message'](),/gate failed/);
});
test('read/write gate сохраняет product read-only и блокирует секреты',async()=>{
 const hooks=createChartsHooks();const check=hooks['tool.execute.before'];const core=repositoryPaths('slider-charts-core').source;
 await check({tool:'read'},{args:{filePath:path.join(core,'README.md')}});
 await assert.rejects(check({tool:'write'},{args:{filePath:path.join(core,'new.ts')}}),/QA path gate/);
 await assert.rejects(check({tool:'read'},{args:{filePath:path.join(ROOT,'.env')}}),/QA path gate/);
 await check({tool:'edit'},{args:{filePath:path.join(ROOT,'docs/graphify-mcp.md')}});
});
test('apply_patch проверяет исходный и новый пути при move',async()=>{
 const check=createChartsHooks()['tool.execute.before'];
 await assert.rejects(check({tool:'apply_patch'},{args:{patchText:'*** Update File: docs/a.md\n*** Move to: ../slider-charts-core/a.ts\n'}}),/QA path gate/);
});
test('V2 adapter регистрирует prompt/tool hooks и ожидает их',async()=>{
 assert.equal(plugin.id,'slider.charts-qa');const sessions=[],tools=[];
 await plugin.setup({location:{directory:ROOT},session:{hook:async(name,callback)=>sessions.push({name,callback})},tool:{hook:async(name,callback)=>tools.push({name,callback})}});
 assert.ok(sessions.some(x=>x.name==='prompt'));assert.ok(tools.some(x=>x.name==='execute.before'));
 const callback=tools.find(x=>x.name==='execute.before').callback;
 await assert.rejects(callback({tool:'write',input:{filePath:path.join(repositoryPaths('slider-charts-core').source,'no.ts')}}),/QA path gate/);
});
test('идентификатор вызова реального V2 клиента (event.id) даёт COMPLETE-пару observer-а',async()=>{
  const {createTelemetryObserver}=await import('../../agent-telemetry/observer.mjs');
  const {opencodeV2Plugin}=await import('../../opencode/plugin-compat.mjs');
  const {createHash}=await import('node:crypto');
  const captured=[];
  const observer=createTelemetryObserver({enabled:()=>true,open:async()=>({record:event=>captured.push(event),close(){}})});
  const wrapper=opencodeV2Plugin('test.qa',()=>createChartsHooks({run:async()=>({stdout:'',stderr:''}),observer}));
  const tools=[];
  await wrapper.setup({location:{directory:ROOT},session:{hook:async()=>{}},tool:{hook:async(name,callback)=>tools.push({name,callback})}});
  const before=tools.find(x=>x.name==='execute.before').callback;
  const after=tools.find(x=>x.name==='execute.after').callback;
  // Реальная форма события OpenCode v2.2.6: идентификатор вызова в поле id, не callID.
  await before({tool:'glob',sessionID:'ses-telemetry',id:'call-1',input:{pattern:'x'}},{});
  await after({tool:'glob',sessionID:'ses-telemetry',id:'call-1',status:'completed',input:{pattern:'x'},result:{content:[]}});
  assert.equal(captured.length,1);
  assert.equal(captured[0].pairing,'COMPLETE');
  assert.equal(captured[0].callHash,createHash('sha256').update('ses-telemetry\0call-1').digest('hex'));
  assert.equal(typeof captured[0].durationMs,'number');
});
test('QA launcher использует локальные CLI и отклоняет GUI/неизвестные actions',async()=>{
 for(const action of ['--typecheck','--lint','--unit']){
  const plan=checkPlan(action);assert.equal(plan.command,process.execPath);assert.ok((await fs.stat(plan.args[0])).isFile());assert.equal(plan.cwd,repositoryPaths('charts-autotests').source);
 }
 assert.throws(()=>checkPlan('--native'),/GUI\/native/);assert.throws(()=>checkPlan('--install'),/GUI\/native/);
});

test('unknown write payload не обходит path gate',async()=>{
 await assert.rejects(createChartsHooks()['tool.execute.before']({tool:'write'},{args:{unknown:'file'}}),/путь не определён/);
});

test('CLI failure сохраняет stdout-only diagnostic и отдаёт его observer по мере выполнения',async()=>{
 const chunks=[];
 await assert.rejects(runOwnedCli(process.execPath,['-e','console.log("ASSERTION_FAILED");process.exitCode=1'],{onStdout:data=>chunks.push(data)}),error=>error.stdout.includes('ASSERTION_FAILED'));
 assert.ok(chunks.join('').includes('ASSERTION_FAILED'));
});
