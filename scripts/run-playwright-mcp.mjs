#!/usr/bin/env node
// Локальный запуск закреплённого Playwright MCP для OpenCode в control-plane.
// Не вызывает npm и не скачивает пакеты при старте: используется только
// установленный CLI из tools/playwright-mcp-runtime (setup: node
// scripts/setup-playwright-mcp.mjs --apply). Аргументы повторяют проверенную
// конфигурацию slider-web-control-plane: chromium headless, изолированный
// профиль, sandbox отключён (локальный отладочный контекст).
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { effectiveBrowsersPath, ensureCaseInsensitiveBrowsers, playwrightCli } from "./playwright-mcp-runtime.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// Ремонт кэша браузеров до старта: Chromium не запускается из
// case-sensitive каталога на Windows.
const caseFix = ensureCaseInsensitiveBrowsers(root);
if (caseFix.changed) console.error(`[playwright-mcp] ${caseFix.message}`);
else if (!caseFix.ok) console.error(`[playwright-mcp] WARN: ${caseFix.message}`);
const child = spawn(process.execPath, [
  playwrightCli(root),
  "--browser", "chromium",
  "--headless",
  "--isolated",
  "--no-sandbox",
  "--viewport-size", "1920x1080"
], {
  cwd: root,
  stdio: "inherit",
  // Repo-local каталог браузеров (tools/playwright-mcp-runtime/.browsers)
  // приоритетнее системного кэша: переносимо между ПК одного проекта.
  env: { ...process.env, PLAYWRIGHT_BROWSERS_PATH: effectiveBrowsersPath(root) },
});

const forward = signal => { if (!child.killed) child.kill(signal); };
process.once("SIGINT", () => forward("SIGINT"));
process.once("SIGTERM", () => forward("SIGTERM"));
child.once("error", error => { console.error(error.message); process.exitCode = 1; });
child.once("exit", (code, signal) => { process.exitCode = code ?? (signal ? 1 : 0); });
