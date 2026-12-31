"""Пакет A: наблюдаемые ошибки и минимальное JS/TS lexical ownership.

Не реализует type inference, object factories, поисковые профили или paging.
"""
import importlib
import json
import os
from pathlib import Path

JS = {'.js', '.jsx', '.mjs', '.cjs', '.ts', '.tsx', '.mts', '.cts'}


def parse(path):
    """Исходный AST без восстановления синтаксиса и без переписывания продукта."""
    from tree_sitter import Language, Parser
    suffix = path.suffix.lower()
    if suffix in JS:
        typescript = suffix in {'.ts', '.tsx', '.mts', '.cts'}
        module = 'tree_sitter_typescript' if typescript else 'tree_sitter_javascript'
        factory = 'language_tsx' if suffix == '.tsx' else 'language_typescript' if typescript else 'language'
    elif suffix in {'.py', '.cs'}:
        module = 'tree_sitter_python' if suffix == '.py' else 'tree_sitter_c_sharp'
        factory = 'language'
    else:
        return None
    source = path.read_bytes()
    return source, Parser(Language(getattr(importlib.import_module(module), factory)())).parse(source)


def walk(node):
    yield node
    for child in node.named_children:
        yield from walk(child)


def lexical_calls(paths, nodes, edges):
    """Именованный lexical binding побеждает глобальное совпадение label.

    Локальные arrow/function declarations сохраняются как callable. Невызовный
    shadow, параметр или переназначение снимает недоказанное calls-ребро, но не
    придумывает новый target. Неизвестные bindings остаются неразрешёнными.
    """
    by_file = {}
    for node in nodes:
        by_file.setdefault(str(Path(node.get('source_file', '')).resolve()), []).append(node)
    by_id = {node['id']: node for node in nodes}

    resolved_files = {}

    def file_key(value):
        key = value if isinstance(value, str) else str(value)
        cached = resolved_files.get(key)
        if cached is None:
            cached = str(Path(key).resolve())
            resolved_files[key] = cached
        return cached

    # Индекс удаления строится один раз: иначе каждый вызов заново сканировал
    # весь список рёбер и резолвил пути, что давало O(calls × edges).
    removals = {}

    def register_removal(edge):
        if edge.get('relation') != 'calls':
            return
        target = by_id.get(edge.get('target'))
        label = target.get('label') if target else None
        if not label or not label.endswith('()'):
            return
        key = (file_key(edge.get('source_file', '')), edge.get('source_location'), label)
        removals.setdefault(key, []).append(edge)

    for edge in edges:
        register_removal(edge)
    doomed = set()

    for path in paths:
        if path.suffix.lower() not in JS:
            continue
        parsed = parse(path)
        if not parsed:
            continue
        source, tree = parsed
        text = lambda n: source[n.start_byte:n.end_byte].decode('utf-8', 'replace') if n else ''
        absolute = str(path.resolve())
        file_nodes = by_file.get(absolute, [])
        file_node = next((n for n in file_nodes if n.get('label') == path.name), None)
        if not file_node:
            continue
        node_index = {}
        for node in file_nodes:
            node_index.setdefault((node.get('label'), node.get('source_location')), []).append(node)
        bindings = {}
        assignments = {}
        functions = []

        def scope_of(node, function=False):
            parent = node.parent
            while parent is not None:
                if parent.type == 'program' or parent.type == 'statement_block' and not function:
                    return parent
                if function and parent.type in ('function_declaration', 'function_expression', 'arrow_function', 'method_definition'):
                    return parent
                parent = parent.parent
            return tree.root_node

        for ast in walk(tree.root_node):
            name_node = ast.child_by_field_name('name')
            value = ast.child_by_field_name('value')
            function_ast = ast if ast.type in ('function_declaration', 'generator_function_declaration') else value
            if ast.type not in ('variable_declarator', 'function_declaration', 'generator_function_declaration') or name_node is None:
                if ast.type == 'assignment_expression':
                    left = ast.child_by_field_name('left')
                    if left and left.type == 'identifier':
                        assignments.setdefault(text(left), []).append((ast.start_byte, scope_of(ast)))
                continue
            names = [name_node] if name_node.type == 'identifier' else [n for n in walk(name_node) if n.type in ('shorthand_property_identifier_pattern', 'identifier')]
            declaration = ast.parent
            is_var = declaration is not None and declaration.type == 'variable_declaration'
            scope = scope_of(ast, function=is_var)
            callable_ast = function_ast is not None and function_ast.type in ('arrow_function', 'function_expression', 'generator_function', 'function_declaration', 'generator_function_declaration')
            for identifier in names:
                name = text(identifier)
                target = None
                if callable_ast and name_node.type == 'identifier':
                    existing = node_index.get((name + '()', f'L{ast.start_point[0]+1}'), [])
                    if len(existing) == 1:
                        target = existing[0]['id']
                    else:
                        target = f"{file_node['id']}__lexical_{name}_{ast.start_byte}"
                        node = {'id': target, 'label': name + '()', 'file_type': 'code',
                                'source_file': str(path), 'source_location': f'L{ast.start_point[0]+1}',
                                '_callable': True, 'metadata': {'binding_scope': [scope.start_byte, scope.end_byte]},
                                'adapter': 'lexical-ownership-v1'}
                        nodes.append(node)
                        by_id[target] = node
                        file_nodes.append(node)
                        node_index.setdefault((node['label'], node['source_location']), []).append(node)
                        edges.append({'source': file_node['id'], 'target': target, 'relation': 'contains',
                                      'confidence': 'EXTRACTED', 'source_file': str(path), 'source_location': node['source_location']})
                    functions.append((function_ast, target))
                bindings.setdefault(name, []).append((name, scope, target, ast.start_byte, ast.type == 'function_declaration'))

        # Параметр закрывает внешнее имя на всём диапазоне функции.
        for ast in walk(tree.root_node):
            if ast.type not in ('arrow_function', 'function_expression', 'function_declaration', 'method_definition'):
                continue
            parameters = ast.child_by_field_name('parameters') or ast.child_by_field_name('parameter')
            if parameters:
                for parameter in walk(parameters):
                    if parameter.type == 'identifier':
                        bindings.setdefault(text(parameter), []).append((text(parameter), ast, None, ast.start_byte, True))

        for call in walk(tree.root_node):
            if call.type != 'call_expression':
                continue
            function = call.child_by_field_name('function')
            if function is None or function.type != 'identifier':
                continue
            name = text(function)
            candidates = [b for b in bindings.get(name, ()) if b[1].start_byte <= call.start_byte < b[1].end_byte]
            if not candidates:
                continue
            candidates.sort(key=lambda b: b[1].end_byte-b[1].start_byte)
            binding = candidates[0]
            target = binding[2] if binding[4] or binding[3] < call.start_byte else None
            if len(candidates) > 1 and candidates[1][1] == binding[1]:
                target = None
            if any(binding[3] < position < call.start_byte and scope.start_byte <= call.start_byte < scope.end_byte
                   for position, scope in assignments.get(name, ())):
                target = None
            owners = [(ast, nid) for ast, nid in functions if ast.start_byte <= call.start_byte < ast.end_byte]
            owners.sort(key=lambda item: item[0].end_byte-item[0].start_byte)
            owner = owners[0][1] if owners else file_node['id']
            location = f'L{call.start_point[0]+1}'
            # У upstream координаты только до строки. Удаляем лишь рёбра этого
            # файла/имени/строки, а не все совпадения имени в репозитории.
            # Удаление отложено до конца: обход всего списка на каждый вызов был
            # главным источником квадратичной стоимости.
            for edge in removals.get((absolute, location, name + '()'), ()):
                doomed.add(id(edge))
            if target:
                edge = {'source': owner, 'target': target, 'relation': 'calls', 'context': 'call',
                        'confidence': 'EXTRACTED', 'source_file': str(path), 'source_location': location,
                        'adapter': 'lexical-ownership-v1'}
                edges.append(edge)
                register_removal(edge)

    if doomed:
        edges[:] = [edge for edge in edges if id(edge) not in doomed]


