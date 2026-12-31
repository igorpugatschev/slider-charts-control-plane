import fs from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';

let selfStartIdentity;

export class GraphifyProcessError extends Error {
  constructor(message, { reasonCode, phase, timeoutMs, cleanup, stdout = '', stderr = '', exitCode = null } = {}) {
    super(message);
    this.name = 'GraphifyProcessError';
    this.reason_code = reasonCode;
    this.phase = phase;
    this.timeout_ms = timeoutMs;
    this.cleanup = cleanup;
    this.stdout = stdout;
    this.stderr = stderr;
    this.exitCode = exitCode;
  }
}

export function processStartIdentity(pid, platform = process.platform, timeoutMs = 1000) {
  if (!Number.isSafeInteger(Number(pid)) || Number(pid) <= 0) return null;
  if (Number(pid) === process.pid && platform === process.platform && selfStartIdentity) return selfStartIdentity;
  try {
    if (platform === 'win32') {
      const command = `(Get-Process -Id ${Number(pid)} -ErrorAction Stop).StartTime.ToUniversalTime().Ticks`;
      const result = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', command], {
        encoding: 'utf8', windowsHide: true, timeout: timeoutMs,
      });
      const identity = result.status === 0 && result.stdout.trim() ? `windows:${result.stdout.trim()}` : null;
      if (Number(pid) === process.pid && platform === process.platform) selfStartIdentity = identity;
      return identity;
    }
    if (platform === 'linux' && fs.existsSync(`/proc/${Number(pid)}/stat`)) {
      const stat = fs.readFileSync(`/proc/${Number(pid)}/stat`, 'utf8');
      const fields = stat.slice(stat.lastIndexOf(')') + 2).trim().split(/\s+/);
      const identity = fields[19] ? `linux:${fields[19]}` : null;
      if (Number(pid) === process.pid && platform === process.platform) selfStartIdentity = identity;
      return identity;
    }
    const result = spawnSync('ps', ['-o', 'lstart=', '-p', String(Number(pid))], {
      encoding: 'utf8', windowsHide: true, timeout: timeoutMs,
    });
    const identity = result.status === 0 && result.stdout.trim() ? `posix:${result.stdout.trim()}` : null;
    if (Number(pid) === process.pid && platform === process.platform) selfStartIdentity = identity;
    return identity;
  } catch {
    return null;
  }
}

export function processIdentityState(pid, expectedIdentity) {
  if (!expectedIdentity) return 'UNKNOWN';
  const current = processStartIdentity(Number(pid));
  if (current === expectedIdentity) return 'SAME_PROCESS';
  if (current !== null) return 'PID_REUSED';
  try { process.kill(Number(pid), 0); return 'UNKNOWN'; }
  catch (error) { return error.code === 'ESRCH' ? 'NOT_RUNNING' : 'UNKNOWN'; }
}

function monitorChild(child) {
  let resolveSpawn;
  let resolveClose;
  const spawn = new Promise(resolve => { resolveSpawn = resolve; });
  const close = new Promise(resolve => { resolveClose = resolve; });
  let spawnSettled = false;
  child.once('spawn', () => {
    spawnSettled = true;
    resolveSpawn({ kind: 'spawn' });
  });
  child.on('error', error => {
    if (!spawnSettled) {
      spawnSettled = true;
      resolveSpawn({ kind: 'error', error });
    }
    resolveClose({ kind: 'error', error });
  });
  child.once('close', (code, signal) => {
    if (!spawnSettled) {
      spawnSettled = true;
      resolveSpawn({ kind: 'close-before-spawn', code, signal });
    }
    resolveClose({ kind: 'close', code, signal });
  });
  return { spawn, close };
}

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, Math.max(0, ms)));
}

function waitBefore(promise, deadline) {
  const remaining = deadline - Date.now();
  if (remaining <= 0) return Promise.resolve(null);
  let timer;
  const bounded = new Promise(resolve => { timer = setTimeout(() => resolve(null), remaining); });
  return Promise.race([
    promise.then(value => { clearTimeout(timer); return value; }),
    bounded,
  ]);
}

function stopHungKiller(killer) {
  try { killer.kill('SIGKILL'); } catch { /* lifecycle monitor сохраняет error */ }
  killer.unref();
}

