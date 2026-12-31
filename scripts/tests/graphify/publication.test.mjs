// Контракт публикации: fault injection выполняется только в собственном fixture.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const run = promisify(execFile);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

async function fixture(t, fault) {
  await fs.mkdir(path.join(root, '.reports/graphify-parity'), { recursive: true });
  const dir = await fs.mkdtemp(path.join(root, '.reports/graphify-parity/publication-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  for (const relative of ['scripts/graphify-workspace.mjs', 'scripts/graphify/paths.mjs', 'scripts/graphify/owned-process.mjs', 'configs/mcp/graphify.json']) {
    await fs.mkdir(path.dirname(path.join(dir, relative)), { recursive: true });
    await fs.copyFile(path.join(root, relative), path.join(dir, relative));
  }
  // Новые проектные adapters при наличии копируются без изменения runtime.
  for (const name of await fs.readdir(path.join(root, 'scripts'))) {
    if (/^graphify_.*\.py$/.test(name)) await fs.copyFile(path.join(root, 'scripts', name), path.join(dir, 'scripts', name));
  }
  const config = JSON.parse(await fs.readFile(path.join(dir, 'configs/mcp/graphify.json')));
  const python = path.join(root, '.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
  // POSIX executable fixture; реальный Windows runtime квалифицируется отдельно.
  const fake = path.join(dir, 'fake-extractor');
  await fs.writeFile(fake, `#!${python}\nimport sys,json,os,pathlib\nif '--version' in sys.argv:\n print('graphify ${config.version}');sys.exit(0)\nargs=sys.argv\nout=pathlib.Path(args[args.index('--out')+1]);d=out/'graphify-out';d.mkdir(parents=True,exist_ok=True)\nfault=${JSON.stringify(fault)}\nif fault=='exit':sys.exit(7)\nif fault!='missing':\n g={'nodes':[{'id':'new','label':'new','file_type':'code','source_file':'a.ts'}],'links':[]}\n if fault=='invalid':g['links']=[{'source':'new','target':'absent'}]\n (d/'graph.json').write_text(json.dumps(g))\nhealth={'schema_version':1,'extraction_status':'COMPLETE','resolver_failures':[],'parser_errors':[],'pipeline_status':'SUCCESS'}\nif fault=='resolver':health.update(extraction_status='PARTIAL',resolver_failures=[{'resolver':'injected','error':'RuntimeError'}],pipeline_status='FAILED')\nif fault=='extractor':health.update(extraction_status='PARTIAL',parser_errors=[{'file':'a.ts','fatal':True,'error':'injected'}],pipeline_status='FAILED')\nif fault=='partial':health.update(extraction_status='PARTIAL',parser_errors=[{'file':'a.ts','fatal':False,'error':'AST_HAS_ERROR'}])\nif fault=='invalid-health':health={'extraction_status':'COMPLETE'}\nif os.environ.get('GRAPHIFY_EXTRACTION_HEALTH') and fault!='no-health':pathlib.Path(os.environ['GRAPHIFY_EXTRACTION_HEALTH']).write_text(json.dumps(health))\n`, { mode: 0o700 });
  await fs.writeFile(path.join(dir, 'README.md'), '# Fixture\n');
  await fs.writeFile(path.join(dir, '.gitignore'), '.reports/\n__pycache__/\n');
  await fs.writeFile(path.join(dir, 'a.ts'), 'export function local() {}\nlocal();\n');
  await run('git', ['init', '-q'], { cwd: dir });
  await run('git', ['add', '.'], { cwd: dir });
  await run('git', ['-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', 'fixture'], { cwd: dir });
  const project = path.join(dir, config.workspace_directory, 'slider-charts-control-plane');
  const graph = path.join(project, config.project_graph_directory, 'graph.json');
  await fs.mkdir(path.dirname(graph), { recursive: true });
  const prior = JSON.stringify({ nodes: [{ id: 'prior' }], links: [] });
  await fs.writeFile(graph, prior);
  const env = { ...process.env, GRAPHIFY_EXECUTABLE: fake, GRAPHIFY_PYTHON: python };
  return { dir, project, graph, prior, env };
}

test('publication исправный extractor действительно достигает публикации', { skip: process.platform === 'win32' ? 'POSIX executable fixture; Windows qualification NOT_RUN' : false }, async t => {
  const f = await fixture(t, 'complete');
  const result = await run(process.execPath, ['scripts/graphify-workspace.mjs', '--refresh', 'slider-charts-control-plane'], { cwd: f.dir, env: f.env });
  assert.match(result.stdout, /READY/);
  const graph = JSON.parse(await fs.readFile(f.graph, 'utf8'));
  assert.ok(graph.nodes.some(node => node.id === 'new'));
});

test('Windows real refresh публикует bounded phase measurements', { timeout: 90000, skip: process.platform !== 'win32' ? 'Windows runtime qualification' : false }, async t => {
  const f = await fixture(t, 'complete');
  delete f.env.GRAPHIFY_EXECUTABLE;
  for (let index = 0; index < 24; index++) {
    await fs.writeFile(path.join(f.dir, `phase-${index}.py`), `def value${index}():\n    return ${index}\n`);
  }
  await run(process.execPath, ['scripts/graphify-workspace.mjs', '--refresh', 'slider-charts-control-plane'], {
    cwd: f.dir,
    env: { ...f.env, GRAPHIFY_REFRESH_TIMEOUT_MS: '60000' },
    timeout: 70000,
  });
  const registry = JSON.parse(await fs.readFile(path.join(f.project, '..', 'registry.json'), 'utf8'));
  const entry = registry.repositories[0];
  assert.ok(entry.phase_events_file);
  const events = (await fs.readFile(entry.phase_events_file, 'utf8')).trim().split(/\r?\n/).map(JSON.parse);
  assert.ok(events.some(event => event.phase === 'ast_parallel' && event.event === 'end'));
  assert.ok(events.some(event => event.phase === 'graph_serialize_validate' && event.event === 'end'));
  const health = JSON.parse(await fs.readFile(entry.health_file, 'utf8'));
  assert.ok(health.phase_measurements.durations_ms.ast_parallel >= 0);
  assert.ok(entry.phase_measurements.durations_ms.graph_serialize_validate >= 0);
});

test('publication допустимый parser recovery сохраняет явный PARTIAL', { skip: process.platform === 'win32' ? 'POSIX executable fixture; Windows qualification NOT_RUN' : false }, async t => {
  const f = await fixture(t, 'partial');
  await run(process.execPath, ['scripts/graphify-workspace.mjs', '--refresh', 'slider-charts-control-plane'], { cwd: f.dir, env: f.env });
  const registry = JSON.parse(await fs.readFile(path.join(f.project, '..', 'registry.json'), 'utf8'));
  assert.equal(registry.repositories[0].extraction_status, 'PARTIAL');
  const checked = await run(process.execPath, ['scripts/graphify-workspace.mjs', '--check', 'slider-charts-control-plane'], { cwd: f.dir, env: f.env });
  assert.match(checked.stdout, /extraction=PARTIAL/);
});

test('реальная extraction: cold/warm, changed-file, recipe invalidation и два workers', { timeout: 120000, skip: process.platform === 'win32' ? 'POSIX fixture; Windows qualification NOT_RUN' : false }, async t => {
  const f = await fixture(t, 'complete');
  delete f.env.GRAPHIFY_EXECUTABLE;
  await fs.mkdir(path.join(f.dir, 'Pack.Setup'));
  await fs.mkdir(path.join(f.dir, 'Pack Setup'));
  await fs.writeFile(path.join(f.dir, 'Pack.Setup/Pack.Setup.vdproj'), '"DeployProject" {}');
  await fs.writeFile(path.join(f.dir, 'Pack Setup/Pack Setup.csproj'), '<Project />');
  await fs.writeFile(path.join(f.dir, 'main.sln'), 'Microsoft Visual Studio Solution File, Format Version 12.00\nProject("{FAE04EC0-301F-11D3-BF4B-00C04F79EFBC}") = "Pack.Setup", "Pack.Setup\\Pack.Setup.vdproj", "{11111111-1111-1111-1111-111111111111}"\nEndProject\n');
  for (let i = 0; i < 24; i++) await fs.writeFile(path.join(f.dir, `unit${i}.py`), `def value${i}():\n    return ${i}\n`);
  const refresh = async () => {
    try {
      await run(process.execPath, ['scripts/graphify-workspace.mjs', '--refresh', 'slider-charts-control-plane'], { cwd: f.dir, env: f.env, timeout: 90000 });
    } catch (error) {
      throw new Error(`${error.message}\n${await fs.readFile(path.join(f.project, 'build.log'), 'utf8')}`);
    }
    return JSON.parse(await fs.readFile(path.join(f.project, '..', 'registry.json'), 'utf8')).repositories[0];
  };
  const cold = await refresh();
  const coldHealth = JSON.parse(await fs.readFile(cold.health_file, 'utf8'));
  assert.equal(coldHealth.workers.pool_completed, true);
  assert.equal(coldHealth.workers.worker_pids.length, 2, 'оба процесса должны реально обработать файлы');
  assert.ok(!coldHealth.workers.worker_pids.includes(coldHealth.workers.coordinator_pid));
  const coldLog = await fs.readFile(path.join(f.project, 'build.log'), 'utf8');
  const identity = async () => JSON.parse(await fs.readFile(f.graph, 'utf8')).nodes
    .filter(n => n._project_identity).map(n => ({ id: n.id, source_file: n.source_file, proof: n._project_identity }))
    .sort((a, b) => a.id.localeCompare(b.id));
  const coldIdentity = await identity();
  assert.equal(coldIdentity.length, 2);
  assert.notEqual(coldIdentity[0].id, coldIdentity[1].id);
  const warm = await refresh();
  const warmLog = await fs.readFile(path.join(f.project, 'build.log'), 'utf8');
  assert.notEqual(cold.build_root, warm.build_root, 'каждая attempt хранит immutable receipts');
  assert.equal(cold.cache_root, warm.cache_root, 'same recipe/source переиспользует только AST cache');
  assert.equal(cold.graph_sha256, warm.graph_sha256, 'warm не должен менять graph');
  assert.deepEqual(await identity(), coldIdentity);
  assert.match(warmLog, /AST cache: (?!0\/)\d+\/\d+/);
  await fs.appendFile(path.join(f.dir, 'unit0.py'), '\ndef added():\n    return 42\n');
  const changed = await refresh();
  assert.notEqual(changed.build_root, warm.build_root);
  assert.notEqual(changed.cache_root, warm.cache_root);
  assert.notEqual(changed.graph_sha256, warm.graph_sha256);
  assert.equal(changed.recipe_sha256, warm.recipe_sha256);
  assert.deepEqual(await identity(), coldIdentity);
  await fs.appendFile(path.join(f.dir, 'scripts/graphify_inputs.py'), '\n# Изолированный контроль recipe invalidation\n');
  const recipe = await refresh();
  assert.notEqual(recipe.recipe_sha256, changed.recipe_sha256);
  assert.notEqual(recipe.build_root, changed.build_root);
  assert.notEqual(recipe.cache_root, changed.cache_root);
  assert.deepEqual(await identity(), coldIdentity);
  const health = JSON.parse(await fs.readFile(recipe.health_file, 'utf8'));
  assert.equal(health.input_accounting.total, health.input_accounting.files.length);
  assert.ok(health.input_accounting.counts.supported_with_nodes >= 24);
  await fs.writeFile(path.join(root, '.reports/graphify-parity/cache-identity-after.json'), JSON.stringify({ cold, warm, changed, recipe, coldHealth, recipeHealth: health, coldLog, warmLog, coldIdentity }, null, 2));
});

for (const pipeline of ['FAILED', 'SUCCESS']) {
  test(`fatal integrity receipt ${pipeline}/PARTIAL не публикуется`, { skip: process.platform === 'win32' ? 'POSIX fixture; Windows qualification NOT_RUN' : false }, async t => {
    const f = await fixture(t, 'partial');
    const fake = path.join(f.dir, 'fake-extractor');
    const text = await fs.readFile(fake, 'utf8');
    await fs.writeFile(fake, text.replace("if os.environ.get('GRAPHIFY_EXTRACTION_HEALTH')", `health.update(pipeline_status='${pipeline}',integrity_failures=['AMBIGUOUS_IDENTITY_ENDPOINT'])\nif os.environ.get('GRAPHIFY_EXTRACTION_HEALTH')`));
    await assert.rejects(run(process.execPath, ['scripts/graphify-workspace.mjs', '--refresh', 'slider-charts-control-plane'], { cwd: f.dir, env: f.env }));
    assert.equal(await fs.readFile(f.graph, 'utf8'), f.prior);
  });
}

for (const fault of ['missing', 'exit', 'resolver', 'extractor', 'invalid', 'no-health', 'invalid-health']) {
  test(`publication отказ ${fault} сохраняет предыдущий graph и не выдаёт READY`, { skip: process.platform === 'win32' ? 'POSIX executable fixture; Windows qualification NOT_RUN' : false }, async t => {
    const f = await fixture(t, fault);
    let result;
    try { result = await run(process.execPath, ['scripts/graphify-workspace.mjs', '--refresh', 'slider-charts-control-plane'], { cwd: f.dir, env: f.env }); }
    catch (error) { result = error; }
    await fs.writeFile(path.join(root, '.reports/graphify-parity', `publication-${fault}-last.json`), JSON.stringify({ code: result.code ?? 0, stdout: result.stdout, stderr: result.stderr }, null, 2));
    const log = await fs.readFile(path.join(f.project, 'build.log'), 'utf8');
    assert.doesNotMatch(log, /SyntaxError|Traceback/, 'fixture сам не должен падать');
    assert.notEqual(result.code ?? 0, 0, `fault ${fault} не должен публиковаться: ${result.stdout}`);
    assert.equal(await fs.readFile(f.graph, 'utf8'), f.prior, 'предыдущий valid snapshot потерян');
    assert.doesNotMatch(result.stdout ?? '', /READY/);
  });
}
