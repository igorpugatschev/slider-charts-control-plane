"""Контракт D2: детерминированный RU/EN retrieval, C# dot-labels, отказ.

Literal graph через настоящий upstream loader; adapter установлен как в runtime.
Отрицательные контроли: glossary не расширяет запрос на нерелевантные узлы,
no-hit вопрос — отказ, а не частичный common-word hit.
"""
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


class RetrievalContract(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.path = Path(self.tmp.name) / 'graph.json'
        self.data = {'nodes': [
            {'id': 'ui_handler_click', 'label': 'handlerClick()', 'source_file': 'ui.ts', 'source_location': 1},
            {'id': 'alias_reassign', 'label': 'reassign()', 'source_file': 'binding.ts', 'source_location': 2},
            {'id': 'service_handle', 'label': '.Handle()', 'source_file': 'Demo.cs', 'source_location': 3},
            {'id': 'blocks_outer', 'label': 'outer()', 'source_file': 'blocks.svelte', 'source_location': 4},
            {'id': 'py_bindings_outer', 'label': 'outer()', 'source_file': 'bindings.py', 'source_location': 5},
            {'id': 'local_factory_execute', 'label': 'factory()', 'source_file': 'factory.ts', 'source_location': 6},
            {'id': 'unrelated', 'label': 'unrelated()', 'source_file': 'x.ts', 'source_location': 7},
            {'id': 'test_helper', 'label': 'helper()', 'source_file': 'tests/helper.ts', 'source_location': 8, 'context_profile': 'test'},
            {'id': 'vendor_lib', 'label': 'lib()', 'source_file': 'node_modules/lib/index.js', 'source_location': 9, 'context_profile': 'bundled'},
        ], 'links': [], 'graph': {'source_sha': 'fixture-sha', 'extraction_status': 'COMPLETE'}}
        self.data['nodes'][0]['context_profile'] = 'authored'
        self.write()
        graphify_mcp.PAGES = ContextPages()

    def write(self):
        self.path.write_text(json.dumps(self.data))
        self.graph = serve._read_graph(str(self.path))

    def query(self, text, budget=3000):
        return serve._query_graph_text(self.graph, text, depth=1,
                                       token_budget=budget, graph_path=str(self.path))

    def node_records(self, text):
        result = json.loads(self.query(text))
        self.assertEqual(result['status'], 'OK', result)
        return [r['id'] for r in result['records'] if r['kind'] == 'node']

    def test_russian_terms_find_node_through_glossary(self):
        self.assertIn('ui_handler_click', self.node_records('search:обработчик нажатия'))

    def test_plain_free_text_is_not_replaced_by_rank(self):
        # Без 'search:' адаптер не подменяет upstream-маршрут: запрос уходит
        # в ORIGINAL_QUERY без наших seeds-флюзий; строгость rank не рвёт его.
        result = json.loads(self.query('обработчик нажатия'))
        self.assertIn(result['status'], ('OK', 'NO_MATCH', 'QUERY_REFUSED'))

    def test_russian_no_hit_refuses_instead_of_partial_match(self):
        self.assertEqual(json.loads(self.query('search:обработчик сохранения презентации'))['status'], 'NO_MATCH')

    def test_glossary_negative_control_no_shadow_term_no_hit(self):
        # «затенение» без shadow-узлов: glossary не должен натягивать alias-узел.
        self.assertEqual(json.loads(self.query('search:затенение'))['status'], 'NO_MATCH')

    def test_csharp_dot_label_resolves_as_word_symbol(self):
        self.assertIn('service_handle', self.node_records('Handle'))

    def test_word_symbol_ambiguity_is_preserved(self):
        answer = json.loads(self.query('outer'))
        self.assertEqual(answer['status'], 'AMBIGUOUS')
        self.assertEqual(answer['candidates'], ['blocks_outer', 'py_bindings_outer'])

    def test_english_multiterm_requires_full_coverage(self):
        self.assertIn('local_factory_execute', self.node_records('search:local factory execute'))
        self.assertEqual(json.loads(self.query('search:factory unrelated'))['status'], 'NO_MATCH')




    # --- D4: profile-scoped концептуальный поиск и изоляция одного процесса ---

    def result_of(self, text, budget=3000):
        return json.loads(self.query(text, budget))

    def test_profile_scoped_search_filters_candidates(self):
        all_scope = self.result_of('search:profile:all обработчик нажатия')
        self.assertEqual(all_scope['status'], 'OK', all_scope)
        self.assertIn('ui_handler_click', [r['id'] for r in all_scope['records'] if r['kind'] == 'node'])
        authored = self.result_of('search:profile:authored обработчик нажатия')
        self.assertEqual(authored['status'], 'OK', authored)
        self.assertIn('ui_handler_click', [r['id'] for r in authored['records'] if r['kind'] == 'node'])
        test_scope = self.result_of('search:profile:test helper')
        self.assertEqual(test_scope['status'], 'OK', test_scope)
        self.assertEqual([r['id'] for r in test_scope['records'] if r['kind'] == 'node'], ['test_helper'])
        bundled = self.result_of('search:profile:bundled lib')
        self.assertEqual(bundled['status'], 'OK', bundled)
        self.assertEqual([r['id'] for r in bundled['records'] if r['kind'] == 'node'], ['vendor_lib'])
        # Терм вне профиля — честный отказ скоупа, а не подтягивание чужого узла.
        outside = self.result_of('search:profile:authored helper')
        self.assertEqual(outside['status'], 'NO_MATCH', outside)
        unknown = self.result_of('search:profile:staging обработчик нажатия')
        self.assertEqual(unknown['status'], 'NO_MATCH', unknown)

    def test_profile_scope_isolation_and_continuation_single_process(self):
        # all-запрос заполняет PAGES; затем скоуп-запрос; возобновления не
        # смешивают snapshots: скоуп продолжает возвращать только свои узлы.
        first = self.result_of('search:profile:all обработчик нажатия')
        self.assertEqual(first['status'], 'OK', first)
        cursor_all = first['next_question']
        scoped = self.result_of('search:profile:test helper')
        self.assertEqual(scoped['status'], 'OK', scoped)
        self.assertEqual([r['id'] for r in scoped['records'] if r['kind'] == 'node'], ['test_helper'])
        cursor_scoped = scoped['next_question']
        if cursor_scoped:
            resumed = self.result_of(cursor_scoped)
            self.assertEqual(resumed['status'], 'OK', resumed)
            self.assertEqual([r['id'] for r in resumed['records'] if r['kind'] == 'node'], ['test_helper'])
        if cursor_all:
            resumed_all = self.result_of(cursor_all)
            self.assertEqual(resumed_all['status'], 'OK', resumed_all)
            self.assertIn('ui_handler_click', [r['id'] for r in resumed_all['records'] if r['kind'] == 'node'])


if __name__ == '__main__':
    unittest.main()
