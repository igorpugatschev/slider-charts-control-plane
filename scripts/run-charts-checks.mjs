#!/usr/bin/env node
// Клиент-независимый запуск только неграфических проверок charts-autotests.
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { repositoryPaths } from './graphify/paths.mjs';
import { runOwnedCli } from './graphify-freshness-hook.mjs';
export function checkPlan(action, source = repositoryPaths('charts-autotests').source) {
  const choices = {
    '--typecheck': ['node_modules/typescript/bin/tsc', '--noEmit'],
    '--lint': ['node_modules/eslint/bin/eslint.js', '.'],
    '--unit': ['node_modules/@playwright/test/cli.js', 'test', '--project=unit'],
  };
  if (!Object.hasOwn(choices,action)) throw new Error('Использование: --check|--typecheck|--lint|--unit; GUI/native здесь не запускаются');
  const [cli,...args] = choices[action];
  return { command: process.execPath, args: [path.join(source,cli),...args], cwd: source };
}
export async function main(args=process.argv.slice(2)) {
  if (args.length !== 1) throw new Error('Требуется одна явная проверка');
  if (args[0] === '--check') {
    const plans = ['--typecheck','--lint','--unit'].map(action=>({action,...checkPlan(action)}));
    for (const plan of plans) if (!fs.existsSync(plan.args[0])) throw new Error(`Зависимость отсутствует: ${plan.args[0]}`);
    console.log(JSON.stringify({status:'READY',source_root:plans[0].cwd,checks:plans.map(p=>p.action),native:'NOT_RUN'},null,2));return;
  }
  const plan = checkPlan(args[0]);
  const controller = new AbortController();
  const abort=()=>controller.abort();process.on('SIGINT',abort);process.on('SIGTERM',abort);
  try {
    await runOwnedCli(plan.command,plan.args,{cwd:plan.cwd,timeout:300000,signal:controller.signal,onStdout:data=>process.stdout.write(data),onStderr:data=>process.stderr.write(data)});
  } finally {process.off('SIGINT',abort);process.off('SIGTERM',abort);}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{await main();}catch(e){console.error(e.message);process.exitCode=1;}
}
