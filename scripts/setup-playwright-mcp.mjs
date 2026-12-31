#!/usr/bin/env node
// Диагностика: node scripts/setup-playwright-mcp.mjs
// Установка по lockfile: node scripts/setup-playwright-mcp.mjs --apply
// Установка браузера в repo-local каталог: node scripts/setup-playwright-mcp.mjs --browsers
// setup не меняет клиентские MCP-конфиги.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { browserAvailable, ensureCaseInsensitiveBrowsers, playwrightCli, repoBrowsersPath } from "./playwright-mcp-runtime.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const runtime = path.join(root, "tools/playwright-mcp-runtime");
const knownFlags = new Set(["--apply", "--browsers", "--check"]);

function installBrowsers() {
  const browsersPath = repoBrowsersPath(root);
  fs.mkdirSync(browsersPath, { recursive: true });
  // Каталог кэша браузеров должен быть обычным (не case-sensitive): иначе
  // Chromium на Windows не стартует. Флаг снимается до установки, чтобы
  // вложенные каталоги унаследовали обычный режим.
  const caseFix = ensureCaseInsensitiveBrowsers(root);
  if (caseFix.changed) console.log(`PASS: ${caseFix.message}`);
  else if (!caseFix.ok) console.warn(`WARN: ${caseFix.message}`);
  const cli = path.join(runtime, "node_modules", "playwright", "cli.js");
  if (!fs.existsSync(cli)) {
    throw new Error(`PLAYWRIGHT CLI не найден: ${cli}; сначала выполните setup-playwright-mcp.mjs --apply`);
  }
  const result = spawnSync(process.execPath, [cli, "install", "chromium"], {
    cwd: runtime,
    stdio: "inherit",
    env: { ...process.env, PLAYWRIGHT_BROWSERS_PATH: browsersPath },
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
  return browsersPath;
}

try {
  if (Number(process.versions.node.split(".")[0]) < 20) throw new Error("Нужен Node 20+");
  const unknown = process.argv.slice(2).filter(arg => !knownFlags.has(arg));
  if (unknown.length > 0) {
    throw new Error("Использование: node scripts/setup-playwright-mcp.mjs [--apply] [--browsers] [--check]");
  }
  if (process.argv.includes("--apply")) {
    const result = spawnSync(process.platform === "win32" ? "npm.cmd" : "npm",
      ["ci", "--ignore-scripts", "--no-audit", "--no-fund"],
      { cwd: runtime, stdio: "inherit", shell: process.platform === "win32" });
    if (result.error) throw result.error;
    if (result.status !== 0) process.exit(result.status || 1);
  }
  playwrightCli(root);
  console.log("PASS: закреплённый Playwright MCP установлен");
  if (process.argv.includes("--browsers")) {
    const browsersPath = installBrowsers();
    console.log(`PASS: chromium установлен в ${browsersPath}`);
  }
  const browser = browserAvailable(root);
  if (browser.ok) {
    console.log(`PASS: браузер chromium найден (${browser.entry} в ${browser.dir})`);
  } else {
    console.log("WARN: браузер chromium не найден; MCP запустится, но browser_navigate вернёт ошибку");
    console.log("      установка: node scripts/setup-playwright-mcp.mjs --browsers");
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 78;
}