async function stopOwnedTree(child, lifecycle, graceMs) {
  if (child.exitCode !== null || child.signalCode !== null) {
    const result = await lifecycle.close;
    if (result.kind !== 'close') throw new GraphifyProcessError('Состояние собственного process tree не подтверждено', {
      reasonCode: 'GRAPHIFY_CLEANUP_FAILED', cleanup: 'OWN_PROCESS_TREE_UNVERIFIED',
    });
    return 'OWN_PROCESS_TREE_STOPPED';
  }
  if (process.platform === 'win32') {
    const deadline = Date.now() + graceMs;
    const killer = spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], {
      windowsHide: true, stdio: 'ignore',
    });
    const killerLifecycle = monitorChild(killer);
    const killerSpawn = await waitBefore(killerLifecycle.spawn, deadline);
    if (!killerSpawn) {
      stopHungKiller(killer);
      throw new GraphifyProcessError('Истёк cleanup deadline запуска taskkill', {
        reasonCode: 'GRAPHIFY_CLEANUP_FAILED', cleanup: 'OWN_PROCESS_TREE_UNVERIFIED',
      });
    }
    if (killerSpawn.kind !== 'spawn') throw new GraphifyProcessError(`Не удалось запустить taskkill: ${killerSpawn.error?.message ?? killerSpawn.kind}`, {
      reasonCode: 'GRAPHIFY_CLEANUP_FAILED', cleanup: 'OWN_PROCESS_TREE_UNVERIFIED',
    });
    const killerResult = await waitBefore(killerLifecycle.close, deadline);
    if (!killerResult) {
      stopHungKiller(killer);
      throw new GraphifyProcessError('Истёк cleanup deadline ожидания taskkill', {
        reasonCode: 'GRAPHIFY_CLEANUP_FAILED', cleanup: 'OWN_PROCESS_TREE_UNVERIFIED',
      });
    }
    if (killerResult.kind !== 'close' || killerResult.code !== 0) {
      throw new GraphifyProcessError(`taskkill не подтвердил cleanup: ${killerResult.error?.message ?? killerResult.code ?? killerResult.kind}`, {
        reasonCode: 'GRAPHIFY_CLEANUP_FAILED', cleanup: 'OWN_PROCESS_TREE_UNVERIFIED',
      });
    }
    const result = await waitBefore(lifecycle.close, deadline);
    if (!result || result.kind !== 'close') throw new GraphifyProcessError('Не удалось дождаться остановки собственного process tree', {
      reasonCode: 'GRAPHIFY_CLEANUP_FAILED', cleanup: 'OWN_PROCESS_TREE_UNVERIFIED',
    });
    return 'OWN_PROCESS_TREE_STOPPED';
  }
  try { process.kill(-child.pid, 'SIGTERM'); }
  catch (error) { if (error.code !== 'ESRCH') throw error; }
  let result = await Promise.race([lifecycle.close, delay(graceMs).then(() => null)]);
  if (!result) {
    try { process.kill(-child.pid, 'SIGKILL'); }
    catch (error) { if (error.code !== 'ESRCH') throw error; }
    result = await Promise.race([lifecycle.close, delay(graceMs).then(() => null)]);
  }
  if (!result || result.kind !== 'close') throw new GraphifyProcessError('Не удалось подтвердить остановку собственной process group', {
    reasonCode: 'GRAPHIFY_CLEANUP_FAILED', cleanup: 'OWN_PROCESS_TREE_UNVERIFIED',
  });
  return 'OWN_PROCESS_TREE_STOPPED';
}

