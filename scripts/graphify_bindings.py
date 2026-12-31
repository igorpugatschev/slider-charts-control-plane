"""Ограниченные source-bound constructor/member bindings, не type inference.

Доказательство: локальный constructor либо однозначный import + lexical alias.
Параметры, mutations, overload ambiguity и произвольные выражения не дают calls.
"""
from pathlib import Path
import re
import importlib
import os
from collections import defaultdict

from graphify_integrity import JS, parse, walk

FUNCTIONS = {'function_declaration', 'function_definition', 'function_expression',
             'arrow_function', 'method_definition', 'method_declaration', 'lambda'}
CLASSES = {'class_declaration', 'class_definition'}
SCOPES = FUNCTIONS | {'program', 'module', 'statement_block', 'block'}


def parsed_units(path):
    """Svelte script scopes раздельны; исходные byte/line offsets сохраняются."""
    if path.suffix != '.svelte':
        parsed = parse(path)
        return [parsed] if parsed else []
    from tree_sitter import Language, Parser
    source = path.read_bytes()
    units = []
    for match in re.finditer(rb'<script\b([^>]*)>(.*?)</script\s*>', source, re.I | re.S):
        masked = bytearray(10 if b == 10 else 32 for b in source)
        start, end = match.span(2)
        masked[start:end] = source[start:end]
        typescript = re.search(rb'\blang\s*=\s*[\'\"](?:ts|typescript)[\'\"]', match[1], re.I)
        module = importlib.import_module('tree_sitter_typescript' if typescript else 'tree_sitter_javascript')
        language = module.language_typescript() if typescript else module.language()
        units.append((bytes(masked), Parser(Language(language)).parse(bytes(masked))))
    return units


def text(source, node):
    return source[node.start_byte:node.end_byte].decode('utf-8', 'replace') if node is not None else ''


def field(node, *names):
    for name in names:
        found = node.child_by_field_name(name)
        if found is not None:
            return found
    return None


def ancestor(node, kinds):
    parent = node.parent
    while parent is not None and parent.type not in kinds:
        parent = parent.parent
    return parent


def local_walk(node):
    yield node
    for child in node.named_children:
        if child.type not in FUNCTIONS | CLASSES:
            yield from local_walk(child)


def pattern_identifiers(model, node):
    """Identifiers, изменяемые assignment pattern; property keys не bindings."""
    if node is None:
        return set()
    if node.type in ('identifier', 'type_identifier', 'shorthand_property_identifier_pattern'):
        return {model.text(node)}
    if node.type in ('member_expression', 'attribute', 'member_access_expression',
                     'subscript_expression', 'element_access_expression'):
        return set()
    if node.type == 'pair_pattern':
        value = field(node, 'value', 'pattern', 'right')
        if value is None and node.named_children:
            value = node.named_children[-1]
        return pattern_identifiers(model, value)
    names = set()
    for child in node.named_children:
        if child.type not in ('property_identifier', 'computed_property_name'):
            names.update(pattern_identifiers(model, child))
    return names


def read_identifiers(model, node):
    """Runtime identifiers, чьи значения входят в выражение или escape."""
    if node is None:
        return set()
    if node.type in ('identifier', 'shorthand_property_identifier'):
        return {model.text(node)}
    if node.type in ('property_identifier', 'type_identifier',
                     'shorthand_property_identifier_pattern'):
        return set()
    names = set()
    for child in node.named_children:
        names.update(read_identifiers(model, child))
    return names


