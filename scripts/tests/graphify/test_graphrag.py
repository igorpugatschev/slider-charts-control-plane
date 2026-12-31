import unittest
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
import graphify_search as search


class Search(unittest.TestCase):
    def test_routes(self):
        nodes = [
            dict(id='a', label='.Start()', source_file='A/Main.cs'),
            dict(id='b', label='.Start()', source_file='B/Main.cs'),
            dict(id='c', label='R7ConditionalFormattingParser', source_file='parser.ts'),
            dict(id='d', label='R7-CF-01 · дефект', source_file='docs/bugs/29168-cf.md'),
            dict(id='e', label='отчёт', source_file='docs/qa/129168.md'),
        ]
        for query, expected in [('Start', 'AMBIGUOUS'), ('A\\Main.cs::Start', ['a']),
                                ('29168', ['d']), ('R7-CF-01', ['d']),
                                ('условное форматирование', ['c']), ('A/Main.cs', ['a']),
                                ('a/Main.cs::Start', 'NO_MATCH'), ('StartMissing', 'NO_MATCH')]:
            with self.subTest(query=query):
                found = getattr(search, 'retrieve', lambda *_: {})(nodes, query)
                self.assertEqual(found.get('ids' if isinstance(expected, list) else 'status'), expected)
