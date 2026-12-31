import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import test from "node:test";
import { acquireFileLock, withFileLock, refreshWhenStale } from "../../graphify-workspace.mjs";

const moduleURL = new URL("../../graphify-workspace.mjs", import.meta.url).href;
function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "graphify-locks-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return root;
}
function child(t, script) {
  const process = spawn(globalThis.process.execPath, ["--input-type=module", "-e", script], {
    stdio: ["ignore", "pipe", "pipe", "ipc"], windowsHide: true,
  });
  t.after(() => { if (process.exitCode === null) process.kill(); });
  let stderr = "";
  process.stderr.on("data", data => { stderr += data; });
  const ready = once(process, "message");
  const done = once(process, "exit").then(([code]) => ({ code, stderr }));
  return { process, ready, done };
}

test("второй процесс не получает lock одного графа и не меняет владельца", async t => {
  const file = path.join(fixture(t), ".refresh.lock");
  const holder = child(t, `import { acquireFileLock } from ${JSON.stringify(moduleURL)};
    const release=acquireFileLock(${JSON.stringify(file)});
    process.on('message',()=>{ release(); process.disconnect(); }); process.send('held');`);
  await holder.ready;
  const owner = fs.readFileSync(file, "utf8");
  const contender = spawnSync(process.execPath, ["--input-type=module", "-e",
    `import { acquireFileLock } from ${JSON.stringify(moduleURL)}; acquireFileLock(${JSON.stringify(file)});`], { encoding: "utf8", windowsHide: true });
  assert.equal(contender.status, 1);
  assert.match(contender.stderr, /GRAPHIFY LOCKED/);
  assert.equal(fs.readFileSync(file, "utf8"), owner);
  holder.process.send("release");
  assert.equal((await holder.done).code, 0);
  assert.equal(fs.existsSync(file), false);
  acquireFileLock(file)();
});

test("ошибка операции освобождает свой lock; чужой lock не удаляется", t => {
  const file = path.join(fixture(t), ".refresh.lock");
  assert.throws(() => withFileLock(file, () => { throw new Error("ошибка extractor"); }), /ошибка extractor/);
  const release = acquireFileLock(file);
  fs.writeFileSync(file, "чужой владелец");
  assert.throws(release, /OWNER CHANGED/);
  assert.equal(fs.readFileSync(file, "utf8"), "чужой владелец");
});

test("registry сохраняет записи двух процессов, ожидающих один общий lock", async t => {
  const file = path.join(fixture(t), "registry.json");
  fs.writeFileSync(file, JSON.stringify({ schema_version: 1, repositories: [{ name: "existing", status: "READY" }] }));
  const release = acquireFileLock(`${file}.lock`);
  t.after(() => { if (fs.existsSync(`${file}.lock`)) release(); });
  const writers = ["first", "second"].map(name => child(t, `
    import { updateRegistryEntry } from ${JSON.stringify(moduleURL)};
    process.send('ready');
    updateRegistryEntry(${JSON.stringify(file)}, ${JSON.stringify({ name, status: "READY" })});
    process.disconnect();`));
  await Promise.all(writers.map(writer => writer.ready));
  release();
  for (const writer of writers) {
    const result = await writer.done;
    assert.equal(result.code, 0, result.stderr);
  }
  const registry = JSON.parse(fs.readFileSync(file, "utf8"));
  assert.deepEqual(registry.repositories.map(entry => entry.name).sort(), ["existing", "first", "second"]);
  assert.equal(fs.existsSync(`${file}.lock`), false);
  assert.ok(!fs.readdirSync(path.dirname(file)).some(name => name.endsWith(".tmp")));
});

test("registry-lock имеет ограниченное ожидание и не крадёт аварийный lock", t => {
  const file = path.join(fixture(t), "registry.json.lock");
  fs.writeFileSync(file, JSON.stringify({ pid: 0, host: "fixture" }));
  assert.throws(() => acquireFileLock(file, { timeoutMs: 25 }), /GRAPHIFY LOCKED/);
  assert.equal(JSON.parse(fs.readFileSync(file, "utf8")).pid, 0);
});

test("две сессии ждут refresh и переиспользуют результат одного writer", async t => {
  const root = fixture(t);
  const lock = path.join(root, '.refresh.lock');
  const ready = path.join(root, 'ready');
  const writes = path.join(root, 'writes');
  const release = acquireFileLock(lock);
  const workers = [1, 2].map(() => child(t, `
    import fs from 'node:fs';
    import { refreshWhenStale } from ${JSON.stringify(moduleURL)};
    process.send('ready');
    refreshWhenStale(${JSON.stringify(lock)}, () => {
      if (!fs.existsSync(${JSON.stringify(ready)})) throw new Error('stale');
    }, () => {
      fs.appendFileSync(${JSON.stringify(writes)}, 'build\\n');
      fs.writeFileSync(${JSON.stringify(ready)}, 'fresh');
    }, { timeoutMs: 5000 });
    process.disconnect();`));
  await Promise.all(workers.map(worker => worker.ready));
  release();
  for (const worker of workers) assert.equal((await worker.done).code, 0);
  assert.equal(fs.readFileSync(writes, 'utf8'), 'build\n');
  assert.equal(fs.existsSync(lock), false);
});