class FileBindings:
    def __init__(self, path, source, tree, nodes):
        self.path, self.source, self.tree, self.nodes = path, source, tree, nodes
        self.ast = list(walk(tree.root_node))
        self.classes = [n for n in self.ast if n.type in CLASSES]
        self._identity_cache = {}
        self._import_cache = {}
        self._parameter_cache = {}
        self._scope_cache = {}
        self._function_declarations = defaultdict(lambda: defaultdict(list))
        for item in self.ast:
            if item.type not in ('function_declaration', 'function_definition'):
                continue
            scope = ancestor(item, SCOPES)
            if scope is not None:
                self._function_declarations[self._node_key(scope)][self.text(field(item, 'name'))].append((item, item))

    @staticmethod
    def _node_key(node):
        return node.start_byte, node.end_byte, node.type

    def _scope_data(self, scope):
        key = self._node_key(scope)
        if key in self._scope_cache:
            return self._scope_cache[key]
        declarations = defaultdict(list)
        for name, entries in self._function_declarations.get(key, {}).items():
            declarations[name].extend(entries)
        mutations = defaultdict(list)
        unsafe = defaultdict(list)
        for item in local_walk(scope):
            if item.type in ('variable_declarator', 'assignment') and ancestor(item, SCOPES) == scope:
                binding = field(item, 'name', 'left')
                if binding is not None and binding.type == 'identifier':
                    value = field(item, 'value', 'right')
                    if value is None and item.type == 'variable_declarator':
                        value = next((node for node in item.named_children if node != binding), None)
                    declarations[self.text(binding)].append((item, value))
            if item.type in ('assignment_expression', 'augmented_assignment_expression',
                             'augmented_assignment', 'update_expression'):
                target = field(item, 'left', 'argument')
                for name in pattern_identifiers(self, target):
                    mutations[name].append(item)
                if target is not None and target.type not in (
                        'identifier', 'type_identifier', 'object_pattern', 'array_pattern'):
                    for name in read_identifiers(self, target):
                        unsafe[name].append(item.start_byte)
            if item.type == 'arguments':
                for argument in item.named_children:
                    for name in read_identifiers(self, argument):
                        unsafe[name].append(item.start_byte)
        result = declarations, mutations, unsafe
        self._scope_cache[key] = result
        return result

    def text(self, node):
        return text(self.source, node)

    def identity(self, ast):
        name = self.text(field(ast, 'name'))
        key = (name, ast.start_point[0])
        if key in self._identity_cache:
            return self._identity_cache[key]
        candidates = [n['id'] for n in self.nodes
                      if n.get('label', '').lstrip('.').removesuffix('()') == name
                      and n.get('source_location') == f'L{ast.start_point[0]+1}']
        result = candidates[0] if len(candidates) == 1 else None
        self._identity_cache[key] = result
        return result

    def parameter_names(self, function):
        key = self._node_key(function)
        if key in self._parameter_cache:
            return self._parameter_cache[key]
        parameters = field(function, 'parameters', 'parameter')
        names = set()
        if parameters is not None and parameters.type == 'identifier':
            names = {self.text(parameters)}
            self._parameter_cache[key] = names
            return names
        for item in parameters.named_children if parameters is not None else []:
            binding = item if item.type == 'identifier' else field(item, 'name', 'pattern')
            if binding is None and item.named_children:
                binding = item.named_children[0]
            if binding is not None and binding.type in ('identifier', 'type_identifier'):
                names.add(self.text(binding))
        self._parameter_cache[key] = names
        return names

    def declarations(self, name, scope):
        declarations, _, _ = self._scope_data(scope)
        return declarations.get(name, [])

    def mutations(self, name, scope, start, end):
        _, mutations, _ = self._scope_data(scope)
        return [node for node in mutations.get(name, []) if start < node.start_byte < end]

    def unsafe_before(self, name, scope, end):
        _, _, unsafe = self._scope_data(scope)
        return any(position < end for position in unsafe.get(name, []))

    def binding(self, name, site):
        """Найденный неизвестный binding закрывает внешнее имя, не fallback."""
        scope = ancestor(site, SCOPES)
        while scope is not None:
            if scope.type in FUNCTIONS and name in self.parameter_names(scope):
                return True, None
            declarations = self.declarations(name, scope)
            if declarations:
                if len(declarations) != 1:
                    return True, None
                declaration, value = declarations[0]
                hoisted = declaration.type in ('function_declaration', 'function_definition')
                if not hoisted and declaration.start_byte >= site.start_byte:
                    return True, None
                mutations = self.mutations(name, scope, -1 if hoisted else declaration.start_byte, site.start_byte)
                return True, None if mutations else value
            # Импорт — тоже binding: запись закрывает внешний proof даже без
            # variable_declarator. Не переходить к исходному import/классу.
            if self.mutations(name, scope, -1, site.start_byte):
                return True, None
            scope = ancestor(scope, SCOPES)
        return False, None

    def namespace(self, ast):
        parent = ancestor(ast, {'namespace_declaration', 'file_scoped_namespace_declaration'})
        return self.text(field(parent, 'name')) if parent is not None else ''

    def imported(self, name):
        if name in self._import_cache:
            return self._import_cache[name]
        result = None
        for item in self.ast:
            if item.type == 'import_specifier':
                original, alias = field(item, 'name'), field(item, 'alias')
                if self.text(alias or original) == name:
                    statement = ancestor(item, {'import_statement'})
                    result = self.text(field(statement, 'source')).strip('\'"'), self.text(original)
                    break
            if item.type == 'import_from_statement':
                module = field(item, 'module_name')
                for child in item.named_children:
                    if child == module:
                        continue
                    original = field(child, 'name') if child.type == 'aliased_import' else child
                    alias = field(child, 'alias') if child.type == 'aliased_import' else child
                    if self.text(alias) == name:
                        result = self.text(module), self.text(original)
                        break
                if result is not None:
                    break
            if item.type == 'using_directive':
                alias = field(item, 'name')
                if self.text(alias) == name:
                    target = next((n for n in item.named_children if n != alias), None)
                    result = None, self.text(target)
                    break
        self._import_cache[name] = result
        return result


