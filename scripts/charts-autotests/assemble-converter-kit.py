"""Собрать конвертерный PPTX из настоящих сохранённых Р-7 объектов.

OLE, модели, изображения и геометрия копируются без изменения. Меняются
только OPC relationships; добавляется подпись сценария обычным текстом.
Это сборка QA-fixture, а не имитация конвертации продукта.
"""
import argparse
import hashlib
import json
import posixpath
import re
import runpy
import zipfile
from pathlib import Path
import xml.etree.ElementTree as ET
from xml.sax.saxutils import escape

helpers = runpy.run_path(str(Path(__file__).with_name('inventory-converter-fixtures.py')))
models = helpers['models']
ROOT = helpers['ROOT']
P = 'http://schemas.openxmlformats.org/presentationml/2006/main'
R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
PKG = 'http://schemas.openxmlformats.org/package/2006/relationships'
CT = 'http://schemas.openxmlformats.org/package/2006/content-types'
ET.register_namespace('p', P)
ET.register_namespace('r', R)

TYPES = [
    ('bar','Гистограмма с накоплением'), ('100percent','100% гистограмма'),
    ('waterfall','Каскадная'), ('waterfallDesc','Каскадная по убыванию'),
    ('groupedBar','Гистограмма с группировкой'), ('mekko','Мекко 100%'),
    ('mekkoNonPercent','Мекко с единицами'), ('compositeBar','Комбинированная'),
    ('compositeGroupedBar','Комбинированная с группировкой'), ('butterflyBar','Бабочка'),
    ('line','Линейная'), ('areaUnstacked','Области'), ('area','Области с накоплением'),
    ('100percentArea','100% области'), ('bubble','Пузырьковая'),
    ('scatter','Точечная'), ('pie','Круговая'), ('doughnut','Кольцевая'),
    ('radar','Радар'), ('gantt','Гант'),
]
CASES = [
    ('Оформление столбцов', 'bar-visual-free-column-styling.pptx'),
    ('Заливка и её сохранение', 'bar-fill-persistence-*.pptx'),
    ('Малые сегменты и скругления', 'bar-rounded-small-segments-*.pptx'),
    ('Размеры и скругления', 'bar-rounded-geometry-dependency-*.pptx'),
    ('Скругления 100%', '100percent-rounded-selection-*.pptx'),
    ('Оси, легенда и таблица', 'bar-visual-free-axes-legend-table.pptx'),
    ('100%: оси, легенда и таблица', '100percent-visual-axes-legend-table.pptx'),
    ('Разрыв шкалы', 'bar-scale-break-decision-*.pptx'),
    ('Подписи осей', 'groupedBar-axis-label-layout-*.pptx'),
    ('Состав меток', 'groupedBar-label-composition-*.pptx'),
    ('Свободная метка: несколько точек', 'free-label-line-2-*.pptx'),
    ('Оформление линейных сегментов', 'line-segment-4-*.pptx'),
    ('Легенда: четыре ряда', 'line-legend-4-*.pptx'),
    ('Стрелка разницы уровней', 'line-arrow-native-line-2-level-positive-*.pptx'),
    ('Стрелка общей разницы', 'line-arrow-native-line-2-total-positive-*.pptx'),
    ('Аннотации', 'bar-visual-free-annotations.pptx'),
    ('Сетка', '100percent-grid-*.pptx'),
    ('100%: граничные значения', '100percent-visual-data-boundaries.pptx'),
    ('Ноль и отрицательные значения', 'bar-visual-free-data-boundaries.pptx'),
    ('Обычные формулы: арифметика', 'formula-entry-native-BAR-024-arithmetic-*.pptx'),
    ('Обычные формулы: СУММ()', 'formula-entry-native-BAR-024-ru-sum-*.pptx'),
    ('Таблица: выравнивание', 'table-alignment-1-*.pptx'),
    ('Таблица: шрифт', 'table-font-*.pptx'),
    ('Таблица: размер', 'table-resize-*.pptx'),
    ('Гант: даты задач', 'gantt-date-selection-1-*.pptx'),
    ('Гант: даты вех', 'milestone-date-1-*.pptx'),
    ('Гант: оформление вех', 'milestone-marker-1-*.pptx'),
    ('Вертикально вниз', 'bar-free-regression-*.pptx#down'),
    ('Горизонтально влево', 'bar-free-regression-*.pptx#left'),
    ('Даты и время', 'bar-xlsx-datetime-*.pptx'),
    ('Числовые форматы', 'bar-xlsx-format-matrix-*.pptx'),
    ('Стрелка: уменьшение значений', 'line-arrow-native-line-2-total-signed-*.pptx'),
    ('Стрелка: равные итоги', 'line-arrow-native-line-2-total-equal-*.pptx'),
]

