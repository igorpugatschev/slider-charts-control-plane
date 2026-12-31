"""Проектный bootstrap Graphify 0.9.102 без изменения site-packages."""
import importlib.metadata
import argparse
from contextlib import contextmanager
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import time
from graphify.extract import _extract_single_file as upstream_worker


def emit_phase(phase, event, **details):
    destination = os.environ.get('GRAPHIFY_PHASE_EVENTS')
    if not destination:
        return
    record = {'schema_version': 1, 'source': 'python', 'phase': phase,
              'event': event, 'at': datetime.now(timezone.utc).isoformat(),
              'monotonic_ns': time.monotonic_ns(), **details}
    path = Path(destination)
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open('a', encoding='utf-8') as stream:
        stream.write(json.dumps(record, ensure_ascii=False) + '\n')


@contextmanager
def measured_phase(name):
    started = time.monotonic_ns()
    emit_phase(name, 'start')
    try:
        yield
    except BaseException as error:
        emit_phase(name, 'end', status='error', error_type=type(error).__name__,
                   duration_ms=(time.monotonic_ns() - started) / 1_000_000)
        raise
    else:
        emit_phase(name, 'end', status='ok',
                   duration_ms=(time.monotonic_ns() - started) / 1_000_000)


def phase_summary():
    destination = os.environ.get('GRAPHIFY_PHASE_EVENTS')
    durations = {}
    if destination and Path(destination).exists():
        for line in Path(destination).read_text(encoding='utf-8').splitlines():
            record = json.loads(line)
            if record.get('event') == 'end' and isinstance(record.get('duration_ms'), (int, float)):
                durations[record['phase']] = record['duration_ms']
    return {'schema_version': 1, 'durations_ms': durations}


def observed_worker(item):
    """PID возвращается самим worker, а не выводится из настройки pool."""
    index, result = upstream_worker(item)
    result['_project_worker_pid'] = os.getpid()
    return index, result


def observed_parallel(*args, **kwargs):
    from graphify import extract
    with measured_phase('ast_parallel'):
        completed = extract._extract_parallel_original(*args, **kwargs)
    per_file = args[1]
    extract._project_workers = {
        'pool_completed': completed,
        'worker_pids': sorted({entry['_project_worker_pid'] for entry in per_file
                               if entry and '_project_worker_pid' in entry}),
        'coordinator_pid': os.getpid(),
    }
    return completed


def observed_resolvers(*args, **kwargs):
    from graphify_integrity import checked_resolvers
    with measured_phase('resolvers'):
        return checked_resolvers(*args, **kwargs)


def source_bound_extract(paths, *args, **kwargs):
    from graphify import extract
    from graphify_identity import source_root
    token = source_root.set(kwargs.get('root'))
    try:
        return extract._project_extract_original(paths, *args, **kwargs)
    finally:
        source_root.reset(token)


def partition_edges(result):
    """Только AST import-reference может не иметь узла назначения."""
    ids = {node['id'] for node in result['nodes']}
    imported = {(edge.get('source_file'), edge['target']) for edge in result['edges']
                if edge.get('relation') in {'imports', 'imports_from'}
                and edge.get('_origin') == 'ast' and edge['source'] in ids}
    valid, unresolved = [], []
    for edge in result['edges']:
        if edge['source'] in ids and edge['target'] in ids:
            valid.append(edge)
        elif (edge['source'] in ids and edge['target'] not in ids
              and (edge.get('relation') in {'imports', 'imports_from'}
                   or (edge.get('relation') == 're_exports'
                       and edge['target'].startswith('unresolved_reexport_'))
                   or (edge.get('relation') == 'calls'
                       and (edge.get('source_file'), edge['target']) in imported))
              and edge.get('_origin') == 'ast'):
            unresolved.append(edge)
        else:
            raise RuntimeError(f"INVALID_EXTRACTED_EDGE: {edge!r}")
    return valid, unresolved


def unique_nodes(nodes):
    """Одинаковые raw records объединяются, конфликтующие identity — ошибка."""
    by_id, duplicates = {}, []
    for node in nodes:
        previous = by_id.get(node['id'])
        if previous is not None:
            if previous != node:
                # Разные spelling одного import path — не две source identity.
                # Другие расхождения не исправляем слиянием.
                def identity(record):
                    return {key: value for key, value in record.items()
                            if key not in {'label', '_project_label_aliases'}}
                if not node.get('source_file') or identity(previous) != identity(node):
                    raise RuntimeError(f"CONFLICTING_NODE_ID: {node['id']}: {previous!r} / {node!r}")
                previous['_project_label_aliases'] = sorted(set(
                    previous.get('_project_label_aliases', [previous['label']]) + [node['label']]))
            duplicates.append(node['id'])
        else:
            by_id[node['id']] = dict(node)
    return list(by_id.values()), duplicates


