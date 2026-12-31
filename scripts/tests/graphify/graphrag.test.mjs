import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync, mkdirSync, rmSync, realpathSync, writeFileSync, readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {ROOT, declaration, repositoryPaths} from '../../graphify/paths.mjs';
import {git, memory, wikiRecord} from '../../graphrag/memory.mjs';

for(const quote of ['true','false']) test(`пути Git и удаление файлов при core.quotePath=${quote}`,async t=>{
  const tests=mkdtempSync(join(tmpdir(),'qa-git-'));
  t.after(()=>rmSync(tests,{recursive:true,force:true}));
  git(tests,'init','-b','main');
  git(tests,'config','core.quotePath',quote);
  const report='docs/qa/Отчёты Mac/920002-проверка Mac.md';
  const scenario='shared-tests/Тест QA/сценарий Mac.ts';
  for(const dir of ['docs/qa/Отчёты Mac','shared-tests/Тест QA']) mkdirSync(join(tests,dir),{recursive:true});
  for(const path of [report,scenario]) writeFileSync(join(tests,path),'CF-TEST-920002');
  git(tests,'add','.');
  git(tests,'-c','user.name=QA','-c','user.email=qa@example.invalid','commit','-m','снимок');
  const roots={tests,docs:join(tests,'missing')};
  const {reports}=await memory({taskId:'920002'},undefined,roots);
  const {cases}=await memory({caseId:'CF-TEST-920002'},undefined,roots);
  assert.deepEqual([reports[0]?.path,cases[0]?.path],[report,scenario]);
  for(const row of [reports[0],cases[0]]){
    assert.equal(git(tests,'show',`${row.sha}:${row.path}`),'CF-TEST-920002');
    assert.equal(readFileSync(join(tests,row.path),'utf8'),'CF-TEST-920002');
    assert.throws(()=>git(tests,'show',`${row.sha}:${row.path.toLowerCase()}`));
    assert.throws(()=>git(tests,'show',`${row.sha}:${row.path.replaceAll('/','\\')}`));
  }
  git(tests,'rm',report,scenario);
  git(tests,'-c','user.name=QA','-c','user.email=qa@example.invalid','commit','-m','удаление');
  assert.deepEqual((await memory({taskId:'920002'},undefined,roots)).reports,[]);
  const gone=await memory({caseId:'CF-TEST-920002'},undefined,roots);
  assert.deepEqual(gone.cases,[]);
  assert.ok(gone.gaps.includes('CASE_NOT_CONFIRMED:CF-TEST-920002'));
});

test('номера в середине имени и ID протокола доступны без переноса вердикта',async t=>{
  const tests=mkdtempSync(join(tmpdir(),'qa-reports-'));
  t.after(()=>rmSync(tests,{recursive:true,force:true}));
  git(tests,'init','-b','main');
  const paths=['docs/bugs/WIN-920002-bug.md','docs/qa-tasks/task-920002-note.md','docs/qa/920002-result.md'];
  for(const dir of ['docs/bugs','docs/qa-tasks','docs/qa']) mkdirSync(join(tests,dir),{recursive:true});
  for(const path of [...paths,'docs/qa/1920002-note.md','docs/qa/9200021.md']) writeFileSync(join(tests,path),'# QA\n\n**QA-MAC-20261221.** PASS');
  git(tests,'add','.');
  git(tests,'-c','user.name=QA','-c','user.email=qa@example.invalid','commit','-m','снимок');
  const {reports,facts}=await memory({taskId:'920002'},undefined,{tests,docs:join(tests,'missing')});
  assert.deepEqual(reports.map(r=>r.path).sort(),paths.sort());
  assert.equal(reports.find(r=>r.path==='docs/qa/920002-result.md').protocolId,'QA-MAC-20261221');
  assert.deepEqual(facts,[]);
});

test('одно упоминание ID в изменённом протоколе не подтверждает прежний PASS',async t=>{
  const tests=mkdtempSync(join(tmpdir(),'qa-drift-'));
  t.after(()=>rmSync(tests,{recursive:true,force:true}));
  git(tests,'init','-b','main');
  mkdirSync(join(tests,'docs/qa'),{recursive:true});
  writeFileSync(join(tests,'docs/qa/29168-r7.md'),'CF-29168-01 отозван');
  git(tests,'add','.');
  git(tests,'-c','user.name=QA','-c','user.email=qa@example.invalid','commit','-m','изменение');
  const result=await memory({taskId:'29168'},undefined,{tests,docs:join(tests,'missing')});
  assert.deepEqual(result.facts,[]);
  assert.ok(result.gaps.includes('EVIDENCE_CHANGED:CF-29168-01'));
});