def python_parameter_shadows(paths, nodes, edges):
    """Параметр Python не доказывает вызов одноимённой внешней функции.

    Область определяется AST, а не совпадением имени в другом файле. Удаляются
    только calls с конкретным callable-владельцем и координатой вызова.
    Значение параметра и runtime dispatch здесь не восстанавливаются.
    """
    by_file = {}
    by_id = {node['id']: node for node in nodes}
    for node in nodes:
        by_file.setdefault(str(Path(node.get('source_file', '')).resolve()), []).append(node)
    rejected = set()
    for path in paths:
        if path.suffix.lower() != '.py':
            continue
        source, tree = parse(path)
        text = lambda n: source[n.start_byte:n.end_byte].decode('utf-8', 'replace') if n else ''
        local = by_file.get(str(path.resolve()), [])
        for call in walk(tree.root_node):
            function = call.child_by_field_name('function')
            if call.type != 'call' or function is None or function.type != 'identifier':
                continue
            scope = call.parent
            while scope is not None and scope.type not in ('function_definition', 'lambda'):
                scope = scope.parent
            if scope is None:
                continue
            parameters = scope.child_by_field_name('parameters')
            names = set()
            for parameter in parameters.named_children if parameters else []:
                binding = parameter if parameter.type == 'identifier' else parameter.child_by_field_name('name')
                if binding is None and parameter.named_children:
                    binding = parameter.named_children[0]
                if binding is not None and binding.type == 'identifier':
                    names.add(text(binding))
            name = text(function)
            if name not in names:
                continue
            owner_name = text(scope.child_by_field_name('name'))
            owners = [n['id'] for n in local if n.get('_callable')
                      and n.get('source_location') == f'L{scope.start_point[0]+1}'
                      and n.get('label', '').lstrip('.').removesuffix('()') == owner_name]
            if len(owners) == 1:
                rejected.add((owners[0], f'L{call.start_point[0]+1}', name))
    edges[:] = [e for e in edges if not (e.get('relation') == 'calls'
        and (e['source'], e.get('source_location'),
             by_id.get(e['target'], {}).get('label', '').lstrip('.').removesuffix('()')) in rejected)]


