"""Source-bound identity: независимые ожидания, не выбор первого файла."""
import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / 'scripts'))
from graphify_extract import install, unique_nodes


class Identity(unittest.TestCase):
    def test_ambiguous_identity_writes_failed_pipeline_health(self):
        import os
        from unittest.mock import patch
        from graphify_identity import source_root
        from graphify_integrity import checked_resolvers
        with tempfile.TemporaryDirectory(dir=ROOT / '.reports/graphify-parity') as temp:
            root = Path(temp)
            paths = [root/'one.py', root/'two.py']
            for path in paths:
                path.write_text('value = 1\n')
            nodes = [{'id': 'shared', 'source_file': str(path), 'source_location': 1} for path in paths]
            health_file = root/'health.json'
            token = source_root.set(root)
            try:
                with patch.dict(os.environ, {'GRAPHIFY_EXTRACTION_HEALTH': str(health_file)}):
                    with self.assertRaisesRegex(RuntimeError, 'EXTRACTION_FAILED'):
                        checked_resolvers(paths, [{'nodes': [n], 'edges': []} for n in nodes], nodes, [])
                health = json.loads(health_file.read_text())
                self.assertEqual(health['pipeline_status'], 'FAILED')
                self.assertEqual(health['extraction_status'], 'PARTIAL')
                self.assertIn('AMBIGUOUS_SOURCE_IDENTITY', health['integrity_failures'][0])
                (ROOT/'.reports/graphify-parity/identity-fatal-health.json').write_text(json.dumps(health))
            finally:
                source_root.reset(token)

    def test_already_ambiguous_raw_id_is_fatal_without_mutation(self):
        from copy import deepcopy
        from graphify_identity import protect, source_root
        with tempfile.TemporaryDirectory(dir=ROOT / '.reports/graphify-parity') as temp:
            root = Path(temp)
            nodes = [{'id': 'shared', 'source_file': str(root/name), 'source_location': 2}
                     for name in ('one.py', 'two.py')]
            edges = [{'source': 'third', 'target': 'shared', 'relation': 'calls'}]
            before = deepcopy((nodes, edges))
            token = source_root.set(root)
            try:
                with self.assertRaisesRegex(RuntimeError, 'AMBIGUOUS_SOURCE_IDENTITY'):
                    protect(nodes, edges, [root/'one.py', root/'two.py'],
                            [{'nodes': [nodes[0]]}, {'nodes': [nodes[1]]}])
                self.assertEqual((nodes, edges), before)
            finally:
                source_root.reset(token)

    def test_distinct_entities_edges_and_ambiguous_cross_file_are_not_guessed(self):
        from copy import deepcopy
        from graphify_identity import protect, source_root
        from graphify.extract import _make_id, _file_node_id
        with tempfile.TemporaryDirectory(dir=ROOT / '.reports/graphify-parity') as temp:
            root = Path(temp)
            left_path, right_path = root/'a.b/c.py', root/'a b/c.py'
            canonical = _file_node_id(left_path.relative_to(root))
            self.assertEqual(canonical, _file_node_id(right_path.relative_to(root)))
            left = {'id': _make_id(str(left_path)), 'source_file': str(left_path)}
            right = {'id': canonical, 'source_file': str(right_path)}
            first = {'id': 'first', 'source_file': str(right_path), 'source_location': 2}
            second = dict(first, id='second', source_location=5)
            incoming = {'source': 'first', 'target': right['id'], 'relation': 'contains'}
            outgoing = {'source': right['id'], 'target': 'second', 'relation': 'contains'}
            cross = {'source': 'third', 'target': right['id'], 'relation': 'imports'}
            nodes, edges = [left, right, first, second], [incoming, outgoing]
            results = [{'nodes': [left], 'edges': []},
                       {'nodes': [right, first, second], 'edges': edges}]
            token = source_root.set(root)
            try:
                before = deepcopy((nodes, edges))
                with self.assertRaisesRegex(RuntimeError, 'AMBIGUOUS_IDENTITY_ENDPOINT'):
                    protect(nodes, edges+[cross], [left_path, right_path], results)
                self.assertEqual((nodes, edges), before, 'fatal не должен частично менять graph')
                proof = protect(nodes, edges, [left_path, right_path], results)
                self.assertEqual(len(nodes), 4)
                self.assertEqual(len(edges), 2)
                self.assertEqual(len(proof), 2)
                self.assertNotEqual(left['id'], right['id'])
                self.assertEqual(incoming['target'], right['id'])
                self.assertEqual(outgoing['source'], right['id'])
                self.assertEqual({e['source'] for e in edges} | {e['target'] for e in edges},
                                 {'first', 'second', right['id']})
            finally:
                source_root.reset(token)

    def test_same_local_names_in_different_files_and_intrafile_symbols(self):
        install()
        from graphify.extract import extract
        with tempfile.TemporaryDirectory(dir=ROOT / '.reports/graphify-parity') as temp:
            root = Path(temp)
            for name in ('one.py', 'two.py'):
                (root/name).write_text('def same():\n    return 1\ndef other():\n    return same()\n')
            result = extract([root/'one.py', root/'two.py'], root=root, cache_root=root/'cache', parallel=False)
            same = [n for n in result['nodes'] if n['label'] == 'same()']
            other = [n for n in result['nodes'] if n['label'] == 'other()']
            self.assertEqual(len(same), 2)
            self.assertEqual(len({n['id'] for n in same+other}), 4)
            for caller in other:
                target = next(n for n in same if n['source_file'] == caller['source_file'])
                self.assertTrue(any(e['source'] == caller['id'] and e['target'] == target['id']
                                    and e['relation'] == 'calls' for e in result['edges']))

    def test_solution_reference_and_project_survive_final_normalization(self):
        install()
        from graphify.extract import extract
        with tempfile.TemporaryDirectory(dir=ROOT / '.reports/graphify-parity') as temp:
            root = Path(temp)
            (root / 'Pack.Setup').mkdir()
            (root / 'Pack Setup').mkdir()
            (root / 'Pack.Setup/Pack.Setup.vdproj').write_text('"DeployProject" {}')
            (root / 'Pack Setup/Pack Setup.csproj').write_text('<Project />')
            (root / 'main.sln').write_text(
                'Microsoft Visual Studio Solution File, Format Version 12.00\n'
                'Project("{FAE04EC0-301F-11D3-BF4B-00C04F79EFBC}") = "Pack.Setup", '
                '"Pack.Setup\\Pack.Setup.vdproj", "{11111111-1111-1111-1111-111111111111}"\nEndProject\n')
            paths = [root/'main.sln', root/'Pack Setup/Pack Setup.csproj']
            for index in range(24):
                pad = root / f'unit{index}.py'
                pad.write_text(f'def value{index}():\n    return {index}\n')
                paths.append(pad)
            result = extract(paths, root=root, cache_root=root/'cache', parallel=False)
            nodes, _ = unique_nodes(result['nodes'])
            by_path = {n['source_file']: n for n in nodes}
            left = by_path['Pack.Setup/Pack.Setup.vdproj']
            right = by_path['Pack Setup/Pack Setup.csproj']
            self.assertNotEqual(left['id'], right['id'])
            self.assertTrue(any(e['target'] == left['id'] and e['source'] == by_path['main.sln']['id']
                                for e in result['edges']))
            ids = {n['id'] for n in nodes}
            self.assertTrue(all(e['source'] in ids and e['target'] in ids for e in result['edges']))
            again = extract(list(reversed(paths)), root=root, cache_root=root/'cache', parallel=False)
            self.assertEqual(sorted((n['source_file'], n['id']) for n in nodes),
                             sorted((n['source_file'], n['id']) for n in unique_nodes(again['nodes'])[0]))
            parallel = extract(list(reversed(paths)), root=root, cache_root=root/'parallel-cache',
                               parallel=True, max_workers=2)
            self.assertEqual(sorted((n['source_file'], n['id']) for n in nodes),
                             sorted((n['source_file'], n['id']) for n in unique_nodes(parallel['nodes'])[0]))
            edge_key = lambda graph: sorted((e['source'], e['target'], e.get('relation'))
                                            for e in graph['edges'])
            self.assertEqual(edge_key(result), edge_key(again))
            self.assertEqual(edge_key(result), edge_key(parallel))


if __name__ == '__main__':
    unittest.main()
