// Порт agent-desktop 1.2.0 из slider-web-control-plane ( project 61).
// Пути переносимые: repo-relative для манифестов и ~/.local/share для runtime.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import os from 'node:os';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const sharedHome = path.join(os.homedir(), '.local/share/slider-agent-desktop');
export const runtime = path.join(sharedHome, 'runtime');
export const version = '1.2.0';

export function installation() {
  const directory = path.join(runtime, 'node_modules/agent-desktop');
  const manifest = path.join(directory, 'package.json');
  if (!fs.existsSync(manifest) || JSON.parse(fs.readFileSync(manifest)).version !== version) {
    throw Error(`INSTALL_BLOCKED: нужен agent-desktop ${version}; node scripts/desktop-agent/setup.mjs --apply`);
  }
  const require = createRequire(import.meta.url);
  const platform = require(path.join(directory, 'lib/platform.js'));
  const entry = platform.resolve(process.platform, process.arch);
  if (!entry?.released) throw Error(`PLATFORM_BLOCKED: ${process.platform}-${process.arch}`);
  const binary = path.join(directory, 'bin', entry.binaryName);
  fs.accessSync(binary, fs.constants.X_OK);
  const env = {...process.env};
  env.AGENT_DESKTOP_HOME = path.join(sharedHome, 'state');
  for (const key of ['AGENT_DESKTOP_SESSION', 'AGENT_DESKTOP_AGENT_ID', 'AGENT_DESKTOP_MACOS_HELPER_PATH']) delete env[key];
  if (process.platform === 'darwin') {
    const helper = path.join(directory, 'bin', platform.MACOS_HELPER_NAME);
    fs.accessSync(helper, fs.constants.X_OK);
    env.AGENT_DESKTOP_MACOS_HELPER_PATH = helper;
  }
  return {binary, env};
}
