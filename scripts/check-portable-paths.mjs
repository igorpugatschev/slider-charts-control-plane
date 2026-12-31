#!/usr/bin/env node

// Gate переносимых путей для общих tracked-зон.
//
// Зачем: два писателя (Windows и Mac) работают в одном репозитории, и
// абсолютный путь одного ПК в общем коде ломает запуск у другого. Канон:
// в runtime/config-зонах — только repo-относительные пути, ~ или переменные
// окружения; абсолюты одного ПК допустимы в PROJECT_STATUS-секции своей
// платформы, в датированных отчётах и в ignored *.local.json.
//
// Режимы:
//   FAIL  — runtime/config-зоны: нарушение ломает запуск у второго писателя.
//   WARN  — документационные зоны: печатаются как список на вычистку,
//           но не роняют проверку (в них встречаются примеры layout).
// Флаги: --strict (WARN тоже fatal), --json (машиночитаемый вывод).
// Исключения: ignored configs/portable-paths.local.json -> { allow: ["путь#фрагмент"] }.

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const repoRoot = process.cwd();
const SELF = path.posix.join("scripts", "check-portable-paths.mjs");

const PATTERNS = [
  { id: "posix-home", re: /\/Users\/[A-Za-z0-9._-]+/g },
  { id: "posix-volume", re: /\/Volumes\/[A-Za-z0-9._-]+/g },
  { id: "windows-home-backslash", re: /C:\\+Users\\+[A-Za-z0-9._-]+/g },
  { id: "windows-home-slash", re: /C:\/Users\/[A-Za-z0-9._-]+/g },
];

const TEXT_EXTENSIONS = new Set([
  ".md", ".json", ".jsonc", ".js", ".mjs", ".cjs", ".ts", ".tsx", ".py",
  ".sh", ".ps1", ".yml", ".yaml", ".txt", ".toml", ".cfg", ".ini", ".xml",
]);

// Зоны, где нарушение = FAIL.
const FAIL_ZONES = [
  { prefix: "scripts/", exclude: ["scripts/tests/"] },
  { prefix: "configs/" },
  { prefix: "tools/" },
  { prefix: ".opencode/" },
  { prefix: ".agents/" },
  { prefix: "agents/slider-diagram-autotests/skills/" },
  { prefix: "qa-agent-methodology/", exclude: ["qa-agent-methodology/tests/"] },
  { prefix: "opencode.json", exact: true },
];

// Зоны, где нарушение = WARN (документация, примеры, фикстуры).
const WARN_ZONES = [
  { prefix: "agents/slider-diagram-autotests/" },
  { prefix: "docs/slider-diagram-autotests/" },
  { prefix: "qa-agent-methodology/" },
  { prefix: "AGENTS.md", exact: true },
];

// Reference/legacy зоны: не сканируются (история, чужой проект, чужие ПК).
const EXCLUDED_PREFIXES = [
  "agents/slider-ai-qa/",
  "docs/slider-ai/",
  "scripts/qa_harness/",
  "scripts/generate-codemap.mjs",
  "scripts/check-slider-api-tests.sh",
  "scripts/check-agent-layer.sh",
  "scripts/check-agent-layer-bootstrap.sh",
  "scripts/check-agent-prompt-regression.js",
  "scripts/slider_ai_qa_memory.py",
  "scripts/tests/",
  "PROJECT_STATUS.md",
  ".reports/",
];

function zoneOf(file) {
  for (const zone of FAIL_ZONES) {
    if (zone.exact) {
      if (file === zone.prefix) return "fail";
      continue;
    }
    if (file.startsWith(zone.prefix)) {
      if ((zone.exclude || []).some((skip) => file.startsWith(skip))) continue;
      return "fail";
    }
  }
  for (const zone of WARN_ZONES) {
    if (file.startsWith(zone.prefix)) {
      if ((zone.exclude || []).some((skip) => file.startsWith(skip))) continue;
      return "warn";
    }
  }
  return null;
}

function isExcluded(file) {
  return EXCLUDED_PREFIXES.some((prefix) =>
    prefix.endsWith("/") ? file.startsWith(prefix) : file === prefix,
  );
}

function loadAllowlist() {
  // tracked-allowlist (обоснование в репозитории) + ignored локальный.
  const entries = [];
  const trackedPath = path.join(repoRoot, "configs", "portable-paths.allow.json");
  if (fs.existsSync(trackedPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(trackedPath, "utf8"));
      for (const entry of parsed.entries || []) {
        entries.push({ ...entry, scope: "tracked" });
      }
    } catch {
      // повреждённый allowlist не должен молча разрешать нарушения
    }
  }
  const localPath = path.join(repoRoot, "configs", "portable-paths.local.json");
  if (fs.existsSync(localPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(localPath, "utf8"));
      for (const rule of parsed.allow || []) {
        entries.push({ file: rule.split("#")[0], reason: "local override", scope: "local" });
      }
    } catch {
      // игнорируем повреждённый локальный файл
    }
  }
  return entries;
}

function isAllowed(file, snippet, allowlist) {
  return allowlist.some((rule) => {
    if (rule.file && rule.file !== file) return false;
    if (rule.snippet && !snippet.includes(rule.snippet)) return false;
    return Boolean(rule.file || rule.snippet);
  });
}

function trackedFiles() {
  const out = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
  return out.split("\0").filter(Boolean);
}

function scanFile(file) {
  if (!TEXT_EXTENSIONS.has(path.extname(file))) return [];
  let content;
  try {
    content = fs.readFileSync(path.join(repoRoot, file), "utf8");
  } catch {
    return [];
  }
  if (content.includes("\0")) return [];
  const hits = [];
  content.split(/\r?\n/).forEach((line, index) => {
    for (const pattern of PATTERNS) {
      pattern.re.lastIndex = 0;
      const match = pattern.re.exec(line);
      if (match) {
        hits.push({ file, line: index + 1, id: pattern.id, snippet: match[0] });
      }
    }
  });
  return hits;
}

const strict = process.argv.includes("--strict");
const asJson = process.argv.includes("--json");
const allowlist = loadAllowlist();
const violations = [];
const warnings = [];

for (const file of trackedFiles()) {
  if (file === SELF) continue;
  if (isExcluded(file)) continue;
  const zone = zoneOf(file);
  if (!zone) continue;
  for (const hit of scanFile(file)) {
    if (isAllowed(file, hit.snippet, allowlist)) continue;
    const record = { ...hit, zone };
    if (zone === "fail") violations.push(record);
    else warnings.push(record);
  }
}

if (asJson) {
  console.log(JSON.stringify({ violations, warnings }, null, 1));
} else {
  for (const hit of violations) {
    console.error(`FAIL ${hit.file}:${hit.line} [${hit.id}] ${hit.snippet}`);
  }
  for (const hit of warnings) {
    console.warn(`WARN ${hit.file}:${hit.line} [${hit.id}] ${hit.snippet}`);
  }
  console.log(
    `portable-paths: FAIL=${violations.length} WARN=${warnings.length} (strict=${strict})`,
  );
}

if (violations.length > 0 || (strict && warnings.length > 0)) {
  process.exit(1);
}