test('поиск case ID не приписывает соседний сценарий из той же страницы',()=>{
  const r=spawnSync(process.execPath,['scripts/graphrag.mjs','case','CF-AVERAGE-INCLUSIVE-001'],{cwd:ROOT,encoding:'utf8'});
  assert.equal(r.status,0);
  const {cases,facts}=JSON.parse(r.stdout);
  assert.deepEqual([...new Set(cases.map(c=>c.id))],['CF-AVERAGE-INCLUSIVE-001']);
  assert.deepEqual(facts,[]);
});

test('сомнительная дата и приватный URL исключают доверие к записи',()=>{
  const gaps=[];
  const row=wikiRecord({id:'A-1',status:'accepted',statement:'x',applies_to:'y',
    reference:'https://gitlab.example.internal/a?token=example',last_verified:'2026-02-30'},gaps);
  assert.equal(row.trusted,false);
  assert.equal(row.reference,null);
  assert.ok(gaps.length);
});

test('ссылка на недоступный Git-снимок не подтверждает принятое правило',async t=>{
  const docs=mkdtempSync(join(tmpdir(),'qa-wiki-'));
  t.after(()=>rmSync(docs,{recursive:true,force:true}));
  git(docs,'init','-b','main');
  mkdirSync(join(docs,'docs/features'),{recursive:true});
  const row={id:'QA-REF',status:'accepted',statement:'правило',applies_to:'Windows',
    case_ids:[],last_verified:'2026-12-21',
    source:'https://gitlab.example.internal/autotests/charts-autotests/-/blob/main/docs/qa/920002.md'};
  writeFileSync(join(docs,'docs/features/ref.md'),'```json\n'+JSON.stringify([row])+'\n```');
  git(docs,'add','.');
  git(docs,'-c','user.name=QA','-c','user.email=qa@example.invalid','commit','-m','вики');
  const result=await memory({featureId:'ref'},undefined,{docs,tests:join(docs,'missing')});
  assert.equal(result.wiki[0].trusted,false);
  assert.ok(result.gaps.includes('UNVERIFIED_LINK:QA-REF'));
});

test('неизвестная пара SHA не порождает рекомендаций',()=>{
  const r=spawnSync(process.execPath,['scripts/graphrag.mjs','impact','--task','99999999999'],{cwd:ROOT,encoding:'utf8'});
  assert.equal(r.status,0);
  assert.deepEqual(JSON.parse(r.stdout).candidates,[]);
  assert.ok(JSON.parse(r.stdout).gaps.includes('UNKNOWN_REVISION_PAIR'));
});

test('29168: при отключённом MCP отчёт отделён от замечаний импорта', () => {
  const r=spawnSync(process.execPath,['scripts/graphrag.mjs','task','29168'],{cwd:ROOT,encoding:'utf8'});
  assert.equal(r.status,0,r.stderr);
  const {facts,gaps,acceptance}=JSON.parse(r.stdout);
  assert.deepEqual(facts.filter(f=>f.status==='PASS').map(f=>f.id),['CF-29168-01']);
  assert.deepEqual([...new Set(facts.filter(f=>f.status==='FAIL').map(f=>f.id))],['R7-CF-01','R7-CF-02']);
  assert.ok(facts.every(f=>f.platform==='Windows' && f.sha && f.path && f.build==='98846'));
  assert.equal(acceptance.length,0);
  assert.ok(gaps.includes('bitrix:NOT_READ'));
});

test('вики: переезд и переопределение пути не смешивают индексы', t => {
  const dir = mkdtempSync(join(tmpdir(), 'QA Путь '));
  t.after(() => rmSync(dir,{recursive:true,force:true}));
  const wiki = 'slider-charts-qa-docs';
  const paths = ['Root A','root B'].map(name => {
    const root = join(dir,name);
    const source = join(root,'Вики');
    mkdirSync(source,{recursive:true});
    const result = repositoryPaths(wiki,root,declaration,{source_roots:{[wiki]:source}});
    assert.equal(result.source,realpathSync(source));
    return result.graph;
  });
  assert.notEqual(...paths);
});

test('при отсутствии Python диагностика остаётся доступной, ensure сигнализирует сбой', () => {
  const r = spawnSync(process.execPath,['scripts/graphrag.mjs','ensure','slider-charts-qa-docs'],{
    cwd:ROOT,encoding:'utf8',env:{...process.env,GRAPHIFY_PYTHON:join(ROOT,'missing-python')}
  });
  assert.notEqual(r.status,0);
  assert.match(r.stdout,/FALLBACK_REQUIRED/);
  assert.doesNotMatch(r.stdout,/Users[\\/]|\/home\//);
});
