import {main} from './cli.mjs';

await main(['bind', ...process.argv.slice(2)]);
