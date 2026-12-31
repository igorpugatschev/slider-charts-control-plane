"""Проверки целостности сборки конвертерного QA-файла."""
import contextlib
import io
import json
import runpy
import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest.mock import patch
import xml.etree.ElementTree as ET

SCRIPT = Path(__file__).resolve().parents[1]/'charts-autotests'/'assemble-converter-kit.py'
M = runpy.run_path(str(SCRIPT))
P, R, PKG, CT = (M[k] for k in ('P','R','PKG','CT'))

def source(root, typ):
    model = json.dumps({'id':typ+'-unique','chartType':typ})
    parts = {
        '[Content_Types].xml':f'<Types xmlns="{CT}"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="bin" ContentType="application/vnd.openxmlformats-officedocument.oleObject"/><Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/><Override PartName="/ppt/slides/slide1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/><Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/></Types>',
        '_rels/.rels':f'<Relationships xmlns="{PKG}"><Relationship Id="rId1" Type="{R}/officeDocument" Target="ppt/presentation.xml"/></Relationships>',
        'ppt/presentation.xml':f'<p:presentation xmlns:p="{P}" xmlns:r="{R}"><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rIdMaster"/></p:sldMasterIdLst><p:sldIdLst><p:sldId id="256" r:id="rIdSlide"/></p:sldIdLst></p:presentation>',
        'ppt/_rels/presentation.xml.rels':f'<Relationships xmlns="{PKG}"><Relationship Id="rIdMaster" Type="{R}/slideMaster" Target="slideMasters/slideMaster1.xml"/><Relationship Id="rIdSlide" Type="{R}/slide" Target="slides/slide1.xml"/></Relationships>',
        'ppt/slides/slide1.xml':f'<p:sld xmlns:p="{P}" xmlns:r="{R}" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><p:cSld><p:spTree><p:oleObj r:id="rIdOle" name="Slider"/></p:spTree></p:cSld></p:sld>',
        'ppt/slides/_rels/slide1.xml.rels':f'<Relationships xmlns="{PKG}"><Relationship Id="rIdOle" Type="{R}/oleObject" Target="../embeddings/oleObject1.bin"/></Relationships>',
        'ppt/slideMasters/slideMaster1.xml':f'<p:sldMaster xmlns:p="{P}"/>',
        'ppt/embeddings/oleObject1.bin':model,
    }
    path = root/f'chart-family-{typ}-1.pptx'
    with zipfile.ZipFile(path,'w') as z:
        for n,b in parts.items(): z.writestr(n,b)
    return path

class ConverterKitTest(unittest.TestCase):
    def test_two_sources_preserve_binary_and_resolve_without_duplicate_types(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            source(root,'bar'); source(root,'line')
            output=root/'kit.pptx'
            with patch.dict(M['build'].__globals__, ROOT=root,TYPES=[('bar','Первый'),('line','Второй')],CASES=[]):
                with contextlib.redirect_stdout(io.StringIO()): M['build'](output)
                with self.assertRaises(FileExistsError): M['build'](output)
            with zipfile.ZipFile(output) as z:
                self.assertEqual(z.read('ppt/embeddings/qa01_oleObject1.bin'),b'{"id": "bar-unique", "chartType": "bar"}')
                self.assertEqual(z.read('ppt/embeddings/qa02_oleObject1.bin'),b'{"id": "line-unique", "chartType": "line"}')
                types=ET.fromstring(z.read('[Content_Types].xml'))
                names=[e.get('PartName') for e in types if e.get('PartName')]
                self.assertEqual(len(names),len(set(names)))
                self.assertIn(b'<Relationship ',z.read('ppt/slides/_rels/slide2.xml.rels'))
                self.assertIn('Второй',z.read('ppt/slides/slide2.xml').decode())
            manifest=json.loads(output.with_suffix('.manifest.json').read_text(encoding='utf-8'))
            self.assertEqual(manifest['slideCount'],2)

    def test_missing_linked_part_fails_closed(self):
        parts={'ppt/slides/slide1.xml':b'<x/>','ppt/slides/_rels/slide1.xml.rels':f'<Relationships xmlns="{PKG}"><Relationship Id="x" Target="../missing.bin"/></Relationships>'.encode()}
        with self.assertRaisesRegex(ValueError,'missing.bin'):
            M['closure'](parts,'ppt/slides/slide1.xml')

    def test_absolute_and_relative_targets(self):
        self.assertEqual(M['resolve']('ppt/slides/slide1.xml','../media/a.png'),'ppt/media/a.png')
        self.assertEqual(M['resolve']('ppt/slides/slide1.xml','/ppt/media/a.png'),'ppt/media/a.png')

if __name__ == '__main__':
    unittest.main()
