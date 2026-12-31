#!/usr/bin/env node
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = path.resolve(import.meta.dirname, "..");
const temporaryHome = fs.mkdtempSync(path.join(os.tmpdir(), "qa-methodology-install-"));
const target = path.join(temporaryHome, "skills", "qa-test-design");
const runInstaller = (...args) => execFileSync(process.execPath, [path.join(ROOT, "scripts", "install.mjs"), ...args], {
  cwd: ROOT,
  env: { ...process.env, CODEX_HOME: temporaryHome },
  encoding: "utf8",
});

try {
  runInstaller();
  assert.ok(fs.existsSync(path.join(target, "SKILL.md")), "SKILL.md отсутствует");
  assert.ok(fs.existsSync(path.join(target, "references", "codex-installation-and-usage.md")), "runbook отсутствует");
  const knowledge = path.join(target, "references", "qa-methodology");
  assert.equal(fs.readdirSync(path.join(knowledge, "cards")).filter((name) => name.endsWith(".json")).length, 56);
  assert.equal(JSON.parse(fs.readFileSync(path.join(knowledge, "sources.json"), "utf8")).sources.length, 9);
  assert.equal(JSON.parse(fs.readFileSync(path.join(knowledge, "evaluation-corpus.json"), "utf8")).cases.length, 10);
  assert.equal(JSON.parse(fs.readFileSync(path.join(knowledge, "extensions", "think-cell", "behavior-catalog.json"), "utf8")).behaviors.length, 15);
  assert.equal(JSON.parse(fs.readFileSync(path.join(knowledge, "extensions", "think-cell", "evaluation-corpus.json"), "utf8")).cases.length, 3);
  assert.equal(JSON.parse(fs.readFileSync(path.join(knowledge, "extensions", "think-cell", "sources.json"), "utf8")).sources.length, 19);
  const manifest = JSON.parse(fs.readFileSync(path.join(target, ".qa-agent-methodology-install.json"), "utf8"));
  assert.deepEqual(manifest.bundle, {
    cards: 56,
    sources: 9,
    evaluations: 10,
    extensions: { "think-cell": { sources: 19, behaviors: 15, evaluations: 3 } },
    runbook: true,
  });
  assert.equal(manifest.schema_version, 3);
  runInstaller("--replace");
  assert.ok(fs.existsSync(path.join(target, "references", "qa-methodology", "taxonomy.json")), "replace потерял knowledge bundle");
  console.log("INSTALL PASS: autonomous bundle cards=56, think-cell behaviors=15, replace=atomic");
} finally {
  fs.rmSync(temporaryHome, { recursive: true, force: true });
}
