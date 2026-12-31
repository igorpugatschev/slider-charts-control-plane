import {parseArgs} from 'node:util';
import {pathToFileURL} from 'node:url';
import {alias, isEnabled, setEnabled, telemetryHome, openTelemetry, TelemetryError} from './telemetry.mjs';
import {createClientFromHome} from '../slider-context/client.mjs';
import {drainOutbox} from './outbox.mjs';

export async function runCli(argv = process.argv.slice(2)) {
  let parsed;
  try {
    parsed = parseArgs({args: argv, allowPositionals: true, strict: true, options: {
      home: {type: 'string'}, days: {type: 'string'}, session: {type: 'string'}, task: {type: 'string'},
      phase: {type: 'string'}, 'evidence-ref': {type: 'string'}, 'memory-home': {type: 'string'}, apply: {type: 'boolean'}
    }});
  } catch { throw new TelemetryError('CLI_ARGUMENT_INVALID'); }
  const {positionals, values} = parsed;
  const command = positionals[0];
  const allowed = {
    status: [], enable: [], disable: [], report: ['days'], maintain: [], prune: ['apply'],
    bind: ['session', 'task', 'phase', 'evidence-ref'], 'sync-context': ['memory-home']
  };
  if (positionals.length !== 1 || !Object.hasOwn(allowed, command) || Object.keys(values).some(key => key !== 'home' && !allowed[command].includes(key))) throw new TelemetryError('CLI_ARGUMENT_INVALID');
  const home = values.home ?? telemetryHome();
  if (['enable', 'disable'].includes(command)) return setEnabled(command === 'enable', home);
  const readOnly = ['status', 'report'].includes(command) || (command === 'prune' && !values.apply);
  const store = await openTelemetry({home, create: !readOnly, readOnly, allowDisabled: readOnly});
  if (!store) return {enabled: isEnabled(home), status: isEnabled(home) ? 'NOT_CREATED' : 'DISABLED'};
  try {
    switch (command) {
      case 'status': return store.health();
      case 'report': return store.report({days: values.days === undefined ? 7 : Number(values.days)});
      case 'maintain': return store.maintain();
      case 'prune': return store.prune({apply: values.apply === true});
      case 'bind': return store.bind({sessionHash: values.session ? alias(values.session) : null, taskId: values.task, phase: values.phase, evidenceRef: values['evidence-ref']});
      case 'sync-context': {
        let client;
        try { client = createClientFromHome(values['memory-home'], {timeoutMs: 1000}); }
        catch { return {status: 'UNAVAILABLE', delivered: 0}; }
        return await drainOutbox({client, telemetry: store});
      }
    }
  } finally { store.close(); }
}

export async function main(argv = process.argv.slice(2)) {
  try { console.log(JSON.stringify(await runCli(argv), null, 2)); }
  catch (error) { console.error(JSON.stringify({status: 'ERROR', code: error instanceof TelemetryError ? error.code : 'TELEMETRY_UNAVAILABLE'})); process.exitCode = 2; }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
