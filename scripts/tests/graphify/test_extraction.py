"""Проверяемые ожидания lexical ownership, независимые от имён production-кода."""
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
(ROOT / '.reports/graphify-parity').mkdir(parents=True, exist_ok=True)
sys.path.insert(0, str(ROOT / "scripts"))
from graphify_extract import install


class LexicalOwnership(unittest.TestCase):
    def test_ms_office_generated_editor_bundles_are_repository_scoped_exclusions(self):
        import json
        from graphify_inputs import excluded
        config = json.loads((ROOT / 'configs/mcp/graphify.json').read_text(encoding='utf-8'))
        repository = config['repository_excludes'].get('slider-charts-ms-office', [])
        bundle = 'PowerPointAddIn4.ChartEditor/ChartEditorWeb/static/js/873.js'
        self.assertIsNotNone(excluded(bundle, repository))
        self.assertIsNone(excluded(bundle, config['exclude_patterns']))
        self.assertIsNone(excluded('PowerPointAddIn4.ChartEditor/MainForm.cs', repository))

    def test_excluded_generated_payload_keeps_hash_inventory_and_html_load_edges(self):
        import hashlib
        import json
        import os
        from unittest.mock import patch
        from graphify_extract import main
        with tempfile.TemporaryDirectory(dir=ROOT / '.reports/graphify-parity') as temp:
            root = Path(temp)
            payload = root / 'ChartEditorWeb/static/js'
            payload.mkdir(parents=True)
            (root / 'host.py').write_text('def host(): pass\n', encoding='utf-8')
            (root / 'ChartEditorWeb/editor.html').write_text(
                '<script src="./static/js/321.js"></script>'
                '<script src="static/js/editor.js"></script>', encoding='utf-8')
            (payload / '321.js').write_text('webpackChunk.push([321]);', encoding='utf-8')
            (payload / 'editor.js').write_text('window.chrome.webview.postMessage("ready");', encoding='utf-8')
            files = ['host.py', 'ChartEditorWeb/editor.html',
                     'ChartEditorWeb/static/js/321.js', 'ChartEditorWeb/static/js/editor.js']
            manifest = root / 'manifest.json'
            manifest.write_text(json.dumps({
                'source_root': str(root), 'files': files, 'git_visible': files,
                'symlinks': [], 'excludes': ['**/ChartEditorWeb/static/js/**'],
                'generated_payload_patterns': ['**/ChartEditorWeb/static/js/**'],
            }), encoding='utf-8')

            def extract(run):
                output = root / f'output-{run}'
                health = root / f'health-{run}.json'
                argv = ['graphify_extract.py', '--manifest', str(manifest),
                        '--out', str(output), '--cache-root', str(root / 'cache'),
                        '--workers', '2']
                with patch('sys.argv', argv), patch.dict(os.environ, {
                    'GRAPHIFY_EXTRACTION_HEALTH': str(health),
                    'GRAPHIFY_OUT': 'graphify-out',
                }):
                    main()
                return (json.loads(health.read_text(encoding='utf-8')),
                        json.loads((output / 'graphify-out/graph.json').read_text(encoding='utf-8')))

            first_health, first_graph = extract('first')
            inventory = first_health['generated_payloads']
            self.assertEqual(inventory['exact_source_linkage'], 'UNKNOWN')
            self.assertEqual(inventory['files_total'], 2)
            self.assertEqual(first_health['input_accounting']['counts']['generated_payload'], 2)
            generated = [node for node in first_graph['nodes'] if node.get('file_type') == 'generated']
            self.assertEqual({node['source_file'] for node in generated}, set(files[2:]))
            self.assertTrue(all(node['attributes']['sha256'] and node['attributes']['bytes'] > 0
                                and node['attributes']['exact_source_linkage'] == 'UNKNOWN'
                                for node in generated))
            loads = [edge for edge in first_graph['links'] if edge.get('relation') == 'loads_generated_payload']
            self.assertEqual(len(loads), 2)
            self.assertTrue(all(edge['confidence'] == 'EXTRACTED' for edge in loads))

            old_hash = next(item['sha256'] for item in inventory['files']
                            if item['path'].endswith('editor.js'))
            (payload / 'editor.js').write_text('window.chrome.webview.postMessage("changed");', encoding='utf-8')
            second_health, _ = extract('second')
            new_hash = next(item['sha256'] for item in second_health['generated_payloads']['files']
                            if item['path'].endswith('editor.js'))
            self.assertNotEqual(old_hash, new_hash)
            self.assertEqual(new_hash, hashlib.sha256((payload / 'editor.js').read_bytes()).hexdigest())

    def test_phase_receipt_covers_ast_resolvers_and_serialization(self):
        import json
        import os
        from unittest.mock import patch
        from graphify_extract import main
        with tempfile.TemporaryDirectory(dir=ROOT / '.reports/graphify-parity') as temp:
            root = Path(temp)
            files = []
            for index in range(24):
                name = f'unit{index}.py'
                (root / name).write_text(f'def value{index}():\n    return {index}\n')
                files.append(name)
            manifest = root / 'manifest.json'
            manifest.write_text(json.dumps({
                'source_root': str(root), 'files': files,
                'git_visible': files, 'symlinks': [], 'excludes': [],
            }))
            output = root / 'output'
            health = root / 'health.json'
            events = root / 'phase-events.jsonl'
            argv = ['graphify_extract.py', '--manifest', str(manifest), '--out', str(output), '--workers', '2']
            with patch('sys.argv', argv), patch.dict(os.environ, {
                'GRAPHIFY_EXTRACTION_HEALTH': str(health),
                'GRAPHIFY_PHASE_EVENTS': str(events),
            }):
                main()
            records = [json.loads(line) for line in events.read_text().splitlines()]
            completed = {record['phase']: record for record in records if record['event'] == 'end'}
            for phase in ('classify', 'ast_parallel', 'resolvers', 'extract_total',
                          'accounting_integrity', 'graph_serialization'):
                self.assertIn(phase, completed, records)
                self.assertGreaterEqual(completed[phase]['duration_ms'], 0)
            self.assertTrue(any(phase.startswith('resolver:') for phase in completed), records)
            self.assertTrue(any(phase.startswith('adapter:') for phase in completed), records)
            receipt = json.loads(health.read_text(encoding='utf-8'))
            self.assertEqual(receipt['phase_measurements']['schema_version'], 1)
            self.assertIn('ast_parallel', receipt['phase_measurements']['durations_ms'])

    def test_sql_dependency_parses_schema_without_extractor_error(self):
        install()
        from graphify.extract import extract
        with tempfile.TemporaryDirectory(dir=ROOT / '.reports/graphify-parity') as temp:
            root = Path(temp)
            schema = root / 'schema.sql'
            schema.write_text('CREATE TABLE events (id INTEGER PRIMARY KEY, payload TEXT);')
            result = extract([schema], root=root, cache_root=root/'cache', parallel=False)
            self.assertFalse(result.get('errors'), result)
            self.assertTrue(result['nodes'], result)

    def test_every_input_has_one_outcome_including_symlink_and_sensitive_path(self):
        from graphify_inputs import classify, finish
        with tempfile.TemporaryDirectory(dir=ROOT / '.reports/graphify-parity') as temp:
            root = Path(temp)
            contents = {'a.py': 'def a(): pass', 'empty.py': '# comment', 'broken.py': '?',
                        'README.md': '# doc', 'data.unknownxyz': 'x', 'vendor/x.py': 'x',
                        '.env': 'not-a-real-secret'}
            for name, content in contents.items():
                (root/name).parent.mkdir(parents=True, exist_ok=True)
                (root/name).write_text(content)
            try:
                (root/'alias.py').symlink_to('a.py')
            except OSError as error:
                if sys.platform == 'win32' and getattr(error, 'winerror', None) == 1314:
                    self.skipTest('Windows symlink privilege недоступен')
                raise
            manifest = {'files': list(contents), 'git_visible': list(contents)+['alias.py', 'gone.py'],
                        'symlinks': ['alias.py'], 'excludes': ['**/vendor/**']}
            records, paths = classify(root, manifest)
            self.assertEqual({p.name for p in paths}, {'a.py', 'empty.py', 'broken.py'})
            result = finish(records, {'nodes': [{'source_file': 'a.py'}]},
                            {'parser_errors': [{'file': str(root/'broken.py')}]}, root)
            self.assertEqual(result['total'], 9)
            self.assertEqual(sum(result['counts'].values()), 9)
            statuses = {r['path']: r['status'] for r in result['files']}
            self.assertEqual(statuses['alias.py'], 'symlink_duplicate')
            self.assertEqual(statuses['a.py'], 'supported_with_nodes')
            self.assertEqual(statuses['empty.py'], 'supported_no_nodes')
            self.assertEqual(statuses['broken.py'], 'parse_error')
            self.assertEqual(statuses['.env'], 'excluded')
            self.assertEqual(statuses['vendor/x.py'], 'excluded')
            self.assertEqual(statuses['gone.py'], 'excluded')
            self.assertEqual(statuses['data.unknownxyz'], 'unsupported')

    def test_only_external_ast_imports_may_lack_targets(self):
        from graphify_extract import partition_edges
        imported = {'source': 'file', 'target': 'external', 'relation': 'imports', '_origin': 'ast'}
        valid, missing = partition_edges({'nodes': [{'id': 'file'}], 'edges': [imported]})
        self.assertEqual(valid, [])
        self.assertEqual(missing, [imported])
        reexport = dict(imported, relation='re_exports', target='unresolved_reexport_fixture_abc')
        self.assertEqual(partition_edges({'nodes': [{'id': 'file'}], 'edges': [reexport]})[1], [reexport])
        for edge in [dict(imported, relation='calls'), dict(imported, source='absent'),
                     dict(imported, _origin='resolver'), dict(imported, relation='re_exports')]:
            with self.assertRaisesRegex(RuntimeError, 'INVALID_EXTRACTED_EDGE'):
                partition_edges({'nodes': [{'id': 'file'}], 'edges': [edge]})

    def test_identical_records_coalesce_but_conflicting_identity_is_fatal(self):
        from graphify_extract import unique_nodes
        node = {'id': 'external', 'source_file': '', 'label': 'External'}
        nodes, duplicates = unique_nodes([node, dict(node)])
        self.assertEqual(nodes, [node])
        self.assertEqual(duplicates, ['external'])
        with self.assertRaisesRegex(RuntimeError, 'CONFLICTING_NODE_ID'):
            unique_nodes([node, dict(node, source_file='other.cs')])

    def test_import_spellings_share_identity_but_different_files_do_not(self):
        from graphify_extract import unique_nodes
        node = {'id': 'src_types', 'source_file': 'src/types', 'label': '../../types', '_origin': 'ast'}
        nodes, _ = unique_nodes([node, dict(node, label='../../../types')])
        self.assertEqual(len(nodes), 1)
        self.assertEqual(nodes[0]['_project_label_aliases'], ['../../../types', '../../types'])
        with self.assertRaisesRegex(RuntimeError, 'CONFLICTING_NODE_ID'):
            unique_nodes([node, dict(node, source_file='src/types.ts')])

    def extract_source(self, source):
        install()
        from graphify.extract import extract
        with tempfile.TemporaryDirectory(dir=ROOT / '.reports/graphify-parity') as temp:
            root = Path(temp)
            (root / 'caller.mjs').write_text(source)
            return extract([root / 'caller.mjs'], root=root, cache_root=root/'cache', parallel=False)

    def test_shadow_and_reassignment_do_not_claim_calls(self):
        result = self.extract_source('''export function run() {
  let helper = value => value;
  helper(1);
  {
    const helper = 42;
    helper(2);
  }
  helper = unknown;
  helper(3);
}
export function parameter(helper) {
  helper(4);
}
''')
        calls = [e for e in result['edges'] if e['relation'] == 'calls']
        self.assertTrue([e for e in calls if e['source_location'] == 'L3'])
        self.assertFalse([e for e in calls if e['source_location'] in {'L6', 'L9', 'L12'}])

    def test_module_and_nested_functions_remain_distinct(self):
        result = self.extract_source('''function helper() {}
helper();
export function run() {
  function helper() {}
  helper();
}
''')
        targets = {e['source_location']: e['target'] for e in result['edges'] if e['relation'] == 'calls'}
        self.assertIn('L2', targets)
        self.assertIn('L5', targets)
        self.assertNotEqual(targets['L2'], targets['L5'])

    def test_resolver_failure_is_fatal_and_syntax_recovery_is_partial(self):
        import json
        import os
        from unittest.mock import patch
        from types import SimpleNamespace
        from graphify_integrity import checked_resolvers
        with tempfile.TemporaryDirectory(dir=ROOT / '.reports/graphify-parity') as temp:
            path = Path(temp)/'invalid.ts'
            path.write_text('export function broken( {')
            health = Path(temp)/'health.json'
            def fail(*args):
                raise ValueError('контрольный resolver failure')
            with patch.dict(os.environ, {'GRAPHIFY_EXTRACTION_HEALTH': str(health)}):
                checked_resolvers([path], [{'nodes': []}], [], [], resolvers=[])
                # Промежуточный вызов не публикует health; финальный — публикует.
                with patch('graphify.resolver_registry.registered_resolvers', return_value=[]):
                    checked_resolvers([path], [{'nodes': []}], [], [])
                partial = json.loads(health.read_text())
                self.assertEqual(partial['pipeline_status'], 'SUCCESS')
                self.assertEqual(partial['extraction_status'], 'PARTIAL')
                self.assertTrue(partial['parser_errors'])
                with self.assertRaisesRegex(RuntimeError, 'EXTRACTION_FAILED'):
                    checked_resolvers([path], [{'nodes': []}], [], [], resolvers=[SimpleNamespace(name='injected', suffixes={'.ts'}, resolve=fail)])
                self.assertEqual(json.loads(health.read_text())['pipeline_status'], 'FAILED')

    def test_only_known_json_size_limit_is_a_nonfatal_input_gap(self):
        import json
        import os
        from unittest.mock import patch
        from graphify_integrity import checked_resolvers
        with tempfile.TemporaryDirectory(dir=ROOT / '.reports/graphify-parity') as temp:
            path = Path(temp)/'large.json'
            path.write_text('{}')
            health = Path(temp)/'health.json'
            with patch.dict(os.environ, {'GRAPHIFY_EXTRACTION_HEALTH': str(health)}), patch(
                    'graphify.resolver_registry.registered_resolvers', return_value=[]):
                checked_resolvers([path], [{'error': 'json file too large to index'}], [], [])
                receipt = json.loads(health.read_text())
                self.assertEqual(receipt['pipeline_status'], 'SUCCESS')
                self.assertEqual(receipt['extraction_status'], 'PARTIAL')
                self.assertEqual(receipt['parser_errors'][0]['reason'], 'extractor_size_limit')
                with self.assertRaisesRegex(RuntimeError, 'EXTRACTION_FAILED'):
                    checked_resolvers([path], [{'error': 'unknown extractor failure'}], [], [])
                self.assertEqual(json.loads(health.read_text())['pipeline_status'], 'FAILED')

    def test_local_callable_does_not_bind_unimported_other_file(self):
        install()
        from graphify.extract import extract
        with tempfile.TemporaryDirectory(dir=ROOT / ".reports/graphify-parity") as temp:
            root = Path(temp)
            (root / "other.mjs").write_text("export function helper() {}\n")
            (root / "caller.mjs").write_text("""export function run() {
  const helper = value => value;
  helper(1);
}
""")
            result = extract([root / "other.mjs", root / "caller.mjs"], root=root,
                             cache_root=root / "cache", parallel=False)
            nodes = result["nodes"]
            local = [n for n in nodes if n["source_file"] == "caller.mjs"
                     and n["label"].startswith("helper(")]
            self.assertEqual(len(local), 1, "локальный callable должен сохраниться")
            local_calls = [e for e in result["edges"] if e["relation"] == "calls"
                           and e["target"] == local[0]["id"]]
            self.assertTrue(local_calls, "вызов должен вести к локальному callable")
            external = {n["id"] for n in nodes if n["source_file"] == "other.mjs"}
            self.assertFalse([e for e in result["edges"] if e["relation"] == "calls"
                              and e["source_file"] == "caller.mjs" and e["target"] in external])


if __name__ == "__main__":
    unittest.main()
