// D1 profiles: аннотация context_profile — только классификация по пути,
// не меняет identity/extraction; ошибка классификации громкая, не дефолт.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { classifyContextProfile } from '../../graphify-workspace.mjs';

const run = promisify(execFile);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

test('classify: детерминированные правила пути и canonical_id', () => {
  const cases = [
    [{ id: 'a', source_file: 'src/packages/foo.ts' }, 'bundled'],
    [{ id: 'b', source_file: 'vendor/x.py' }, 'bundled'],
    [{ id: 'c', source_file: 'dist/a.js' }, 'bundled'],
    [{ id: 'd', source_file: 'build/b.cs' }, 'bundled'],
    [{ id: 'e', source_file: 'node_modules/pkg/index.js' }, 'bundled'],
    [{ id: 'f', source_file: 'src\\packages\\win.ts' }, 'bundled'],
    [{ id: 'g', source_file: 'tests/foo.ts' }, 'test'],
    [{ id: 'h', source_file: 'test/foo.ts' }, 'test'],
    [{ id: 'i', source_file: '__tests__/x.ts' }, 'test'],
    [{ id: 'j', source_file: 'src/foo.test.ts' }, 'test'],
    [{ id: 'k', source_file: 'foo.spec.py' }, 'test'],
    [{ id: 'l', source_file: 'foo_test.ts' }, 'test'],
    [{ id: 'm', source_file: 'scripts/graphify-workspace.mjs' }, 'authored'],
    [{ id: 'n' }, 'authored'],
    [{ id: 'doc:README.md', source_file: 'README.md' }, 'authored'],
    [{ id: 'generated:bundle', file_type: 'generated', source_file: 'ChartEditorWeb/static/js/321.js' }, 'bundled'],
    [{ id: 'generated-entry:html', file_type: 'generated_entry', source_file: 'ChartEditorWeb/editor.html' }, 'bundled'],
    [{ id: 'o', canonical_id: 'canonical-node', source_file: 'src/packages/mirror.ts' }, 'mirror'],
  ];
  for (const [node, expected] of cases) assert.equal(classifyContextProfile(node), expected, JSON.stringify(node));
});

test('classify: повреждённый узел — громкая ошибка, не молчаливый дефолт', () => {
  for (const corrupt of [null, { label: 'no-id' }, { id: 7 }, { id: 'ok', source_file: 9 }]) {
    assert.throws(() => classifyContextProfile(corrupt), /GRAPHIFY_PROFILE_ERROR/, JSON.stringify(corrupt));
  }
});

