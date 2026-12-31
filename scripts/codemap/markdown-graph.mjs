import path from "node:path";
import { readFileSync } from "node:fs";

const ACTIVE_PREFIXES = [
  "agents/slider-diagram-autotests/",
  "agents/subagent-orchestrator/",
  "docs/slider-diagram-autotests/",
  "qa-agent-methodology/",
];
const ACTIVE_ROOT_FILES = new Set(["AGENTS.md", "README.md", "PROJECT_STATUS.md"]);

export function buildMarkdownGraph(root, trackedPaths) {
  const tracked = new Set(trackedPaths.map(file => file.replaceAll("\\", "/")));
  const markdown = [...tracked].filter(file => file.toLowerCase().endsWith(".md")).sort();
  const nodes = new Map(markdown.map(file => [file, {
    id: file,
    path: file,
    kind: "markdown",
    scope: isActive(file) ? "active" : "reference",
    title: firstHeading(readFileSync(path.join(root, file), "utf8")) ?? file,
  }]));
  const edges = new Map();
  const unresolved = [];
  let externalCount = 0;

  for (const file of markdown) {
    const source = readFileSync(path.join(root, file), "utf8");
    const definitions = referenceDefinitions(source);
    let fence = null;
    source.split(/\r?\n/).forEach((line, index) => {
      const marker = line.match(/^\s*(`{3,}|~{3,})/);
      if (marker) {
        if (!fence) fence = marker[1][0];
        else if (fence === marker[1][0]) fence = null;
        return;
      }
      if (fence) return;

      const targets = [];
      for (const match of line.matchAll(/\[[^\]\n]+\]\((<[^>]+>|[^)]+)\)/g)) {
        if (line.slice(0, match.index).split("`").length % 2 === 0) continue;
        targets.push({ target: match[1], text: match[0] });
      }
      for (const match of line.matchAll(/\[[^\]\n]+\]\[([^\]\n]+)\]/g)) {
        const target = definitions.get(match[1].toLowerCase());
        if (target) targets.push({ target, text: match[0] });
      }
      for (const { target, text } of targets) {
        const result = resolveTarget(file, target, tracked);
        if (result.kind === "external") {
          externalCount++;
          continue;
        }
        if (result.kind === "fragment") continue;
        if (result.kind === "missing") {
          unresolved.push({ from: file, target: result.path, line: index + 1 });
          continue;
        }
        if (!nodes.has(result.path)) {
          nodes.set(result.path, {
            id: result.path, path: result.path, kind: "linked-file",
            scope: isActive(result.path) ? "active" : "reference",
            title: path.posix.basename(result.path),
          });
        }
        const key = `${file}\0${result.path}`;
        if (!edges.has(key)) edges.set(key, {
          from: file, to: result.path, kind: "markdown-link", evidence: [],
        });
        edges.get(key).evidence.push({ path: file, line: index + 1, text });
      }
    });
  }

  const sortedNodes = [...nodes.values()].sort((a, b) => a.path.localeCompare(b.path));
  const sortedEdges = [...edges.values()].sort((a, b) =>
    a.from.localeCompare(b.from) || a.to.localeCompare(b.to));
  const connected = new Set(sortedEdges.flatMap(edge => [edge.from, edge.to]));
  const isolatedActive = markdown.filter(file => isActive(file) && !connected.has(file));
  return {
    nodes: sortedNodes,
    edges: sortedEdges,
    unresolved: unresolved.sort((a, b) => a.from.localeCompare(b.from) || a.line - b.line),
    summary: {
      markdown_files: markdown.length,
      linked_files: sortedNodes.length - markdown.length,
      links: sortedEdges.length,
      isolated_markdown: markdown.filter(file => !connected.has(file)).length,
      isolated_active_markdown: isolatedActive,
      external_links: externalCount,
      unresolved_links: unresolved.length,
    },
  };
}

function isActive(file) {
  return ACTIVE_ROOT_FILES.has(file) || ACTIVE_PREFIXES.some(prefix => file.startsWith(prefix));
}

function firstHeading(source) {
  return source.match(/^#\s+(.+)$/m)?.[1].trim();
}

function referenceDefinitions(source) {
  const definitions = new Map();
  for (const match of source.matchAll(/^\s*\[([^\]]+)\]:\s*(\S+)/gm)) {
    definitions.set(match[1].toLowerCase(), match[2]);
  }
  return definitions;
}

function resolveTarget(from, raw, tracked) {
  const target = raw.trim().replace(/^<([^>]+)>$/, "$1").split(/\s+["']/)[0];
  if (!target || target.startsWith("#")) return { kind: "fragment" };
  if (/^[a-z][a-z\d+.-]*:/i.test(target) || target.startsWith("//") || target.startsWith("/")) {
    return { kind: "external" };
  }
  const pathname = target.split(/[?#]/)[0];
  let decoded;
  try { decoded = decodeURIComponent(pathname); }
  catch { decoded = pathname; }
  const resolved = path.posix.normalize(path.posix.join(path.posix.dirname(from), decoded));
  if (resolved === ".." || resolved.startsWith("../")) return { kind: "external" };
  if (tracked.has(resolved)) return { kind: "local", path: resolved };
  for (const index of ["README.md", "SKILL.md"]) {
    const candidate = path.posix.join(resolved, index);
    if (tracked.has(candidate)) return { kind: "local", path: candidate };
  }
  return { kind: "missing", path: resolved };
}
