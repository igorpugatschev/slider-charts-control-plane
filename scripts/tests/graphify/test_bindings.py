"""Независимые literal contracts: настоящий production CLI, не сохранённый graph."""
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[3] / 'scripts'))
import graphify_bindings

ROOT = Path(__file__).resolve().parents[3]
FIXTURES = {
    'review_alias.ts': '''import { Worker as Alias } from './worker';
Alias = unknown;
function bad() { new Alias().work(); }
''',
    'review_factory.ts': '''const execute = () => {};
function factory() { return { execute }; }
function good() { const { execute } = factory(); execute(); }
function bad() {
  function factory() { return {}; }
  const { execute } = factory();
  execute();
}
function parameter(factory: unknown) { const { execute } = factory(); execute(); }
function block() { { function factory() { return {}; } const { execute } = factory(); execute(); } }
function outside() { { function factory() { return {}; } } const { execute } = factory(); execute(); }
''',
    'localimports.svelte': '''<script lang="ts">
import { Worker as First } from './worker';
import { Worker as Second } from './worker';
</script>
''',
    'return_scope.ts': '''const execute = () => {};
function factory() { return { execute }; }
function known() { const { execute } = factory(); execute(); }
function shadowed() { const { execute } = factory(); { const execute = unknown; execute(); } }
function escaped() { { const { execute } = factory(); } execute(); }
''',
    'overloads.cs': '''namespace Demo {
class Overloaded {
  public void Work(int x) {}
  public void Work(string x) {}
}
class Caller { public void Unknown() { new Overloaded().Work(value); } }
}
''',
    'broken.svelte': '<script lang="ts">function broken( {</script>\n',
    'blocks.svelte': '''<script context="module">
function moduleHelper() {}
</script>
<script>
function outer() {
  function local() {}
  local();
  { const local = 7;
    local();
  }
}
</script>
<button on:click={moduleHelper}>x</button>
''',
    'lexical.ts': '''class Worker { work() {} }
function good() { const Alias = Worker; new Alias().work(); }
function leaked() { { const Alias = Worker; } new Alias().work(); }
function scoped() { { const Worker = unknown; } new Worker().work(); }
function modified() { const item = new Worker(); item.work = unknown; item.work(); }
''',
    'safety.ts': '''const execute = () => {};
function factory() { return { execute }; }
function replacedFactory() { factory = unknown; const { execute } = factory(); execute(); }
function hiddenValue() { const execute = unknown; return { execute }; }
function consumeHidden() { const { execute } = hiddenValue(); execute(); }
function replacedProperty() { const handlers = { run: () => {} }; handlers.run = unknown; handlers.run(); }
function shadowedProperty() { const handlers = { run: () => {} }; unknown(handlers); handlers.run(); }
function positive() { const handlers = { run: () => {} }; handlers.run(); }
function localFactory() { const factory = unknown; const { execute } = factory(); execute(); }
''',
    'safety_patterns.ts': '''class Worker { work() {} }
function positive() { const item = new Worker(); item.work(); }
function objectPattern() { let Alias = Worker; ({ Alias } = unknown); new Alias().work(); }
function nestedPattern() { let Alias = Worker; ({ nested: { Alias } } = unknown); new Alias().work(); }
function arrayPattern() { let Alias = Worker; [Alias] = unknown; new Alias().work(); }
function objectEscape() { const item = new Worker(); unknown({ nested: { item } }); item.work(); }
function arrayEscape() { const item = new Worker(); unknown([item]); item.work(); }
function spreadEscape() { const item = new Worker(); unknown({ ...item }); item.work(); }
function computedEscape(key) { const item = new Worker(); unknown({ [key]: item }); item.work(); }
function propertyMutation() { const item = new Worker(); item['work'] = unknown; item.work(); }
function directRebind() { let Alias = Worker; Alias = unknown; new Alias().work(); }
''',
    'scope.py': '''class Parent:
    def work(self): pass
class Child(Parent):
    def work(self): pass
def direct(): Child().work()
def outer():
    def local(): pass
    local()
def shadow(local): local()
def rebound():
    Alias = Child
    Alias = unknown
    Alias().work()
''',
    'scope.ts': '''class Base { work() {} }
class Child extends Base { work() {} }
function direct() { new Child().work(); }
function inherited() { new Base().work(); }
function outer() { function local() {} local(); }
function shadow(local: unknown) { local(); }
function rebound() { let Alias = Child; Alias = unknown; new Alias().work(); }
function objects() { const handlers = { run: () => {} }; handlers.run(); }
function dispatch(key: string) { const handlers = { run: () => {} }; handlers[key](); }
const execute = () => {};
function factory() { return { execute }; }
function consume() { const { execute } = factory(); execute(); }
function unknownFactory(x: unknown) { const { execute } = factory(x); execute(); }
function aliased() { const Alias = Child; new Alias().work(); }
''',
    'worker.ts': 'export class Worker { work() {} }\n',
    'imports.ts': '''import { Worker as Alias } from './worker';
function known() { new Alias().work(); }
function shadow(Alias: unknown) { new Alias().work(); }
function changed() { let Local = Alias; Local = unknown; new Local().work(); }
''',
    'worker_py.py': 'class Worker:\n    def work(self): pass\n',
    'imports_py.py': '''from worker_py import Worker as Alias
def known(): Alias().work()
def shadow(Alias): Alias().work()
def changed():
    Local = Alias
    Local = unknown
    Local().work()
''',
    'alias.cs': '''using Alias = Demo.Worker;
namespace Demo {
  class Worker { public void Work() {} }
  class Caller {
    public void Known() { var item = new Alias(); item.Work(); }
    public void Unknown(dynamic item) { item.Work(); }
  }
}
''',
    'inheritance.cs': '''namespace Demo {
  class Base { public virtual void Work() {} }
  class Child : Base { public override void Work() {} }
  class Caller {
    public void Known() { new Child().Work(); }
    public void Unknown(Base value) { value.Work(); }
  }
}
''',
    'names.cs': '''namespace One {
  class Same { public void Run() { Work(); } private void Work() {} }
}
namespace Two {
  class Same { public void Run() { Work(); } private void Work() {} }
}
''',
    'alias.svelte': '''<script context="module" lang="ts">
  function moduleOnly() {}
</script>
<script lang="ts">
  class Worker { work() {} }
  function known() { const Alias = Worker; new Alias().work(); }
  function changed() { let Alias = Worker; Alias = unknown; new Alias().work(); }
  function handler() {}
  function invoke() { handler(); }
  function outer() { function local() {} local(); { const local = 7; local(); } }
</script>
<button on:click={handler}>Пример</button>
''',
    'imports.svelte': '''<script context="module" lang="ts">
import { onMount } from 'svelte';
</script>
<script lang="ts">
import { onDestroy } from 'svelte';
import { tick } from 'svelte';
</script>
''',
}