def sha(data):
    return hashlib.sha256(data).hexdigest()

def relpath(part):
    return posixpath.join(posixpath.dirname(part), '_rels', posixpath.basename(part)+'.rels')

def resolve(part, target):
    return target.lstrip('/') if target.startswith('/') else posixpath.normpath(posixpath.join(posixpath.dirname(part), target))

def pick(pattern):
    pattern, _, direction = pattern.partition('#')
    for file in sorted(ROOT.glob(pattern), reverse=True):
        found = list(models(file))
        if direction:
            found = [(s,m) for s,m in found if m.get('chartOptions',{}).get('direction') == direction]
        if found:
            # Максимально содержательная сохранённая модель; пустой PPTX исключён.
            slide, model = max(found, key=lambda x: len(json.dumps(x[1])))
            return file, slide, model
    raise ValueError('Нет сохранённого OLE для '+pattern)

def closure(archive, start):
    todo, found = [start], set()
    while todo:
        part = todo.pop()
        if part in found:
            continue
        if part not in archive:
            raise ValueError('Не найден связанный part: '+part)
        found.add(part)
        rp = relpath(part)
        if rp in archive:
            found.add(rp)
            for rel in ET.fromstring(archive[rp]):
                if rel.get('TargetMode') != 'External':
                    todo.append(resolve(part, rel.attrib['Target']))
    return found

def add_caption(xml, number, title):
    ids = [int(i) for i in re.findall(r'<p:cNvPr\b[^>]*\bid="(\d+)"', xml)]
    sid = max(ids, default=1)+1
    caption = f'''<p:sp><p:nvSpPr><p:cNvPr id="{sid}" name="QA {number:02d}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="250000" y="150000"/><a:ext cx="11600000" cy="500000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/><a:ln><a:noFill/></a:ln></p:spPr><p:txBody><a:bodyPr wrap="none"/><a:lstStyle/><a:p><a:r><a:rPr lang="ru-RU" sz="1800"><a:solidFill><a:srgbClr val="253349"/></a:solidFill><a:latin typeface="Arial"/><a:cs typeface="Arial"/></a:rPr><a:t>{escape(f'{number:02d}. {title}')}</a:t></a:r><a:endParaRPr lang="ru-RU" sz="1800"/></a:p></p:txBody></p:sp>'''
    assert '</p:spTree>' in xml
    return xml.replace('</p:spTree>', caption+'</p:spTree>', 1).encode('utf-8')

