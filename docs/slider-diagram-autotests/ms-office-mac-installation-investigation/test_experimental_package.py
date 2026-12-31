"""Pure проверки PoC: не запускают installer/server и не требуют Office доступа."""
import hashlib
import importlib.util
from pathlib import Path
import subprocess
import unittest
from unittest.mock import patch

ROOT = Path(__file__).parent
spec = importlib.util.spec_from_file_location('poc_build', ROOT/'build-experimental-package.py')
builder = importlib.util.module_from_spec(spec)
spec.loader.exec_module(builder)


class ExperimentalPackageTests(unittest.TestCase):
    def test_reject_unknown_manifest_before_patch(self):
        with self.assertRaisesRegex(ValueError, 'UNRECOGNIZED_MANIFEST'):
            builder.patch_manifest(b'<OfficeApp/>')

    def test_exact_minimal_patch_preserves_commands_and_other_xml(self):
        raw = (b'<OfficeApp>\n\t<AppDomains>\n\t\t<!-- <AppDomain>https://slider-ai.ru</AppDomain> -->\n'
               b'\t</AppDomains>\n<SourceLocation DefaultValue="https://localhost:49252/controls.html"/>'
               b'<FunctionFile resid="Commands.Url"/></OfficeApp>')
        with patch.object(builder, 'MANIFEST_SHA', hashlib.sha256(raw).hexdigest()):
            out = builder.patch_manifest(raw)
        self.assertNotIn(b'AppDomains', out)
        self.assertIn(b'https://localhost:49252/commands.html', out)
        self.assertIn(b'<FunctionFile resid="Commands.Url"/>', out)
        self.assertNotIn(b'index.html', out)

    def test_duplicate_fallback_refused(self):
        raw = b'https://localhost:49252/controls.html'*2
        with patch.object(builder, 'MANIFEST_SHA', hashlib.sha256(raw).hexdigest()):
            with self.assertRaisesRegex(ValueError, 'MANIFEST_PATCH_NOT_EXACT'):
                builder.patch_manifest(raw)

    def test_preflight_does_not_stop_agent_or_clear_caches(self):
        text = (ROOT/'poc-preinstall.zsh').read_text()
        self.assertNotIn('/bin/launchctl bootout', text)
        self.assertLess(text.index('mktemp'), text.index('install -d -m 700'))
        self.assertIn('${host}:grant', text)
        self.assertNotIn('/bin/rm -rf', text)

    def test_postinstall_checks_original_agent_before_bootout(self):
        text = (ROOT/'poc-postinstall.zsh').read_text()
        self.assertLess(text.index('ORIGINAL_AGENT_CHANGED'), text.index('/bin/launchctl bootout'))
        self.assertLess(text.index('codesign --verify'), text.index('/bin/launchctl bootout'))
        self.assertIn('trap ', text)
        self.assertNotIn('security add-trusted-cert', text)
        self.assertNotIn('/bin/rm -rf', text)

    def test_rollback_refuses_foreign_manifest_and_original_plist(self):
        text = (ROOT/'poc-rollback.zsh').read_text()
        self.assertIn('ROLLBACK_FOREIGN_MANIFEST_REFUSED', text)
        self.assertIn('ROLLBACK_ORIGINAL_AGENT_CHANGED', text)
        self.assertNotIn('/bin/rm -rf', text)
        self.assertNotIn('/bin/cp "$state_dir/original-launchagent.plist"', text)

    def test_foreign_state_rechecked_before_mutation(self):
        post = (ROOT/'poc-postinstall.zsh').read_text()
        rollback = (ROOT/'poc-rollback.zsh').read_text()
        self.assertLess(post.index('ORIGINAL_MANIFEST_CHANGED'), post.index('/bin/mv -f'))
        self.assertLess(rollback.index('FOREIGN_POC_SERVICE_CHANGED'), rollback.index('/bin/launchctl bootout'))
        self.assertLess(rollback.index('ROLLBACK_MANIFEST_SYMLINK'), rollback.index('/bin/cp -p'))

    def test_zsh_syntax(self):
        for name in ('preinstall', 'postinstall', 'rollback'):
            subprocess.run(['/bin/zsh', '-n', str(ROOT/f'poc-{name}.zsh')], check=True)


if __name__ == '__main__':
    unittest.main()
