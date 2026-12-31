import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

// Chromium в Windows не стартует из каталога с включённой case sensitivity:
// SxS-загрузчик не находит зависимости и падает с «side-by-side configuration
// is incorrect». Репозиторий может лежать в case-sensitive каталоге, поэтому
// локальный кэш браузеров переводится в обычный режим явно.
function collectDirectories(base, depth = 6) {
  if (depth < 0) return [];
  let entries = [];
  try {
    entries = fs.readdirSync(base, { withFileTypes: true });
  } catch {
    return [];
  }
  return entries.filter(entry => entry.isDirectory())
    .flatMap(entry => [path.join(base, entry.name), ...collectDirectories(path.join(base, entry.name), depth - 1)]);
}

export function ensureCaseInsensitiveBrowsers(root) {
  const browsersPath = repoBrowsersPath(root);
  if (process.platform !== "win32") return { ok: true, changed: false, path: browsersPath, message: "не применимо вне Windows" };
  if (!fs.existsSync(browsersPath)) return { ok: true, changed: false, path: browsersPath, message: "каталог отсутствует" };
  const query = spawnSync("fsutil", ["file", "queryCaseSensitiveInfo", browsersPath], { encoding: "utf8" });
  const enabled = /case sensitive attribute .* is enabled/i.test(query.stdout || "");
  if (!enabled) return { ok: true, changed: false, path: browsersPath, message: "case sensitivity уже выключена" };
  const directories = [browsersPath, ...collectDirectories(browsersPath)];
  for (const directory of directories) {
    spawnSync("fsutil", ["file", "setCaseSensitiveInfo", directory, "disable"], { encoding: "utf8" });
  }
  const verify = spawnSync("fsutil", ["file", "queryCaseSensitiveInfo", browsersPath], { encoding: "utf8" });
  const stillEnabled = /case sensitive attribute .* is enabled/i.test(verify.stdout || "");
  return {
    ok: !stillEnabled,
    changed: !stillEnabled,
    path: browsersPath,
    message: stillEnabled
      ? "не удалось выключить case sensitivity; нужен запуск от администратора: fsutil file setCaseSensitiveInfo <каталог> disable"
      : "case sensitivity выключена для локального кэша браузеров",
  };
}

// Единственная проверка установленного runtime для launcher и setup-диагностики.
export function playwrightCli(root) {
  const runtime = path.join(root, "tools/playwright-mcp-runtime");
  try {
    const manifest = JSON.parse(fs.readFileSync(path.join(runtime, "package.json"), "utf8"));
    const installed = path.join(runtime, "node_modules/@playwright/mcp");
    const pkg = JSON.parse(fs.readFileSync(path.join(installed, "package.json"), "utf8"));
    if (pkg.version !== manifest.dependencies["@playwright/mcp"]) throw new Error("версия не совпадает");
    const cli = path.join(installed, "cli.js");
    fs.accessSync(cli, fs.constants.R_OK);
    return cli;
  } catch (error) {
    throw new Error(`PLAYWRIGHT RUNTIME BLOCKED: ${error.message}; выполните node scripts/setup-playwright-mcp.mjs --apply`);
  }
}

// Repo-local каталог браузеров: переносимый между ПК и игнорируемый git.
export function repoBrowsersPath(root) {
  return path.join(root, "tools", "playwright-mcp-runtime", ".browsers");
}

// Штатный кэш Playwright для текущей платформы.
export function defaultBrowsersPath() {
  if (process.platform === "darwin") return path.join(os.homedir(), "Library", "Caches", "ms-playwright");
  if (process.platform === "win32") {
    const local = process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local");
    return path.join(local, "ms-playwright");
  }
  return path.join(os.homedir(), ".cache", "ms-playwright");
}

// Каталог браузеров, который увидит запущенный MCP: repo-local приоритетнее.
export function effectiveBrowsersPath(root) {
  const repoLocal = repoBrowsersPath(root);
  return fs.existsSync(repoLocal) ? repoLocal : defaultBrowsersPath();
}

// Наличие браузера: каталог chromium-* с исполняемым файлом (chrome,
// chrome.exe, chrome-headless-shell, Chromium). Каталог без распакованного
// браузера считается отсутствующим: MCP падает с "Executable doesn't exist".
const BROWSER_EXECUTABLES = new Set([
  "chrome",
  "chrome.exe",
  "chrome-headless-shell",
  "chrome-headless-shell.exe",
  "Chromium",
  "headless_shell",
]);

function findExecutable(dir, depth) {
  if (depth < 0) return null;
  let entries = [];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return null;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isFile() && BROWSER_EXECUTABLES.has(entry.name)) return full;
  }
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const found = findExecutable(path.join(dir, entry.name), depth - 1);
    if (found) return found;
  }
  return null;
}

export function browserAvailable(root) {
  const candidates = [repoBrowsersPath(root), defaultBrowsersPath()];
  for (const dir of candidates) {
    try {
      if (!fs.statSync(dir).isDirectory()) continue;
    } catch {
      continue;
    }
    let entries = [];
    try {
      entries = fs.readdirSync(dir);
    } catch {
      continue;
    }
    for (const entry of entries.filter(name => name.startsWith("chromium")).sort().reverse()) {
      const executable = findExecutable(path.join(dir, entry), 3);
      if (executable) return { ok: true, dir, entry, executable };
    }
  }
  return { ok: false, dir: null, entry: null, executable: null };
}
