import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { sourceSnapshot, assertSourceSnapshot, acquireFileLock, documentGraph } from '../../graphify-workspace.mjs';
import { workspaceRoot, repositoryPaths, validateGraph } from '../../graphify/paths.mjs';
import { runOwnedCli } from '../../graphify-freshness-hook.mjs';
import { PassThrough } from 'node:stream';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { serve, stopBackend, routeRequest } from '../../graphify-mcp-proxy.mjs';
import { configureText, configureHooks } from '../../run-graphify-mcp.mjs';
const run = promisify(execFile);
async function fixture(t) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'charts graphify-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const git = args => run('git', ['-C', root, ...args]);
  await git(['init','-q']); await fs.writeFile(path.join(root, '.gitignore'), 'ignored/\n');
  await fs.writeFile(path.join(root, 'a.ts'), 'export const x = 1;\n');
  await git(['add','.']);await git(['-c','user.name=Test','-c','user.email=test@example.invalid','commit','-qm','fixture']);
  return { root, git };
}
test('fingerprint замечает dirty change одинаковой длины, untracked и удаление', async t => {
  const {root} = await fixture(t); const a = sourceSnapshot(root);
  await fs.writeFile(path.join(root,'a.ts'),'export const x = 2;\n');
  assert.notEqual(a.fingerprint.sha256,sourceSnapshot(root).fingerprint.sha256);
  const b=sourceSnapshot(root);await fs.writeFile(path.join(root,'b.ts'),'hello');
  assert.notEqual(b.fingerprint.sha256,sourceSnapshot(root).fingerprint.sha256);
  await fs.unlink(path.join(root,'b.ts'));assert.deepEqual(b.fingerprint,sourceSnapshot(root).fingerprint);
  assert.throws(()=>assertSourceSnapshot({source_sha:a.head,source_fingerprint:a.fingerprint},b),/Содержимое/);
});
// Windows без Developer Mode не даёт создавать symlink (EPERM): контракт
// пропускается с явной причиной, а не падает и не выдаётся за PASS.
async function symlinkOrSkip(t, target, linkPath) {
  try { await fs.symlink(target, linkPath); return true; }
  catch (error) {
    if (error.code === 'EPERM' || error.code === 'EACCES') {
      t.skip(`symlink недоступен на платформе (${error.code}): нужен Developer Mode на Windows`);
      return false;
    }
    throw error;
  }
}
test('внутренний symlink допустим и изменение target обнаруживается', async t => {
  const {root}=await fixture(t); if (!await symlinkOrSkip(t,'a.ts',path.join(root,'alias.ts'))) return;
  const a=sourceSnapshot(root);assert.deepEqual(a.symlinks,['alias.ts']);assert.ok(!a.files.includes('alias.ts'));
  await fs.writeFile(path.join(root,'a.ts'),'export const y = 2;\n');assert.notEqual(a.fingerprint.sha256,sourceSnapshot(root).fingerprint.sha256);
});
test('внешний symlink и ignored target отклоняются', async t => {
  const {root}=await fixture(t);if (!await symlinkOrSkip(t,os.tmpdir(),path.join(root,'outside'))) return;
  assert.throws(()=>sourceSnapshot(root),/Внешний/);await fs.unlink(path.join(root,'outside'));
  await fs.mkdir(path.join(root,'ignored'));await fs.writeFile(path.join(root,'ignored/a.ts'),'private');
  if (!await symlinkOrSkip(t,'ignored',path.join(root,'alias'))) return;
  assert.throws(()=>sourceSnapshot(root),/Git-visible/);
});
test('git common-dir разрешает siblings из detached worktree', async t => {
  const {root,git}=await fixture(t);const worktree=root+'-worktree';t.after(()=>fs.rm(worktree,{recursive:true,force:true}));
  await git(['worktree','add','--detach',worktree]);assert.equal(workspaceRoot(worktree,{}),path.dirname(await fs.realpath(root)));
  assert.equal(repositoryPaths('slider-charts-control-plane',worktree,{repositories:['slider-charts-control-plane'],workspace_directory:'.reports',project_graph_directory:'out'},{}).source,await fs.realpath(worktree));
});
test('lock не перезаписывается вторым владельцем и освобождается', async t => {
 const {root}=await fixture(t);const file=path.join(root,'lock');const release=acquireFileLock(file);const before=await fs.readFile(file,'utf8');
 assert.throws(()=>acquireFileLock(file),/LOCKED/);assert.equal(await fs.readFile(file,'utf8'),before);release();acquireFileLock(file)();
});
test('граф отклоняет битое ребро и duplicate ID',async t=>{
 const {root}=await fixture(t);const f=path.join(root,'graph.json');await fs.writeFile(f,JSON.stringify({nodes:[{id:'a'}],links:[{source:'a',target:'missing'}]}));assert.throws(()=>validateGraph(f),/отсутствующий/);
 await fs.writeFile(f,JSON.stringify({nodes:[{id:'a'},{id:'a'}],links:[]}));assert.throws(()=>validateGraph(f),/ID/);
});
test('MCP не отправляет tools/call до await freshness, failure возвращает isError',async()=>{
 const events=[];let release;const barrier=new Promise(resolve=>{release=resolve;});
 const task=routeRequest({id:1,method:'tools/call',params:{name:'graph_stats',arguments:{}}},async()=>{events.push('ensure');await barrier;},()=>events.push('forward'),()=>events.push('reply'));
 assert.deepEqual(events,['ensure']);release();await task;assert.deepEqual(events,['ensure','forward']);
  let reply;await routeRequest({id:2,method:'tools/call',params:{arguments:{}}},async()=>{const error=new Error('stale');error.reason_code='GRAPHIFY_REFRESH_TIMEOUT';error.phase='extract';throw error;},()=>assert.fail('forward'),x=>{reply=x;});assert.equal(reply.result.isError,true);assert.match(reply.result.content[0].text,/FALLBACK_REQUIRED/);assert.match(reply.result.content[0].text,/GRAPHIFY_REFRESH_TIMEOUT/);
});
test('MCP отклоняет незарегистрированный project_path без вызова upstream',async()=>{
 let reply;await routeRequest({id:3,method:'tools/call',params:{arguments:{project_path:'/foreign'}}},()=>assert.fail('ensure'),()=>assert.fail('forward'),x=>{reply=x;});assert.equal(reply.id,3);assert.equal(reply.result.isError,true);
});
test('конфигурация сохраняет соседние настройки, другие команды и hooks, повтор идемпотентен',async()=>{
 const original='model = "existing"\n[mcp_servers.unrelated]\ncommand = "keep"\nenabled = true\n[mcp_servers.other]\ncommand = "other"\n';
 const a=await configureText(original,'/space path','/node');assert.equal(await configureText(a,'/space path','/node'),a);assert.ok(a.includes('command = "keep"'));assert.ok(a.includes('enabled = true'));assert.ok(a.includes('[mcp_servers.other]'));
 const hooks={hooks:{PostToolUse:[{hooks:[{command:'keep'}]}]}};const h=configureHooks(hooks);assert.deepEqual(configureHooks(h),h);assert.deepEqual(h.hooks.PostToolUse,hooks.hooks.PostToolUse);
});
test('Markdown добавляет explicit links и headings с source locations',async t=>{
 const {root}=await fixture(t);await fs.writeFile(path.join(root,'a.md'),'# A\n[B](b.md)\n');await fs.writeFile(path.join(root,'b.md'),'# B\n');
 const g=documentGraph(root,['a.md','b.md']);assert.ok(g.links.some(e=>e.relation==='links_to'&&e.source_location==='L2'));assert.ok(g.nodes.some(n=>n.id==='doc:a.md#L1'));
});

