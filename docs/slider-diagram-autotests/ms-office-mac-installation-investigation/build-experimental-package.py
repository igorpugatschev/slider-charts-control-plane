"""Локальный изолированный PoC: не устанавливает pkg и не меняет исходную поставку."""
import argparse
import hashlib
import json
from pathlib import Path
import plistlib
import shutil
import subprocess

ORIGINAL_SHA = '6aa239983f670c153a218c6408d57a8ac7c76abcfbd4fbb0517c61e679992811'
MANIFEST_SHA = '126919e0b2cce4f4efbbd43729a314e437d5489f609c1137e7e1891b819c00a4'
APP = '/Applications/SliderDiagram-MacFix-PoC'
LABEL = 'ru.slider-ai.diagrams.macfix-poc'


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def patch_manifest(raw):
    if hashlib.sha256(raw).hexdigest() != MANIFEST_SHA:
        raise ValueError('UNRECOGNIZED_MANIFEST')
    text = raw.decode()
    old = '\t<AppDomains>\n\t\t<!-- <AppDomain>https://slider-ai.ru</AppDomain> -->\n\t</AppDomains>\n'
    if text.count(old) != 1 or text.count('https://localhost:49252/controls.html') != 1:
        raise ValueError('MANIFEST_PATCH_NOT_EXACT')
    return text.replace(old, '').replace('https://localhost:49252/controls.html', 'https://localhost:49252/commands.html').encode()


def build(original, output):
    original = original.resolve(strict=True)
    if digest(original) != ORIGINAL_SHA:
        raise ValueError('ORIGINAL_PACKAGE_SHA_MISMATCH')
    if output.exists():
        raise ValueError('OUTPUT_ALREADY_EXISTS')
    output.mkdir(mode=0o700)
    expanded = output/'verified-expanded'
    subprocess.run(['/usr/sbin/pkgutil', '--expand-full', str(original), str(expanded)], check=True)
    payload = expanded / 'SliderDiagram.pkg/Payload/SliderDiagram'
    stage = output / 'root/SliderDiagram-MacFix-PoC'
    shutil.copytree(payload, stage)  # Содержимое private key не выводится и не хешируется отдельно.
    for name in ('manifest.xml',):
        (stage/name).write_bytes(patch_manifest((stage/name).read_bytes()))
    scripts = output/'scripts'; scripts.mkdir()
    source = Path(__file__).parent
    for name in ('preinstall', 'postinstall'):
        shutil.copy2(source/f'poc-{name}.zsh', scripts/name)
        (scripts/name).chmod(0o755)
        subprocess.run(['/bin/zsh', '-n', str(scripts/name)], check=True)
    shutil.copy2(source/'poc-rollback.zsh', stage/'rollback')
    (stage/'rollback').chmod(0o755)
    subprocess.run(['/bin/zsh', '-n', str(stage/'rollback')], check=True)
    # Старый plist не используется: отдельный label/path и прежний data-dir/cert из original.
    (stage/'ru.slider-ai.diagrams.plist').unlink()
    (stage/f'{LABEL}.plist').write_bytes(plistlib.dumps({
        'Label': LABEL, 'ProgramArguments': [f'{APP}/slider-diagram-macos', '-d', APP],
        'KeepAlive': True, 'StandardOutPath': f'{APP}/server.log',
        'StandardErrorPath': f'{APP}/server.log',
    }))
    # Не изменяем CA trust: используем уже установленный certificate material этого пакета.
    entitlements = output/'server.entitlements.plist'
    entitlements.write_bytes(plistlib.dumps({
        'com.apple.security.cs.allow-jit': True,
        'com.apple.security.cs.allow-unsigned-executable-memory': True,
    }))
    binary = stage/'slider-diagram-macos'
    subprocess.run(['/usr/bin/codesign', '--force', '--sign', '-', '--options', 'runtime',
                    '--identifier', LABEL, '--entitlements', str(entitlements), str(binary)], check=True)
    subprocess.run(['/usr/bin/codesign', '--verify', '--strict', str(binary)], check=True)
    package = output/'SliderDiagram-MacFix-PoC.pkg'
    subprocess.run(['/usr/bin/pkgbuild', '--root', str(output/'root'), '--scripts', str(scripts),
                    '--identifier', LABEL, '--version', '10.1.0.1', '--install-location', '/Applications',
                    str(package)], check=True)
    receipt = {'classification': 'LOCAL_ADHOC_DIAGNOSTIC_NOT_VENDOR_RELEASE',
               'originalPackageSha256': digest(original), 'candidatePackageSha256': digest(package),
               'candidateBinarySha256': digest(binary), 'candidateManifestSha256': digest(stage/'manifest.xml'),
               'originalUnchanged': digest(original) == ORIGINAL_SHA,
               'installPath': APP, 'launchLabel': LABEL, 'tlsTrustChanged': False}
    (output/'build-receipt.json').write_text(json.dumps(receipt, indent=2)+'\n')
    return receipt


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--original', type=Path, required=True)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    print(json.dumps(build(args.original, args.output), indent=2))
