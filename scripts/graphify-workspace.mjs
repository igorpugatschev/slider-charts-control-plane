#!/usr/bin/env node
// Центральные индексы: исходные checkout только читаются, MCP остаётся штатным.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import os from "node:os";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { ROOT, declaration as config, repositoryPaths, resolveExecutable, validateGraph } from "./graphify/paths.mjs";
import { GraphifyProcessError, processStartIdentity, runOwnedProcess } from "./graphify/owned-process.mjs";
export { repositoryPaths } from "./graphify/paths.mjs";

const indexRoot = path.join(ROOT, config.workspace_directory);
const registryFile = path.join(indexRoot, "registry.json");
const git = (root, args) => execFileSync("git", ["-C", root, ...args], { encoding: "utf8", windowsHide: true }).trim();
const hash = value => crypto.createHash("sha256").update(value).digest("hex");
function positiveDuration(value, fallback) {
  const parsed = Number(value ?? fallback);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}
const configuredTimeoutMs = () => positiveDuration(process.env.GRAPHIFY_REFRESH_TIMEOUT_MS, 180000);
const configuredCleanupGraceMs = () => positiveDuration(process.env.GRAPHIFY_CLEANUP_GRACE_MS, 2000);
function appendPhaseEvent(file, phase, event, details = {}) {
  fs.appendFileSync(file, JSON.stringify({
    schema_version: 1,
    source: 'node',
    phase,
    event,
    at: new Date().toISOString(),
    monotonic_ns: process.hrtime.bigint().toString(),
    ...details,
  }) + '\n');
}
function phaseMeasurements(file) {
  const durations = {};
  if (fs.existsSync(file)) {
    for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean)) {
      const record = JSON.parse(line);
      if (record.event === 'end' && Number.isFinite(record.duration_ms)) durations[record.phase] = record.duration_ms;
    }
  }
  return { schema_version: 1, durations_ms: durations };
}
function measuredSync(file, phase, operation) {
  const started = process.hrtime.bigint();
  appendPhaseEvent(file, phase, 'start');
  try {
    const result = operation();
    appendPhaseEvent(file, phase, 'end', { status: 'ok', duration_ms: Number(process.hrtime.bigint() - started) / 1e6 });
    return result;
  } catch (error) {
    appendPhaseEvent(file, phase, 'end', { status: 'error', error_type: error?.constructor?.name ?? 'Error', duration_ms: Number(process.hrtime.bigint() - started) / 1e6 });
    throw error;
  }
}
async function measuredAsync(file, phase, operation) {
  const started = process.hrtime.bigint();
  appendPhaseEvent(file, phase, 'start');
  try {
    const result = await operation();
    appendPhaseEvent(file, phase, 'end', { status: 'ok', duration_ms: Number(process.hrtime.bigint() - started) / 1e6 });
    return result;
  } catch (error) {
    appendPhaseEvent(file, phase, 'end', { status: 'error', error_type: error?.constructor?.name ?? 'Error', duration_ms: Number(process.hrtime.bigint() - started) / 1e6 });
    throw error;
  }
}
function remainingMs(deadline, phase) {
  const remaining = deadline - Date.now();
  if (remaining > 0) return remaining;
  throw new GraphifyProcessError('Graphify refresh отменён или истёк timeout', {
    reasonCode: 'GRAPHIFY_REFRESH_TIMEOUT', phase, timeoutMs: configuredTimeoutMs(), cleanup: 'NOT_REQUIRED',
  });
}