class ConstructorIndex:
    """Однократный межфайловый индекс; lexical-фильтры остаются в resolver."""
    def __init__(self, models):
        self.by_stem = {}
        self.csharp_classes = {}
        self.model_paths = []
        for model in models:
            self.model_paths.append(model.path)
            self.by_stem.setdefault(model.path.with_suffix(''), []).append(model)
            for klass in model.classes:
                name = model.text(field(klass, 'name'))
                self.csharp_classes.setdefault((model.namespace(klass), name), []).append((model, klass))


def class_binding(model, expression, site, index, seen=None):
    """Однозначный lexical constructor; неизвестное выражение не угадывается."""
    seen = set() if seen is None else seen
    if expression is None or expression.type not in ('identifier', 'type_identifier', 'qualified_name'):
        return None
    name = model.text(expression)
    key = (str(model.path), name, site.start_byte)
    if key in seen:
        return None
    found, value = model.binding(name, site)
    if found:
        return class_binding(model, value, value or site, index, seen | {key}) if value is not None else None
    imported = model.imported(name)
    candidates = []
    if imported:
        module, original = imported
        if module is None:
            namespace, _, simple = original.rpartition('.')
            candidates = index.csharp_classes.get((namespace, simple), [])
        else:
            base = model.path.parent / module.replace('.', '/') if model.path.suffix == '.py' else model.path.parent / module
            for other in index.by_stem.get(base.resolve(), []):
                if other.path.with_suffix('') == base.resolve():
                    candidates.extend((other, c) for c in other.classes if other.text(field(c, 'name')) == original)
    else:
        namespace = model.namespace(site)
        candidates = [(model, c) for c in model.classes if model.text(field(c, 'name')) == name
                       and model.namespace(c) == namespace
                       and (ancestor(c, SCOPES) is None or
                            ancestor(c, SCOPES).start_byte <= site.start_byte < ancestor(c, SCOPES).end_byte)
                      and (ancestor(c, FUNCTIONS) is None or
                           ancestor(c, FUNCTIONS).start_byte <= site.start_byte < ancestor(c, FUNCTIONS).end_byte)]
    return candidates[0] if len(candidates) == 1 else None


