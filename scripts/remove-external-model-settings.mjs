#!/usr/bin/env node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Только настройки прежних дополнительных исполнителей, вне OpenCode.
export const removedNames = new Set([
  "OPENAI_API_KEY", "OPENAI_BASE_URL", "ANTHROPIC_API_KEY",
  "BIG_MODEL", "MIDDLE_MODEL", "SMALL_MODEL", "ROUTERAI_API_KEY",
  "OPENCODE_exampleorg_API_KEY", "OPENCODE_SLIDERROUTER_API_KEY",
]);

export function removeModelSettings(text) {
  const removed = [];
  const result = text.split(/(?<=\n)/).filter(line => {
    const match = /^(?:\uFEFF)?\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/.exec(line);
    if (!match || !removedNames.has(match[1])) return true;
    removed.push(match[1]);
    return false;
  }).join("");
  return { text: result, removed: [...new Set(removed)] };
}

function main() {
  const args = process.argv.slice(2);
  if (args.some(arg => arg !== "--apply")) throw new Error("Допустим только --apply; по умолчанию dry-run");
  const vault = path.join(os.homedir(), ".codex", "local-secrets.env");
  if (!fs.existsSync(vault)) { console.log("Локальный vault отсутствует"); return; }
  if (fs.lstatSync(vault).isSymbolicLink()) throw new Error("Vault не должен быть symlink/junction");
  const current = fs.readFileSync(vault, "utf8");
  const result = removeModelSettings(current);
  if (args.includes("--apply") && result.removed.length) {
    // Запись в существующий файл сохраняет его ACL; секретные backups не создаются.
    fs.writeFileSync(vault, result.text);
  }
  console.log(JSON.stringify({ mode: args.includes("--apply") ? "apply" : "dry-run", removedNames: result.removed }));
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main(); } catch (error) { console.error(error.code || error.message); process.exitCode = 1; }
}
