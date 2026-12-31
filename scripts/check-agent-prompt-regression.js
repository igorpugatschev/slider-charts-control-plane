#!/usr/bin/env node

const fs = require("fs");
const path = require("path");

const repoRoot = process.argv.includes("--root")
  ? path.resolve(process.argv[process.argv.indexOf("--root") + 1] || "")
  : process.cwd();

const requiredFiles = [
  "AGENTS.md",
  ".context-artifacts.json",
  "agents/slider-ai-qa/codex/README.md",
  "agents/slider-ai-qa/codex/prompts/targeted-feature-qa.md",
  "agents/slider-ai-qa/codex/prompts/stage-merged-task-qa.md",
  "agents/slider-ai-qa/codex/prompts/qa-release-sdet.md",
  "agents/slider-ai-qa/codex/prompts/editor-assets-qa-scan.md",
  "agents/slider-ai-qa/codex/prompts/full-test-scenario-run.md",
  "agents/slider-ai-qa/codex/prompts/test-run-failure-triage.md",
  "agents/slider-ai-qa/codex/prompts/qa-release-sdet-command.md",
  "agents/slider-ai-qa/codex/prompts/skill-review-loop.md",
  "docs/slider-ai/api-tests/README.md",
  "docs/slider-ai/api-tests/mcp-allowlist-policy.md",
  "docs/slider-ai/api-tests/qa/TARGETED_FEATURE_QA_FLOW.md",
  "docs/slider-ai/api-tests/qa/TARGETED_FEATURE_QA_CHECKLIST.md",
  "docs/slider-ai/api-tests/qa/agent-evidence-contract.md",
  "docs/slider-ai/api-tests/qa/agent-prompt-regression-checklist.md",
  "docs/slider-ai/api-tests/qa/agent-pilot-playbook.md",
  "docs/slider-ai/api-tests/qa/agent-layer-bootstrap.md",
  "docs/slider-ai/api-tests/qa/agent-pilots/README.md",
  "docs/slider-ai/api-tests/qa/skill-reviews/current-summary.md",
];

const promptFiles = [
  "agents/slider-ai-qa/codex/prompts/targeted-feature-qa.md",
  "agents/slider-ai-qa/codex/prompts/stage-merged-task-qa.md",
  "agents/slider-ai-qa/codex/prompts/qa-release-sdet.md",
  "agents/slider-ai-qa/codex/prompts/full-test-scenario-run.md",
  "agents/slider-ai-qa/codex/prompts/test-run-failure-triage.md",
];

const apiTestsBranchPromptFiles = [
  "agents/slider-ai-qa/codex/prompts/targeted-feature-qa.md",
  "agents/slider-ai-qa/codex/prompts/stage-merged-task-qa.md",
  "agents/slider-ai-qa/codex/prompts/qa-release-sdet.md",
  "agents/slider-ai-qa/codex/prompts/editor-assets-qa-scan.md",
  "agents/slider-ai-qa/codex/prompts/full-test-scenario-run.md",
  "agents/slider-ai-qa/codex/prompts/test-run-failure-triage.md",
];

const commandBranchRuleFiles = [
  "agents/slider-ai-qa/codex/prompts/qa-release-sdet-command.md",
  "agents/slider-ai-qa/codex/prompts/skill-review-loop.md",
];

const promptRequiredTokens = [
  "Context Intelligence",
  "source_projects_queried",
  "context7_libraries_queried",
  "context7_skip_reason",
  "fallback_reason",
  "source_evidence",
  "runtime_evidence",
  "test_evidence",
  "conversion_statuses",
  "PASS WITH GAPS",
  "Skill Review observation",
];

const targetedPromptRequiredTokens = [
  "## Mode behavior",
  "`single-section`",
  "`pre-release-delta`",
  "explorer/read-only",
  "integrator/operator",
  "## Stop gates",
  "BLOCKED_CONTEXT_GATE",
  "Context7 BLOCKED",
  "api-tests DIRTY",
  "BRANCH BLOCKED",
  "SIDE_EFFECT BLOCKED",
  "RUNTIME BLOCKED",
  "MERGE BLOCKED",
  "SECURITY BLOCKED",
  "git -C /home/qa/slider/api-tests status --short --branch",
  "git -C /home/qa/slider/api-tests branch --show-current",
  "branch_gate:",
  "api_tests_branch:",
  "branch_status:",
  "merge_status:",
  "approval_gate:",
  "rework_diff_basis:",
  "docs_mapping_inventory_sync:",
  "commit_hash:",
  "skill_review_observation:",
  "SKIP(reason)",
];