class CountingList(list):
    def __init__(self, values=()):
        super().__init__(values)
        self.yields = 0

    def __iter__(self):
        for value in super().__iter__():
            self.yields += 1
            yield value


class ConstructorComplexity(unittest.TestCase):
    def test_canonical_path_resolution_scales_with_unique_paths_not_graph_records(self):
        with tempfile.TemporaryDirectory(dir=ROOT / '.reports/graphify-parity') as temp:
            path = Path(temp) / 'canonical-cache.ts'
            path.write_text(
                'class Worker { work() {} }\n'
                'function use() { new Worker().work(); }\n',
                encoding='utf-8',
            )
            source_file = str(path.resolve())
            nodes = [
                {'id': 'work_id', 'label': 'work()', 'source_file': source_file, 'source_location': 'L1'},
                {'id': 'use_id', 'label': 'use()', 'source_file': source_file, 'source_location': 'L2'},
            ] + [
                {'id': f'filler_{index}', 'label': f'filler{index}()',
                 'source_file': source_file, 'source_location': f'L{index + 3}'}
                for index in range(200)
            ]
            edges = [
                {'source': 'use_id', 'target': 'work_id', 'relation': 'calls',
                 'confidence': 'INFERRED', 'source_file': source_file,
                 'source_location': 'L2', 'source_byte': 1000 + index}
                for index in range(200)
            ]
            original = Path.resolve
            resolutions = 0

            def counted(candidate, *args, **kwargs):
                nonlocal resolutions
                resolutions += 1
                return original(candidate, *args, **kwargs)

            with patch.object(Path, 'resolve', counted):
                graphify_bindings.constructor_calls([path], nodes, edges)

            self.assertEqual(
                [edge for edge in edges if edge.get('confidence') == 'EXTRACTED'],
                [{'source': 'use_id', 'target': 'work_id', 'relation': 'calls',
                  'context': 'call', 'confidence': 'EXTRACTED',
                  'source_file': source_file, 'source_location': 'L2',
                  'source_byte': path.read_bytes().index(b'new Worker'),
                  'adapter': 'constructor-binding-v1'}],
            )
            self.assertLessEqual(resolutions, 30, resolutions)

    def test_constructor_parser_uses_input_suffix_before_canonical_identity(self):
        # Resolver-double, не настоящий symlink: parser и constructor реальные.
        with tempfile.TemporaryDirectory(dir=ROOT / '.reports/graphify-parity') as temp:
            root = Path(temp)
            source = (b'class Worker { work() {} }\n'
                      b'function use() { new Worker().work(); new Worker().work(); }\n')
            first = source.index(b'new Worker')
            second = source.index(b'new Worker', first + 1)
            for input_suffix, target_suffix, expected_bytes in [
                    ('.ts', '.txt', [first, second]),
                    ('.txt', '.ts', [])]:
                with self.subTest(input_suffix=input_suffix, target_suffix=target_suffix):
                    alias = root / ('alias' + input_suffix)
                    target = root / ('payload' + target_suffix)
                    alias.write_bytes(source)
                    target.write_bytes(source)
                    source_file = str(target.resolve())
                    nodes = [
                        {'id': 'work_id', 'label': 'work()', 'source_file': source_file,
                         'source_location': 'L1'},
                        {'id': 'use_id', 'label': 'use()', 'source_file': source_file,
                         'source_location': 'L2'},
                    ]
                    original = Path.resolve

                    def canonical(candidate, *args, **kwargs):
                        return original(target if candidate == alias else candidate, *args, **kwargs)

                    edges = []
                    with patch.object(Path, 'resolve', canonical):
                        graphify_bindings.constructor_calls([alias], nodes, edges)

                    self.assertEqual(edges, [
                        {'source': 'use_id', 'target': 'work_id', 'relation': 'calls',
                         'context': 'call', 'confidence': 'EXTRACTED',
                         'source_file': source_file, 'source_location': 'L2',
                         'source_byte': byte, 'adapter': 'constructor-binding-v1'}
                        for byte in expected_bytes
                    ])

    def test_imported_constructor_resolution_is_linear_in_models_and_edges(self):
        with tempfile.TemporaryDirectory(dir=ROOT / '.reports/graphify-parity') as temp:
            source = Path(temp)
            worker = source / 'worker.ts'
            worker.write_text('export class Worker { work() {} }\n', encoding='utf-8')
            paths = [worker]
            nodes = [{
                'id': 'worker_work', 'label': 'work()',
                'source_file': str(worker.resolve()), 'source_location': 'L1',
            }]
            expected = set()
            for index in range(24):
                caller = source / f'caller-{index}.ts'
                caller.write_text(
                    "import { Worker } from './worker';\n"
                    f'function first{index}() {{ new Worker().work(); }}\n'
                    f'function second{index}() {{ new Worker().work(); }}\n',
                    encoding='utf-8',
                )
                paths.append(caller)
                for line, name in ((2, f'first{index}'), (3, f'second{index}')):
                    node_id = f'{name}_id'
                    nodes.append({
                        'id': node_id, 'label': name + '()',
                        'source_file': str(caller.resolve()), 'source_location': f'L{line}',
                    })
                    expected.add((node_id, 'worker_work', f'L{line}'))

            models = CountingList(graphify_bindings.binding_models(paths, nodes))
            edges = CountingList()
            with patch.object(graphify_bindings, 'binding_models', return_value=models):
                graphify_bindings.constructor_calls(paths, nodes, edges)

            actual = {(edge['source'], edge['target'], edge['source_location']) for edge in edges}
            self.assertEqual(actual, expected)
            self.assertLessEqual(models.yields, len(models) * 2)
            self.assertLessEqual(edges.yields, len(edges) * 2)

    def test_repeated_member_calls_analyze_lexical_scope_once(self):
        with tempfile.TemporaryDirectory(dir=ROOT / '.reports/graphify-parity') as temp:
            source = Path(temp)
            path = source / 'local.ts'
            calls = '\n'.join('  item.work();' for _ in range(30))
            path.write_text(
                'class Worker { work() {} }\n'
                'function use() { const item = new Worker();\n'
                f'{calls}\n}}\n',
                encoding='utf-8',
            )
            nodes = [
                {'id': 'work_id', 'label': 'work()', 'source_file': str(path.resolve()), 'source_location': 'L1'},
                {'id': 'use_id', 'label': 'use()', 'source_file': str(path.resolve()), 'source_location': 'L2'},
            ]
            models = graphify_bindings.binding_models([path], nodes)
            ast_size = len(models[0].ast)
            original = graphify_bindings.local_walk
            yielded = 0

            def counted(node):
                nonlocal yielded
                for item in original(node):
                    yielded += 1
                    yield item

            edges = []
            with patch.object(graphify_bindings, 'binding_models', return_value=models), \
                    patch.object(graphify_bindings, 'local_walk', counted):
                graphify_bindings.constructor_calls([path], nodes, edges)

            self.assertEqual(len(edges), 30)
            self.assertTrue(all(edge['source'] == 'use_id' and edge['target'] == 'work_id' for edge in edges))
            # Function body, function и program анализируются отдельно; каждый
            # scope допустимо пройти ограниченное число раз, но не на callsite.
            self.assertLessEqual(yielded, ast_size * 10)

    def test_same_line_occurrences_preserve_exact_and_legacy_siblings(self):
        with tempfile.TemporaryDirectory(dir=ROOT / '.reports/graphify-parity') as temp:
            path = Path(temp) / 'same-line.ts'
            source = ('class Worker { work() {} }\n'
                      'function use() { new Worker().work(); new Worker().work(); }\n')
            path.write_text(source, encoding='utf-8')
            nodes = [
                {'id': 'work_id', 'label': 'work()', 'source_file': str(path.resolve()), 'source_location': 'L1'},
                {'id': 'use_id', 'label': 'use()', 'source_file': str(path.resolve()), 'source_location': 'L2'},
            ]
            source_bytes = path.read_bytes()
            first = source_bytes.index(b'new Worker')
            second = source_bytes.index(b'new Worker', first + 1)
            edges = [
                {'source': 'use_id', 'target': 'work_id', 'relation': 'calls',
                 'confidence': 'EXTRACTED', 'source_file': str(path.resolve()),
                 'source_location': 'L2', 'adapter': 'legacy-without-byte'},
                {'source': 'use_id', 'target': 'work_id', 'relation': 'calls',
                 'confidence': 'INFERRED', 'source_file': str(path.resolve()),
                 'source_location': 'L2', 'source_byte': first, 'adapter': 'prior-inferred'},
                {'source': 'use_id', 'target': 'work_id', 'relation': 'calls',
                 'confidence': 'EXTRACTED', 'source_file': str(path.resolve()),
                 'source_location': 'L2', 'source_byte': second, 'adapter': 'prior-extracted'},
                {'source': 'use_id', 'target': 'work_id', 'relation': 'calls',
                 'confidence': 'INFERRED', 'source_file': str(path.resolve()),
                 'source_location': 'L2', 'source_byte': second, 'adapter': 'same-site-weaker'},
                {'source': 'use_id', 'target': 'work_id', 'relation': 'calls',
                 'confidence': 'INFERRED', 'source_file': str(path.resolve()),
                 'source_location': 'L2', 'source_byte': second + 1, 'adapter': 'other-occurrence'},
            ]

            graphify_bindings.constructor_calls([path], nodes, edges)

            exact = [edge for edge in edges if edge.get('source_byte') in {first, second}
                     and edge.get('confidence') == 'EXTRACTED']
            self.assertEqual({edge['source_byte'] for edge in exact}, {first, second})
            self.assertEqual(len(exact), 2)
            self.assertFalse([edge for edge in edges if edge.get('source_byte') == first
                              and edge.get('confidence') == 'INFERRED'])
            self.assertFalse([edge for edge in edges if edge.get('adapter') == 'same-site-weaker'])
            self.assertTrue([edge for edge in edges if edge.get('adapter') == 'legacy-without-byte'])
            self.assertTrue([edge for edge in edges if edge.get('adapter') == 'other-occurrence'])


