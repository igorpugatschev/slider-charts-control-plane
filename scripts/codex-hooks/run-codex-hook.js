#!/usr/bin/env node

const fs = require("node:fs");
const path = require("node:path");
const { loadHookConfig } = require("./lib/config");
const { getGitStatus, getStagedFiles } = require("./lib/git");
const { classifyPathAccess, isForbiddenSecretPath, resolveStatusPath } = require("./lib/path-policy");
const { createReport, hasFailures, renderReport } = require("./lib/report");

const VALID_PHASES = new Set(["pre-task", "pre-edit", "pre-commit", "post-task"]);
const repoRoot = path.resolve(__dirname, "..", "..");

function getArg(name, fallback = null) {
  const index = process.argv.indexOf(`--${name}`);
  if (index === -1) {
    return fallback;
  }

  return process.argv[index + 1] || fallback;
}

function getAllArgs(name) {
  const flag = `--${name}`;
  const values = [];

  for (let index = 0; index < process.argv.length; index += 1) {
    if (process.argv[index] === flag && process.argv[index + 1]) {
      values.push(process.argv[index + 1]);
    }
  }

  return values;
}

function checkRequiredContextFiles(config, report) {
  for (const relativePath of config.requiredContextFiles) {
    const absolutePath = path.join(repoRoot, relativePath);
    if (fs.existsSync(absolutePath)) {
      report.pass("required-context-exists", `${relativePath} найден`);
    } else {
      report.fail("required-context-exists", `${relativePath} не найден`);
    }
  }
}

function checkPathAccess(config, report, targetPaths, operation) {
  if (targetPaths.length === 0) {
    report.pass("path-access-policy", "Нет переданных paths для проверки");
    return;
  }

  for (const targetPath of targetPaths) {
    const access = classifyPathAccess(targetPath, operation, config);
    const message = `${targetPath}: ${access.reason}`;

    if (access.allowed) {
      report.pass("path-access-policy", message);
    } else {
      report.fail("path-access-policy", message);
    }
  }
}

function checkWorkspaceGit(config, report) {
  for (const [zoneName, workspace] of Object.entries(config.workspace)) {
    if (!fs.existsSync(workspace.path)) {
      report.warn("workspace-exists", `${zoneName}: path не найден: ${workspace.path}`);
      continue;
    }

    try {
      const status = getGitStatus(workspace.path);
      if (workspace.branch && status.branch !== workspace.branch) {
        report.warn(
          "workspace-branches",
          `${zoneName}: текущая ветка ${status.branch}, ожидается ${workspace.branch}`
        );
      } else {
        report.pass("workspace-branches", `${zoneName}: ветка ${status.branch}`);
      }

      if (status.changes.length === 0) {
        report.pass("git-status", `${zoneName}: рабочее дерево без изменений`);
      } else {
        report.warn("git-status", `${zoneName}: изменений в git status: ${status.changes.length}`);
      }

      const forbiddenStatusPaths = status.changes
        .map((filePath) => resolveStatusPath(workspace.path, filePath))
        .filter((filePath) => isForbiddenSecretPath(filePath, config));

      if (forbiddenStatusPaths.length > 0) {
        report.fail(
          "forbidden-secret-files-not-in-status",
          `${zoneName}: запрещенные paths в git status: ${forbiddenStatusPaths.join(", ")}`
        );
      } else {
        report.pass("forbidden-secret-files-not-in-status", `${zoneName}: запрещенных paths нет`);
      }

      const forbiddenStagedPaths = getStagedFiles(workspace.path)
        .map((filePath) => resolveStatusPath(workspace.path, filePath))
        .filter((filePath) => isForbiddenSecretPath(filePath, config));

      if (forbiddenStagedPaths.length > 0) {
        report.fail(
          "forbidden-secret-files-not-staged",
          `${zoneName}: staged содержит запрещенные paths: ${forbiddenStagedPaths.join(", ")}`
        );
      } else {
        report.pass("forbidden-secret-files-not-staged", `${zoneName}: staged запрещенных paths не содержит`);
      }
    } catch (error) {
      report.warn("git-status", `${zoneName}: ${error.message}`);
    }
  }
}

async function checkGraphify(config, report) {
  if (!config.graphify?.enabled) return;
  try {
    const { ensureFresh } = await import("../graphify-freshness-hook.mjs");
    report.pass("graphify-ready", (await ensureFresh("slider-charts-control-plane", { timeout: config.graphify.timeoutMs })).trim());
  } catch (e) {
    // Graphify — средство навигации, а не запрет чтения исходников.
    // Остальные FAIL сохраняют блокирующий exit code общего hook.
    report.warn("graphify-ready", `FALLBACK_REQUIRED: ${e.stderr || e.message}\nГраф не подтверждён как CURRENT. Запишите причину сбоя и продолжайте scoped search/read по исходникам; context gate требует самостоятельных доказательств.`);
  }
}

async function runChecks(phase, config, report) {
  if (phase === "pre-task") {
    checkRequiredContextFiles(config, report);
    checkWorkspaceGit(config, report);
    await checkGraphify(config, report);
    return;
  }

  if (phase === "pre-edit") {
    checkPathAccess(config, report, getAllArgs("path"), getArg("operation", "write"));
    return;
  }

  if (phase === "pre-commit" || phase === "post-task") {
    checkWorkspaceGit(config, report);
    if (phase === "post-task") { await checkGraphify(config, report); }
  }
}

async function main() {
  const phase = getArg("phase", "pre-task");
  const configPath = getArg(
    "config",
    path.join(repoRoot, "configs", "codex-hooks.slider-diagram.json")
  );
  const report = createReport(phase);

  if (!VALID_PHASES.has(phase)) {
    report.fail("phase", `Неизвестная hook-фаза: ${phase}`);
    process.stdout.write(renderReport(report));
    process.exit(1);
  }

  const config = loadHookConfig(configPath, { localDefaults: !process.argv.includes("--config"), repoRoot });
  await runChecks(phase, config, report);
  process.stdout.write(renderReport(report));
  process.exit(hasFailures(report) ? 1 : 0);
}

main().catch(error => {
  process.stderr.write(`${error.stack || error.message}\n`);
  process.exitCode = 1;
});
