import {parentPort, workerData} from 'node:worker_threads';
import {openStore} from '../../../slider-context/store.mjs';

const signal = new Int32Array(workerData.signal);
const store = await openStore({home: workerData.home});
parentPort.postMessage('READY');
try {
  // Команда приходит между health исходника и снимком в другом потоке/соединении.
  await new Promise(resolve => parentPort.once('message', resolve));
  let revision = workerData.revision;
  for (let index = 0; index < 40; index++) {
    const result = store.append({operationId: `worker-${index}`, sessionId: 'backup-writer',
      scopeId: workerData.scope, itemId: `worker-${index}`, kind: 'requirement',
      content: `конкурентная запись ${index}`, provenance: 'test', expectedRevision: revision});
    revision = result.scopeRevision;
    Atomics.add(signal, 0, 1);
    Atomics.notify(signal, 0);
    await new Promise(resolve => setImmediate(resolve));
  }
} finally {
  store.close();
  parentPort.close();
}