// Любой существующий lock сохраняется fail-closed. Файлового CAS для безопасной
// замены orphan receipt нет; автоматический recovery мог вытеснить нового owner.
export function acquireFileLock(file, {
  timeoutMs = 0,
} = {}) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const ownerState = {
    pid: process.pid,
    host: os.hostname(),
    token: crypto.randomUUID(),
    started_at: new Date().toISOString(),
    process_start_identity: processStartIdentity(process.pid),
    worker_state: 'none',
    worker_pid: null,
    worker_start_identity: null,
  };
  let owner = JSON.stringify(ownerState);
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    let fd;
    try { fd = fs.openSync(file, "wx", 0o600); }
    catch (error) {
      if (error.code !== "EEXIST") throw error;
      if (Date.now() >= deadline) {
        const busy = new Error(`GRAPHIFY LOCKED: ${file}; проверьте владельца lock`);
        busy.code = "GRAPHIFY_LOCKED";
        busy.reason_code = 'GRAPHIFY_LOCKED';
        busy.phase = 'lock-wait';
        throw busy;
      }
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, Math.min(50, Math.max(1, deadline - Date.now())));
      continue;
    }
    try { fs.writeFileSync(fd, owner); }
    catch (error) { fs.closeSync(fd); fs.unlinkSync(file); throw error; }
    fs.closeSync(fd);
    let released = false;
    const release = () => {
      if (released) return;
      if (fs.readFileSync(file, "utf8") !== owner) throw new Error(`GRAPHIFY LOCK OWNER CHANGED: ${file}`);
      fs.unlinkSync(file);
      released = true;
    };
    release.update = patch => {
      if (released) throw new Error(`GRAPHIFY LOCK ALREADY RELEASED: ${file}`);
      if (fs.readFileSync(file, 'utf8') !== owner) throw new Error(`GRAPHIFY LOCK OWNER CHANGED: ${file}`);
      Object.assign(ownerState, patch);
      owner = JSON.stringify(ownerState);
      fs.writeFileSync(file, owner);
    };
    release.retain = () => { released = true; };
    release.owner = () => ({ ...ownerState });
    return release;
  }
}

export function withFileLock(file, operation, options) {
  const release = acquireFileLock(file, options);
  try { return operation(); } finally { release(); }
}

async function withFileLockAsync(file, operation, options) {
  const release = acquireFileLock(file, options);
  try { return await operation(release); } finally { release(); }
}

// Повторная проверка под lock позволяет ожидавшей сессии переиспользовать
// результат первого writer, не запускать вторую дорогую extraction.
export function refreshWhenStale(file, check, refresh, { timeoutMs = 120000 } = {}) {
  return withFileLock(file, () => {
    try { return check(); } catch { return refresh(); }
  }, { timeoutMs });
}

export function updateRegistryEntry(file, entry) {
  return withFileLock(`${file}.lock`, () => {
    // Перечитываем внутри lock: snapshot до extraction теряет чужие записи.
    const registry = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : { schema_version: 1, repositories: [] };
    registry.repositories = registry.repositories.filter(item => item.name !== entry.name).concat(entry);
    const temporary = `${file}.${process.pid}.${crypto.randomUUID()}.tmp`;
    try {
      fs.writeFileSync(temporary, JSON.stringify(registry, null, 2) + "\n");
      fs.renameSync(temporary, file);
    } finally { fs.rmSync(temporary, { force: true }); }
  }, { timeoutMs: 5000 });
}

// Консервативный scope: все Git-visible файлы, включая untracked, без ignored.
// Исключённые extractor-ом файлы также учитываются: это может потребовать лишний
// refresh, но не позволяет пропустить изменение входных данных.
export function sourceSnapshot(root, recipe = {}) {
  const head = git(root, ["rev-parse", "HEAD"]);
  const candidates = execFileSync("git", ["-C", root, "ls-files", "--cached", "--others", "--exclude-standard", "-z"], {
    encoding: "utf8", windowsHide: true,
  }).split("\0").filter(Boolean).filter(file => {
    const base = path.posix.basename(file);
    return !((/^\.env(?:\.|$)/.test(base) && !/\.(?:example|sample)$/.test(base)) || base === 'auth.json' || /\.(?:pem|key|p12|pfx)$/i.test(base));
  });
  const files = [];
  const symlinks = [];
  const buffer = Buffer.allocUnsafe(1024 * 1024);
  const digest = crypto.createHash("sha256").update(JSON.stringify(recipe) + "\n");
  for (const file of [...new Set(candidates)].sort()) {
    const absolute = path.join(root, file);
    let stat;
    try { stat = fs.lstatSync(absolute); }
    catch (error) { if (error.code === "ENOENT") continue; throw error; }
    if (stat.isSymbolicLink()) {
      const link = fs.readlinkSync(absolute);
      const target = fs.realpathSync(absolute);
      const relative = path.relative(fs.realpathSync(root), target);
      if (relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) throw new Error(`Внешний symlink запрещён: ${file}`);
      const visibleTarget = candidates.some(candidate => candidate === relative.split(path.sep).join('/') || candidate.startsWith(relative.split(path.sep).join('/') + '/'));
      if (!visibleTarget) throw new Error(`Цель symlink вне Git-visible scope: ${file}`);
      digest.update(JSON.stringify(['symlink', file, link, relative]) + "\n");
      symlinks.push(file);
      continue; // Canonical target уже входит в fingerprint и индексируется один раз.
    }
    if (stat.isDirectory()) throw new Error("Fingerprint не поддерживает submodule-входы; нужен отдельный scope");
    if (!stat.isFile()) throw new Error("Неподдерживаемый тип source-входа");
    const content = crypto.createHash("sha256");
    const fd = fs.openSync(absolute, "r");
    try {
      let length;
      while ((length = fs.readSync(fd, buffer, 0, buffer.length, null)) > 0) content.update(buffer.subarray(0, length));
    } finally { fs.closeSync(fd); }
    digest.update(JSON.stringify([file, content.digest("hex")]) + "\n");
    files.push(file);
  }
  if (git(root, ["rev-parse", "HEAD"]) !== head) throw new Error("HEAD изменился во время fingerprint");
  return {
    head, files, symlinks,
    dirty: Boolean(git(root, ["status", "--porcelain", "--untracked-files=all"])),
    fingerprint: { algorithm: "sha256-git-visible-v1", sha256: digest.digest("hex"), files: files.length },
  };
}

