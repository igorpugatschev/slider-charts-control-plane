"""Project-local MCP adapter B; upstream и extraction не изменяются."""
import importlib.metadata
import hashlib
from pathlib import Path
import re
from graphify import serve
from graphify_context import ContextPages, bounded_status
from graphify_search import rank

PAGES = ContextPages()
ORIGINAL_QUERY = serve._query_graph_text
ORIGINAL_READ = serve._read_graph


def source_bound_read(graph_path):
    before = hashlib.sha256(Path(graph_path).read_bytes()).hexdigest()
    graph = ORIGINAL_READ(graph_path)
    after = hashlib.sha256(Path(graph_path).read_bytes()).hexdigest()
    if before != after:
        raise RuntimeError('GRAPH_CHANGED_DURING_READ')
    graph.graph['_project_graph_hash'] = after
    return graph


def exact_candidates(graph, question):
    if question in graph:
        return [question]
    path, separator, symbol = question.rpartition('::')
    if not separator:
        symbol = question
    # D2: symbol-маршрут только для ASCII-идентификаторов; C# label '.Known()'
    # нормализуется удалением ведущих точек на обеих сторонах сравнения.
    if not separator and not re.fullmatch(r'[A-Za-z0-9_$.]+(?:\(\))?', symbol):
        return None
    label = symbol.removesuffix('()').lstrip('.')
    return sorted(node for node, attrs in graph.nodes(data=True)
                  if str(attrs.get('label', '')).removesuffix('()').lstrip('.') == label
                  and (not separator or str(attrs.get('source_file', '')).replace('\\', '/') == path.replace('\\', '/')))


def query_adapter(graph, question, *, token_budget=2000, graph_path=None, **kwargs):
    if question.startswith('cursor:'):
        return PAGES.resume(question[7:], graph, graph_path, token_budget)
    if graph_path and graph.graph.get('_project_graph_hash'):
        current = hashlib.sha256(Path(graph_path).read_bytes()).hexdigest()
        if current != graph.graph['_project_graph_hash']:
            return bounded_status('STALE_GRAPH', token_budget)
    # D2: 'search:' — концептуальный маршрут с детерминированным rank
    # (полное покрытие term-групп, иначе отказ). Простой свободный текст
    # без префикса остаётся upstream-маршрутом и не подменяется.
    # D4: необязательный 'profile:<имя>' сужает кандидатов этого же маршрута
    # по аннотации context_profile; фильтр не меняет plain/exact маршруты.
    conceptual = question.startswith('search:')
    profile_scope = None
    if conceptual:
        question = question[7:].strip()
        scoped = re.fullmatch(r'profile:(authored|test|bundled|mirror|all)\s+(.+)', question, re.S)
        if scoped:
            profile_scope, question = scoped.group(1), scoped.group(2).strip()
        elif re.fullmatch(r'profile:\S+', question):
            return bounded_status('NO_MATCH', token_budget,
                                  reason='неизвестный context profile; допустимы authored|test|bundled|mirror|all')
    candidates = None if conceptual else exact_candidates(graph, question)
    if candidates is not None:
        if not candidates:
            return bounded_status('NO_MATCH', token_budget)
        if len(candidates) > 1:
            return bounded_status('AMBIGUOUS', token_budget, candidates=candidates)
        kwargs['seeds'] = candidates
    elif conceptual:
        nodes_view = graph.nodes(data=True)
        if profile_scope and profile_scope != 'all':
            nodes_view = [(node, attrs) for node, attrs in nodes_view
                          if attrs.get('context_profile') == profile_scope]
        seeds = rank(nodes_view, question)
        if not seeds:
            return bounded_status('NO_MATCH', token_budget, reason=(
                f'поисковые термины не найдены (профиль {profile_scope}); смысловая полнота не доказана'
                if profile_scope else 'поисковые термины не найдены; смысловая полнота не доказана'))
        kwargs['seeds'] = seeds
    result = ORIGINAL_QUERY(graph, question, token_budget=token_budget, graph_path=graph_path, **kwargs)
    # Для phrase no-hit/upstream refusal также соблюдать общий бюджет.
    if not result.startswith('{'):
        return bounded_status('NO_MATCH' if result == serve._QUERY_NO_MATCH else 'QUERY_REFUSED', token_budget)
    return result


def install():
    if importlib.metadata.version('graphifyy') != '0.9.102':
        raise RuntimeError('GRAPHIFY_VERSION_MISMATCH: требуется 0.9.102')
    serve._render_query = PAGES.render_query
    serve._query_graph_text = query_adapter
    serve._read_graph = source_bound_read


if __name__ == '__main__':
    install()
    serve._main()
