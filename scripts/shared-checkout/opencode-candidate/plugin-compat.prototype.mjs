// Offline SC3A prototype support. This module is not loaded by opencode.json.
export function composeV2Setup(id, setupParts) {
  return {
    id,
    async setup(context) {
      const disposables = [];
      let disposed = false;
      try {
        for (const setup of setupParts) {
          const value = await setup(context);
          if (value?.dispose) disposables.push(value);
          else if (typeof value === 'function') disposables.push({ dispose: value });
        }
      } catch (error) {
        const outcomes = await Promise.allSettled(disposables.reverse().map(item => item.dispose()));
        const failures = outcomes.filter(item => item.status === 'rejected').map(item => item.reason);
        if (failures.length) throw new AggregateError([error, ...failures], 'setup and cleanup failed');
        throw error;
      }
      return async () => {
        if (disposed) return;
        disposed = true;
        const outcomes = await Promise.allSettled(disposables.reverse().map(item => item.dispose()));
        const failures = outcomes.filter(item => item.status === 'rejected').map(item => item.reason);
        if (failures.length) throw new AggregateError(failures, 'cleanup failed');
      };
    },
  };
}