export function assertSourceSnapshot(entry, current) {
  if (entry.source_sha !== current.head) throw new Error("SHA исходников изменился");
  const expected = entry.source_fingerprint;
  if (!expected || expected.algorithm !== current.fingerprint.algorithm) {
    throw new Error("нет content fingerprint; требуется однократный --refresh");
  }
  if (expected.sha256 !== current.fingerprint.sha256 || expected.files !== current.fingerprint.files) {
    throw new Error("Содержимое или состав source-входов изменился; требуется --refresh");
  }
}

export function documentGraph(root, files) {
  const nodes = [];
  const links = [];
  const ids = new Map();
  const docs = files.filter(file => /\.md$/i.test(file) && !file.split("/").some(part => ["node_modules", "vendor", "dist", "build"].includes(part)));
  const content = new Map();
  for (const file of docs) {
    const text = fs.readFileSync(path.join(root, file), "utf8");
    const id = `doc:${file}`;
    ids.set(file, id);
    content.set(file, text);
    const lines = text.split(/\r?\n/);
    const title = lines.find(line => /^#\s+/.test(line))?.replace(/^#\s+/, "") ?? file;
    nodes.push({ id, label: `${title} (${file})`, file_type: "document", source_file: file, source_location: "L1", attributes: { excerpt: text.slice(0, 600), sha256: hash(text) } });
    let fenced = false;
    for (let line = 0; line < lines.length; line += 1) {
      if (/^\s*(```|~~~)/.test(lines[line])) { fenced = !fenced; continue; }
      const heading = !fenced && /^(#{1,6})\s+(.+)$/.exec(lines[line]);
      if (!heading) continue;
      const sectionId = `${id}#L${line + 1}`;
      nodes.push({ id: sectionId, label: heading[2], file_type: "document", source_file: file, source_location: `L${line + 1}`, attributes: { excerpt: lines.slice(line, line + 12).join("\n").slice(0, 600) } });
      links.push({ source: id, target: sectionId, relation: "contains", confidence: "EXTRACTED", source_file: file, source_location: `L${line + 1}` });
    }
  }
  for (const [file, text] of content) {
    for (const match of text.matchAll(/\[[^\]]*\]\(([^\s)]+)(?:\s+"[^"]*")?\)/g)) {
      let target;
      try { target = decodeURIComponent(match[1].replace(/^<|>$/g, "").split("#")[0]); } catch { continue; }
      if (!target || /^(?:[a-z]+:|\/)/i.test(target)) continue;
      const relative = path.posix.normalize(path.posix.join(path.posix.dirname(file), target));
      if (!ids.has(relative)) continue;
      links.push({ source: ids.get(file), target: ids.get(relative), relation: "links_to", confidence: "EXTRACTED", source_file: file, source_location: `L${text.slice(0, match.index).split("\n").length}` });
    }
  }
  return { nodes, links };
}

function buildRecipe(excludes, generatedPayloadPatterns = []) {
  const adapters = Object.fromEntries(['graphify_extract.py', 'graphify_integrity.py', 'graphify_inputs.py', 'graphify_identity.py', 'graphify_bindings.py'].map(file => [file, hash(fs.readFileSync(path.join(ROOT, 'scripts', file)))]));
  const custom = process.env.GRAPHIFY_EXECUTABLE;
  const python = process.env.GRAPHIFY_PYTHON || path.join(ROOT, '.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
  return { graphify_version: config.version, excludes, generated_payload_patterns: generatedPayloadPatterns, adapters,
    python_runtime: { path: fs.realpathSync(python), sha256: hash(fs.readFileSync(python)) },
    adapter_sha256: hash(fs.readFileSync(fileURLToPath(import.meta.url))),
    paths_sha256: hash(fs.readFileSync(new URL('./graphify/paths.mjs', import.meta.url))),
    custom_executable: custom ? { path: fs.realpathSync(custom), sha256: hash(fs.readFileSync(custom)) } : null };
}

function readHealth(file) {
  const health = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (health.schema_version !== 1 || health.pipeline_status !== 'SUCCESS' ||
      !['COMPLETE', 'PARTIAL'].includes(health.extraction_status) ||
      !Array.isArray(health.parser_errors) || !Array.isArray(health.resolver_failures) ||
      health.resolver_failures.length || (health.integrity_failures !== undefined &&
        (!Array.isArray(health.integrity_failures) || health.integrity_failures.length)) ||
      health.parser_errors.some(item => item.fatal !== false)) {
    throw new Error('EXTRACTION_FAILED: отсутствует валидный успешный health receipt');
  }
  return health;
}

// D1: аннотация context_profile — только классификация по детерминированным
// правилам пути; identity/extraction/accounting A не меняются. Повреждённый
// узел — громкая ошибка GRAPHIFY_PROFILE_ERROR, не молчаливый дефолт.
export function classifyContextProfile(node) {
  if (!node || typeof node !== 'object' || typeof node.id !== 'string' || node.id === '') {
    throw new Error(`GRAPHIFY_PROFILE_ERROR: некорректный узел ${JSON.stringify(node)}`);
  }
  if (node.source_file != null && typeof node.source_file !== 'string') {
    throw new Error(`GRAPHIFY_PROFILE_ERROR: source_file не строка у ${node.id}`);
  }
  const file = (node.source_file ?? '').replaceAll('\\', '/');
  if (node.canonical_id) return 'mirror';
  if (node.file_type === 'generated' || node.file_type === 'generated_entry') return 'bundled';
  if (/(?:^|\/)(?:src\/packages|vendor|dist|build|node_modules)\//.test(file)) return 'bundled';
  if (/(?:^|\/)(?:tests?|__tests__)\/|[._](?:test|spec)[._]/.test(file)) return 'test';
  return 'authored';
}

async function prepareRefreshRepository(name, { deadline, cleanupGraceMs, lock }) {
  const paths = repositoryPaths(name);
  const source = fs.realpathSync(paths.source);
  const excludes = [...config.exclude_patterns, ...(config.repository_excludes[name] ?? [])];
  const generatedPayloadPatterns = config.repository_generated_payloads?.[name] ?? [];
  const recipe = buildRecipe(excludes, generatedPayloadPatterns);
  const before = sourceSnapshot(source, recipe);
  const python = process.env.GRAPHIFY_PYTHON || path.join(ROOT, '.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
  const runWorker = (executable, args, options = {}) => {
    lock.update({ worker_state: 'starting', worker_pid: null, worker_start_identity: null });
    return runOwnedProcess(executable, args, {
      cwd: ROOT,
      env: options.env ?? process.env,
      stdio: options.stdio,
      timeoutMs: remainingMs(deadline, options.phase),
      cleanupGraceMs,
      phase: options.phase,
      onSpawn: worker => lock.update({ worker_state: 'active', worker_pid: worker.pid, worker_start_identity: worker.start_identity }),
      onSettled: settlement => {
        lock.update(settlement.worker_state === 'none'
          ? { worker_state: 'none', worker_pid: null, worker_start_identity: null }
          : { worker_state: 'unknown', worker_pid: settlement.pid ?? null, worker_start_identity: settlement.start_identity ?? null });
        if (settlement.worker_state === 'unknown') lock.retain();
      },
    });
  };
  let actualVersion;
  try {
    actualVersion = process.env.GRAPHIFY_EXECUTABLE
      ? await runWorker(resolveExecutable('graphify'), ['--version'], { phase: 'version' })
      : await runWorker(python, ['-c', "import importlib.metadata; print(importlib.metadata.version('graphifyy'))"], { phase: 'version' });
  } catch (cause) {
    if (cause instanceof GraphifyProcessError && cause.reason_code !== 'GRAPHIFY_PROCESS_FAILED') throw cause;
    const error = new Error('Версия executable Graphify не совпадает с закреплённой', { cause });
    error.phase = 'version';
    throw error;
  }
  if (!new RegExp(`\\b${config.version.replaceAll(".", "\\.")}\\b`).test(actualVersion.stdout + actualVersion.stderr)) throw new Error("Версия executable Graphify не совпадает с закреплённой");
  const sourceHead = before.head;
  const files = before.files;
  fs.mkdirSync(paths.projectPath, { recursive: true });
  const recipeHash = hash(JSON.stringify(recipe));
  const buildGroup = path.join(paths.projectPath, '.build', recipeHash, before.fingerprint.sha256);
  const cacheRoot = path.join(buildGroup, 'cache');
  const attemptRoot = path.join(buildGroup, 'attempts', `${Date.now()}-${process.pid}-${crypto.randomUUID()}`);
  fs.mkdirSync(attemptRoot, { recursive: true });
  const extractedGraph = path.join(attemptRoot, config.project_graph_directory, "graph.json");
  const healthFile = path.join(attemptRoot, 'extraction-health.json');
  const phaseEventsFile = path.join(attemptRoot, 'phase-events.jsonl');
  const manifestFile = path.join(attemptRoot, 'input-manifest.json');
  const gitVisible = execFileSync('git', ['-C', source, 'ls-files', '--cached', '--others', '--exclude-standard', '-z'], { encoding: 'utf8', windowsHide: true }).split('\0').filter(Boolean);
  fs.writeFileSync(manifestFile, JSON.stringify({ source_root: source, files, symlinks: before.symlinks, git_visible: [...new Set(gitVisible)].sort(), excludes, generated_payload_patterns: generatedPayloadPatterns }));
  const logFile = path.join(paths.projectPath, "build.log");
  const descriptor = fs.openSync(logFile, "w");
  try {
    const custom = process.env.GRAPHIFY_EXECUTABLE;
    const executable = custom || python;
    const args = custom ? ['extract', source, '--out', attemptRoot] : [path.join(ROOT, 'scripts/graphify_extract.py'), '--manifest', manifestFile, '--out', attemptRoot, '--cache-root', cacheRoot, '--workers', '2'];
    try {
      await measuredAsync(phaseEventsFile, 'extract_worker', () => runWorker(executable, args, {
        env: { ...process.env, GRAPHIFY_OUT: config.project_graph_directory, GRAPHIFY_EXTRACTION_HEALTH: healthFile, GRAPHIFY_PHASE_EVENTS: phaseEventsFile, GRAPHIFY_QUERY_LOG_DISABLE: "1", GRAPHIFY_NO_TIPS: "1", PYTHONUTF8: "1", PYTHONHASHSEED: '0' },
        stdio: ['ignore', descriptor, descriptor],
        phase: 'extract',
      }));
    } catch (error) {
      error.phase_events_file = phaseEventsFile;
      error.phase_measurements = phaseMeasurements(phaseEventsFile);
      throw error;
    }
  } finally { fs.closeSync(descriptor); }
  remainingMs(deadline, 'validate');
  const { health, graph } = measuredSync(phaseEventsFile, 'health_graph_read', () => ({
    health: readHealth(healthFile),
    graph: JSON.parse(fs.readFileSync(extractedGraph, 'utf8')),
  }));
  if (!Array.isArray(graph.nodes) || !Array.isArray(graph.links ?? graph.edges)) throw new Error('Некорректный extraction graph');
  // Старые локальные doc-узлы заменяются целиком; повторная сборка не дублирует их.
  graph.nodes = graph.nodes.filter(node => !node.id.startsWith("doc:"));
  graph.links = (graph.links ?? graph.edges ?? []).filter(edge => !edge.source.startsWith("doc:") && !edge.target.startsWith("doc:"));
  delete graph.edges;
  const documents = measuredSync(phaseEventsFile, 'document_graph', () => documentGraph(source, files));
  graph.nodes.push(...documents.nodes);
  graph.links.push(...documents.links);
  if (!graph.nodes.length) throw new Error("Репозиторий не содержит индексируемого кода или Markdown");
  // D1: аннотация после сборки; сбой классификации пишется в health и валит refresh.
  try {
    measuredSync(phaseEventsFile, 'profile_annotation', () => {
      for (const node of graph.nodes) node.context_profile = classifyContextProfile(node);
    });
  } catch (error) {
    health.parser_errors = [...(health.parser_errors ?? []), { file: 'context_profile', fatal: true, error: String(error.message || error) }];
    fs.writeFileSync(healthFile, JSON.stringify(health, null, 2));
    throw new Error(`PROFILE ANNOTATION FAILED: ${error.message}; ${healthFile}`);
  }
  const profileCounts = { authored: 0, test: 0, bundled: 0, mirror: 0 };
  for (const node of graph.nodes) profileCounts[node.context_profile] += 1;
  const contextProfiles = { counts: profileCounts, mirror_criterion: graph.nodes.some(node => node.canonical_id) ? 'canonical_id' : 'canonical_id:absent' };
  measuredSync(phaseEventsFile, 'source_recheck', () =>
    assertSourceSnapshot({ source_sha: sourceHead, source_fingerprint: before.fingerprint }, sourceSnapshot(source, recipe)));
  graph.graph = { ...graph.graph, schema_version: 2, graphify_version: config.version, source_root: source, source_sha: sourceHead, source_fingerprint: before.fingerprint, recipe_sha256: recipeHash, extraction_status: health.extraction_status, documents: "local-markdown-structure", context_profiles: contextProfiles };
  fs.mkdirSync(path.dirname(paths.graph), { recursive: true });
  const temporary = `${paths.graph}.${process.pid}.${crypto.randomUUID()}.tmp`;
  try {
    measuredSync(phaseEventsFile, 'graph_serialize_validate', () => {
      fs.writeFileSync(temporary, JSON.stringify(graph));
      validateGraph(temporary);
    });
  } catch (error) {
    fs.rmSync(temporary, { force: true });
    throw error;
  }
  health.phase_measurements = phaseMeasurements(phaseEventsFile);
  fs.writeFileSync(healthFile, JSON.stringify(health, null, 2));
  const measurements = phaseMeasurements(phaseEventsFile);
  return {
    temporary,
    rootMarker: source + '\n',
    entry: { schema_version: 2, name, source_root: source, source_sha: sourceHead, source_fingerprint: before.fingerprint, dirty: before.dirty, project_path: paths.projectPath, graph: paths.graph, nodes: graph.nodes.length, edges: graph.links.length, document_nodes: documents.nodes.length, excludes, generated_payload_patterns: generatedPayloadPatterns, graph_sha256: hash(fs.readFileSync(temporary)), status: "READY", freshness_status: 'CURRENT', extraction_status: health.extraction_status, health_file: healthFile, health_sha256: hash(fs.readFileSync(healthFile)), phase_events_file: phaseEventsFile, phase_measurements: measurements, recipe_sha256: recipeHash, build_root: attemptRoot, cache_root: cacheRoot, built_at: new Date().toISOString() },
  };
}

function checkRepository(name) {
  const registry = fs.existsSync(registryFile) ? JSON.parse(fs.readFileSync(registryFile, "utf8")) : { repositories: [] };
  const entry = registry.repositories.find(entry => entry.name === name);
  const paths = repositoryPaths(name);
  validateGraph(paths.graph);
  if (!entry || entry.status !== "READY" || entry.graph_sha256 !== hash(fs.readFileSync(paths.graph))) throw new Error("нет актуального receipt");
  if (entry.schema_version !== 2 || entry.source_root !== fs.realpathSync(paths.source) || entry.project_path !== paths.projectPath) throw new Error('Receipt identity/schema изменились; требуется --refresh');
  const health = readHealth(entry.health_file);
  if (entry.health_sha256 !== hash(fs.readFileSync(entry.health_file)) || entry.extraction_status !== health.extraction_status) throw new Error('Health receipt изменился');
  const excludes = [...config.exclude_patterns, ...(config.repository_excludes[name] ?? [])];
  const generatedPayloadPatterns = config.repository_generated_payloads?.[name] ?? [];
  assertSourceSnapshot(entry, sourceSnapshot(paths.source, buildRecipe(excludes, generatedPayloadPatterns)));
  console.log(`${name}: READY; freshness=CURRENT; extraction=${entry.extraction_status}; nodes=${entry.nodes}; project_path=${entry.project_path}`);
  return entry;
}

function restoreBytes(file, bytes) {
  if (bytes === null) fs.rmSync(file, { force: true });
  else {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const temporary = `${file}.${process.pid}.${crypto.randomUUID()}.rollback`;
    fs.writeFileSync(temporary, bytes);
    fs.renameSync(temporary, file);
  }
}

function publishPrepared(name, paths, prepared) {
  const previousGraph = fs.existsSync(paths.graph) ? fs.readFileSync(paths.graph) : null;
  const previousRegistry = fs.existsSync(registryFile) ? fs.readFileSync(registryFile) : null;
  const previousEntry = previousRegistry
    ? JSON.parse(previousRegistry).repositories.find(item => item.name === name) ?? null
    : null;
  const marker = path.join(path.dirname(paths.graph), '.graphify_root');
  const previousMarker = fs.existsSync(marker) ? fs.readFileSync(marker) : null;
  try {
    fs.renameSync(prepared.temporary, paths.graph);
    fs.writeFileSync(marker, prepared.rootMarker);
    updateRegistryEntry(registryFile, prepared.entry);
  } catch (error) {
    restoreBytes(paths.graph, previousGraph);
    restoreBytes(marker, previousMarker);
    try {
      withFileLock(`${registryFile}.lock`, () => {
        const registry = fs.existsSync(registryFile) ? JSON.parse(fs.readFileSync(registryFile, 'utf8')) : { schema_version: 1, repositories: [] };
        const current = registry.repositories.find(item => item.name === name);
        if (JSON.stringify(current) !== JSON.stringify(prepared.entry)) return;
        registry.repositories = registry.repositories.filter(item => item.name !== name);
        if (previousEntry) registry.repositories.push(previousEntry);
        const temporary = `${registryFile}.${process.pid}.${crypto.randomUUID()}.rollback`;
        fs.writeFileSync(temporary, JSON.stringify(registry, null, 2) + '\n');
        fs.renameSync(temporary, registryFile);
      }, { timeoutMs: 5000 });
    } catch (rollbackError) {
      error.message += `; registry rollback не подтверждён: ${rollbackError.message}`;
      error.reason_code = 'GRAPHIFY_PUBLICATION_ROLLBACK_FAILED';
      error.phase = 'publish';
    }
    throw error;
  } finally {
    fs.rmSync(prepared.temporary, { force: true });
  }
  fs.rmSync(path.join(paths.projectPath, 'last-attempt.json'), { force: true });
  return prepared.entry;
}

function lastValidState(name, paths) {
  try {
    const registry = JSON.parse(fs.readFileSync(registryFile, 'utf8'));
    const entry = registry.repositories.find(item => item.name === name && item.status === 'READY');
    return entry && fs.existsSync(paths.graph) && entry.graph_sha256 === hash(fs.readFileSync(paths.graph)) &&
      entry.health_file && fs.existsSync(entry.health_file) && entry.health_sha256 === hash(fs.readFileSync(entry.health_file))
      ? 'PRESERVED_NOT_CURRENT' : 'NONE';
  } catch { return 'NONE'; }
}

function reasonCode(error) {
  if (error?.reason_code === 'GRAPHIFY_PROCESS_FAILED') return 'GRAPHIFY_REFRESH_FAILED';
  if (error?.reason_code) return error.reason_code;
  if (error?.code === 'GRAPHIFY_LOCKED') return 'GRAPHIFY_LOCKED';
  if (/HEAD изменился|Содержимое|SHA исходников/.test(error?.message ?? '')) return 'GRAPHIFY_SOURCE_CHANGED';
  return 'GRAPHIFY_REFRESH_FAILED';
}

function writeLastAttempt(name, paths, error, timeoutMs) {
  const code = reasonCode(error);
  const receipt = {
    schema_version: 1,
    status: 'refresh-failed',
    repository: name,
    fallback_reason: 'refresh-failed',
    reason_code: code,
    phase: error?.phase ?? (code === 'GRAPHIFY_LOCKED' ? 'lock-wait' : 'refresh'),
    timeout_ms: timeoutMs,
    cleanup: error?.cleanup ?? 'NOT_REQUIRED',
    lock: fs.existsSync(path.join(paths.projectPath, '.refresh.lock')) ? 'PRESERVED' : 'RELEASED',
    last_valid_graph: lastValidState(name, paths),
    failed_at: new Date().toISOString(),
    message: error?.message ?? String(error),
    ...(error?.phase_events_file ? { phase_events_file: error.phase_events_file,
      phase_measurements: error.phase_measurements ?? phaseMeasurements(error.phase_events_file) } : {}),
  };
  fs.mkdirSync(paths.projectPath, { recursive: true });
  const file = path.join(paths.projectPath, 'last-attempt.json');
  const temporary = `${file}.${process.pid}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(temporary, JSON.stringify(receipt, null, 2) + '\n');
  fs.renameSync(temporary, file);
  return receipt;
}

async function refreshUnderOwnedLock(name, { force = false, deadline, timeoutMs, cleanupGraceMs }) {
  const paths = repositoryPaths(name);
  const lockFile = path.join(paths.projectPath, '.refresh.lock');
  return withFileLockAsync(lockFile, async lock => {
    if (!force) {
      try { return checkRepository(name); }
      catch { /* stale: только lock-owner может начать refresh */ }
    }
    console.log(`${name}: индексация`);
    const prepared = await prepareRefreshRepository(name, { deadline, cleanupGraceMs, lock });
    remainingMs(deadline, 'publish');
    const entry = publishPrepared(name, paths, prepared);
    console.log(`${name}: ${entry.status}; nodes=${entry.nodes}; docs=${entry.document_nodes}`);
    return entry;
  }, {
    timeoutMs: Math.min(120000, remainingMs(deadline, 'lock-wait')),
  });
}

export async function main(args = process.argv.slice(2)) {
  const [mode, selected] = args;
  if (args.length > 2 || !["--refresh", "--refresh-if-stale", "--check", "--ensure"].includes(mode)) throw new Error("Использование: node scripts/graphify-workspace.mjs --refresh|--check [имя-репозитория] или --ensure <имя-репозитория>");
  if (mode === "--ensure" && !selected) throw new Error("--ensure требует один репозиторий; массовое обновление не допускается");
  if (selected) repositoryPaths(selected);
  if (mode === "--ensure") {
    const timeoutMs = configuredTimeoutMs();
    const cleanupGraceMs = configuredCleanupGraceMs();
    const deadline = Date.now() + timeoutMs;
    try {
      try { checkRepository(selected); return; }
      catch { /* один refresh ниже */ }
      await refreshUnderOwnedLock(selected, { deadline, timeoutMs, cleanupGraceMs });
      remainingMs(deadline, 'recheck');
      checkRepository(selected);
      return;
    } catch (error) {
      const receipt = writeLastAttempt(selected, repositoryPaths(selected), error, timeoutMs);
      console.error(JSON.stringify({
        status: 'FALLBACK_REQUIRED',
        attempt_status: receipt.status,
        ...Object.fromEntries(Object.entries(receipt).filter(([key]) => key !== 'status')),
      }));
      process.exitCode = 1;
      return;
    }
  }
  const names = selected ? [selected] : config.repositories;
  let failed = false;
  for (const name of names) {
    if (mode === "--check") {
      try {
        checkRepository(name);
      } catch (error) { failed = true; console.error(`${name}: BLOCKED — ${error.message}`); }
      continue;
    }
    const timeoutMs = configuredTimeoutMs();
    const cleanupGraceMs = configuredCleanupGraceMs();
    const deadline = Date.now() + timeoutMs;
    try {
      await refreshUnderOwnedLock(name, { force: mode === '--refresh', deadline, timeoutMs, cleanupGraceMs });
    } catch (error) {
      failed = true;
      const receipt = writeLastAttempt(name, repositoryPaths(name), error, timeoutMs);
      console.error(`${name}: ${JSON.stringify(receipt)}`);
    }
  }
  if (failed) process.exitCode = 1;
}

// CLI-guard: файл запускают по разным написаниям пути (junction, другой
// регистр буквы диска, /var → /private/var на macOS). Сравниваем реальные
// пути; native-вариант на Windows нормализует регистр и разрешает junction,
// обычный realpath этого не делает.
export function isDirectInvocation(argvPath, selfUrl) {
  if (!argvPath) return false;
  const left = fs.realpathSync.native(argvPath);
  const right = fs.realpathSync.native(fileURLToPath(selfUrl));
  return process.platform === "win32" ? left.toLowerCase() === right.toLowerCase() : left === right;
}

if (process.argv[1] && isDirectInvocation(process.argv[1], import.meta.url)) {
  try { await main(); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