test('async CLI сообщает timeout, дожидается close и не оставляет обычный процесс', async () => {
  await assert.rejects(runOwnedCli(process.execPath, ['-e', 'setInterval(()=>{},1000)'], { timeout: 40 }), /timeout/);
  const result = await runOwnedCli(process.execPath, ['-e', 'console.log("done")']);
  assert.equal(result.stdout.trim(), 'done');
});

test('активные env и приватные key-файлы не входят в snapshot, example остаётся', async t => {
  const {root}=await fixture(t);await fs.writeFile(path.join(root,'.env'),'DO_NOT_INDEX=fixture');await fs.writeFile(path.join(root,'private.key'),'fixture');await fs.writeFile(path.join(root,'.env.example'),'SAFE=');
  const files=sourceSnapshot(root).files;assert.ok(!files.includes('.env'));assert.ok(!files.includes('private.key'));assert.ok(files.includes('.env.example'));
});

test('многострочный TOML и mixed hook group сохраняются при configure', async () => {
  const original='[mcp_servers.graphify]\nargs = [\n"old",\n]\ncustom = "keep"\n[mcp_servers.unrelated]\n  enabled = true\ncommand = "legacy"\n';
  const updated=await configureText(original,'/root','/node');
  assert.ok(updated.includes('custom = "keep"'));assert.ok(updated.includes('command = "legacy"'));assert.ok(!updated.includes('"old"'));
  assert.equal(await configureText(updated,'/root','/node'),updated);
  const h=configureHooks({hooks:{UserPromptSubmit:[{hooks:[{command:'node graphify-freshness-hook.mjs'},{command:'keep-me'}]}]}});
  assert.ok(h.hooks.UserPromptSubmit.some(group=>group.hooks.some(hook=>hook.command==='keep-me')));
});

test('EOF во время startup отменяет freshness и завершает proxy', async () => {
  const input=new PassThrough(),output=new PassThrough(),errorOutput=new PassThrough();let started;
  const barrier=new Promise(resolve=>{started=resolve;});
  const task=serve({input,output,errorOutput,ensure:async (_name,{signal})=>new Promise((resolve,reject)=>{started();signal.addEventListener('abort',()=>reject(new Error('aborted')),{once:true});})});
  await barrier;input.end();await task;
});
test('teardown backend ignores SIGTERM: SIGKILL и exit barrier', async () => {
  const child=spawn(process.execPath,['-e', 'process.on("SIGTERM",()=>{}); console.log("ready"); setInterval(()=>{},1000)'],{stdio:['pipe','pipe','pipe']});
  await once(child.stdout,'data');await stopBackend(child,20);assert.ok(child.signalCode || child.exitCode !== null);
});

test('SIGTERM при открытом stdin завершает proxy и backend', async () => {
 const input=new PassThrough(),output=new PassThrough(),errorOutput=new PassThrough();
 const ready=once(output,'data');
 const task=serve({input,output,errorOutput,ensure:async()=>'', command:process.execPath,args:['-e','console.log("ready");setInterval(()=>{},1000)'],graceMs:20});
 await ready;process.emit('SIGTERM');await task;assert.ok(!input.destroyed);input.destroy();
});