def constructed(model, expression, site, index):
    if expression is None:
        return None
    if expression.type in ('new_expression', 'object_creation_expression'):
        return class_binding(model, field(expression, 'constructor', 'type'), site, index)
    if model.path.suffix == '.py' and expression.type == 'call':
        return class_binding(model, field(expression, 'function'), site, index)
    if expression.type == 'identifier':
        found, value = model.binding(model.text(expression), site)
        if found and value is not None:
            return constructed(model, value, value, index)
    return None


def method_target(model, klass, name, index, seen=None):
    seen = set() if seen is None else seen
    key = (str(model.path), klass.start_byte)
    if key in seen:
        return None
    body = field(klass, 'body')
    methods = [n for n in body.named_children if n.type in FUNCTIONS and model.text(field(n, 'name')) == name] if body else []
    if methods:
        return model.identity(methods[0]) if len(methods) == 1 else None
    bases = field(klass, 'superclasses')
    if bases is None:
        container = next((n for n in klass.named_children if n.type in ('class_heritage', 'base_list')), None)
        if container is not None:
            bases = container
    if bases is None:
        return None
    names = [n for n in walk(bases) if n.type in ('identifier', 'type_identifier')]
    if len(names) != 1:
        return None
    parent = class_binding(model, names[0], klass, index)
    return method_target(*parent, name, index, seen | {key}) if parent else None


def binding_models(paths, nodes):
    resolved = {}

    def canonical(value):
        key = str(value)
        if key not in resolved:
            resolved[key] = Path(value).resolve()
        return resolved[key]

    by_file = {}
    for node in nodes:
        by_file.setdefault(str(canonical(node.get('source_file', ''))), []).append(node)
    models = []
    for path in paths:
        canonical_path = canonical(path)
        if path.suffix not in JS | {'.py', '.cs', '.svelte'}:
            continue
        for source, tree in parsed_units(path):
            if not tree.root_node.has_error:
                models.append(FileBindings(canonical_path, source, tree,
                                           by_file.get(str(canonical_path), [])))
    return models


def canonical_source(value, root, cache=None):
    if not isinstance(value, str) or not value:
        return None
    source = Path(value)
    if not source.is_absolute():
        source = root / source
    key = str(source)
    if cache is not None and key in cache:
        return cache[key]
    result = os.path.normcase(str(source.resolve()))
    if cache is not None:
        cache[key] = result
    return result


def occurrence_key(edge, root, canonical_cache=None):
    source_byte = edge.get('source_byte')
    source_file = canonical_source(edge.get('source_file'), root, canonical_cache)
    if source_file is None or not isinstance(source_byte, int) or isinstance(source_byte, bool):
        return None
    return edge.get('source'), edge.get('target'), source_file, source_byte