const targetedFlowRequiredTokens = [
  "## Mode behavior",
  "`single-section`",
  "`pre-release-delta`",
  "explorer/read-only",
  "integrator/operator",
  "## Stop gates",
  "git -C /home/qa/slider/api-tests status --short --branch",
  "git -C /home/qa/slider/api-tests branch --show-current",
  "mapping/inventory/docs",
  "SKIP(reason)",
];

const apiTestsBranchRequiredTokens = [
  "Branch isolation для",
  "git -C /home/qa/slider/api-tests status --short --branch",
  "git -C /home/qa/slider/api-tests branch --show-current",
  "APPROVE",
  "merge",
  "develop",
  "branch_gate",
  "api_tests_branch",
  "branch_status",
  "merge_status",
  "approval_gate",
  "rework_diff_basis",
];

const fullTestScenarioRunRequiredTokens = [
  "Full Test Scenario Run",
  "inventory-only",
  "full-run",
  "full-run-with-rerun",
  "report-only",
  "Context Intelligence",
  "Stop gates",
  "inventory -> collect-only",
  "API/helper",
  "UI/Playwright",
  "UI MCP",
  "Editor/AI/assets SDET",
  "Security",
  "AI transport",
  "AI quality",
  "pass",
  "fail-product",
  "fail-test",
  "skip-env",
  "xfail-known",
  "xpass-risk",
  "flaky",
  "blocked-by-env",
  "classification_summary",
  "failed_or_blocked_scenarios",
  "report_path",
  "skill_review_observation",
];

const testRunFailureTriageRequiredTokens = [
  "Test Run Failure Triage",
  "full-test-scenario-run",
  "role_assignment",
  "@analyst",
  "@tester",
  "@ui-tester",
  "@ui-test-author",
  "@documentalist",
  "@archivist",
  "qa-flaky-test-hunter",
  "product_bug",
  "test_bug",
  "framework_error",
  "fixture_or_data",
  "env_blocked",
  "flaky_infra",
  "xpass_review",
  "repair_plan",
  "failure_clusters",
  "unresolved_failures",
  "docs_mapping_inventory_sync",
  "branch_gate",
  "SKIP(reason)",
];

const compactBranchRuleRequiredTokens = [
  "отдельной branch/worktree",
  "APPROVE",
  "merge",
];

const globalRequiredTokens = [
  {
    file: "docs/slider-ai/api-tests/qa/agent-evidence-contract.md",
    tokens: [
      "source_projects_queried",
      "Conversion status",
      "automated",
      "manual-only",
      "blocked-by-testability",
      "blocked-by-env",
      "rejected-noise",
    ],
  },
  {
    file: "docs/slider-ai/api-tests/qa/agent-pilot-playbook.md",
    tokens: ["quality_metrics", "executable_test_rate", "conversion_rate", "false_positive_count"],
  },
  {
    file: "docs/slider-ai/api-tests/qa/agent-layer-bootstrap.md",
    tokens: [".context-artifacts.json", ".agents/skills", "check-agent-layer.sh"],
  },
  {
    file: "agents/slider-ai-qa/codex/README.md",
    tokens: [
      "Official Codex Skills discovery",
      "Context Intelligence Gate",
      "AI-agent QA/SDET maturity",
      "full-test-scenario-run",
      "test-run-failure-triage",
    ],
  },
  {
    file: "docs/slider-ai/api-tests/qa/agent-prompt-regression-checklist.md",
    tokens: [
      "Stop gates",
      "Mode behavior",
      "Full run execution",
      "Failure triage and repair",
      "branch_gate",
      "api_tests_branch",
      "merge_status",
      "approval_gate",
      "rework_diff_basis",
      "Все active prompts",
      "skill_review_observation",
      "SKIP(reason)",
    ],
  },
  {
    file: "docs/slider-ai/api-tests/README.md",
    tokens: ["impact_mapping.json", "docs/analysis/test_inventory.md/json", "marker-блоки QA-control docs", "SKIP(reason)"],
  },
];

function fail(message) {
  console.error(`FAIL: ${message}`);
  process.exitCode = 1;
}

function readFile(relativePath) {
  return fs.readFileSync(path.join(repoRoot, relativePath), "utf8");
}

function fileExists(relativePath) {
  return fs.existsSync(path.join(repoRoot, relativePath));
}

function requireFile(relativePath) {
  if (!fileExists(relativePath)) {
    fail(`missing file: ${relativePath}`);
    return false;
  }
  return true;
}

