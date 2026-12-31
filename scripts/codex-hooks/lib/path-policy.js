const path = require("node:path");
const fs = require("node:fs");

function normalizeWindowsPath(inputPath) {
  return String(inputPath).replaceAll("/", "\\").toLowerCase();
}

function pathApi(inputPath) {
  return /^(?:[a-z]:[\\/]|\\\\)/i.test(String(inputPath)) ? path.win32 : path.posix;
}

function normalizePath(inputPath) {
  const api = pathApi(inputPath);
  let resolved = api.resolve(inputPath);
  // Реальные ancestors проверяются только в native path dialect: fixtures Windows
  // остаются переносимыми, а alias/symlink не обходят read-only зоны на диске.
  if ((api === path.win32) === (process.platform === "win32")) {
    let existing = resolved;
    const suffix = [];
    const exists = candidate => {
      try { fs.lstatSync(candidate); return true; }
      catch (error) { if (error.code === "ENOENT") return false; throw error; }
    };
    while (!exists(existing) && api.dirname(existing) !== existing) {
      suffix.unshift(api.basename(existing));
      existing = api.dirname(existing);
    }
    // Несмонтированный drive/share не имеет существующего ancestor. Его
    // lexical absolute проверяется обычными границами workspace. Ошибки
    // существующего ancestor (EACCES/broken symlink) по-прежнему выбрасываются.
    if (exists(existing)) resolved = api.join(fs.realpathSync(existing), ...suffix);
  }
  return api === path.win32 ? normalizeWindowsPath(resolved) : resolved;
}

function isInside(childPath, parentPath) {
  if (pathApi(childPath) !== pathApi(parentPath)) return false;
  const api = pathApi(parentPath);
  const relative = api.relative(normalizePath(parentPath), normalizePath(childPath));
  return relative === "" || (!relative.startsWith(`..${api.sep}`) && relative !== ".." && !api.isAbsolute(relative));
}

function getWorkspaceParent(config) {
  const paths = Object.values(config.workspace).map(workspace => normalizePath(workspace.path));
  if (!paths.length) return null;
  const api = pathApi(paths[0]);
  if (paths.some(value => pathApi(value) !== api || api.parse(value).root !== api.parse(paths[0]).root)) return null;
  let common = paths[0];
  for (const value of paths.slice(1)) {
    while (!isInside(value, common)) {
      const parent = api.dirname(common);
      if (parent === common) return null;
      common = parent;
    }
  }
  return common;
}

function resolveStatusPath(workspacePath, statusPath) {
  if (pathApi(statusPath).isAbsolute(statusPath)) return statusPath;
  return pathApi(workspacePath).join(workspacePath, statusPath);
}

function isExamplePath(filePath) {
  const normalized = normalizeWindowsPath(filePath);
  const basename = path.win32.basename(normalized);
  return basename.endsWith(".example");
}

function isForbiddenSecretPath(filePath, config) {
  if (isExamplePath(filePath)) {
    return false;
  }

  const normalized = normalizeWindowsPath(filePath);
  const basename = path.win32.basename(normalized);

  // Единственный публичный tracked source, содержащий secrets в имени.
  // Исключение относится только к точному пути в настроенном control-plane.
  const controlRoot = config?.workspace?.controlPlane?.path;
  if (controlRoot && normalizePath(filePath) ===
      normalizePath(pathApi(controlRoot).join(controlRoot, "scripts", "sync-secrets-to-env.js"))) {
    return false;
  }

  return (
    basename === ".env" ||
    basename === ".env.local" ||
    basename === "auth.json" ||
    basename.endsWith(".pem") ||
    basename.endsWith(".key") ||
    normalized.includes("token") ||
    normalized.includes("secret")
  );
}

function classifyPathAccess(filePath, operation, config) {
  const parent = getWorkspaceParent(config);
  const absoluteInputPath = normalizePath(pathApi(filePath).isAbsolute(filePath)
    ? filePath
    : parent ? pathApi(parent).join(parent, filePath) : filePath);

  for (const [zone, workspace] of Object.entries(config.workspace)) {
    const absolutePath = absoluteInputPath;

    if (!isInside(absolutePath, workspace.path)) {
      continue;
    }

    if (isForbiddenSecretPath(absolutePath, config)) {
      return {
        allowed: false,
        zone,
        access: workspace.access,
        reason: "forbidden secret path"
      };
    }

    const canWrite = workspace.access === "read-write" || workspace.access === "full";
    const allowed = operation === "read" || canWrite;

    return {
      allowed,
      zone,
      access: workspace.access,
      reason: allowed ? "allowed" : `workspace is ${workspace.access}`
    };
  }

  return {
    allowed: false,
    zone: null,
    access: null,
    reason: "path is outside configured workspaces"
  };
}

module.exports = {
  classifyPathAccess,
  getWorkspaceParent,
  isForbiddenSecretPath,
  normalizeWindowsPath,
  resolveStatusPath
};
