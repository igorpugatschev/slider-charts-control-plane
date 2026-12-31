"""Страницы выбранного подграфа. Бюджет — символы, не provider tokenizer."""
from collections import OrderedDict
import hashlib
import json
from pathlib import Path


def encoded(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':'), sort_keys=True)


def bounded_status(status, budget, **fields):
    limit = max(0, budget * 3)
    message = encoded({'schema_version': 1, 'status': status, **fields})
    if len(message) <= limit:
        return message
    minimal = encoded({'status': status})
    if len(minimal) <= limit:
        return minimal
    return status[:limit]


def graph_identity(graph, graph_path):
    if graph_path:
        raw = Path(graph_path).read_bytes()
        data = json.loads(raw)
        metadata = data.get('graph', data.get('metadata', {}))
        return hashlib.sha256(raw).hexdigest(), str(Path(graph_path).resolve()), metadata
    raw = encoded({'nodes': list(graph.nodes(data=True)), 'edges': list(graph.edges(data=True))})
    return hashlib.sha256(raw.encode()).hexdigest(), None, graph.graph


def node_record(node, attrs):
    return {'kind': 'node', 'id': node, **{key: attrs[key] for key in
            ('label', 'source_file', 'source_location', 'type', 'description') if key in attrs}}


class ContextPages:
    """Ограниченный process-local cache; cursor не переносим между процессами."""
    def __init__(self, capacity=8):
        self.capacity = capacity
        self.snapshots = OrderedDict()
        self.cursors = {}
        self.evicted = OrderedDict()

    def render_query(self, graph, question, start_nodes, *, mode, depth, token_budget,
                     context_filters=None, graph_path=None, **_kwargs):
        from graphify import serve
        filters, _filter_source = serve._resolve_context_filters(question, context_filters)
        traversal = serve._filter_graph_by_context(serve._traversal_view(graph), filters)
        selected, _edges = (serve._dfs if mode == 'dfs' else serve._bfs)(traversal, start_nodes, depth)
        nodes = sorted(selected)
        seed_ids = [node for node in dict.fromkeys(start_nodes) if node in selected]
        # Брать исходный directed multigraph, а не недиректную traversal view.
        edge_records = []
        allowed = serve._filter_graph_by_context(graph, filters)
        for source, target, attrs in allowed.edges(data=True):
            if source in selected and target in selected:
                edge_records.append({'kind': 'edge', 'source': source, 'target': target,
                                     'direction': 'source_to_target', 'evidence': dict(attrs)})
        edge_records.sort(key=encoded)
        # Отдельные одинаковые исходные записи имеют разные record_index.
        node_records = [node_record(node, graph.nodes[node]) for node in nodes]
        seed_records = [node_record(node, graph.nodes[node]) for node in seed_ids]
        rest = [record for record in node_records if record['id'] not in seed_ids]
        records = seed_records[:1] + edge_records[:1] + seed_records[1:] + edge_records[1:] + rest
        for index, record in enumerate(records):
            record['record_index'] = index
        fingerprint, path, metadata = graph_identity(graph, graph_path)
        if graph.graph.get('_project_graph_hash', fingerprint) != fingerprint:
            return bounded_status('STALE_GRAPH', token_budget)
        snapshot_id = hashlib.sha256(encoded([fingerprint, path, question, mode, depth,
                                             context_filters, records]).encode()).hexdigest()
        snapshot = {'schema_version': 1, 'snapshot': snapshot_id, 'graph_hash': fingerprint,
                    'project_path': str(Path(path).parent.parent) if path else None,
                    'indexed_source_sha': metadata.get('source_sha'),
                    'extraction_status': metadata.get('extraction_status', 'UNKNOWN'),
                    'scope': 'selected_subgraph', 'seeds': seed_ids,
                    'traversal': {'mode': mode, 'depth': depth, 'context_filters': filters or []},
                    'budget_unit': 'characters_3_per_token_estimate',
                    'records': records, 'path': path,
                    'total': {'nodes': len(nodes), 'edges': len(edge_records)}}
        self.snapshots[snapshot_id] = snapshot
        self.snapshots.move_to_end(snapshot_id)
        while len(self.snapshots) > self.capacity:
            evicted_id, _value = self.snapshots.popitem(last=False)
            for cursor, (sid, _offset) in list(self.cursors.items()):
                if sid == evicted_id:
                    del self.cursors[cursor]
                    self.evicted[cursor] = True
            while len(self.evicted) > 256:
                self.evicted.popitem(last=False)
        return self.page(snapshot_id, 0, token_budget)

    def response(self, snapshot, offset, end):
        records = snapshot['records'][offset:end]
        shown = {'nodes': sum(r['kind'] == 'node' for r in records),
                 'edges': sum(r['kind'] == 'edge' for r in records)}
        prior = snapshot['records'][:end]
        remaining = {kind: snapshot['total'][kind] - sum(r['kind'] == tag for r in prior)
                     for kind, tag in [('nodes', 'node'), ('edges', 'edge')]}
        next_cursor = self.cursor(snapshot['snapshot'], end) if end < len(snapshot['records']) else None
        return {key: value for key, value in snapshot.items() if key not in ('path', 'records', 'total')} | {
            'status': 'OK', 'offset': offset, 'records': records,
            'counts': {'total': snapshot['total'], 'shown': shown, 'remaining': remaining},
            'truncated': next_cursor is not None,
            'next_question': 'cursor:' + next_cursor if next_cursor else None}

    @staticmethod
    def cursor(snapshot_id, offset):
        return hashlib.sha256(f'{snapshot_id}:{offset}'.encode()).hexdigest()

    def page(self, snapshot_id, offset, budget):
        snapshot = self.snapshots[snapshot_id]
        minimum = 2 if offset == 0 and snapshot['total']['edges'] else 1
        end = offset + minimum
        if end > len(snapshot['records']) or len(encoded(self.response(snapshot, offset, end))) > budget * 3:
            return bounded_status('BUDGET_TOO_SMALL', budget)
        while end < len(snapshot['records']):
            if len(encoded(self.response(snapshot, offset, end + 1))) > budget * 3:
                break
            end += 1
        result = self.response(snapshot, offset, end)
        if result['next_question']:
            self.cursors[result['next_question'][7:]] = (snapshot_id, end)
        return encoded(result)

    def resume(self, cursor, graph, graph_path, budget):
        if cursor not in self.cursors:
            status = 'EVICTED_CURSOR' if cursor in self.evicted else 'INVALID_CURSOR'
            return bounded_status(status, budget)
        snapshot_id, offset = self.cursors[cursor]
        snapshot = self.snapshots.get(snapshot_id)
        if snapshot is None:
            return bounded_status('EVICTED_CURSOR', budget)
        try:
            fingerprint, path, _metadata = graph_identity(graph, graph_path)
        except (OSError, ValueError):
            return bounded_status('STALE_CURSOR', budget)
        if path != snapshot['path'] or fingerprint != snapshot['graph_hash']:
            return bounded_status('STALE_CURSOR', budget)
        return self.page(snapshot_id, offset, budget)