def constructor_calls(paths, nodes, edges):
    models = binding_models(paths, nodes)
    index = ConstructorIndex(models)
    common = Path(os.path.commonpath([str(model_path) for model_path in index.model_paths])) if index.model_paths else Path.cwd()
    source_root = common.parent if common in set(index.model_paths) else common
    canonical_cache = {str(model_path): os.path.normcase(str(model_path))
                       for model_path in index.model_paths}
    by_site = {}
    for edge in edges:
        if edge.get('relation') == 'calls':
            key = occurrence_key(edge, source_root, canonical_cache)
            if key is not None:
                by_site.setdefault(key, []).append(edge)
    removed = set()
    for model in models:
        for call in model.ast:
            if call.type not in ('call_expression', 'call', 'invocation_expression'):
                continue
            function = field(call, 'function')
            if function is None or function.type not in ('member_expression', 'attribute', 'member_access_expression'):
                continue
            receiver = field(function, 'object', 'expression')
            member = field(function, 'property', 'attribute', 'name')
            if receiver is not None and receiver.type == 'identifier' and unsafe_object(model, receiver, call):
                continue
            klass = constructed(model, receiver, call, index)
            owner_ast = ancestor(call, FUNCTIONS)
            owner = model.identity(owner_ast) if owner_ast is not None else None
            target = method_target(*klass, model.text(member), index) if klass else None
            if not owner or not target:
                continue
            location = f'L{call.start_point[0]+1}'
            site = (owner, target,
                    canonical_source(str(model.path), source_root, canonical_cache),
                    call.start_byte)
            existing = by_site.get(site, [])
            extracted = [edge for edge in existing if edge.get('confidence') == 'EXTRACTED']
            removed.update(id(edge) for edge in existing if edge.get('confidence') != 'EXTRACTED')
            if not extracted:
                edge = {'source': owner, 'target': target, 'relation': 'calls', 'context': 'call',
                    'confidence': 'EXTRACTED', 'source_file': str(model.path), 'source_location': location,
                    'source_byte': call.start_byte, 'adapter': 'constructor-binding-v1'}
                edges.append(edge)
                extracted = [edge]
            by_site[site] = extracted
    if removed:
        edges[:] = [edge for edge in edges if id(edge) not in removed]


def callable_property(model, prop, owner, nodes, edges):
    key, value = field(prop, 'key'), field(prop, 'value')
    if key is None or value is None or key.type not in ('identifier', 'property_identifier'):
        return None
    if value.type not in ('arrow_function', 'function_expression'):
        return None
    name = model.text(key)
    nid = f'{owner}__property_{prop.start_byte}'
    matches = [n['id'] for n in model.nodes if n['id'] == nid]
    if len(matches) > 1:
        return None
    if matches:
        return matches[0]
    node = {'id': nid, 'label': name + '()', 'source_file': str(model.path),
            'source_location': f'L{prop.start_point[0]+1}', '_callable': True,
            'file_type': 'code', 'adapter': 'object-property-v1'}
    nodes.append(node)
    model.nodes.append(node)
    edges.append({'source': owner, 'target': nid, 'relation': 'contains', 'confidence': 'EXTRACTED',
                  'source_file': str(model.path), 'source_location': node['source_location']})
    return nid


def emit_call(model, call, owner, target, edges, possible=False):
    edges.append({'source': owner, 'target': target, 'relation': 'possible_calls' if possible else 'calls',
                  'context': 'dynamic_dispatch' if possible else 'call',
                  'confidence': 'INFERRED' if possible else 'EXTRACTED',
                  'source_file': str(model.path), 'source_location': f'L{call.start_point[0]+1}',
                  'source_byte': call.start_byte, 'adapter': 'bounded-callable-v1'})


def unsafe_object(model, receiver, call):
    """Без межпроцедурного dataflow неизвестная передача/запись закрывает proof."""
    name = model.text(receiver)
    scope = ancestor(call, FUNCTIONS) or model.tree.root_node
    return model.unsafe_before(name, scope, call.start_byte)


def object_calls(paths, nodes, edges):
    for model in binding_models(paths, nodes):
        if model.path.suffix not in JS | {'.svelte'}:
            continue
        for call in model.ast:
            if call.type != 'call_expression':
                continue
            function = field(call, 'function')
            if function is None or function.type not in ('member_expression', 'subscript_expression'):
                continue
            receiver = field(function, 'object')
            if receiver is None or receiver.type != 'identifier':
                continue
            found, value = model.binding(model.text(receiver), call)
            if not found or value is None or value.type != 'object':
                continue
            owner_ast = ancestor(call, FUNCTIONS)
            owner = model.identity(owner_ast) if owner_ast is not None else None
            if owner is None:
                continue
            dynamic = function.type == 'subscript_expression'
            name = model.text(field(function, 'property'))
            unsafe = unsafe_object(model, receiver, call)
            for prop in value.named_children:
                if prop.type != 'pair' or not dynamic and model.text(field(prop, 'key')) != name:
                    continue
                target = callable_property(model, prop, owner, nodes, edges)
                if target and not unsafe:
                    emit_call(model, call, owner, target, edges, possible=dynamic)


