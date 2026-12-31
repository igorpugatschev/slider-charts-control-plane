"""Защита различимых source entities до lossy-нормализации upstream ID."""
from contextvars import ContextVar
import hashlib
import json
from pathlib import Path

source_root = ContextVar('graphify_source_root', default=None)


def protect(nodes, edges, paths, per_file):
    """Переносим только ещё однозначные raw endpoints; неоднозначность fatal."""
    from graphify.extract import _make_id, _file_stem, _file_node_id
    if not nodes:
        return []
    root = source_root.get()
    if root is None:
        raise RuntimeError('IDENTITY_ROOT_REQUIRED')
    root = Path(root).resolve()
    producers, edge_context = {}, {}
    for path, result in zip(paths, per_file):
        for node in (result or {}).get('nodes', []):
            producers.setdefault(id(node), set()).add(Path(path).resolve().relative_to(root).as_posix())
        for edge in (result or {}).get('edges', []):
            edge_context.setdefault(id(edge), set()).update(id(n) for n in (result or {}).get('nodes', []))
    projected, raw_entities = {}, {}
    for node in nodes:
        sf = node.get('source_file')
        if not sf:
            continue
        path = Path(sf)
        if not path.is_absolute():
            path = root / path
        try:
            relative = path.relative_to(root).as_posix()
        except ValueError:
            continue  # Нет доказанной source identity внутри этого snapshot.
        old = node['id']
        forms = {_make_id(str(path)), _make_id(str(path.resolve())),
                 _make_id(_file_stem(path)), _make_id(_file_stem(path.resolve()))}
        future = _file_node_id(Path(relative)) if old in forms else old
        entity = (relative, json.dumps(node.get('source_location'), sort_keys=True))
        projected.setdefault(future, []).append((node, entity))
        raw_entities.setdefault(old, set()).add(entity)
    rewrites, evidence = {}, []
    for future, group in sorted(projected.items()):
        if len({entity for _, entity in group}) < 2:
            continue
        for node, entity in group:
            old = node['id']
            if len(raw_entities[old]) != 1:
                raise RuntimeError(f'AMBIGUOUS_SOURCE_IDENTITY: {old}')
            owners = sorted(producers.get(id(node), []))
            if not owners:
                raise RuntimeError(f'IDENTITY_PROVENANCE_REQUIRED: {old}')
            key = json.dumps([future, *entity], ensure_ascii=False, separators=(',', ':'))
            new = future + '__src_' + hashlib.sha256(key.encode('utf-8')).hexdigest()
            rewrites[old] = new
            evidence.append({'node': node, 'old': old, 'new': new, 'path': entity[0],
                             'future': future, 'producers': owners})
    # Ни одной мутации до полной проверки всех conflicting groups.
    by_old = {item['old']: item for item in evidence}
    for edge in edges:
        for endpoint in ('source', 'target'):
            item = by_old.get(edge.get(endpoint))
            if item is None:
                continue
            # Raw absolute-file ID содержит точный путь, ещё не потерявший
            # различие. Короткий canonical ID сам по себе этого не доказывает.
            exact_path_id = item['old'] == _make_id(str(root / item['path']))
            local_record = id(item['node']) in edge_context.get(id(edge), set())
            target_file = edge.get('target_file') if endpoint == 'target' else None
            explicit = False
            if target_file:
                target = Path(target_file)
                target = target if target.is_absolute() else root / target
                explicit = target == root / item['path']
                if not explicit:
                    raise RuntimeError(f'AMBIGUOUS_IDENTITY_ENDPOINT: {endpoint}: {edge!r}')
            if not (exact_path_id or local_record or explicit):
                raise RuntimeError(f'AMBIGUOUS_IDENTITY_ENDPOINT: {endpoint}: {edge!r}')
    for item in evidence:
        item['node']['id'] = item['new']
        item['node']['_project_identity'] = {
            'schema_version': 1, 'source_path': item['path'],
            'projected_upstream_id': item['future'], 'producer_files': item['producers'],
            'endpoint_proof': 'unique raw entity before final normalization'}
    for edge in edges:
        for endpoint in ('source', 'target'):
            if edge.get(endpoint) in rewrites:
                edge[endpoint] = rewrites[edge[endpoint]]
    return [{key: value for key, value in item.items() if key != 'node'} for item in evidence]
