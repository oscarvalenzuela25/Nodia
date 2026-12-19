"""Codex CV operator-only CAS and recovery on disposable Linux root fixtures."""

from copy import deepcopy
import importlib.util
import json
import os
from pathlib import Path
import stat
import sys
import tempfile
import unittest
from types import SimpleNamespace
from unittest.mock import patch


BASE = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location(
    'refresh_codex_cv_operator_fixture', BASE / 'ai-runtime/refresh-codex-cv-operator.py')
refresh = importlib.util.module_from_spec(spec)
spec.loader.exec_module(refresh)


@unittest.skipUnless(sys.platform == 'linux' and os.geteuid() == 0, 'requires isolated Linux root ownership')
class CodexCvOperatorRefreshTests(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory(prefix='cv-operator-refresh-', dir=Path.home())
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        self.lib = self.root / 'lib'
        self.state = self.root / 'updates'
        self.install_lock = self.root / 'setup/installation.lock'
        self.registry = self.root / 'runtime/consumers.json'
        self.maintenance = self.root / 'maintenance/backend'
        self.receiver_lock = self.state / 'receiver.lock'
        self.target = self.lib / refresh.OPERATOR
        self.source = self.root / 'staged-operator.py'
        for directory in (self.target.parent, self.state, self.install_lock.parent,
                          self.registry.parent, self.maintenance.parent):
            directory.mkdir(parents=True, mode=0o700)
        for path in (self.install_lock, self.receiver_lock):
            self.write(path, b'', 0o600)
        self.io = refresh.io_policy()
        self.old = b'# Historical operator, never executed.\n'
        self.new = b'raise AssertionError("Candidate Python must not run during installation")\n'
        self.previous, self.expected = map(self.io.sha, (self.old, self.new))
        self.write(self.target, self.old, 0o644)
        self.write(self.source, self.new, 0o600)
        assets = {}
        for name in self.io.ASSETS | refresh.TRANSPORT:
            raw = f'# Fixture for {name}.\n'.encode()
            self.write(self.lib / name, raw, 0o755 if name == 'deploy-gateway.py' else 0o644)
            assets[name] = self.io.sha(raw)
        self.settings = self.state / 'settings.json'
        self.write_json(self.settings, {'schema_version': 1, 'assets': {
            name: assets[name] for name in self.io.ASSETS}, 'service_hashes': {
            name: 'c' * 64 for name in self.io.BASE_UNITS}})
        self.write_json(self.state / 'receiver-settings.json', {'schema_version': 1, 'assets': {
            name: assets[name] for name in refresh.TRANSPORT}})
        self.release = 'backend-' + 'a' * 12 + '-' + 'b' * 12
        self.proof = {'schema_version': 1, 'source_sha': 'd' * 40, 'source_tree_sha': 'e' * 40,
                      'binary_sha512': 'f' * 128, 'catalog_sha512': '0' * 128, 'manifest_sha256': '1' * 64}
        self.consumers = {'schema_version': 1, 'purpose': 'nodia_ai_runtime_consumers',
                          'codex_cv_runtime': deepcopy(self.proof), 'teacher_host': {'preserved': True}}
        self.write_json(self.registry, self.consumers)
        self.status = {'schema_version': 1, 'status': 'deployment_ready', 'blocked': False,
                       'application': {'api_active': True, 'worker_active': True},
                       'current': {'release_id': self.release, 'source_sha': 'a' * 40,
                                   'package_tree_sha256': 'b' * 64}, 'codex_cv_runtime': self.proof}
        self.runtime = {'units': {'nodia-api.service': {'MainPID': '21', 'process_start_ticks': '42'},
                                  'nodia-ai-worker.service': {'MainPID': '32', 'process_start_ticks': '43'}}}
        receiver = SimpleNamespace(deployment_status=lambda: deepcopy(self.status))
        for context in (
            patch.multiple(refresh, LIB=self.lib, STATE=self.state, REGISTRY=self.registry,
                           INSTALL_LOCK=self.install_lock, MAINTENANCE=self.maintenance),
            patch.object(refresh, 'io_policy', return_value=self.io),
            patch.object(self.io, 'load_bytes', return_value=receiver),
            patch.object(self.io, 'snapshot', side_effect=lambda *_: deepcopy(self.runtime)),
            patch('subprocess.Popen', side_effect=AssertionError('test called a shell or process')),
        ):
            context.start()
            self.addCleanup(context.stop)
        self.install_record = refresh.record_directory(self.io, 'install', self.previous, self.expected)
        self.rollback_record = refresh.record_directory(self.io, 'rollback', self.expected, self.previous)

    def write(self, path, content, mode):
        path.write_bytes(content)
        path.chmod(mode)

    def write_json(self, path, value):
        self.write(path, refresh.encoded(value), 0o600)

    def install(self, **kwargs):
        return refresh.refresh('install', kwargs.pop('previous', self.previous),
                               kwargs.pop('expected', self.expected), kwargs.pop('release', self.release),
                               source=kwargs.pop('source', self.source), **kwargs)

    def rollback(self, **kwargs):
        return refresh.refresh('rollback', kwargs.pop('previous', self.expected),
                               kwargs.pop('expected', self.previous), self.release, **kwargs)

    def apply_install(self):
        return self.install(apply=True, baseline=self.install()['baseline_sha256'])

    def files(self):
        return {path: (path.read_bytes(), stat.S_IMODE(path.stat().st_mode))
                for path in self.root.rglob('*') if path.is_file()}

    def test_dry_run_and_reversal_change_only_the_operator_and_records(self):
        before = self.files()
        with patch.object(refresh, 'lock', wraps=refresh.lock) as acquire:
            plan = self.install()
        self.assertEqual([entry.args[-1] for entry in acquire.call_args_list],
                         [self.receiver_lock, self.install_lock])
        self.assertEqual(plan['status'], 'codex_cv_operator_install_dry_run')
        self.assertEqual(self.files(), before)
        installed = self.install(apply=True, baseline=plan['baseline_sha256'])
        self.assertEqual(installed['status'], 'codex_cv_operator_installed')
        self.assertEqual(self.target.read_bytes(), self.new)
        self.assertEqual(stat.S_IMODE(self.target.stat().st_mode), 0o644)
        self.assertEqual((self.install_record / 'previous.py').read_bytes(), self.old)
        self.assertEqual(stat.S_IMODE((self.install_record / 'previous.py').stat().st_mode), 0o600)
        self.assertEqual(json.loads((self.install_record / 'receipt.json').read_bytes()), installed)
        self.assertFalse(installed['services_restarted'])
        self.assertFalse(installed['runtime_activated'])
        self.assertEqual({path: self.files()[path] for path in before if path != self.target},
                         {path: value for path, value in before.items() if path != self.target})
        with self.assertRaisesRegex(ValueError, 'no_replay'):
            self.install()
        reversal = self.rollback()
        self.assertFalse(self.rollback_record.exists())
        restored = self.rollback(apply=True, baseline=reversal['baseline_sha256'])
        self.assertEqual(restored['status'], 'codex_cv_operator_rolled_back')
        self.assertEqual((self.rollback_record / 'previous.py').read_bytes(), self.new)
        self.assertEqual(json.loads((self.rollback_record / 'receipt.json').read_bytes()), restored)
        self.assertEqual({path: self.files()[path] for path in before}, before)

    def test_installed_and_candidate_cas_and_stale_preflight_are_required(self):
        with self.assertRaisesRegex(ValueError, 'installed_cas_mismatch'):
            self.install(previous='2' * 64)
        with self.assertRaisesRegex(ValueError, 'replacement_digest_or_lf_invalid'):
            self.install(expected='2' * 64)
        with self.assertRaisesRegex(ValueError, 'invalid_codex_cv_operator_refresh_request'):
            self.install(apply=True)
        baseline = self.install()['baseline_sha256']
        self.runtime['units']['nodia-api.service']['process_start_ticks'] = '43'
        with self.assertRaisesRegex(ValueError, 'preflight_changed'):
            self.install(apply=True, baseline=baseline)
        self.assertEqual(self.target.read_bytes(), self.old)
        self.assertFalse(self.install_record.exists())

    def test_refuses_maintenance_wrong_release_unproven_runtime_and_asset_drift(self):
        self.maintenance.touch()
        with self.assertRaisesRegex(ValueError, 'maintenance_active'):
            self.install()
        self.maintenance.unlink()
        with self.assertRaisesRegex(ValueError, 'backend_changed'):
            self.install(release='backend-' + 'e' * 12 + '-' + 'f' * 12)
        self.status['blocked'] = True
        with self.assertRaisesRegex(ValueError, 'healthy_unblocked_backend_required'):
            self.install()
        self.status['blocked'] = False
        del self.status['codex_cv_runtime']
        with self.assertRaisesRegex(ValueError, 'live_runtime_unverified'):
            self.install()
        self.status['codex_cv_runtime'] = self.proof
        (self.lib / refresh.RECEIVER).write_bytes(b'# Tampered receiver')
        with self.assertRaisesRegex(ValueError, 'base_asset_changed'):
            self.install()
        self.assertFalse(self.install_record.exists())
        self.assertEqual(self.target.read_bytes(), self.old)

    def test_both_existing_locks_are_required_and_released_on_contention(self):
        import fcntl
        for path in (self.receiver_lock, self.install_lock):
            with self.subTest(lock=path), path.open('r+b') as occupied:
                fcntl.flock(occupied, fcntl.LOCK_EX | fcntl.LOCK_NB)
                with self.assertRaises(BlockingIOError):
                    self.install()
                self.assertFalse(self.install_record.exists())
                if path == self.install_lock:
                    with self.receiver_lock.open('r+b') as receiver:
                        fcntl.flock(receiver, fcntl.LOCK_EX | fcntl.LOCK_NB)
        self.assertEqual(self.install()['status'], 'codex_cv_operator_install_dry_run')

    def test_rollback_requires_original_backup_bytes_and_same_runtime_registration(self):
        self.apply_install()
        with self.assertRaisesRegex(ValueError, 'installed_cas_mismatch'):
            self.rollback(previous='2' * 64)
        backup = self.install_record / 'previous.py'
        self.write(backup, b'# Tampered rollback bytes.\n', 0o600)
        with self.assertRaisesRegex(ValueError, 'replacement_digest_or_lf_invalid'):
            self.rollback()
        self.write(backup, self.old, 0o600)
        self.consumers['teacher_host']['preserved'] = False
        self.write_json(self.registry, self.consumers)
        with self.assertRaisesRegex(ValueError, 'recovery_runtime_changed'):
            self.rollback()
        self.assertEqual(self.target.read_bytes(), self.new)
        self.assertFalse(self.rollback_record.exists())

    def test_interrupted_replacement_preserves_backup_and_allows_explicit_recovery(self):
        replace = self.io.replace

        def interrupted_replace(*args):
            replace(*args)
            raise OSError('simulated interruption after atomic replacement')

        with patch.object(self.io, 'replace', side_effect=interrupted_replace), self.assertRaises(OSError):
            self.apply_install()
        self.assertFalse((self.install_record / 'receipt.json').exists())
        self.assertEqual(json.loads((self.install_record / 'failure.json').read_bytes()), {
            'phase': 'compare_and_replace', 'automatic_retry_allowed': False})
        self.assertEqual(self.target.read_bytes(), self.new)
        self.assertEqual((self.install_record / 'previous.py').read_bytes(), self.old)
        with self.assertRaisesRegex(ValueError, 'no_replay'):
            self.install()
        self.rollback(apply=True, baseline=self.rollback()['baseline_sha256'])
        self.assertEqual(self.target.read_bytes(), self.old)

    def test_install_omits_success_receipt_if_live_state_changes_after_replacement(self):
        replace = self.io.replace

        def replace_with_drift(*args):
            replace(*args)
            self.runtime['units']['nodia-ai-worker.service']['MainPID'] = '99'

        with patch.object(self.io, 'replace', side_effect=replace_with_drift):
            with self.assertRaisesRegex(ValueError, 'baseline_changed'):
                self.apply_install()
        self.assertFalse((self.install_record / 'receipt.json').exists())
        self.assertEqual(json.loads((self.install_record / 'failure.json').read_bytes())['phase'], 'verify')
        self.assertEqual(self.target.read_bytes(), self.new)


if __name__ == '__main__':
    unittest.main()