def returned_property(model, prop):
    """Summary ссылается только на однозначный неизменённый callable."""
    shorthand = prop.type == 'shorthand_property_identifier'
    key, value = (prop, prop) if shorthand else (field(prop, 'key'), field(prop, 'value'))
    if value is None or value.type not in ('identifier', 'shorthand_property_identifier'):
        return None
    name = model.text(value)
    bound, literal = model.binding(name, value)
    if bound and (literal is None or literal.type not in
                  ('arrow_function', 'function_expression', 'function_declaration')):
        return None
    candidates = [n['id'] for n in model.nodes if n.get('_callable') and n.get('label') == name + '()']
    changed = any(n.type in ('assignment_expression', 'update_expression')
                  and model.text(field(n, 'left', 'argument')) == name for n in model.ast)
    if len(candidates) != 1 or changed:
        return None
    return model.text(key), candidates[0]


def factory_return_object(model, fn):
    if fn.type != 'function_declaration' or any(c.type == 'async' for c in fn.children):
        return None
    parameters, body = field(fn, 'parameters'), field(fn, 'body')
    if parameters is None or parameters.named_children or body is None:
        return None
    name = model.text(field(fn, 'name'))
    declarations = model.declarations(name, model.tree.root_node)
    if len(declarations) != 1 or any(n.type in ('assignment_expression', 'update_expression')
            and model.text(field(n, 'left', 'argument')) == name for n in model.ast):
        return None
    returns = [n for n in local_walk(body) if n.type == 'return_statement']
    if len(returns) != 1 or returns[0].parent != body or len(returns[0].named_children) != 1:
        return None
    obj = returns[0].named_children[0]
    return obj if obj.type == 'object' else None


def factory_summaries(model):
    factories = {}
    for fn in model.tree.root_node.named_children:
        obj = factory_return_object(model, fn)
        if obj is None:
            continue
        summary = {}
        for prop in obj.named_children:
            proved = returned_property(model, prop)
            if proved is None or proved[0] in summary:
                summary = {}
                break
            summary[proved[0]] = proved[1]
        if summary:
            factories[model.text(field(fn, 'name'))] = (fn, summary)
    return factories


def factory_destructuring(model, declaration, factories):
    """Проверить const shape, zero-arg call и тождество lexical factory."""
    if declaration.type != 'variable_declarator':
        return None
    pattern, value = field(declaration, 'name'), field(declaration, 'value')
    if pattern is None or pattern.type != 'object_pattern' or value is None or value.type != 'call_expression':
        return None
    if not any(n.type == 'const' for n in declaration.parent.children):
        return None
    factory = factories.get(model.text(field(value, 'function')))
    arguments = field(value, 'arguments')
    if factory is None or arguments is None or arguments.named_children:
        return None
    found, binding = model.binding(model.text(field(value, 'function')), value)
    if not found or binding != factory[0]:
        return None
    owner_ast = ancestor(declaration, FUNCTIONS)
    owner = model.identity(owner_ast) if owner_ast is not None else None
    return (pattern, factory[1], owner_ast, owner) if owner else None


def returned_alias(model, prop, summary, owner_ast):
    shorthand = prop.type == 'shorthand_property_identifier_pattern'
    key, alias = (prop, prop) if shorthand else (field(prop, 'key'), field(prop, 'value'))
    name, target = model.text(alias), summary.get(model.text(key))
    if not target or not name or name in model.parameter_names(owner_ast):
        return None
    if model.mutations(name, owner_ast, -1, owner_ast.end_byte):
        return None
    return name, target