async function fixture(t, fault) {
  await fs.mkdir(path.join(root, '.reports/graphify-parity'), { recursive: true });
  const dir = await fs.mkdtemp(path.join(root, '.reports/graphify-parity/profiles-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  for (const relative of ['scripts/graphify-workspace.mjs', 'scripts/graphify/paths.mjs', 'scripts/graphify/owned-process.mjs', 'configs/mcp/graphify.json']) {
    await fs.mkdir(path.dirname(path.join(dir, relative)), { recursive: true });
    await fs.copyFile(path.join(root, relative), path.join(dir, relative));
  }
  for (const name of await fs.readdir(path.join(root, 'scripts'))) {
    if (/^graphify_.*\.py$/.test(name)) await fs.copyFile(path.join(root, 'scripts', name), path.join(dir, 'scripts', name));
  }
  const config = JSON.parse(await fs.readFile(path.join(dir, 'configs/mcp/graphify.json')));
  const python = path.join(root, '.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
  const fake = path.join(dir, 'fake-extractor');
  await fs.writeFile(fake, `#!${python}\nimport sys,json,os,pathlib\nif '--version' in sys.argv:\n print('graphify ${config.version}');sys.exit(0)\nargs=sys.argv\nout=pathlib.Path(args[args.index('--out')+1]);d=out/'graphify-out';d.mkdir(parents=True,exist_ok=True)\nfault=${JSON.stringify(fault)}\nif fault=='exit':sys.exit(7)\nif fault!='missing':\n nodes=[{'id':'new','label':'new','file_type':'code','source_file':'a.ts'},{'id':'vendored','label':'vendored','file_type':'code','source_file':'src/packages/v.ts'},{'id':'spec','label':'spec','file_type':'code','source_file':'tests/s.ts'}]\n if fault=='corrupt':nodes.append({'label':'no-id'})\n (d/'graph.json').write_text(json.dumps({'nodes':nodes,'links':[]}))\nhealth={'schema_version':1,'extraction_status':'COMPLETE','resolver_failures':[],'parser_errors':[],'pipeline_status':'SUCCESS'}\nif os.environ.get('GRAPHIFY_EXTRACTION_HEALTH'):pathlib.Path(os.environ['GRAPHIFY_EXTRACTION_HEALTH']).write_text(json.dumps(health))\n`, { mode: 0o700 });
  await fs.writeFile(path.join(dir, 'README.md'), '# Fixture\n');
  await fs.writeFile(path.join(dir, '.gitignore'), '.reports/\n__pycache__/\n');
  await fs.writeFile(path.join(dir, 'a.ts'), 'export function local() {}\n');
  const env = { ...process.env, GRAPHIFY_EXECUTABLE: fake, GRAPHIFY_PYTHON: python };
  await run('git', ['init', '-q'], { cwd: dir });
  await run('git', ['add', '.'], { cwd: dir });
  await run('git', ['-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', 'fixture'], { cwd: dir });
  const project = path.join(dir, config.workspace_directory, 'slider-charts-control-plane');
  const graph = path.join(project, config.project_graph_directory, 'graph.json');
  await fs.mkdir(path.dirname(graph), { recursive: true });
  const prior = JSON.stringify({ nodes: [{ id: 'prior' }], links: [] });
  await fs.writeFile(graph, prior);
  return { dir, project, graph, prior, env };
}

test('profiles: refresh аннотирует все узлы и ведёт accounting без изменения identity', { skip: process.platform === 'win32' ? 'POSIX executable fixture; Windows qualification NOT_RUN' : false }, async t => {
  const f = await fixture(t, 'complete');
  const result = await run(process.execPath, ['scripts/graphify-workspace.mjs', '--refresh', 'slider-charts-control-plane'], { cwd: f.dir, env: f.env });
  assert.match(result.stdout, /READY/);
  const graph = JSON.parse(await fs.readFile(f.graph, 'utf8'));
  const ids = graph.nodes.map(node => node.id).sort();
  assert.deepEqual(ids, ['doc:README.md', 'doc:README.md#L1', 'new', 'spec', 'vendored']);
  for (const node of graph.nodes) assert.ok(['authored', 'test', 'bundled', 'mirror'].includes(node.context_profile), node.id);
  assert.equal(graph.nodes.find(node => node.id === 'vendored').context_profile, 'bundled');
  assert.equal(graph.nodes.find(node => node.id === 'spec').context_profile, 'test');
  assert.equal(graph.nodes.find(node => node.id === 'new').context_profile, 'authored');
  const accounting = graph.graph.context_profiles;
  assert.equal(accounting.counts.authored, 3);
  assert.equal(accounting.counts.test, 1);
  assert.equal(accounting.counts.bundled, 1);
  assert.equal(accounting.counts.mirror, 0);
  assert.equal(accounting.mirror_criterion, 'canonical_id:absent');
});

test('profiles: повреждённый узел не публикуется молча', { skip: process.platform === 'win32' ? 'POSIX executable fixture; Windows qualification NOT_RUN' : false }, async t => {
  const f = await fixture(t, 'corrupt');
  await assert.rejects(
    run(process.execPath, ['scripts/graphify-workspace.mjs', '--refresh', 'slider-charts-control-plane'], { cwd: f.dir, env: f.env }),
  );
  assert.equal(await fs.readFile(f.graph, 'utf8'), f.prior);
});
