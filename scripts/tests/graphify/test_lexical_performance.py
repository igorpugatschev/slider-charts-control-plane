"""Lexical ownership: семантика фиксирована golden, стоимость — линейная."""
import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / 'scripts'))

import graphify_integrity  # noqa: E402

GOLDEN = Path(__file__).resolve().parent / 'fixtures' / 'lexical-ownership-cases.json'

A_SOURCE = (
    'function outer() {\n'
    '  const item = 1;\n'
    '  function inner() { handler(); }\n'
    '  handler();\n'
    '  inner();\n'
    '}\n'
    'function handler() {}\n'
    'const arrow = () => helper();\n'
    'function helper() {}\n'
    'function shadow(handler) { handler(); }\n'
    'function reassign() { let fn = 1; fn = 2; fn(); }\n'
    'function sameLine() { handler(); handler(); }\n'
)
B_SOURCE = 'function handler() {}\nfunction caller() { handler(); }\n'


class CountingList(list):
    """Считает фактически просмотренные элементы, не меняя поведение list."""

    def __init__(self, *args):
        super().__init__(*args)
        self.visits = 0

    def __iter__(self):
        for item in super().__iter__():
            self.visits += 1
            yield item


def normalized(items):
    result = []
    for item in items:
        copy = dict(item)
        if copy.get('source_file'):
            copy['source_file'] = Path(copy['source_file']).name
        result.append(copy)
    return result


def build_semantic_case(directory):
    a = directory / 'a.js'
    b = directory / 'b.js'
    # Эталон содержит байтовые смещения исходного снимка с CRLF.
    a.write_text(A_SOURCE, encoding='utf-8', newline='\r\n')
    b.write_text(B_SOURCE, encoding='utf-8', newline='\r\n')
    nodes = [
        {'id': 'file_a', 'label': 'a.js', 'file_type': 'code',
         'source_file': str(a.resolve()), 'source_location': 'L1'},
        {'id': 'file_b', 'label': 'b.js', 'file_type': 'code',
         'source_file': str(b.resolve()), 'source_location': 'L1'},
        {'id': 'handler_a', 'label': 'handler()', 'file_type': 'code',
         'source_file': str(a.resolve()), 'source_location': 'L7'},
        {'id': 'handler_b', 'label': 'handler()', 'file_type': 'code',
         'source_file': str(b.resolve()), 'source_location': 'L1'},
    ]
    edges = [
        {'source': 'outer', 'target': 'handler_a', 'relation': 'calls',
         'source_file': str(a), 'source_location': 'L4'},
        {'source': 'shadow', 'target': 'handler_a', 'relation': 'calls',
         'source_file': str(a), 'source_location': 'L10'},
        {'source': 'caller', 'target': 'handler_b', 'relation': 'calls',
         'source_file': str(b), 'source_location': 'L2'},
        {'source': 'caller', 'target': 'missing_id', 'relation': 'calls',
         'source_file': str(b), 'source_location': 'L2'},
    ]
    return [a, b], nodes, edges


class LexicalSemantics(unittest.TestCase):
    def test_golden_edges_and_nodes_preserved(self):
        with tempfile.TemporaryDirectory(dir=ROOT / '.reports') as raw:
            paths, nodes, edges = build_semantic_case(Path(raw))
            graphify_integrity.lexical_calls(paths, nodes, edges)
            added = [node for node in nodes if node.get('adapter') == 'lexical-ownership-v1']
            expected = json.loads(GOLDEN.read_text(encoding='utf-8'))
            self.assertEqual(normalized(edges), expected['edges'])
            self.assertEqual(normalized(added), expected['added_nodes'])

    def test_same_line_second_call_replaces_first_edge(self):
        with tempfile.TemporaryDirectory(dir=ROOT / '.reports') as raw:
            paths, nodes, edges = build_semantic_case(Path(raw))
            graphify_integrity.lexical_calls(paths, nodes, edges)
            same_line = [edge for edge in edges
                         if edge.get('source_location') == 'L12' and edge.get('relation') == 'calls']
            self.assertEqual(len(same_line), 1)
            self.assertEqual(same_line[0]['adapter'], 'lexical-ownership-v1')


class LexicalCost(unittest.TestCase):
    def test_cost_is_not_quadratic_in_calls_and_edges(self):
        calls = 300
        unrelated = 5000
        lines = ['function handler() {}'] + ['handler();'] * calls + ['']
        with tempfile.TemporaryDirectory(dir=ROOT / '.reports') as raw:
            directory = Path(raw)
            source = directory / 'many.js'
            source.write_text('\n'.join(lines), encoding='utf-8')
            nodes = [{'id': 'file_many', 'label': 'many.js', 'file_type': 'code',
                      'source_file': str(source.resolve()), 'source_location': 'L1'},
                     {'id': 'handler_many', 'label': 'handler()', 'file_type': 'code',
                      'source_file': str(source.resolve()), 'source_location': 'L1'}]
            nodes.extend({'id': f'other_{index}', 'label': f'other_{index}()', 'file_type': 'code',
                          'source_file': str(directory / f'other_{index}.js'), 'source_location': 'L1'}
                         for index in range(unrelated))
            # Рёбра других файлов: старый код просматривал их на каждом вызове.
            edges = CountingList(
                {'source': f'other_{index}', 'target': f'other_{index}', 'relation': 'calls',
                 'source_file': str(directory / f'other_{index}.js'), 'source_location': 'L1'}
                for index in range(unrelated))
            original = Path.resolve
            resolutions = 0

            def counted(candidate, *args, **kwargs):
                nonlocal resolutions
                resolutions += 1
                return original(candidate, *args, **kwargs)

            with patch.object(Path, 'resolve', counted):
                graphify_integrity.lexical_calls([source], nodes, edges)

            # Резолв путей линеен по числу узлов и рёбер, а не по числу вызовов.
            self.assertLessEqual(resolutions, 2 * (len(nodes) + len(edges)), resolutions)
            # Старый вариант давал ~calls × edges ≈ 1 500 000 просмотров рёбер.
            self.assertLess(edges.visits, 100_000, edges.visits)
            lexical = [edge for edge in edges if edge.get('adapter') == 'lexical-ownership-v1']
            self.assertEqual(len(lexical), calls)


if __name__ == '__main__':
    unittest.main()
