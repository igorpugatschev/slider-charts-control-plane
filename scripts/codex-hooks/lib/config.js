const fs = require("node:fs");
const path = require("node:path");

function validateHookConfig(config, configPath = "<memory>") {
  const requiredTopLevel = [
    "name",
    "version",
    "workspace",
    "requiredContextFiles",
    "forbiddenReadGlobs",
    "graphify",
    "phases"
  ];

  for (const key of requiredTopLevel) {
    if (!Object.prototype.hasOwnProperty.call(config, key)) {
      throw new Error(`Hook config ${configPath} is missing required key: ${key}`);
    }
  }

  if (!Number.isInteger(config.version)) {
    throw new Error(`Hook config ${configPath} version must be an integer`);
  }

  if (!Array.isArray(config.requiredContextFiles)) {
    throw new Error(`Hook config ${configPath} requiredContextFiles must be an array`);
  }

  if (
    typeof config.graphify.enabled !== "boolean" ||
    !Number.isSafeInteger(config.graphify.timeoutMs) ||
    config.graphify.timeoutMs <= 0
  ) {
    throw new Error(`Hook config ${configPath} contains invalid graphify policy`);
  }

  for (const [name, workspace] of Object.entries(config.workspace)) {
    if (!workspace.path || !workspace.access) {
      throw new Error(`Workspace ${name} must define path and access`);
    }
  }

  for (const phase of ["pre-task", "pre-edit", "pre-commit", "post-task"]) {
    if (!Array.isArray(config.phases[phase])) {
      throw new Error(`Hook config ${configPath} must define phase: ${phase}`);
    }
  }

  return true;
}

function isWindowsAbsolute(value) {
  return /^[a-z]:[\\/]/i.test(value);
}

function readLocalOverride(repoRoot) {
  const file = path.join(repoRoot, "configs", "codex-hooks.local.json");
  if (!fs.existsSync(file)) return {};
  try {
    return JSON.parse(fs.readFileSync(file, "utf-8"));
  } catch (error) {
    throw new Error(`Некорректный локальный override ${file}: ${error.message}`);
  }
}

// Координация двух ПК: канон хранит sibling-относительные пути от корня
// control-plane ("." и "../<repo>"); они работают на обеих платформах со
// стандартной раскладкой slider/*. Абсолютные пути и ветки конкретного ПК
// живут только в ignored configs/codex-hooks.local.json
// ({"workspace":{"<zone>":{"path":"...","branch":"..."}}}).
// Legacy-конфиг с Windows-абсолютами на не-win32 пересчитывается на соседние
// каталоги, как раньше.
function resolveLocalWorkspaces(config, repoRoot, platform = process.platform, localOverride = readLocalOverride(repoRoot)) {
  const local = structuredClone(config);
  const paths = platform === "win32" ? path.win32 : path.posix;
  let parent = paths.dirname(repoRoot);
  // Иностранный path dialect — чистое разрешение fixture, не доступ к Git
  // одноимённого пути на диске исполнителя.
  if (platform === process.platform) {
    try {
      const common = require("node:child_process").execFileSync("git", ["-C", repoRoot, "rev-parse", "--path-format=absolute", "--git-common-dir"], { encoding: "utf-8", stdio: ["ignore", "pipe", "ignore"] }).trim();
      parent = paths.dirname(paths.dirname(fs.realpathSync(common)));
    } catch { /* fixture без Git использует соседние каталоги */ }
  }
  for (const [zone, workspace] of Object.entries(local.workspace)) {
    const override = (localOverride && localOverride.workspace && localOverride.workspace[zone]) || {};
    let target = override.path ?? workspace.path;
    if (isWindowsAbsolute(target)) {
      if (platform !== "win32") {
        target = zone === "controlPlane" ? repoRoot : paths.join(parent, path.win32.basename(target));
      }
    } else if (!paths.isAbsolute(target)) {
      target = paths.resolve(repoRoot, target);
    }
    workspace.path = target;
    if (override.branch) workspace.branch = override.branch;
  }
  return local;
}

function loadHookConfig(configPath, options = {}) {
  const raw = fs.readFileSync(configPath, "utf-8");
  const config = JSON.parse(raw);
  validateHookConfig(config, configPath);
  if (options.localDefaults === false) return config;
  return resolveLocalWorkspaces(
    config,
    options.repoRoot ?? process.cwd(),
    options.platform,
    options.localOverride
  );
}

module.exports = {
  loadHookConfig,
  validateHookConfig,
  resolveLocalWorkspaces
};
