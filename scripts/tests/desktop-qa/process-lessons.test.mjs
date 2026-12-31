import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeLessons } from '../../desktop-qa/sync-process-lessons.mjs';

const state = {schema_version:2,task_id:'28556',verdict:'PASS',process_lessons:[
  {classification:'process_rule',recurrence_key:'wait-for-office-save',evidence:'receipt-1'}]};
test('повторный перенос не дублирует наблюдение', () => {
  const once=mergeLessons({entries:[]},state); const twice=mergeLessons(once,state);
  assert.deepEqual(twice,once); assert.equal(twice.entries[0].status,'CANDIDATE');
});
test('локальная особенность не становится общим правилом', () => {
  const result=mergeLessons({entries:[]},{...state,process_lessons:[
    {classification:'environment_local',recurrence_key:'local-office',evidence:'receipt-2'}]});
  assert.deepEqual(result.entries,[]);
});
test('идентификатор задачи нельзя вносить в общий ключ', () => {
  assert.throws(()=>mergeLessons({entries:[]},{...state,process_lessons:[
    {classification:'process_rule',recurrence_key:'28556-save',evidence:'receipt'}]}));
});