def returned_callsite(model, call, declaration, name):
    if call.type != 'call_expression' or call.start_byte <= declaration.end_byte:
        return False
    if model.text(field(call, 'function')) != name:
        return False
    declaration_scope = ancestor(declaration, SCOPES)
    scope = ancestor(call, SCOPES)
    while scope is not None:
        if model.declarations(name, scope):
            return False
        if scope == declaration_scope:
            return True
        scope = ancestor(scope, SCOPES)
    return False


def emit_returned_calls(model, declaration, proof, edges):
    pattern, summary, owner_ast, owner = proof
    for prop in pattern.named_children:
        alias = returned_alias(model, prop, summary, owner_ast)
        if alias is None:
            continue
        name, target = alias
        for call in local_walk(owner_ast):
            if returned_callsite(model, call, declaration, name):
                emit_call(model, call, owner, target, edges)


def returned_calls(paths, nodes, edges):
    """Summary → lexical factory binding → alias/callsite; не runtime dataflow."""
    for model in binding_models(paths, nodes):
        if model.path.suffix not in JS | {'.svelte'}:
            continue
        factories = factory_summaries(model)
        for declaration in model.ast:
            proof = factory_destructuring(model, declaration, factories)
            if proof:
                emit_returned_calls(model, declaration, proof, edges)


def import_occurrences(paths, nodes, edges):
    """Сохраняет каждое Svelte import declaration, не dedupe по source/target.

    Coarse rescue-рёбра получают координаты только при точном совпадении
    количества с source AST. Несопоставимые случаи остаются без догадки.
    """
    import graphify.extract as engine
    by_id = {n['id']: n for n in nodes}
    for path in paths:
        if path.suffix != '.svelte':
            continue
        sites = {}
        aliases = engine._load_tsconfig_aliases(path.parent)
        base = engine._load_tsconfig_base_url(path.parent)
        for source, tree in parsed_units(path):
            for statement in walk(tree.root_node):
                if statement.type != 'import_statement':
                    continue
                module = field(statement, 'source')
                if module is None:
                    continue
                raw = text(source, module).strip('\'"')
                resolution = engine._resolve_rescued_specifier(path, raw, aliases, base)
                if resolution is None:
                    continue
                target_id, stub_file, resolved_file, _ = resolution
                targets = [nid for nid, node in by_id.items() if nid == target_id
                           or resolved_file is not None and node.get('source_file') == str(resolved_file)
                           and node.get('label') == Path(resolved_file).name
                           or resolved_file is None and node.get('source_file') == stub_file
                           and node.get('type') == 'module']
                if len(targets) == 1:
                    sites.setdefault(targets[0], []).append((statement.start_byte, f'L{statement.start_point[0]+1}'))
        for target, occurrences in sites.items():
            coarse = [e for e in edges if e.get('relation') == 'imports_from'
                      and e['target'] == target and e.get('source_file') == str(path)
                      and not e.get('source_location')]
            if len(coarse) != len(occurrences):
                continue
            for edge, (byte, line) in zip(coarse, sorted(occurrences)):
                edge.update(source_byte=byte, source_location=line,
                            producers=['svelte-rescue', 'source-ast-coordinate'],
                            adapter='import-occurrence-v1')
                # Сливать producers можно только для единственного AST site этой
                # строки и того же source/target. Разные declarations сохраняются.
                same_site = [e for e in edges if e is not edge and e not in coarse
                             and e.get('relation') == 'imports_from'
                             and e.get('source') == edge.get('source')
                             and e.get('target') == target
                             and e.get('source_file') == str(path)
                             and e.get('source_location') == line
                             and e.get('context') == 'import'
                             and e.get('confidence') == 'EXTRACTED']
                if len(same_site) == 1 and sum(site_line == line for _, site_line in occurrences) == 1:
                    ast_edge = same_site[0]
                    ast_edge.update(source_byte=byte, adapter='import-occurrence-v1',
                                    producers=['source-ast', 'svelte-rescue', 'source-ast-coordinate'])
                    edges.remove(edge)
