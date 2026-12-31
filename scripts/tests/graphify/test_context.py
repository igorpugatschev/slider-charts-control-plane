"""Контракт B: точность, направленные дуги и страницы, не semantic recall."""
import json
from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from graphify import serve
from graphify_mcp import install
import graphify_mcp
from graphify_context import ContextPages

install()


class ContextContract(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.path = Path(self.tmp.name) / 'graph.json'
        self.data = {'nodes': [
            {'id': 'a', 'label': 'start()', 'source_file': 'a.ts', 'source_location': 1},
            {'id': 'b', 'label': 'helper()', 'source_file': 'b.ts', 'source_location': 2},
            {'id': 'c', 'label': 'helper()', 'source_file': 'c.ts', 'source_location': 3}],
            'links': [
                {'source': 'a', 'target': 'b', 'relation': 'calls', 'confidence': 'EXTRACTED'},
                {'source': 'b', 'target': 'a', 'relation': 'calls', 'confidence': 'INFERRED'},
                {'source': 'a', 'target': 'b', 'relation': 'calls', 'source_location': 4}],
            'graph': {'source_sha': 'fixture-sha', 'extraction_status': 'PARTIAL'}}
        self.write()
        graphify_mcp.PAGES = ContextPages()
        install()

    def write(self):
        self.path.write_text(json.dumps(self.data))
        self.graph = serve._read_graph(str(self.path))

    def query(self, text, budget=1200):
        result = serve._query_graph_text(self.graph, text, depth=1,
                                        token_budget=budget, graph_path=str(self.path))
        if budget == 1200:
            self.assertTrue(result.startswith('{'), 'Нет структурированного контракта B: ' + result[:150])
        return result

    def test_exact_absent_and_ambiguous(self):
        self.assertEqual(json.loads(self.query('absent_unique_symbol'))['status'], 'NO_MATCH')
        answer = json.loads(self.query('helper'))
        self.assertEqual(answer['status'], 'AMBIGUOUS')
        self.assertEqual(answer['candidates'], ['b', 'c'])
        self.assertEqual(json.loads(self.query('b.ts::helper'))['seeds'], ['b'])

    def test_budget_and_directed_multiedges(self):
        answer = json.loads(self.query('a'))
        self.assertEqual(answer['graph_hash'], __import__('hashlib').sha256(self.path.read_bytes()).hexdigest())
        self.assertEqual(answer['indexed_source_sha'], 'fixture-sha')
        self.assertEqual(answer['counts']['total'], {'nodes': 2, 'edges': 3})
        edges = [r for r in answer['records'] if r['kind'] == 'edge']
        self.assertEqual(len(edges), 3)
        self.assertIn(('b', 'a'), [(e['source'], e['target']) for e in edges])
        for budget in [0, 1, 8, 40, 120, 300, 1200]:
            text = self.query('a', budget)
            self.assertLessEqual(len(text), budget * 3)
            if text and text.startswith('{'):
                result = json.loads(text)
                if result['status'] == 'OK':
                    self.assertTrue(any(r['kind'] == 'node' and r['id'] == 'a' for r in result['records']))
                    self.assertTrue(any(r['kind'] == 'edge' for r in result['records']))

    def large_graph(self):
        for index in range(25):
            self.data['nodes'].append({'id': f'x{index}', 'label': f'extra{index}()',
                                       'source_file': f'x{index}.ts', 'description': 'описание' * 25})
            self.data['links'].append({'source': 'a', 'target': f'x{index}', 'relation': 'calls'})
        self.write()

    def test_pages_no_loss_replay_and_counts(self):
        self.large_graph()
        pages, records = [], []
        question = 'a'
        for _ in range(100):
            text = self.query(question)
            self.assertLessEqual(len(text), 3600)
            page = json.loads(text)
            self.assertEqual(page['status'], 'OK')
            self.assertEqual(page['offset'], len(records))
            records.extend(page['records'])
            pages.append(page)
            shown = page['counts']['shown']
            self.assertEqual(sum(shown.values()), len(page['records']))
            self.assertEqual(sum(page['counts']['remaining'].values()), 55 - len(records))
            if not page['next_question']:
                break
            replay = self.query(page['next_question'])
            self.assertEqual(replay, self.query(page['next_question']))
            question = page['next_question']
        self.assertGreater(len(pages), 2)
        self.assertEqual(len(records), 55)
        self.assertEqual([r['record_index'] for r in records], list(range(55)))
        self.assertEqual(sum(r['kind'] == 'edge' for r in records), 28)

    def test_invalid_stale_cross_graph_and_evicted(self):
        self.large_graph()
        first = json.loads(self.query('a'))
        cursor = first['next_question']
        self.assertIsNotNone(cursor)
        self.assertEqual(json.loads(self.query('cursor:garbage'))['status'], 'INVALID_CURSOR')
        other_path = Path(self.tmp.name) / 'other.json'
        other_path.write_bytes(self.path.read_bytes())
        other = serve._query_graph_text(self.graph, cursor, token_budget=1200, graph_path=str(other_path))
        self.assertEqual(json.loads(other)['status'], 'STALE_CURSOR')
        self.data['graph']['source_sha'] = 'changed'
        self.write()
        self.assertEqual(json.loads(self.query(cursor))['status'], 'STALE_CURSOR')
        for index in range(9):
            self.query(f'x{index}')
        self.assertEqual(json.loads(self.query(cursor))['status'], 'EVICTED_CURSOR')

    def test_filters_and_no_loss_of_identical_edge_records(self):
        self.data['links'].append(dict(self.data['links'][0]))
        self.write()
        result = json.loads(self.query('a'))
        self.assertEqual(result['counts']['total']['edges'], 4)
        self.assertEqual(len({r['record_index'] for r in result['records']}), 6)

    def test_explicit_context_and_deleted_snapshot(self):
        self.data['links'].append({'source': 'a', 'target': 'c', 'relation': 'imports', 'context': 'import'})
        for edge in self.data['links'][:3]:
            edge['context'] = 'call'
        self.large_graph()
        result = json.loads(serve._query_graph_text(self.graph, 'a', depth=1, token_budget=1200,
                                                  context_filters=['call'], graph_path=str(self.path)))
        self.assertEqual(result['counts']['total'], {'nodes': 2, 'edges': 3})
        page = json.loads(self.query('a'))
        self.path.unlink()
        self.assertEqual(json.loads(self.query(page['next_question']))['status'], 'STALE_CURSOR')

    def test_too_small_does_not_issue_cursor_or_partial_record(self):
        self.large_graph()
        result = json.loads(self.query('a', 100))
        self.assertEqual(result['status'], 'BUDGET_TOO_SMALL')
        self.assertNotIn('records', result)
        self.assertEqual(graphify_mcp.PAGES.cursors, {})

    def test_loaded_graph_cannot_claim_hash_of_new_bytes(self):
        self.path.write_text(self.path.read_text() + '\n')
        self.assertEqual(json.loads(self.query('a'))['status'], 'STALE_GRAPH')

    def test_no_edge_seed_and_phrase_budget(self):
        result = json.loads(self.query('c'))
        self.assertEqual(result['counts']['total'], {'nodes': 1, 'edges': 0})
        self.assertEqual(result['seeds'], ['c'])
        for budget in [0, 1, 30, 1200]:
            for text in ['helper', 'a.ts::no_symbol', 'unrelated phrase no hit', 'cursor:bad']:
                answer = self.query(text, budget)
                self.assertLessEqual(len(answer), budget * 3)

    def test_bfs_dfs_keep_same_directed_counts_at_depth_one(self):
        for mode in ['bfs', 'dfs']:
            answer = json.loads(serve._query_graph_text(self.graph, 'a', mode=mode, depth=1,
                                                       token_budget=1200, graph_path=str(self.path)))
            self.assertEqual(answer['traversal']['mode'], mode)
            self.assertEqual(answer['counts']['total'], {'nodes': 2, 'edges': 3})


if __name__ == '__main__':
    unittest.main()
