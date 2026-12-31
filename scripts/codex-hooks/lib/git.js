const { spawnSync } = require("node:child_process");

function parseGitStatusBranchLine(line) {
  if (!line.startsWith("## ")) {
    throw new Error(`Not a git branch status line: ${line}`);
  }

  const branchPart = line.slice(3).split("...")[0].trim();
  if (branchPart.startsWith("HEAD")) {
    return "HEAD";
  }

  return branchPart;
}

function parseGitStatusChanges(lines) {
  return lines
    .map((line) => {
      const pathPart = line.slice(3).trim();
      const renameMarker = " -> ";
      const parsedPath = pathPart.includes(renameMarker)
        ? pathPart.slice(pathPart.lastIndexOf(renameMarker) + renameMarker.length)
        : pathPart;
      return decodeGitStatusPath(parsedPath);
    })
    .filter(Boolean);
}

function decodeGitStatusPath(filePath) {
  if (filePath.length >= 2 && filePath.startsWith("\"") && filePath.endsWith("\"")) {
    return filePath.slice(1, -1).replace(/\\"/g, "\"").replace(/\\\\/g, "\\");
  }

  return filePath;
}

function parseStagedFiles(stdout) {
  return stdout.trim().split(/\r?\n/).filter(Boolean);
}

function runGit(repoPath, args) {
  const result = spawnSync("git", args, {
    cwd: repoPath,
    encoding: "utf8"
  });

  if (result.status !== 0) {
    const message = result.stderr.trim() || result.stdout.trim() || `git ${args.join(" ")} failed`;
    throw new Error(message);
  }

  return result.stdout;
}

function getGitStatus(repoPath) {
  const raw = runGit(repoPath, ["status", "--short", "--branch"]);
  const lines = raw.trim().split(/\r?\n/).filter(Boolean);
  const branch = lines.length > 0 ? parseGitStatusBranchLine(lines[0]) : null;
  const changes = parseGitStatusChanges(lines.slice(1));

  return {
    branch,
    changes,
    raw
  };
}

function getStagedFiles(repoPath) {
  return parseStagedFiles(runGit(repoPath, ["diff", "--cached", "--name-only"]));
}

module.exports = {
  getGitStatus,
  decodeGitStatusPath,
  getStagedFiles,
  parseGitStatusBranchLine,
  parseGitStatusChanges,
  parseStagedFiles
};
