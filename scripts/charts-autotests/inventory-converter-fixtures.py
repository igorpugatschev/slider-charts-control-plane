"""Локальная инвентаризация сохранённых Р-7 объектов без изменения файлов."""
import json
import re
import zipfile
from pathlib import Path
import xml.etree.ElementTree as ET

ROOT = Path('C:/home/qa/slider/charts-autotests/artifacts')
NS = {'p': 'http://schemas.openxmlformats.org/presentationml/2006/main', 'r': 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'}

def models(path):
    with zipfile.ZipFile(path) as z:
        for name in z.namelist():
            if not re.fullmatch(r'ppt/slides/slide\d+\.xml', name):
                continue
            root = ET.fromstring(z.read(name))
            relname = str(Path(name).parent).replace('\\', '/') + '/_rels/' + Path(name).name + '.rels'
            if relname not in z.namelist():
                continue
            rels = {r.attrib['Id']: r.attrib['Target'] for r in ET.fromstring(z.read(relname))}
            import posixpath
            for ole in root.findall('.//p:oleObj', NS):
                target = rels.get(ole.attrib.get('{'+NS['r']+'}id'))
                if not target:
                    continue
                data = z.read(posixpath.normpath(posixpath.join(posixpath.dirname(name), target))).decode('utf-8', errors='replace')
                for match in re.finditer(r'\{', data):
                    try:
                        model, _ = json.JSONDecoder().raw_decode(data[match.start():])
                        if isinstance(model, dict) and 'chartType' in model:
                            yield name, model
                            break
                    except (ValueError, RecursionError):
                        pass

if __name__ == '__main__':
    import sys
    pattern = sys.argv[1] if len(sys.argv)>1 else 'chart-family-*.pptx'
    for path in sorted(ROOT.glob(pattern)):
        found = list(models(path))
        if found:
            print(json.dumps({'file':path.name,'slides':[{'slide':s,'type':m['chartType'],'keys':list(m),'data':m.get('chartData',m.get('data'))} for s,m in found]},ensure_ascii=False))