test("refresh failure не становится READY, аварийный lock не крадётся", t => {
  const lock = path.join(fixture(t), '.refresh.lock');
  assert.throws(() => refreshWhenStale(lock, () => { throw new Error('stale'); }, () => { throw new Error('extract failed'); }), /extract failed/);
  fs.writeFileSync(lock, 'foreign');
  assert.throws(() => refreshWhenStale(lock, () => true, () => assert.fail(), { timeoutMs: 25 }), /LOCKED/);
  assert.equal(fs.readFileSync(lock, 'utf8'), 'foreign');
});

test('PID reuse не даёт права автоматически заменить существующий lock', t => {
  const root = fixture(t);
  const lock = path.join(root, '.refresh.lock');
  fs.writeFileSync(lock, JSON.stringify({
    pid: process.pid,
    host: os.hostname(),
    token: 'pid-reuse-fixture',
    started_at: new Date(0).toISOString(),
    process_start_identity: 'windows-or-posix:different-start',
    worker_state: 'none',
    worker_pid: null,
    worker_start_identity: null,
  }));
  const original = fs.readFileSync(lock, 'utf8');
  assert.throws(() => acquireFileLock(lock, { timeoutMs: 25 }), /GRAPHIFY LOCKED/);
  assert.equal(fs.readFileSync(lock, 'utf8'), original);
  assert.equal(fs.readdirSync(root).some(name => name.startsWith('.refresh.lock.recovered-')), false);
});

test('dead owner не восстанавливается автоматически и concurrent contenders не получают lock', async t => {
  const lock = path.join(fixture(t), '.refresh.lock');
  const dead = child(t, `import { acquireFileLock } from ${JSON.stringify(moduleURL)};
    acquireFileLock(${JSON.stringify(lock)});
    process.send('held');
    process.disconnect();
    process.exit(23);`);
  await dead.ready;
  assert.equal((await dead.done).code, 23);
  const original = fs.readFileSync(lock, 'utf8');
  const contenders = [1, 2].map(() => child(t, `
    import { acquireFileLock } from ${JSON.stringify(moduleURL)};
    try {
      const release = acquireFileLock(${JSON.stringify(lock)}, { timeoutMs: 100 });
      process.send({ acquired: true });
      process.on('message', () => { release(); process.disconnect(); });
    } catch (error) {
      process.send({ acquired: false, code: error.code });
      process.disconnect();
    }`));
  const outcomes = await Promise.all(contenders.map(async contender => (await contender.ready)[0]));
  for (const [index, contender] of contenders.entries()) {
    if (outcomes[index].acquired && contender.process.connected) contender.process.send('release');
    await contender.done;
  }
  assert.deepEqual(outcomes, [
    { acquired: false, code: 'GRAPHIFY_LOCKED' },
    { acquired: false, code: 'GRAPHIFY_LOCKED' },
  ]);
  assert.equal(fs.readFileSync(lock, 'utf8'), original);
  assert.equal(fs.readdirSync(path.dirname(lock)).some(name => name.includes('.recovered-')), false);
});

test('crash при worker_state=starting остаётся typed locked и не крадётся', async t => {
  const lock = path.join(fixture(t), '.refresh.lock');
  const owner = child(t, `import { acquireFileLock } from ${JSON.stringify(moduleURL)};
    const release=acquireFileLock(${JSON.stringify(lock)});
    release.update({worker_state:'starting'});
    process.send('written');process.disconnect();process.exit(23);`);
  await owner.ready;
  assert.equal((await owner.done).code, 23);
  const bytes = fs.readFileSync(lock, 'utf8');
  assert.throws(() => acquireFileLock(lock, { timeoutMs: 25 }), /GRAPHIFY LOCKED/);
  assert.equal(fs.readFileSync(lock, 'utf8'), bytes);
});

test('lock одного repository не блокирует независимый repository', t => {
  const root = fixture(t);
  const releaseFirst = acquireFileLock(path.join(root, 'first', '.refresh.lock'));
  const releaseSecond = acquireFileLock(path.join(root, 'second', '.refresh.lock'));
  releaseSecond();
  releaseFirst();
});