export async function runOwnedProcess(command, args, {
  cwd,
  env = process.env,
  timeoutMs = 180000,
  cleanupGraceMs = 2000,
  signal,
  input,
  phase = 'process',
  stdio,
  onStdout,
  onStderr,
  onSpawn,
  onSettled,
} = {}) {
  const startedAt = Date.now();
  const child = spawn(command, args, {
    cwd, env, detached: process.platform !== 'win32', windowsHide: true,
    stdio: stdio ?? ['pipe', 'pipe', 'pipe'],
  });
  const lifecycle = monitorChild(child);
  let identity = null;
  let settledState = { worker_state: 'unknown', cleanup: 'OWN_PROCESS_TREE_UNVERIFIED' };
  let stdout = '';
  let stderr = '';
  const remainingTimeoutMs = Math.max(1, timeoutMs - (Date.now() - startedAt));
  let timer;
  let abortListener;
  let resolveConsumerFailure;
  let consumerFailure;
  const timeoutOutcome = new Promise(resolve => { timer = setTimeout(() => resolve('timeout'), remainingTimeoutMs); });
  const abortOutcome = new Promise(resolve => {
    abortListener = () => resolve('abort');
    signal?.addEventListener('abort', abortListener, { once: true });
    if (signal?.aborted) resolve('abort');
  });
  const consumerOutcome = new Promise(resolve => { resolveConsumerFailure = resolve; });
  try {
    const spawnOutcome = await lifecycle.spawn;
    if (spawnOutcome.kind !== 'spawn') {
      settledState = { worker_state: 'none', cleanup: 'NOT_STARTED' };
      throw new GraphifyProcessError(`Не удалось запустить process: ${spawnOutcome.error?.message ?? spawnOutcome.kind}`, {
        reasonCode: 'GRAPHIFY_PROCESS_SPAWN_FAILED', phase, timeoutMs, cleanup: 'NOT_STARTED',
        stdout, stderr,
      });
    }
    identity = processStartIdentity(child.pid);
    try { onSpawn?.({ pid: child.pid, start_identity: identity }); }
    catch (error) {
      try {
        const cleanup = await stopOwnedTree(child, lifecycle, cleanupGraceMs);
        settledState = { worker_state: 'none', cleanup };
      } catch (cleanupError) {
        settledState = { worker_state: 'unknown', cleanup: 'OWN_PROCESS_TREE_UNVERIFIED' };
        throw cleanupError;
      }
      throw error;
    }
    if (!stdio) {
      child.stdin.on('error', () => {});
      child.stdin.end(input);
      child.stdout.setEncoding('utf8');
      child.stderr.setEncoding('utf8');
      child.stdout.on('data', data => {
        stdout = (stdout + data).slice(-1024 * 1024);
        if (!consumerFailure && onStdout) {
          try { onStdout(data); }
          catch (error) {
            consumerFailure = { kind: 'consumer-error', stream: 'stdout', error };
            resolveConsumerFailure(consumerFailure);
          }
        }
      });
      child.stderr.on('data', data => {
        stderr = (stderr + data).slice(-1024 * 1024);
        if (!consumerFailure && onStderr) {
          try { onStderr(data); }
          catch (error) {
            consumerFailure = { kind: 'consumer-error', stream: 'stderr', error };
            resolveConsumerFailure(consumerFailure);
          }
        }
      });
    }
    const outcome = await Promise.race([lifecycle.close, timeoutOutcome, abortOutcome, consumerOutcome]);
    if (outcome?.kind === 'consumer-error') {
      let cleanup;
      try {
        cleanup = await stopOwnedTree(child, lifecycle, cleanupGraceMs);
        settledState = { worker_state: 'none', cleanup };
      } catch (error) {
        settledState = { worker_state: 'unknown', cleanup: 'OWN_PROCESS_TREE_UNVERIFIED' };
        if (error instanceof GraphifyProcessError) {
          error.phase = phase; error.timeout_ms = timeoutMs; error.stdout = stdout; error.stderr = stderr;
        }
        throw error;
      }
      throw new GraphifyProcessError(`${outcome.stream} consumer callback: ${outcome.error.message}`, {
        reasonCode: 'GRAPHIFY_CONSUMER_CALLBACK_FAILED', phase, timeoutMs, cleanup, stdout, stderr,
      });
    }
    if (outcome === 'timeout' || outcome === 'abort') {
      let cleanup;
      try {
        cleanup = await stopOwnedTree(child, lifecycle, cleanupGraceMs);
        settledState = { worker_state: 'none', cleanup };
      }
      catch (error) {
        settledState = { worker_state: 'unknown', cleanup: 'OWN_PROCESS_TREE_UNVERIFIED' };
        if (error instanceof GraphifyProcessError) {
          error.phase = phase; error.timeout_ms = timeoutMs; error.stdout = stdout; error.stderr = stderr;
        }
        throw error;
      }
      throw new GraphifyProcessError(outcome === 'timeout' ? 'Graphify refresh отменён или истёк timeout' : 'Graphify refresh отменён', {
        reasonCode: outcome === 'timeout' ? 'GRAPHIFY_REFRESH_TIMEOUT' : 'GRAPHIFY_REFRESH_CANCELLED',
        phase, timeoutMs, cleanup, stdout, stderr,
      });
    }
    if (outcome.kind === 'error') {
      try {
        const cleanup = await stopOwnedTree(child, lifecycle, cleanupGraceMs);
        settledState = { worker_state: 'none', cleanup };
      } catch (error) {
        settledState = { worker_state: 'unknown', cleanup: 'OWN_PROCESS_TREE_UNVERIFIED' };
        throw error;
      }
      throw new GraphifyProcessError(`Process lifecycle error: ${outcome.error.message}`, {
        reasonCode: 'GRAPHIFY_PROCESS_ERROR', phase, timeoutMs, cleanup: settledState.cleanup, stdout, stderr,
      });
    }
    settledState = { worker_state: 'none', cleanup: 'NOT_REQUIRED' };
    if (outcome.code !== 0) throw new GraphifyProcessError(`Graphify CLI exit ${outcome.code}`, {
      reasonCode: 'GRAPHIFY_PROCESS_FAILED', phase, timeoutMs, cleanup: 'NOT_REQUIRED', stdout, stderr, exitCode: outcome.code,
    });
    return { stdout, stderr, pid: child.pid, start_identity: identity, cleanup: 'NOT_REQUIRED' };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abortListener);
    onSettled?.({ pid: child.pid, start_identity: identity, ...settledState });
  }
}
