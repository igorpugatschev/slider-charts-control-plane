#!/usr/bin/env node

// Валидатор discovery-слоя skills проекта Slider Diagram.
// Модель (с 27.10.2026):
//   - канон проектных скиллов: agents/slider-diagram-autotests/skills/<id>/
//   - discovery-зеркала: .agents/skills/<id>/ — реальные копии (не symlink)
//   - legacy Slider AI (agents/slider-ai-qa/codex/skills/) в discovery быть
//     не должно: они reference-only и не активируются автоматически.
// Норматив: agentskills.io (описание <= 1024 символов, SKILL.md <= 500 строк).

const fs = require("fs");
const path = require("path");

const repoRoot = process.cwd();
const projectRoot = path.join(repoRoot, "agents/slider-diagram-autotests/skills");
const legacyRoot = path.join(repoRoot, "agents/slider-ai-qa/codex/skills");
const discoveryRoot = path.join(repoRoot, ".agents/skills");

const MAX_DESCRIPTION_CHARS = 1024;
const MAX_SKILL_LINES = 500;

const riskySkills = new Set([
  "qa-adversarial-audit",
  "qa-security-headers",
  "qa-devtools-console-js",
  "chrome-devtools-mcp-runner",
]);

const criticalImplicitSkills = new Set([
  "context-engineering",
  "slider-api-testing",
  "slider-ui-testing",
  "sdet-reverse-engineering-docs",
  "skill-review-loop",
  "qa-task-completion-validator",
]);

function fail(message) {
  console.error(`FAIL: ${message}`);
  process.exitCode = 1;
}

function readUtf8(filePath) {
  return fs.readFileSync(filePath, "utf8");
}

function listEntries(root) {
  return fs
    .readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() || entry.isSymbolicLink())
    .map((entry) => entry.name)
    .filter((name) => fs.existsSync(path.join(root, name, "SKILL.md")))
    .sort();
}

function parseFrontmatter(skillPath) {
  const raw = readUtf8(skillPath);
  // Переводы строк допускаются в обоих видах: Windows-чекаут даёт CRLF.
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
  if (!match) {
    return null;
  }
  const data = {};
  for (const line of match[1].split(/\r?\n/)) {
    const field = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!field) {
      continue;
    }
    const value = field[2].replace(/^["']|["']$/g, "").trim();
    data[field[1]] = value;
  }
  return data;
}

function identicalFiles(canonicalFile, mirrorFile) {
  return (
    fs.existsSync(canonicalFile) &&
    fs.existsSync(mirrorFile) &&
    readUtf8(canonicalFile) === readUtf8(mirrorFile)
  );
}

if (!fs.existsSync(projectRoot)) {
  fail(`missing project skills root: ${projectRoot}`);
}

if (!fs.existsSync(legacyRoot)) {
  fail(`missing legacy skills root: ${legacyRoot}`);
}

if (!fs.existsSync(discoveryRoot)) {
  fail(`missing discovery skills root: ${discoveryRoot}`);
}

const projectSkills = fs.existsSync(projectRoot) ? listEntries(projectRoot) : [];
const legacySkills = fs.existsSync(legacyRoot) ? listEntries(legacyRoot) : [];
const discoverySkills = fs.existsSync(discoveryRoot) ? listEntries(discoveryRoot) : [];

if (projectSkills.length === 0) {
  fail("no project skills found");
}

// 1. Проектные скиллы: frontmatter, лимиты стандарта, зеркало-копия.
for (const skillName of projectSkills) {
  const skillFile = path.join(projectRoot, skillName, "SKILL.md");
  const frontmatter = parseFrontmatter(skillFile);

  if (!frontmatter) {
    fail(`${skillName}: SKILL.md missing YAML frontmatter`);
    continue;
  }

  if (frontmatter.name !== skillName) {
    fail(`${skillName}: frontmatter name must match directory name`);
  }

  if (!frontmatter.description) {
    fail(`${skillName}: description is required`);
  }

  if (frontmatter.description && frontmatter.description.length > MAX_DESCRIPTION_CHARS) {
    fail(`${skillName}: description must be <= ${MAX_DESCRIPTION_CHARS} chars`);
  }

  const lineCount = readUtf8(skillFile).split("\n").length;
  if (lineCount > MAX_SKILL_LINES) {
    fail(`${skillName}: SKILL.md must be <= ${MAX_SKILL_LINES} lines`);
  }

  const mirrorSkill = path.join(discoveryRoot, skillName, "SKILL.md");
  if (!fs.existsSync(mirrorSkill)) {
    fail(`${skillName}: missing .agents/skills discovery mirror`);
  } else if (!identicalFiles(skillFile, mirrorSkill)) {
    fail(`${skillName}: discovery mirror differs from canonical SKILL.md`);
  }

  const canonicalEvals = path.join(projectRoot, skillName, "evals", "evals.json");
  if (fs.existsSync(canonicalEvals)) {
    const mirrorEvals = path.join(discoveryRoot, skillName, "evals", "evals.json");
    if (!identicalFiles(canonicalEvals, mirrorEvals)) {
      fail(`${skillName}: evals/evals.json missing or differs in discovery mirror`);
    }
    try {
      JSON.parse(readUtf8(canonicalEvals));
    } catch (error) {
      fail(`${skillName}: evals/evals.json is not valid JSON (${error.message})`);
    }
  }
}

// 2. Discovery не должен содержать ничего, кроме проектных зеркал.
for (const skillName of discoverySkills) {
  if (!projectSkills.includes(skillName)) {
    const entry = fs.lstatSync(path.join(discoveryRoot, skillName));
    const kind = entry.isSymbolicLink() ? "symlink" : "directory";
    fail(`${skillName}: unexpected ${kind} in discovery layer (only project skill mirrors allowed)`);
  }
}

// 3. Legacy-канон: прежние правила метаданных (reference-only, вне discovery).
for (const skillName of legacySkills) {
  const skillPath = path.join(legacyRoot, skillName, "SKILL.md");
  const frontmatter = parseFrontmatter(skillPath);

  if (!frontmatter) {
    fail(`legacy ${skillName}: SKILL.md missing YAML frontmatter`);
    continue;
  }

  if (frontmatter.name !== skillName) {
    fail(`legacy ${skillName}: frontmatter name must match directory name`);
  }

  if (!frontmatter.description) {
    fail(`legacy ${skillName}: description is required`);
  }

  if (frontmatter.description && frontmatter.description.length > 260) {
    fail(`legacy ${skillName}: description must be concise, <= 260 chars`);
  }

  if (frontmatter.description && /^Use when/i.test(frontmatter.description)) {
    fail(`legacy ${skillName}: description should front-load task trigger, not generic 'Use when'`);
  }

  if (discoverySkills.includes(skillName)) {
    fail(`legacy ${skillName}: must not be discoverable in .agents/skills`);
  }

  if (riskySkills.has(skillName)) {
    const metadata = path.join(legacyRoot, skillName, "agents", "openai.yaml");
    const text = fs.existsSync(metadata) ? readUtf8(metadata) : "";
    if (!text.includes("allow_implicit_invocation: false")) {
      fail(`legacy ${skillName}: risky skill must disable implicit invocation`);
    }
  }

  if (criticalImplicitSkills.has(skillName) && !fs.existsSync(path.join(legacyRoot, skillName, "agents", "openai.yaml"))) {
    fail(`legacy ${skillName}: critical skill should have agents/openai.yaml metadata`);
  }
}

if (process.exitCode) {
  process.exit();
}

console.log(`OK: ${projectSkills.length} project skill(s) mirrored, ${legacySkills.length} legacy skill(s) out of discovery`);