class ProductionBindings(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        parent = ROOT / '.reports/graphify-parity'
        parent.mkdir(parents=True, exist_ok=True)
        cls.temp = tempfile.TemporaryDirectory(dir=parent)
        cls.addClassCleanup(cls.temp.cleanup)
        root = Path(cls.temp.name)
        source, out = root/'source', root/'out'
        source.mkdir()
        for name, text in FIXTURES.items():
            (source/name).write_text(text, encoding='utf-8')
        manifest = root/'manifest.json'
        manifest.write_text(json.dumps({'source_root': str(source), 'files': list(FIXTURES),
            'git_visible': list(FIXTURES), 'symlinks': [], 'excludes': []}))
        health = root/'health.json'
        result = subprocess.run([sys.executable, str(ROOT/'scripts/graphify_extract.py'),
            '--manifest', str(manifest), '--out', str(out), '--workers', '2'],
            env={**os.environ, 'GRAPHIFY_EXTRACTION_HEALTH': str(health), 'GRAPHIFY_OUT': 'graphify-out'},
            capture_output=True, text=True, timeout=90)
        if result.returncode:
            raise AssertionError(f'production extraction failed: {result.stdout}\n{result.stderr}')
        cls.graph = json.loads((out/'graphify-out/graph.json').read_text(encoding='utf-8'))
        cls.health = json.loads(health.read_text(encoding='utf-8'))

    def node(self, file, symbol, line):
        found = [n for n in self.graph['nodes'] if n.get('source_file') == file
                 and n.get('label', '').removesuffix('()').lstrip('.') == symbol
                 and n.get('source_location') == f'L{line}']
        self.assertEqual(len(found), 1, (file, symbol, line, found))
        return found[0]['id']

    def call(self, file, caller, owner_line, target_file, target, target_line, site, expected=True):
        owner = self.node(file, caller, owner_line)
        destination = self.node(target_file, target, target_line)
        matches = [e for e in self.graph['links'] if e['source'] == owner and e['target'] == destination
                   and e.get('relation') == 'calls' and e.get('confidence') == 'EXTRACTED'
                   and e.get('source_file') == file and e.get('source_location') == f'L{site}']
        self.assertEqual(bool(matches), expected, (file, caller, target, site, matches))
        if expected:
            # Один callsite не должен дублироваться у file/ancestor owner.
            wrong = [e for e in self.graph['links'] if e.get('relation') == 'calls'
                     and e['target'] == destination and e.get('source_file') == file
                     and e.get('source_location') == f'L{site}' and e['source'] != owner]
            self.assertFalse(wrong, wrong)

    def test_python_shadow_does_not_bind_outer_local_and_positive_survives(self):
        self.call('scope.py', 'outer', 6, 'scope.py', 'local', 7, 8)
        self.call('scope.py', 'shadow', 9, 'scope.py', 'local', 7, 9, False)

    def test_review_import_mutation_invalidates_constructor_proof(self):
        self.call('imports.ts', 'known', 2, 'worker.ts', 'work', 1, 2)
        self.call('review_alias.ts', 'bad', 3, 'worker.ts', 'work', 1, 3, False)

    def test_review_function_parameter_and_block_shadow_factory(self):
        self.call('review_factory.ts', 'good', 3, 'review_factory.ts', 'execute', 1, 3)
        for name, owner_line, site in [('bad', 4, 7), ('parameter', 9, 9), ('block', 10, 10)]:
            with self.subTest(name=name):
                self.call('review_factory.ts', name, owner_line, 'review_factory.ts', 'execute', 1, site, False)
        # Сам вызов затеняющей фабрики законен; не удалять его вместе с ложным execute.
        self.call('review_factory.ts', 'bad', 4, 'review_factory.ts', 'factory', 5, 6)
        self.call('review_factory.ts', 'block', 10, 'review_factory.ts', 'factory', 10, 10)
        self.call('review_factory.ts', 'outside', 11, 'review_factory.ts', 'execute', 1, 11)

    def test_constructor_override_alias_and_rebind(self):
        for file, caller, line, target, target_line, expected in [
                ('scope.ts', 'direct', 3, 'work', 2, True),
                ('scope.ts', 'inherited', 4, 'work', 1, True),
                ('scope.ts', 'aliased', 14, 'work', 2, True),
                ('scope.ts', 'rebound', 7, 'work', 2, False),
                ('scope.py', 'direct', 5, 'work', 4, True),
                ('scope.py', 'rebound', 10, 'work', 4, False)]:
            with self.subTest(file=file, caller=caller):
                self.call(file, caller, line, file, target, target_line, line if file != 'scope.py' or caller != 'rebound' else 13, expected)

    def test_import_alias_shadow_and_rebind(self):
        for file, target_file, target_line in [('imports.ts', 'worker.ts', 1), ('imports_py.py', 'worker_py.py', 2)]:
            for name, line, site, expected in [('known', 2, 2, True), ('shadow', 3, 3, False),
                                                ('changed', 4, 4 if file.endswith('.ts') else 7, False)]:
                with self.subTest(file=file, name=name):
                    self.call(file, name, line, target_file, 'work', target_line, site, expected)

    def test_csharp_namespace_constructor_and_dynamic_subtype(self):
        self.call('names.cs', 'Run', 2, 'names.cs', 'Work', 2, 2)
        self.call('names.cs', 'Run', 2, 'names.cs', 'Work', 5, 2, False)
        self.call('alias.cs', 'Known', 5, 'alias.cs', 'Work', 3, 5)
        self.call('alias.cs', 'Unknown', 6, 'alias.cs', 'Work', 3, 6, False)
        self.call('inheritance.cs', 'Known', 5, 'inheritance.cs', 'Work', 3, 5)
        self.call('inheritance.cs', 'Unknown', 6, 'inheritance.cs', 'Work', 3, 6, False)
        self.call('overloads.cs', 'Unknown', 6, 'overloads.cs', 'Work', 3, 6, False)
        self.call('overloads.cs', 'Unknown', 6, 'overloads.cs', 'Work', 4, 6, False)

    def test_svelte_script_coordinates_and_markup_is_not_execution(self):
        self.call('alias.svelte', 'known', 6, 'alias.svelte', 'work', 5, 6)
        self.call('alias.svelte', 'changed', 7, 'alias.svelte', 'work', 5, 7, False)
        self.call('alias.svelte', 'invoke', 9, 'alias.svelte', 'handler', 8, 9)
        handler = self.node('alias.svelte', 'handler', 8)
        self.assertFalse([e for e in self.graph['links'] if e.get('relation') == 'calls'
                           and e['target'] == handler and e.get('source_location') == 'L12'])
        self.call('blocks.svelte', 'outer', 5, 'blocks.svelte', 'local', 6, 7)
        self.call('blocks.svelte', 'outer', 5, 'blocks.svelte', 'local', 6, 9, False)

    def test_object_and_bounded_returned_callable(self):
        self.call('scope.ts', 'objects', 8, 'scope.ts', 'run', 8, 8)
        self.call('scope.ts', 'dispatch', 9, 'scope.ts', 'run', 9, 9, False)
        dispatch, target = self.node('scope.ts', 'dispatch', 9), self.node('scope.ts', 'run', 9)
        self.assertTrue([e for e in self.graph['links'] if e['source'] == dispatch and e['target'] == target
                         and e.get('relation') == 'possible_calls' and e.get('confidence') == 'INFERRED'])
        self.call('scope.ts', 'consume', 12, 'scope.ts', 'execute', 10, 12)
        self.call('scope.ts', 'unknownFactory', 13, 'scope.ts', 'execute', 10, 13, False)

    def test_mutated_or_escaped_object_and_factory_do_not_claim_extracted(self):
        for name, line in [('replacedFactory', 3), ('consumeHidden', 5), ('localFactory', 9)]:
            with self.subTest(name=name):
                self.call('safety.ts', name, line, 'safety.ts', 'execute', 1, line, False)
        self.call('safety.ts', 'positive', 8, 'safety.ts', 'run', 8, 8)
        for name, line in [('replacedProperty', 6), ('shadowedProperty', 7)]:
            owner = self.node('safety.ts', name, line)
            self.assertFalse([e for e in self.graph['links'] if e['source'] == owner
                and e.get('relation') == 'calls' and e.get('confidence') == 'EXTRACTED'
                and e.get('source_location') == f'L{line}'], name)

    def test_nested_patterns_and_escapes_fail_closed_without_hiding_positive(self):
        self.call('safety_patterns.ts', 'positive', 2, 'safety_patterns.ts', 'work', 1, 2)
        for name, line in [
                ('objectPattern', 3), ('nestedPattern', 4), ('arrayPattern', 5),
                ('objectEscape', 6), ('arrayEscape', 7), ('spreadEscape', 8),
                ('computedEscape', 9), ('propertyMutation', 10), ('directRebind', 11)]:
            with self.subTest(name=name):
                self.call('safety_patterns.ts', name, line,
                          'safety_patterns.ts', 'work', 1, line, False)

    def test_block_bindings_do_not_escape_and_instance_mutation_is_unknown(self):
        self.call('lexical.ts', 'good', 2, 'lexical.ts', 'work', 1, 2)
        self.call('lexical.ts', 'leaked', 3, 'lexical.ts', 'work', 1, 3, False)
        self.call('lexical.ts', 'scoped', 4, 'lexical.ts', 'work', 1, 4)
        self.call('lexical.ts', 'modified', 5, 'lexical.ts', 'work', 1, 5, False)

    def test_returned_alias_respects_consumer_block_scope(self):
        self.call('return_scope.ts', 'known', 3, 'return_scope.ts', 'execute', 1, 3)
        self.call('return_scope.ts', 'shadowed', 4, 'return_scope.ts', 'execute', 1, 4, False)
        # Вне блока alias недоступен; доступный module execute остаётся вызываемым.
        self.call('return_scope.ts', 'escaped', 5, 'return_scope.ts', 'execute', 1, 5)

    def test_each_import_occurrence_survives_and_one_site_is_not_doubled(self):
        edges = [e for e in self.graph['links'] if e.get('source_file') == 'imports.svelte'
                 and e.get('relation') == 'imports_from']
        self.assertEqual(len(edges), 3, edges)
        self.assertTrue(all(isinstance(e.get('source_location'), str) for e in edges), edges)
        self.assertEqual(sorted(e['source_location'] for e in edges), ['L2', 'L5', 'L6'])
        for edge in edges:
            self.assertIsInstance(edge.get('source_byte'), int)
            self.assertTrue(edge.get('producers'), edge)

    def test_local_import_ast_and_rescue_merge_only_same_occurrence(self):
        edges = [e for e in self.graph['links'] if e.get('source_file') == 'localimports.svelte'
                 and e.get('relation') == 'imports_from']
        self.assertEqual(len(edges), 2, edges)
        self.assertEqual(sorted(e.get('source_location') for e in edges), ['L2', 'L3'])
        self.assertTrue(all(set(e.get('producers', [])) >= {'svelte-rescue', 'source-ast-coordinate'} for e in edges))

    def test_svelte_parser_gap_is_not_complete_extraction(self):
        errors = [e for e in self.health['parser_errors'] if Path(e['file']).name == 'broken.svelte']
        self.assertTrue(errors, self.health)
        self.assertEqual(self.health['pipeline_status'], 'SUCCESS')
        self.assertEqual(self.health['extraction_status'], 'PARTIAL')


if __name__ == '__main__':
    unittest.main()
