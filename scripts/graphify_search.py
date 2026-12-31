"""Детерминированный RU/EN retrieval без генеративной модели и embeddings (D2).

Rank: только полное покрытие значимых term-групп одним узлом; частичное
совпадение common-word — отказ NO_MATCH, а не нерелевантный hit.
Glossary-пары и источники доказательств перечислены в docs/graphify-mcp.md.
"""
import re

# RU → EN expansion. Пары доказаны фактическими терминами графов:
# alias/shadow/handler/constructor/rebound (fixtures C и docs/graphify-mcp.md),
# click/point/mouse/update/controls/step (slider-charts-core SheetSelection,
# slider-charts-ms-office TutorialForm), node/section/document/markdown
# (documentGraph), snapshot/fingerprint/graph (graphify-workspace, runbook).
GLOSSARY = {
    'обработчик': ['handler'], 'обработчика': ['handler'], 'обработчике': ['handler'],
    'нажатие': ['click', 'press'], 'нажатия': ['click', 'press'], 'нажатии': ['click', 'press'],
    'кнопка': ['button'], 'кнопки': ['button'], 'кнопку': ['button'],
    'псевдоним': ['alias'], 'псевдонима': ['alias'], 'псевдонимом': ['alias'],
    'конструктор': ['constructor'], 'конструктора': ['constructor'], 'конструкторе': ['constructor'],
    'переназначение': ['reassign', 'rebound'], 'переназначенный': ['reassign', 'rebound'],
    'переназначенного': ['reassign', 'rebound'], 'переназначением': ['reassign', 'rebound'],
    'затенение': ['shadow'], 'затенения': ['shadow'], 'затенении': ['shadow'],
    'имя': ['name'], 'имени': ['name'], 'именем': ['name'],
    'локальный': ['local'], 'локального': ['local'], 'локальной': ['local'], 'локальному': ['local'], 'локальных': ['local'],
    'получатель': ['receiver'], 'получателя': ['receiver'], 'получателем': ['receiver'],
    'неизвестный': ['unknown'], 'неизвестного': ['unknown'], 'неизвестно': ['unknown'], 'неизвестен': ['unknown'],
    'динамический': ['dynamic'], 'динамического': ['dynamic'], 'динамическому': ['dynamic'],
    'преобразование': ['convert', 'transform'], 'преобразования': ['convert', 'transform'],
    'координаты': ['point', 'coordinate'], 'координат': ['point', 'coordinate'], 'координатами': ['point', 'coordinate'],
    'мышь': ['mouse'], 'мыши': ['mouse'],
    'обновление': ['update'], 'обновления': ['update'], 'обновлении': ['update'], 'обновлением': ['update'],
    'элемент': ['control'], 'элементы': ['control'], 'элементов': ['control'],
    'управление': ['control'], 'управления': ['control'],
    'шаг': ['step'], 'шага': ['step'], 'шаге': ['step'], 'шагу': ['step'],
    'разметка': ['markup'], 'разметки': ['markup'],
    'документ': ['document', 'markdown'], 'документы': ['document', 'markdown'], 'документов': ['document', 'markdown'],
    'узел': ['node'], 'узлы': ['node'], 'узлов': ['node'], 'узлам': ['node'],
    'раздел': ['section'], 'разделы': ['section'], 'разделов': ['section'], 'раздела': ['section'],
    'свежий': ['fresh', 'snapshot'], 'свежесть': ['snapshot', 'fingerprint'], 'свежести': ['snapshot', 'fingerprint'],
    'индекс': ['index', 'graph'], 'индекса': ['index', 'graph'],
    'граф': ['graph'], 'графа': ['graph'], 'графе': ['graph'], 'графу': ['graph'], 'графы': ['graph'],
    'вызов': ['call'], 'вызовы': ['call'], 'вызова': ['call'], 'вызовов': ['call'],
    'внешний': ['outer'], 'внешнего': ['outer'], 'внешняя': ['outer'],
    'фабрика': ['factory'], 'фабрики': ['factory'], 'фабрике': ['factory'], 'фабрику': ['factory'],
    'возвращать': ['return'], 'возвращает': ['return'], 'возвращаемый': ['returned'], 'возвращаемого': ['returned'],
    'сохранение': ['save', 'persist', 'export'], 'сохранить': ['save', 'persist', 'export'], 'сохранения': ['save', 'persist', 'export'],
    'диаграмма': ['chart', 'diagram'], 'диаграммы': ['chart', 'diagram'], 'диаграмму': ['chart', 'diagram'],
    'презентация': ['presentation'], 'презентации': ['presentation'],
    'слайд': ['slide'], 'слайда': ['slide'], 'слайде': ['slide'],
}

