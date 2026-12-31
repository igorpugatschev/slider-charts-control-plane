#!/usr/bin/env node
// Установка/проверка закреплённого agent-desktop 1.2.0 в пользовательский runtime.
import path from 'node:path';
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import {installation, root, runtime, sharedHome, version} from './runtime.mjs';

const args = process.argv.slice(2);
if (args.some(arg => !['--apply', '--permissions'].includes(arg))) throw Error('Допустимы --apply и --permissions');
if (Number(process.versions.node.split('.')[0]) < 18) throw Error('Нужен Node 18+');

function run(command, argv, options = {}) {
  const result = spawnSync(command, argv, {stdio: 'inherit', timeout: 180000, ...options});
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
}

if (args.includes('--apply')) {
  fs.mkdirSync(runtime, {recursive: true, mode: 0o700});
  for (const name of ['package.json', 'package-lock.json']) {
    fs.copyFileSync(path.join(root, 'tools/agent-desktop-runtime', name), path.join(runtime, name));
  }
  run(process.platform === 'win32' ? 'npm.cmd' : 'npm',
    ['ci', '--ignore-scripts', '--no-audit', '--no-fund'],
    {cwd: runtime, shell: process.platform === 'win32'});
  const check = spawnSync(process.execPath,
    ['-p', 'require("./node_modules/agent-desktop/package.json").version'],
    {cwd: runtime, encoding: 'utf8'});
  if (check.status !== 0 || check.stdout.trim() !== version) throw Error('INSTALL_BLOCKED: версия пакета не совпала');
  run(process.execPath, [path.join(runtime, 'node_modules/agent-desktop/scripts/postinstall.js')], {cwd: runtime});
}

try {
  const {binary, env} = installation();
  const probe = spawnSync(binary, ['version'], {env, encoding: 'utf8', timeout: 15000});
  if (probe.error) throw probe.error;
  if (probe.status !== 0) throw Error('INSTALL_BLOCKED: CLI version завершился с ошибкой');
  const envelope = JSON.parse(probe.stdout);
  if (envelope.ok !== true || envelope.data?.version !== version) throw Error('INSTALL_BLOCKED: версия native CLI не совпала');
  console.log(probe.stdout.trim());
  if (args.includes('--apply')) {
    fs.mkdirSync(path.join(sharedHome, 'lib'), {recursive: true, mode: 0o700});
    fs.copyFileSync(path.join(root, 'scripts/desktop-agent/run.mjs'), path.join(sharedHome, 'run-agent-desktop.mjs'));
    fs.copyFileSync(path.join(root, 'scripts/desktop-agent/runtime.mjs'), path.join(sharedHome, 'runtime.mjs'));
    fs.copyFileSync(path.join(root, 'scripts/desktop-agent/runtime.mjs'), path.join(sharedHome, 'lib/agent-desktop-runtime.mjs'));
    console.log(`PASS: общий launcher ${path.join(sharedHome, 'run-agent-desktop.mjs')}`);
  }
  console.log(`PASS: установка ${version}, платформа ${process.platform}-${process.arch}; разрешения проверяются отдельно`);
  if (args.includes('--permissions')) run(binary, ['permissions'], {env});
} catch (error) {
  console.error(error.message);
  process.exitCode = 78;
}
