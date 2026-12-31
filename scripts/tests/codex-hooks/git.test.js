const test = require("node:test");
const assert = require("node:assert/strict");
const {
  parseGitStatusBranchLine,
  parseGitStatusChanges,
  parseStagedFiles
} = require("../../codex-hooks/lib/git");

test("parseGitStatusBranchLine извлекает текущую ветку", () => {
  assert.equal(parseGitStatusBranchLine("## main-charts...origin/main-charts"), "main-charts");
  assert.equal(parseGitStatusBranchLine("## master"), "master");
  assert.equal(parseGitStatusBranchLine("## HEAD (no branch)"), "HEAD");
});

test("parseGitStatusChanges извлекает paths из git status без чтения файлов", () => {
  const changes = parseGitStatusChanges([
    " M scripts/codex-hooks/lib/config.js",
    "A  configs/codex-hooks.slider-diagram.json",
    "?? docs/example.md",
    "R  old.js -> new.js"
  ]);

  assert.deepEqual(changes, [
    "scripts/codex-hooks/lib/config.js",
    "configs/codex-hooks.slider-diagram.json",
    "docs/example.md",
    "new.js"
  ]);
});

test("parseGitStatusChanges декодирует quoted paths из git status", () => {
  assert.deepEqual(parseGitStatusChanges(['?? "private key.pem"']), ["private key.pem"]);
});

test("parseStagedFiles парсит staged paths", () => {
  assert.deepEqual(parseStagedFiles("a.js\r\nb/c.js\n\n"), ["a.js", "b/c.js"]);
});
