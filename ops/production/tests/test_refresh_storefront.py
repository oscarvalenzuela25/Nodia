import hashlib
import importlib.util
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch


BASE = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('storefront_refresh', BASE / 'refresh-storefront.py')
refresh = importlib.util.module_from_spec(spec)
spec.loader.exec_module(refresh)


def digest(data):
    return hashlib.sha256(data).hexdigest()


class StorefrontRefreshTest(unittest.TestCase):
    def setUp(self):
        root = Path(self.enterContext(TemporaryDirectory())).resolve()
        self.state, self.lib = root / 'state', root / 'lib'
        self.state.mkdir()
        self.lib.mkdir()
        for name in refresh.IO_POLICIES:
            (root / name).write_bytes((BASE / name).read_bytes())
        self.candidate = b'# candidate'
        (root / 'update-backend.py').write_bytes(self.candidate)
        self.enterContext(patch.object(refresh, 'CANDIDATES', {'update-backend.py': digest(self.candidate)}))
        self.enterContext(patch.object(refresh, 'PREVIOUS', digest(b'# original')))
        self.current = {'source_sha': 'a' * 40, 'package_tree_sha256': 'b' * 64,
                        'release_id': 'backend-aaaaaaaaaaaa-bbbbbbbbbbbb'}
        service = {'update-backend.py', 'backend_update.py', 'stage-backend-candidate.py',
                   'update-backend-action.mjs', 'probe-backend-dependencies.mjs'}
        transport = {'deploy-backend-receiver.py', 'deploy-gateway.py',
                     'backend_upload.py', 'archive-completed-backend-upload.py'}
        self.settings = self.state / 'settings.json'
        previous = {}
        for name, assets in [('settings.json', service), ('receiver-settings.json', transport)]:
            for asset in assets:
                data = b'# original'
                if asset == 'deploy-backend-receiver.py':
                    data = b'def deployment_status(): raise ValueError("installed_service_changed_or_overridden")'
                (self.lib / asset).write_bytes(data)
                (self.lib / asset).chmod(0o755 if asset == 'deploy-gateway.py' else 0o644)
                previous[asset] = digest(data)
            (self.state / name).write_text(json.dumps({'schema_version': 1, 'other': 'preserved',
                                                       'assets': {k: previous[k] for k in assets}}))
            (self.state / name).chmod(0o600)
        raw = json.dumps({'schema_version': 1, 'previous_assets': previous,
                          'expected_current': self.current}).encode()
        (root / refresh.MANIFEST).write_bytes(raw)
        self.journal = self.state / ('storefront-refresh-' + digest(raw))
        self.args = refresh.load_bundle(root, digest(raw))
        self.io, self.reuse = self.args[:2]
        self.reuse.LIB, self.reuse.STATE = self.lib, self.state
        self.reuse.installed_assets.__globals__.update(LIB=self.lib, STATE=self.state)
        self.pid = {'api': '11', 'worker': '12'}
        self.host = self.enterContext(patch.object(refresh, 'check_host', return_value=self.pid))

    def run_adoption(self, apply=True):
        return refresh.refresh_locked(*self.args, apply)

    def test_dry_run_inspects_candidate_without_writing(self):
        before = self.settings.read_bytes()
        self.assertEqual(self.run_adoption(False)['status'], 'storefront_dry_run')
        self.assertEqual(self.host.call_args.args[4][refresh.PIN], refresh.STOREFRONT)
        self.assertEqual(self.settings.read_bytes(), before)
        self.assertFalse(self.journal.exists())

    def test_apply_preserves_transport_and_checks_installed_policy(self):
        before = self.settings.read_bytes()
        transport = (self.state / 'receiver-settings.json').read_bytes()
        ready = {'status': 'deployment_ready', 'current': self.current, 'blocked': False,
                 'application': {'api_active': True, 'worker_active': True}}
        with patch.object(self.reuse, 'module') as module:
            module.return_value.deployment_status.side_effect = [
                ValueError('installed_service_changed_or_overridden'), ready]
            self.assertEqual(self.run_adoption()['status'], 'storefront_adopted')
        with self.assertRaisesRegex(ValueError, 'refresh_intent_exists'):
            self.run_adoption()
        self.assertEqual((self.journal / 'settings.json').read_bytes(), before)
        self.assertEqual((self.journal / 'update-backend.py').read_bytes(), b'# original')
        self.assertEqual((self.lib / 'update-backend.py').read_bytes(), self.candidate)
        self.assertEqual((self.state / 'receiver-settings.json').read_bytes(), transport)
        settings = json.loads(self.settings.read_bytes())
        self.assertEqual(settings['other'], 'preserved')
        self.assertEqual(settings[refresh.PIN], refresh.STOREFRONT)
        self.assertEqual(settings['assets']['update-backend.py'], digest(self.candidate))
        self.assertEqual(json.loads((self.journal / 'receipt.json').read_bytes())['application_pids'], self.pid)

    def test_wrong_baseline_or_failed_candidate_stops_before_writes(self):
        with patch.object(self.reuse, 'module') as module:
            module.return_value.deployment_status.side_effect = ValueError('unexpected_failure')
            with self.assertRaisesRegex(ValueError, 'unexpected_failure'):
                self.run_adoption()
        self.host.side_effect = ValueError('invalid_environment')
        with self.assertRaisesRegex(ValueError, 'invalid_environment'):
            self.run_adoption()
        self.assertFalse(self.journal.exists())

    def test_no_receipt_if_verification_fails_after_write(self):
        with self.assertRaisesRegex(ValueError, 'installed_service_changed_or_overridden'):
            self.run_adoption()
        self.assertTrue((self.journal / 'settings.json').is_file())
        self.assertFalse((self.journal / 'receipt.json').exists())