def install():
    if importlib.metadata.version('graphifyy') != '0.9.102':
        raise RuntimeError('Требуется закреплённый graphifyy==0.9.102')
    from graphify import extract
    extract.run_language_resolvers = observed_resolvers
    if not hasattr(extract, '_project_extract_original'):
        extract._project_extract_original = extract.extract
        extract.extract = source_bound_extract
    if not hasattr(extract, '_extract_parallel_original'):
        extract._extract_parallel_original = extract._extract_parallel
        extract._extract_parallel = observed_parallel
        extract._extract_single_file_original = extract._extract_single_file
        extract._extract_single_file = observed_worker


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--manifest', required=True)
    parser.add_argument('--out', required=True)
    parser.add_argument('--cache-root')
    parser.add_argument('--workers', type=int, default=2)
    args = parser.parse_args()
    install()
    from graphify.extract import extract
    from graphify_inputs import classify, finish, generated_payload_graph
    manifest = json.loads(Path(args.manifest).read_text(encoding='utf-8'))
    root, out = Path(manifest['source_root']).resolve(), Path(args.out)
    cache_root = Path(args.cache_root) if args.cache_root else out
    with measured_phase('classify'):
        records, paths = classify(root, manifest)
    with measured_phase('extract_total'):
        result = extract(paths, root=root, cache_root=cache_root, parallel=True, max_workers=args.workers)
    health_path = Path(os.environ['GRAPHIFY_EXTRACTION_HEALTH'])
    if not paths:
        health_path.write_text(json.dumps({'schema_version': 1, 'pipeline_status': 'SUCCESS',
            'extraction_status': 'COMPLETE', 'parser_errors': [], 'resolver_failures': [], 'skipped_files': []}))
    health = json.loads(health_path.read_text(encoding='utf-8'))
    generated_nodes, generated_edges, generated_inventory = generated_payload_graph(root, records)
    result['nodes'].extend(generated_nodes)
    result['edges'].extend(generated_edges)
    if generated_inventory['files_total']:
        health['generated_payloads'] = generated_inventory
        health['extraction_status'] = 'PARTIAL'
    # Inventory сохраняется и при последующем отказе integrity/publication.
    with measured_phase('accounting_integrity'):
        health['input_accounting'] = finish(records, result, health, root)
        try:
            result['nodes'], duplicate_records = unique_nodes(result['nodes'])
            result['edges'], unresolved = partition_edges(result)
        except RuntimeError as error:
            health['pipeline_status'] = 'FAILED'
            health['extraction_status'] = 'PARTIAL'
            health['integrity_failures'] = [str(error)]
            health_path.write_text(json.dumps(health, ensure_ascii=False), encoding='utf-8')
            raise
        health['identical_node_records_coalesced'] = duplicate_records
        # extract() возвращает также ссылки на внешние модули без AST node.
        # Они не являются доказанными graph endpoints: сохраняем их в health,
        # не создаём фиктивные узлы и не выбрасываем подтверждённые рёбра.
        health['unresolved_edges_total'] = len(unresolved)
        health['unresolved_edges'] = unresolved[:200]
        health['unresolved_edges_scope'] = 'raw AST references без endpoint node; образец до 200, не semantic recall'
        if unresolved:
            health['extraction_status'] = 'PARTIAL'
        from graphify import extract as engine
        health['workers'] = getattr(engine, '_project_workers', {
            'pool_completed': False, 'worker_pids': [], 'coordinator_pid': os.getpid()})
        health['input_accounting'] = finish(records, result, health, root)
        if health['input_accounting']['counts'].get('supported_no_nodes'):
            health['extraction_status'] = 'PARTIAL'
    with measured_phase('graph_serialization'):
        graph = out / os.environ.get('GRAPHIFY_OUT', 'graphify-out') / 'graph.json'
        graph.parent.mkdir(parents=True, exist_ok=True)
        graph.write_text(json.dumps({'nodes': result['nodes'], 'links': result['edges']}, ensure_ascii=False), encoding='utf-8')
    health['phase_measurements'] = phase_summary()
    health_path.write_text(json.dumps(health, ensure_ascii=False), encoding='utf-8')


if __name__ == '__main__':
    main()