def build(output):
    selected = [(name, *pick('chart-family-'+typ+'-*.pptx')) for typ, name in TYPES]
    selected += [(name, *pick(pattern)) for name, pattern in CASES]
    with zipfile.ZipFile(selected[0][1]) as source:
        out = {n:source.read(n) for n in source.namelist()}
    pres = ET.fromstring(out['ppt/presentation.xml'])
    sldids = pres.find('{'+P+'}sldIdLst')
    assert sldids is not None
    sldids.clear()
    masters = pres.find('{'+P+'}sldMasterIdLst')
    assert masters is not None
    prels = ET.fromstring(out['ppt/_rels/presentation.xml.rels'])
    for rel in list(prels):
        if rel.get('Type', '').endswith('/slide'):
            prels.remove(rel)
    cts = ET.fromstring(out['[Content_Types].xml'])
    defaults = {e.get('Extension'):e.get('ContentType') for e in cts if e.tag.endswith('Default')}
    records = []
    nextmaster = max(int(m.attrib['id']) for m in masters)+1
    for i, (title, file, slide, model) in enumerate(selected, 1):
        with zipfile.ZipFile(file) as source:
            archive = {n:source.read(n) for n in source.namelist()}
        parts = closure(archive, slide)
        def mapped(n):
            if n == slide:
                return f'ppt/slides/slide{i}.xml'
            directory, basename = posixpath.split(n)
            if '/_rels/' in n:
                return relpath(mapped(n.replace('/_rels/', '/').removesuffix('.rels')))
            return posixpath.join(directory, f'qa{i:02d}_{basename}')
        types = ET.fromstring(archive['[Content_Types].xml'])
        for element in types:
            if element.tag.endswith('Default'):
                ext, content = element.attrib['Extension'], element.attrib['ContentType']
                if ext in defaults and defaults[ext] != content:
                    raise ValueError('Несовместимые content types для '+ext)
                if ext not in defaults:
                    ET.SubElement(cts, '{'+CT+'}Default', Extension=ext, ContentType=content)
                    defaults[ext] = content
            else:
                name = element.attrib['PartName'].lstrip('/')
                if name in parts:
                    for previous in list(cts):
                        if previous.get('PartName') == '/'+mapped(name):
                            cts.remove(previous)
                    ET.SubElement(cts, '{'+CT+'}Override', PartName='/'+mapped(name), ContentType=element.attrib['ContentType'])
        for part in parts:
            data = archive[part]
            if '/_rels/' in part:
                owner = part.replace('/_rels/', '/').removesuffix('.rels')
                rels = ET.fromstring(data)
                for rel in rels:
                    if rel.get('TargetMode') != 'External':
                        rel.set('Target', posixpath.relpath(mapped(resolve(owner, rel.attrib['Target'])), posixpath.dirname(mapped(owner))))
                ET.register_namespace('', PKG)
                data = ET.tostring(rels, encoding='utf-8', xml_declaration=True)
            elif part == slide:
                data = add_caption(data.decode('utf-8'), i, title)
            out[mapped(part)] = data
        rid = f'qaSlide{i}'
        ET.SubElement(prels, '{'+PKG+'}Relationship', Id=rid, Type=R+'/slide', Target=posixpath.relpath(mapped(slide),'ppt'))
        ET.SubElement(sldids, '{'+P+'}sldId', id=str(255+i), attrib={'{'+R+'}id':rid})
        for master in sorted(p for p in parts if re.fullmatch(r'ppt/slideMasters/[^/]+\.xml',p)):
            mrid = f'qaMaster{i}_{nextmaster}'
            ET.SubElement(prels, '{'+PKG+'}Relationship', Id=mrid, Type=R+'/slideMaster', Target=posixpath.relpath(mapped(master),'ppt'))
            ET.SubElement(masters, '{'+P+'}sldMasterId', id=str(nextmaster), attrib={'{'+R+'}id':mrid})
            nextmaster += 1
        opaque = {mapped(p):sha(archive[p]) for p in parts if p.startswith(('ppt/embeddings/','ppt/media/'))}
        for p, digest in opaque.items():
            assert sha(out[p]) == digest
        records.append({'slide':i,'title':title,'chartType':model['chartType'],'source':file.name,'sourceSlide':slide,'sourceSha256':sha(file.read_bytes()),'modelSha256':sha(json.dumps(model,sort_keys=True,ensure_ascii=False).encode()),'model':model,'preservedBinarySha256':opaque})
    out['ppt/presentation.xml'] = ET.tostring(pres,encoding='utf-8',xml_declaration=True)
    ET.register_namespace('', PKG)
    out['ppt/_rels/presentation.xml.rels'] = ET.tostring(prels,encoding='utf-8',xml_declaration=True)
    ET.register_namespace('', CT)
    out['[Content_Types].xml'] = ET.tostring(cts,encoding='utf-8',xml_declaration=True)
    # Проверить все внутренние relationships, включая скопированные layout/master.
    for name, data in out.items():
        if name.endswith('.rels'):
            owner = '' if name == '_rels/.rels' else name.replace('/_rels/','/').removesuffix('.rels')
            for rel in ET.fromstring(data):
                if rel.get('TargetMode') != 'External':
                    target = resolve(owner,rel.attrib['Target'])
                    if target not in out:
                        raise ValueError(f'{name}: отсутствует {target}')
        if name.endswith(('.xml','.rels')):
            ET.fromstring(data)
    output.parent.mkdir(parents=True,exist_ok=True)
    if output.exists():
        raise FileExistsError(output)
    with zipfile.ZipFile(output,'w',zipfile.ZIP_DEFLATED) as z:
        for name,data in out.items():
            z.writestr(name,data)
    manifest = {'file':output.name,'sha256':sha(output.read_bytes()),'slideCount':len(records),'source':'Р-7 Windows, сохранённые QA-примеры; сборка OPC без изменения OLE','checks':{'xml':'PASS','internalRelationships':'PASS','opaqueOleAndImages':'PASS'},'slides':records}
    output.with_suffix('.manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
    checklist = ['# Проверка конвертера Slider Diagram', '', f'В презентации {len(records)} слайдов: 20 пользовательских типов и дополнительные настройки.', '', 'Это исходник Р-7 Windows. Работайте с копиями. После каждого преобразования сохраните отдельный PPTX, полностью закройте приложение и откройте его повторно.', '', 'Для каждого слайда: сравнить вид с исходником; открыть редактор Slider; проверить тип, данные и настройки; изменить одно значение (или дату задачи Ганта), сохранить и повторно открыть. Присутствие картинки без редактируемой модели не считается успешной конвертацией.', '', 'Маршруты: Р-7 Windows → MS Office Windows → Р-7 Windows; Р-7 Windows → MS Office Mac → Р-7 Windows; Р-7 Windows → Р-7 Mac → Р-7 Windows.', '', 'Не списывать исходные ошибки на конвертер: сравнивать до/после. Малое скругление зависит от размеров сегмента; формулы в 100%= не поддерживаются. Embedded fonts не являются обязательным критерием этого релиза. В некоторых исходных примерах возможен водяной знак FREE. Внешние XLSX-пути на другом ПК требуют перепривязки; сначала проверить сохранность уже импортированных данных.', '', '| Слайд | Проверка | Тип | Результат Windows | Результат Mac |', '| --- | --- | --- | --- | --- |']
    checklist += [f"| {r['slide']:02d} | {r['title']} | {r['chartType']} | | |" for r in records]
    checklist += ['', 'Полная исходная модель каждого слайда находится в manifest.json. Это эталон сохранности данных/настроек, а не заявление, что исходная реализация всех настроек корректна. Слайды формул могут уже иметь известное расхождение числа и отображения в Р-7 (BAR-024). Не считать его новой ошибкой конвертации. Сначала сравнить выражение, вычисленное число и вид в исходнике.', '', 'Числовая граница 100%= присутствует в модели слайда «Скругления 100%»: stacksSum начинается с 10, 35, 10, 35. Ориентации up/down/left/right представлены исходными моделями. Оформление столбцов включает #27AE60, alpha65, градиент135°, diagonallyUp, контур #EB5757 и тень regular. Эти настройки проверять по исходнику и manifest.', '', 'Дополнительно: выполнить конвертацию повторно, проверить отсутствие дубликатов и потери объектов. Для отрицательного контроля обычный текст заголовков должен остаться текстом. Проверка пустого/повреждённого файла выполняется отдельно, исходный эталон не портить.', '', 'Этот набор покрывает преобразование презентаций. Конвертацию объектов внутри XLSX, перенос внешних привязок и все комбинации настроек проверяют отдельно.']
    output.with_suffix('.checklist.md').write_text('\n'.join(checklist)+'\n',encoding='utf-8')
    print(json.dumps({'output':str(output),'slides':len(records),'types':sorted(set(r['chartType'] for r in records)),'bytes':output.stat().st_size},ensure_ascii=False))

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--output',type=Path,required=True)
    args = parser.parse_args()
    build(args.output)
