"""Учёт Git-visible входов: каждый путь имеет причину и ровно один исход."""
import fnmatch
import hashlib
import posixpath
import re
from collections import Counter
from pathlib import Path


def excluded(file, patterns):
    for pattern in patterns:
        variants = [pattern, pattern[3:]] if pattern.startswith('**/') else [pattern]
        if any(fnmatch.fnmatchcase(file, p) for p in variants):
            return pattern
    return None


def classify(root, manifest):
    from graphify.extract import _get_extractor
    records, paths = [], []
    files, links = set(manifest['files']), set(manifest['symlinks'])
    for file in manifest['git_visible']:
        record = {'path': file, 'supported': False}
        reason = excluded(file, manifest['excludes'])
        generated = excluded(file, manifest.get('generated_payload_patterns', []))
        base = Path(file).name
        if base == 'auth.json' or re.match(r'^\.env(?:\.|$)', base) and not base.endswith(('.example', '.sample')) or Path(file).suffix.lower() in {'.pem', '.key', '.p12', '.pfx'}:
            record.update(status='excluded', reason='sensitive-path-policy; содержимое не читалось')
        elif file in links:
            record.update(status='symlink_duplicate', reason='internal target учитывается отдельно', target=str((root/file).resolve().relative_to(root)))
        elif file not in files:
            record.update(status='excluded', reason='отсутствующий рабочий файл')
        elif reason and generated:
            payload = (root/file).read_bytes()
            record.update(status='generated_payload', reason=f'bounded generated representation: {generated}',
                          sha256=hashlib.sha256(payload).hexdigest(), bytes=len(payload),
                          exact_source_linkage='UNKNOWN')
        elif reason:
            record.update(status='excluded', reason=f'config exclude: {reason}')
        elif Path(file).suffix.lower() == '.md':
            record.update(status='document', reason='локальный Markdown parser; не AST extractor')
        elif _get_extractor(root/file) is None:
            record.update(status='unsupported', reason='upstream _get_extractor вернул None')
        else:
            record.update(status='supported', supported=True, reason='upstream extractor доступен')
            paths.append(root/file)
        records.append(record)
    return records, paths


def generated_payload_graph(root, records):
    payloads = {record['path']: record for record in records
                if record['status'] == 'generated_payload'}
    nodes, edges, entries = [], [], []
    ids = {}
    for file, record in sorted(payloads.items()):
        node_id = f"generated:{hashlib.sha256(file.encode('utf-8')).hexdigest()}"
        ids[file] = node_id
        nodes.append({'id': node_id, 'label': Path(file).name, 'file_type': 'generated',
                      'source_file': file, 'source_location': 'L1',
                      'attributes': {'sha256': record['sha256'], 'bytes': record['bytes'],
                                     'representation': 'hash_inventory',
                                     'exact_source_linkage': 'UNKNOWN'}})
    for record in records:
        file = record['path']
        if not file.lower().endswith(('.html', '.htm')) or not (root/file).is_file():
            continue
        content = (root/file).read_text(encoding='utf-8', errors='replace')
        loaded = []
        for match in re.finditer(r'<script\b[^>]*\bsrc\s*=\s*(["\'])(.*?)\1', content, re.I | re.S):
            reference = match.group(2).split('?', 1)[0].split('#', 1)[0].replace('\\', '/')
            if not reference or re.match(r'^[a-z]+:', reference, re.I) or reference.startswith('/'):
                continue
            target = posixpath.normpath(posixpath.join(posixpath.dirname(file), reference))
            if target not in ids:
                continue
            entry_id = f"generated-entry:{hashlib.sha256(file.encode('utf-8')).hexdigest()}"
            loaded.append(target)
            edges.append({'source': entry_id, 'target': ids[target],
                          'relation': 'loads_generated_payload', 'confidence': 'EXTRACTED',
                          'source_file': file,
                          'source_location': f"L{content[:match.start()].count(chr(10)) + 1}",
                          'source_byte': len(content[:match.start()].encode('utf-8')),
                          'adapter': 'generated-payload-v1'})
        if loaded:
            entries.append({'path': file, 'loads': loaded})
            nodes.append({'id': entry_id, 'label': Path(file).name,
                          'file_type': 'generated_entry', 'source_file': file,
                          'source_location': 'L1',
                          'attributes': {'sha256': hashlib.sha256((root/file).read_bytes()).hexdigest(),
                                         'representation': 'html_script_src'}})
    inventory = {
        'schema_version': 1,
        'representation': 'HASH_INVENTORY_AND_HTML_LOADS_ONLY',
        'exact_source_linkage': 'UNKNOWN',
        'files_total': len(payloads),
        'total_bytes': sum(record['bytes'] for record in payloads.values()),
        'files': [{'path': file, 'sha256': record['sha256'], 'bytes': record['bytes']}
                  for file, record in sorted(payloads.items())],
        'html_entries': entries,
    }
    return nodes, edges, inventory


def finish(records, result, health, root):
    node_files = {n.get('source_file') for n in result['nodes']}
    error_files = set()
    for error in health['parser_errors']:
        path = Path(error['file'])
        error_files.add(str(path.relative_to(root)) if path.is_absolute() else str(path))
    for record in records:
        if not record['supported']:
            continue
        if record['path'] in error_files:
            record.update(status='parse_error', reason='см. parser_errors; AST recovery не скрывается')
        elif record['path'] in node_files:
            record.update(status='supported_with_nodes', reason='есть source-bound AST nodes')
        else:
            record.update(status='supported_no_nodes', reason='extractor доступен, узлов не вернул')
    return {'schema_version': 1, 'scope': 'Git-visible пути; counts не являются semantic completeness',
            'total': len(records), 'counts': dict(Counter(r['status'] for r in records)), 'files': records}
