import { test } from 'node:test';
import assert from 'node:assert/strict';
import { template, validate, basisId, requirementBasisId, readiness, canCloseProcess } from '../../desktop-qa/validate-state.mjs';

function ready() {
  const s = template(); s.schema_version = 1; s.task_id = 'пример'; s.mode = 'testing';
  s.basis.package_sha256 = 'a'.repeat(64); s.basis.loaded_files = [{path:'script.js',sha256:'b'.repeat(64)}];
  s.basis.tests_revision = 'commit'; s.identity = {verified:true,evidence:'comparison.json'};
  s.requirements = [{id:'R1', source:'task', expected:'22', status:'PASS', evidence:'screenshot.png'}];
  s.requirements[0].basis_id=basisId(s);
  s.runs = [{current:true,workers:1,evidence:'run.json',basis_id:basisId(s)}];
  s.cleanup = {status:'clean', evidence:'processes.json'}; s.verdict = 'PASS'; return s;
}
test('согласованный результат допускается', () => assert.equal(validate(ready()).valid,true));
test('новый пакет делает запуск устаревшим', () => {const s=ready();s.basis.package_sha256='c'.repeat(64);assert.throws(()=>validate(s));});
test('уточнение ожидания делает результат устаревшим', () => {const s=ready();s.requirements[0].expected='24';assert.throws(()=>validate(s));});
test('без подтверждения загруженного плагина нет допуска', () => {const s=ready();s.identity.verified=false;assert.throws(()=>validate(s));});
test('запуск по подтверждённой пользователем установке хранится предварительно', () => {
  const s=ready(); s.identity={verified:false,evidence:null}; s.basis.loaded_files=[];
  s.runs=[{current:false,preliminary:true,workers:1,evidence:'run.json'}];
  s.requirements[0].status='PENDING'; s.verdict=null;
  assert.equal(validate(s).valid,true);
  s.verdict='PASS'; assert.throws(()=>validate(s));
});
test('подтверждение установки допускает проверку без извлечённого payload', () => {
  const s=ready(); s.identity={verified:false,installation_confirmed:true,evidence:'user-confirmation'};
  s.basis.loaded_files=[];
  s.requirements[0].basis_id=basisId(s); s.runs[0].basis_id=basisId(s);
  assert.equal(validate(s).valid,true);
});
test('известный баг в области исправления запрещает PASS', () => {const s=ready();Object.assign(s.requirements[0],{status:'KNOWN_FAILURE',bug:'B1',same_symptom:true,in_fix_scope:true,worsened:false});assert.throws(()=>validate(s));});
test('предварительный анализ не допускает runtime', () => {const s=ready();s.mode='context-review';assert.throws(()=>validate(s));});
test('непроверенный пункт запрещает PASS', () => {const s=ready();s.requirements[0].status='PENDING';assert.throws(()=>validate(s));});
test('имя файла не доказывает принадлежность процесса', () => assert.equal(canCloseProcess({pid:1,start_time:'x',run_id:'r',preexisting:true,started_by_runner:false},{pid:1,start_time:'x'},'r'),false));
test('повторно использованный PID защищён', () => assert.equal(canCloseProcess({pid:1,start_time:'x',run_id:'r',preexisting:false,started_by_runner:true},{pid:1,start_time:'y'},'r'),false));
test('свой процесс с тем же временем старта доступен для очистки', () => assert.equal(canCloseProcess({pid:1,start_time:'x',run_id:'r',preexisting:false,started_by_runner:true},{pid:1,start_time:'x'},'r'),true));

function current() {
  const s = ready(); s.schema_version = 2; s.phase = 'VERDICT_READY';
  s.sources = [{id:'task',kind:'bitrix',ref:'task/1',sha256:'c'.repeat(64),status:'RESOLVED'}];
  s.requirements[0].source_id = 'task';
  s.requirements[0].basis_id = requirementBasisId(s,s.requirements[0]); s.runs[0].basis_id = basisId(s);
  return s;
}
test('новое состояние выводит сводку из одного источника', () => {
  const s = current(); assert.equal(validate(s).valid,true);
  assert.equal(readiness(s).can_verdict,true);
  assert.equal(readiness(s).counts.PASS,1);
});
test('изменение источника делает прежние подтверждения устаревшими', () => {
  const s = current(); s.sources[0].sha256='d'.repeat(64);
  assert.deepEqual(readiness(s).stale,['R1']);
  assert.throws(()=>validate(s));
});
test('изменение другого источника не устаревает независимое требование', () => {
  const s=current(); s.sources.push({id:'comment',kind:'bitrix',ref:'comment/2',sha256:'e'.repeat(64),status:'RESOLVED'});
  s.runs[0].basis_id=basisId(s);
  s.sources[1].sha256='f'.repeat(64);
  assert.deepEqual(readiness(s).stale,[]);
  assert.equal(readiness(s).stale_runs,1);
});
test('неразрешённый источник блокирует готовность контекста', () => {
  const s = current(); s.sources[0].status='CHANGED';
  assert.throws(()=>validate(s),/источников/);
});
test('этап доставки требует подтверждение', () => {
  const s = current(); s.phase='DELIVERY_READY';
  assert.throws(()=>validate(s),/доставки/);
  s.delivery={evidence:'origin/main'}; assert.equal(validate(s).valid,true);
});
test('предварительный анализ не может перейти к запуску продукта', () => {
  const s=template(); s.task_id='пример'; s.phase='FIRST_RUNTIME_EVIDENCE';
  assert.throws(()=>validate(s));
});
