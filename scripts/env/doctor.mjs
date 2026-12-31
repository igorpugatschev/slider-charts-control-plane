#!/usr/bin/env node
// EU1: только snapshot/compare. Ни ensure, ни repair, ни installers.
import path from 'node:path';
import { captureEnvironment } from './probes.mjs';
import { compareSnapshots } from './contract.mjs';
import { loadExpected, compareExtensions } from './extensions.mjs';
import { saveSnapshot, readJson, errorCode, fail } from './safety.mjs';

try {
  const [action, ...args] = process.argv.slice(2);
  if (action === 'snapshot') {
    if (args.length && (args.length !== 2 || args[0] !== '--output')) fail('USAGE');
    const snapshot = await captureEnvironment(process.cwd());
    const file = args[1] ?? `.reports/env/${process.platform}-${snapshot.hostId}.json`;
    const saved = await saveSnapshot(process.cwd(), file, snapshot);
    console.log(JSON.stringify({ status: 'SNAPSHOT_WRITTEN', path: saved,
      observationStatus: Object.values(snapshot.observations).some(item => ['UNKNOWN', 'DEGRADED'].includes(item.status)) ? 'DEGRADED' : 'OBSERVED' }));
  } else if (action === 'compare') {
    if (args.length !== 2 || args.some(arg => arg.startsWith('--'))) fail('USAGE');
    const report = compareSnapshots(...await Promise.all(args.map(arg => readJson(path.resolve(arg)))));
    console.log(JSON.stringify(report, null, 2));
    process.exitCode = report.status === 'DRIFT' ? 2 : report.status === 'INCOMPLETE' ? 3 : 0;
  } else if (action === 'extensions') {
    if (args.length) fail('USAGE');
    const snapshot = await captureEnvironment(process.cwd());
    const observed = id => Array.isArray(snapshot.observations[id]?.value) ? snapshot.observations[id].value : [];
    const report = compareExtensions(await loadExpected(process.cwd()), [
      ...observed('skills.global'), ...observed('plugins.global'),
    ]);
    console.log(JSON.stringify(report, null, 2));
    process.exitCode = report.status === 'DRIFT' ? 2 : report.status === 'INCOMPLETE' ? 3 : 0;
  } else fail('USAGE');
} catch (error) {
  console.error(errorCode(error));
  process.exitCode = 1;
}