def checked_resolvers(paths, per_file, nodes, edges, *, resolvers=None):
    from graphify.resolver_registry import registered_resolvers
    from graphify.rcfile import effective_suffix
    from graphify_extract import measured_phase
    health = {'schema_version': 1, 'pipeline_status': 'SUCCESS', 'extraction_status': 'COMPLETE',
              'files_seen': len(paths), 'parser_errors': [], 'resolver_failures': [], 'skipped_files': []}
    for path, result in zip(paths, per_file):
        if result and result.get('error'):
            error = str(result['error'])
            # Документированный отказ JSON extractor по размеру — пробел входа,
            # не авария pipeline. Прочие ошибки остаются fatal.
            limited = path.suffix.lower() == '.json' and error == 'json file too large to index'
            health['parser_errors'].append({'file': str(path), 'fatal': not limited, 'error': error,
                                           'reason': 'extractor_size_limit' if limited else 'extractor_error'})
        if not result or not result.get('nodes'):
            health['skipped_files'].append(str(path))
        if path.suffix == '.svelte':
            from graphify_bindings import parsed_units
            units = parsed_units(path)
        else:
            parsed = parse(path)
            units = [parsed] if parsed else []
        for _, tree in units:
            for node in walk(tree.root_node):
                if node.type == 'ERROR' or node.is_missing:
                    health['parser_errors'].append({'file': str(path), 'fatal': False, 'error': 'AST_HAS_ERROR',
                        'line': node.start_point[0]+1, 'start_byte': node.start_byte, 'end_byte': node.end_byte})
    active = {effective_suffix(p) for p in paths}
    for resolver in registered_resolvers() if resolvers is None else resolvers:
        if active & resolver.suffixes:
            try:
                with measured_phase(f'resolver:{resolver.name}'):
                    resolver.resolve(per_file, nodes, edges)
            except Exception as error:
                health['resolver_failures'].append({'resolver': resolver.name, 'error': type(error).__name__})
    if resolvers is None:
        from graphify_bindings import constructor_calls, import_occurrences, object_calls, returned_calls
        for adapter in (lexical_calls, python_parameter_shadows, constructor_calls,
                        object_calls, returned_calls, import_occurrences):
            try:
                with measured_phase(f'adapter:{adapter.__name__}'):
                    adapter(paths, nodes, edges)
            except Exception as error:
                health['resolver_failures'].append({'resolver': adapter.__name__, 'error': type(error).__name__})
        try:
            from graphify_identity import protect
            health['source_identity'] = protect(nodes, edges, paths, per_file)
        except RuntimeError as error:
            health['integrity_failures'] = [str(error)]
    if health.get('integrity_failures') or health['skipped_files'] or health['parser_errors'] or health['resolver_failures']:
        health['extraction_status'] = 'PARTIAL'
    fatal = health.get('integrity_failures') or health['resolver_failures'] or any(e['fatal'] for e in health['parser_errors'])
    if fatal:
        health['pipeline_status'] = 'FAILED'
    destination = os.environ.get('GRAPHIFY_EXTRACTION_HEALTH')
    if destination and (resolvers is None or fatal):
        Path(destination).write_text(json.dumps(health, ensure_ascii=False), encoding='utf-8')
    if fatal:
        raise RuntimeError('EXTRACTION_FAILED: см. extraction-health.json')
