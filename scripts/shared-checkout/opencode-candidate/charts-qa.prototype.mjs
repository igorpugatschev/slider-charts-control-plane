// Offline SC3A prototype only. This is deliberately not a default plugin entry:
// trusted policy and gates must be supplied by a future reviewed live wiring.
import { createAdmissionController } from '../admission.mjs';
import { createDigestPublisher, installGuardedTools } from '../opencode-v2.mjs';
import { composeV2Setup } from './plugin-compat.prototype.mjs';

export function createChartsPluginPrototype({ policy, requiredGate, refreshGate }) {
  return composeV2Setup('slider.charts-qa', [
    context => installGuardedTools(context, { policy }),
    async context => {
      const admission = createAdmissionController({
        requiredGate,
        refreshGate,
        ownerBudgetMs: 187_000,
        outerBudgetMs: 190_000,
      });
      const publisher = createDigestPublisher(context, { policy, limit: 50 });
      const prompt = await context.session.hook('prompt', async event => {
        await admission.admit({ sessionID: event.sessionID });
        await publisher.publish(event.sessionID);
      });
      let disposed = false;
      return {
        async dispose() {
          if (disposed) return;
          disposed = true;
          await prompt.dispose();
          await admission.dispose();
          await publisher.dispose();
        },
      };
    },
  ]);
}
