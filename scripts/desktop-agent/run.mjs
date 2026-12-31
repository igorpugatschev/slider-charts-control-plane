#!/usr/bin/env node
// stdio launcher: запускает только закреплённый native CLI, без установки на лету.
import {spawn} from 'node:child_process';
import {installation} from './runtime.mjs';

try {
  const {binary, env} = installation();
  const args = process.argv.slice(2);
  if (!args.length) throw Error('Укажите команду agent-desktop: version, permissions, mcp, skills, snapshot, session');
  const child = spawn(binary, args, {env, stdio: 'inherit'});
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal));
  child.once('error', error => { console.error(error.message); process.exitCode = 1; });
  child.once('exit', (code, signal) => { process.exitCode = code ?? (signal ? 1 : 0); });
} catch (error) {
  console.error(error.message);
  process.exitCode = 78;
}
