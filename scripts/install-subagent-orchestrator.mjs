#!/usr/bin/env node
import { copyFile, lstat, mkdir, readFile, readdir, rmdir, unlink } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const sourceRoot = path.join(repoRoot, "agents", "subagent-orchestrator");
const codexHome = process.env.CODEX_HOME || path.join(os.homedir(), ".codex");
const destinationRoot = path.join(codexHome, "skills", "subagent-orchestrator");
const legacyRoot = path.resolve(codexHome, "skills", "multi-model-orchestrator");
const files = ["SKILL.md", "agents/openai.yaml", "references/setup.md"];

async function assertPlainPath(target) {
  const base = path.resolve(codexHome);
  const absolute = path.resolve(target);
  const relative = path.relative(base, absolute);
  if (relative.startsWith("..") || path.isAbsolute(relative)) throw new Error("Путь вне CODEX_HOME");
  let current = base;
  for (const part of ["", ...relative.split(path.sep).filter(Boolean)]) {
    if (part) current = path.join(current, part);
    try {
      if ((await lstat(current)).isSymbolicLink()) throw new Error("Ссылка/junction в пути skill запрещена");
    } catch (error) { if (error.code !== "ENOENT") throw error; }
  }
}

async function preflight() {
  // Проверить все пути до первой записи или удаления.
  for (const root of [legacyRoot, destinationRoot]) {
    await assertPlainPath(root);
    for (const relative of files) await assertPlainPath(path.join(root, relative));
  }
}

export async function checkInstallation() {
  await preflight();
  const mismatches = [];
  for (const relative of files) {
    const source = await readFile(path.join(sourceRoot, relative));
    const destination = await readFile(path.join(destinationRoot, relative)).catch(() => undefined);
    if (!destination || !source.equals(destination)) mismatches.push(relative);
  }
  for (const relative of files) {
    try { await lstat(path.join(legacyRoot, relative)); mismatches.push(`legacy/${relative}`); }
    catch (error) { if (error.code !== "ENOENT") throw error; }
  }
  return mismatches;
}

export async function install() {
  await preflight();
  // Только точные файлы нашей прежней установки; recursive delete запрещён.
  for (const relative of files) {
    const target = path.resolve(legacyRoot, relative);
    if (!target.startsWith(legacyRoot + path.sep)) throw new Error("Путь вне прежнего skill");
    await unlink(target).catch(error => { if (error.code !== "ENOENT") throw error; });
  }
  for (const relative of ["agents", "references", ""]) {
    const target = path.resolve(legacyRoot, relative);
    try { if ((await readdir(target)).length === 0) await rmdir(target); }
    catch (error) { if (error.code !== "ENOENT") throw error; }
  }
  for (const relative of files) {
    const destination = path.join(destinationRoot, relative);
    await mkdir(path.dirname(destination), { recursive: true });
    await copyFile(path.join(sourceRoot, relative), destination);
  }
}

async function main() {
  if (process.argv.includes("--check")) {
    const mismatches = await checkInstallation();
    if (mismatches.length) throw new Error(`SUBAGENT_SKILL_STALE: ${mismatches.join(", ")}`);
    console.log("subagent-orchestrator: синхронизирован");
  } else {
    await install();
    console.log("subagent-orchestrator: установлен; прежний skill отключён");
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
