import { WorkspaceError } from './workspace.mjs';

function validBudget(value) { return Number.isSafeInteger(value) && value > 0 && value <= 30 * 60 * 1000; }

export function createAdmissionController(options) {
  if (!options || typeof options.requiredGate !== 'function' || typeof options.refreshGate !== 'function') {
    throw new WorkspaceError('INVALID_ADMISSION');
  }
  const ownerBudgetMs = options.ownerBudgetMs ?? 187_000;
  const outerBudgetMs = options.outerBudgetMs ?? 190_000;
  if (!validBudget(ownerBudgetMs) || !validBudget(outerBudgetMs) || outerBudgetMs <= ownerBudgetMs) {
    throw new WorkspaceError('INVALID_TIMEOUT_BUDGET');
  }
  const controllers = new Set();
  const pending = new Set();
  let disposed = false;
  let disposePromise;

  async function admit(input) {
    if (disposed) throw new WorkspaceError('ADMISSION_DISPOSED');
    const required = await options.requiredGate(input);
    if (required?.status === 'FAIL') throw new WorkspaceError('REQUIRED_CONTEXT_FAILED');
    if (disposed) throw new WorkspaceError('ADMISSION_DISPOSED');
    const controller = new AbortController();
    controllers.add(controller);
    const running = Promise.resolve().then(() => options.refreshGate({
      ...input, signal: controller.signal, ownerBudgetMs, outerBudgetMs,
    })).catch(error => ({ status: 'WARN', reason: error?.code ?? error?.message ?? 'REFRESH_FAILED' }))
      .finally(() => { controllers.delete(controller); pending.delete(running); });
    pending.add(running);
    return required;
  }

  function dispose() {
    if (disposePromise) return disposePromise;
    disposed = true;
    disposePromise = (async () => {
      for (const controller of controllers) controller.abort();
      await Promise.allSettled([...pending]);
    })();
    return disposePromise;
  }

  return Object.freeze({ admit, dispose });
}