# Только служебные слова вопроса; неизвестные предметные термины не удаляются.
STOPWORDS = frozenset(
    'how where what is are the a an to of in for show find me list '
    'как где что это находится покажи показать найти выведи все ли не и в на по для при из о у'.split())


def tokens(text):
    text = re.sub(r'([a-z0-9])([A-Z])', r'\1 \2', str(text))
    return re.findall(r'\w+', text.lower().replace('_', ' '))


PRODUCT = {
    'условное': ['conditional'], 'условного': ['conditional'],
    'форматирование': ['formatting'], 'форматирования': ['formatting'],
    'парсер': ['parser'], 'привязки': ['links'], 'привязка': ['links'],
    'конвертация': ['conversion'], 'установка': ['install', 'setup'],
    'обновление': ['update'], 'регистрация': ['registration'],
    'порт': ['port'], 'сервера': ['server'], 'сервер': ['server'],
}


def rank(nodes, question, limit=5, *, product=True):
    """Узлы (id, attrs), покрывающие ВСЕ term-группы вопроса; иначе пусто.

    Identity (id+label) весит 4, body (description/attributes.text) — 1;
    путь source_file даёт бонус к ранжированию, но сам тему не доказывает.
    """
    terms = set(tokens(question)) - STOPWORDS
    groups = [{term, *GLOSSARY.get(term, []), *(PRODUCT.get(term, []) if product else [])}
              for term in sorted(terms)]
    if not groups:
        return []
    ranked = []
    for node_id, data in nodes:
        identity = set(tokens(str(node_id) + ' ' + str(data.get('label', ''))))
        attributes = data.get('attributes') if isinstance(data.get('attributes'), dict) else {}
        body = set(tokens(str(data.get('description', '')) + ' ' + str(attributes.get('text', ''))))
        location = set(tokens(str(data.get('source_file', ''))))
        matches = [4 if group & identity else 1 if group & body else 0 for group in groups]
        if all(matches):
            score = sum(matches) + sum(bool(group & location) for group in groups)
            ranked.append((score, str(node_id)))
    return [node_id for _, node_id in sorted(ranked, key=lambda item: (-item[0], item[1]))[:limit]]


def retrieve(nodes, question, *, baseline=False):
    q = question.strip().replace('\\', '/')
    path, sep, symbol = q.rpartition('::')
    exact = bool(sep or re.fullmatch(r'[a-zA-Z_$][\w$.]*(?:\(\))?', q, re.ASCII))
    if baseline and not sep and not re.fullmatch(r'[A-Za-z0-9_$.]+(?:\(\))?', q):
        ids = rank(((n['id'], n) for n in nodes), q.removeprefix('search:'), product=False)
        return {'status': 'OK' if ids else 'NO_MATCH', 'ids': ids}
    hits = []
    for n in nodes:
        file = (n.get('source_file') or '').replace('\\', '/')
        label = n.get('label', '').removesuffix('()').lstrip('.')
        if q == n['id']:
            return {'status': 'OK', 'ids': [q]}
        if baseline:
            if (not sep or path == file) and label == symbol.removesuffix('()').lstrip('.'):
                hits.append(n['id'])
        elif q.isdecimal():
            if re.search(rf'(?<!\d){q}(?!\d)', file):
                hits.append(n['id'])
        elif '/' in q and not sep or q.endswith(('.md', '.ts', '.cs', '.py', '.mjs')):
            if file == q:
                hits.append(n['id'])
        elif exact:
            if (not sep or path == file) and label == symbol.removesuffix('()').lstrip('.'):
                hits.append(n['id'])
        elif re.fullmatch(r'[A-Z][A-Z0-9-]*-\d+', q):
            if re.search(rf'(?<![\w-]){q}(?![\w-])', label + ' ' + str(n.get('attributes', {}).get('excerpt', ''))):
                hits.append(n['id'])
    if not baseline and not hits and not exact and not q.isdecimal() and '/' not in q and not re.fullmatch(r'[A-Z][A-Z0-9-]*-\d+', q):
        hits = rank(((n['id'], n) for n in nodes), q.removeprefix('search:'), limit=50)
    else:
        hits.sort(key=lambda i: ('#' in i, i))
    return {'status': 'NO_MATCH' if not hits else 'AMBIGUOUS' if exact and len(hits)>1 else 'OK',
            'ids': hits}


if __name__ == '__main__':
    import json
    import sys
    payload = json.load(sys.stdin)
    print(json.dumps([retrieve(payload['nodes'], question, baseline=payload['baseline'])
                      for question in payload['questions']]))