function requireTokens(relativePath, tokens) {
  if (!requireFile(relativePath)) {
    return;
  }
  const content = readFile(relativePath);
  for (const token of tokens) {
    if (!content.includes(token)) {
      fail(`${relativePath}: missing required token "${token}"`);
    }
  }
}

function checkContextArtifacts() {
  const relativePath = ".context-artifacts.json";
  if (!requireFile(relativePath)) {
    return;
  }

  let parsed;
  try {
    parsed = JSON.parse(readFile(relativePath));
  } catch (error) {
    fail(`${relativePath}: invalid JSON: ${error.message}`);
    return;
  }

  if (!Array.isArray(parsed.artifacts) || parsed.artifacts.length === 0) {
    fail(`${relativePath}: artifacts must be a non-empty array`);
    return;
  }

  const allowedExternalRoots = Array.isArray(parsed.allowed_external_roots)
    ? parsed.allowed_external_roots.map((root) => path.resolve(repoRoot, root))
    : [];

  for (const allowedRoot of allowedExternalRoots) {
    const relativeAllowedRoot = path.relative(path.dirname(repoRoot), allowedRoot);
    if (
      relativeAllowedRoot.startsWith("..") ||
      path.isAbsolute(relativeAllowedRoot) ||
      allowedRoot === path.dirname(repoRoot)
    ) {
      fail(`${relativePath}: allowed external root must be an explicit sibling of repo: ${allowedRoot}`);
    }
  }

  const names = new Set();
  for (const artifact of parsed.artifacts) {
    if (!artifact.name || !artifact.path || !artifact.description) {
      fail(`${relativePath}: every artifact needs name, path and description`);
      continue;
    }
    if (names.has(artifact.name)) {
      fail(`${relativePath}: duplicate artifact name "${artifact.name}"`);
    }
    names.add(artifact.name);

    const artifactPath = path.resolve(repoRoot, artifact.path);
    const artifactRelativePath = path.relative(repoRoot, artifactPath);
    if (artifactRelativePath.startsWith("..") || path.isAbsolute(artifactRelativePath)) {
      const isAllowedExternal = allowedExternalRoots.some(
        (allowedRoot) =>
          artifactPath === allowedRoot || artifactPath.startsWith(`${allowedRoot}${path.sep}`),
      );
      if (!isAllowedExternal) {
        fail(`${relativePath}: artifact "${artifact.name}" points outside allowed roots`);
      }
    }
    if (!fs.existsSync(artifactPath)) {
      fail(`${relativePath}: artifact "${artifact.name}" path does not exist: ${artifact.path}`);
    }
  }
}

function checkSkillSummary() {
  const relativePath = "docs/slider-ai/api-tests/qa/skill-reviews/current-summary.md";
  if (!requireFile(relativePath)) {
    return;
  }
  const content = readFile(relativePath);
  const skillsDiscoveryLine = content
    .split(/\r?\n/)
    .find((line) => line.includes("Slider AI QA skills нужно подключить"));
  if (skillsDiscoveryLine && skillsDiscoveryLine.includes("accepted for implementation")) {
    fail(`${relativePath}: .agents/skills observation still looks unimplemented`);
  }
  if (!content.includes("Project context artifacts")) {
    fail(`${relativePath}: missing Project context artifacts observation`);
  }
}

function main() {
  for (const relativePath of requiredFiles) {
    requireFile(relativePath);
  }

  checkContextArtifacts();

  for (const promptFile of promptFiles) {
    requireTokens(promptFile, promptRequiredTokens);
  }

  requireTokens("agents/slider-ai-qa/codex/prompts/targeted-feature-qa.md", targetedPromptRequiredTokens);
  requireTokens("agents/slider-ai-qa/codex/prompts/full-test-scenario-run.md", fullTestScenarioRunRequiredTokens);
  requireTokens("agents/slider-ai-qa/codex/prompts/test-run-failure-triage.md", testRunFailureTriageRequiredTokens);
  requireTokens("docs/slider-ai/api-tests/qa/TARGETED_FEATURE_QA_FLOW.md", targetedFlowRequiredTokens);

  for (const promptFile of apiTestsBranchPromptFiles) {
    requireTokens(promptFile, apiTestsBranchRequiredTokens);
  }

  for (const promptFile of commandBranchRuleFiles) {
    requireTokens(promptFile, compactBranchRuleRequiredTokens);
  }

  for (const rule of globalRequiredTokens) {
    requireTokens(rule.file, rule.tokens);
  }

  checkSkillSummary();

  if (process.exitCode) {
    process.exit();
  }

  console.log("OK: agent prompt regression checks passed");
}

main();
