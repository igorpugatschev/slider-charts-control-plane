import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const classes = new Set(['methodology_gap','process_rule','environment_local','product_specific','noise']);
export function mergeLessons(ledger, state) {
  if (state.schema_version !== 2 || !state.verdict) throw new Error('Нужна завершённая QA-задача версии 2');
  const entries = [...(ledger.entries ?? [])];
  for (const item of state.process_lessons ?? []) {
    if (!classes.has(item.classification) || !item.recurrence_key || !item.evidence ||
        item.recurrence_key.includes(state.task_id)) throw new Error('Некорректное наблюдение процесса');
    if (['product_specific','noise','environment_local'].includes(item.classification)) continue;
    const occurrence = digest({key:item.recurrence_key,evidence:item.evidence});
    const existing = entries.find(entry => entry.recurrence_key === item.recurrence_key);
    if (existing) {
      if (!existing.occurrences.includes(occurrence)) existing.occurrences.push(occurrence);
    } else entries.push({recurrence_key:item.recurrence_key,
      classification:item.classification, status:'CANDIDATE', occurrences:[occurrence]});
  }
  return {schema_version:1, entries};
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    const [statePath, ledgerPath] = process.argv.slice(2);
    if (!statePath || !ledgerPath) throw new Error('Укажите состояние задачи и журнал');
    const state = JSON.parse(readFileSync(statePath,'utf8'));
    const ledger = JSON.parse(readFileSync(ledgerPath,'utf8'));
    writeFileSync(ledgerPath, JSON.stringify(mergeLessons(ledger,state),null,2)+'\n');
  } catch (error) { console.error(error.message); process.exitCode=1; }
}
