"""Exercise Codex CV rotation with local files and simulated systemd writers."""

from contextlib import ExitStack
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch


BASE = Path(__file__).resolve().parents[1]


def load(name, path):
    spec = importlib.util.spec_from_file_location(name, BASE / path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


updater = load('rotate_cv_updater', 'update-backend.py')
policy = load('rotate_cv_policy', 'backend_update.py')
operator = load('rotate_cv_operator', 'ai-runtime/prepare-codex-cv-runtime.py')


@unittest.skipUnless(sys.platform == 'linux' and os.geteuid() == 0, 'Linux root fixture required')
class CodexCvRotationTests(unittest.TestCase):
    def setUp(self):
        resources = self.enterContext(ExitStack())
        self.root = Path(resources.enter_context(TemporaryDirectory())).resolve()
        state = self.root / 'rotation-state'
        state.mkdir(mode=0o700)
        resources.enter_context(patch.object(operator, 'STATE', state))
        releases = self.root / 'releases'
        self.release = releases / 'backend-123456789abc-abcdef123456'
        self.release.mkdir(parents=True)
        current = self.root / 'current'
        current.symlink_to(self.release, target_is_directory=True)
        backend_state = self.root / 'backend-state'
        (backend_state / 'attempts').mkdir(parents=True)
        host_root = self.root / 'codex-cv-runtime'
        host_root.mkdir()
        resources.enter_context(patch.multiple(
            updater, STATE=backend_state, RELEASES=releases, CURRENT=current,
            CODEX_CV_ROOT=host_root, CODEX_CV_ENVIRONMENT=self.root / 'runtime.env',
            CODEX_CV_ACTIVE=host_root / 'active.json', AI_CONSUMERS=self.root / 'consumers.json',
            SYSTEMD_UNITS=self.root / 'systemd', MAINTENANCE=self.root / 'maintenance',
        ))
        original_protected = updater.protected

        def fixture_protected(path, *, mode=None, directory=False):
            if directory and path in self.root.parents:
                return path.stat()
            path.relative_to(self.root)
            return original_protected(path, mode=mode, directory=directory)

        resources.enter_context(patch.object(updater, 'protected', side_effect=fixture_protected))
        cli = self.release / updater.CODEX_CV_CLI
        cli.parent.mkdir(parents=True)
        catalog = b'synthetic offline catalog executable'
        updater.atomic_write(cli, catalog, 0o755)
        self.old = self.install_fixture_host('1', catalog)
        self.new = self.install_fixture_host('2', catalog)
        self.rotation_attempt = state / ('codex-cv-rotation-' + self.new['source_tree_sha'])
        resources.enter_context(patch.multiple(
            operator, ROTATION_PREVIOUS_SOURCES=self.old, ROTATION_SOURCES=self.new,
            PREPARED=host_root / 'prepared.json',
        ))
        self.selection = {'model_id': 'fixture-model', 'effort_id': 'medium'}
        self.prepared = operator.rotation_stage()
        updater.atomic_write(self.prepared, operator.encoded({
            'codex_cv_runtime': self.new, 'offline_selection': self.selection,
        }), 0o644)

        teacher = {'environment_sha256': 'a' * 64, 'binary_sha512': 'b' * 128}
        resources.enter_context(patch.object(updater, 'teacher_runtime_descriptor', return_value=teacher))
        templates = {**updater.AI_RUNTIME_TEMPLATES,
                     updater.TEACHER_RUNTIME_NAME: updater.TEACHER_RUNTIME_TEMPLATE,
                     updater.CODEX_CV_RUNTIME_NAME: updater.CODEX_CV_RUNTIME_TEMPLATE}
        digests = {name: hashlib.sha256(contents).hexdigest() for name, contents in templates.items()}
        self.dropins = {}
        for unit in updater.SERVICES:
            directory = updater.SYSTEMD_UNITS / (unit + '.d')
            directory.mkdir(parents=True)
            updater.atomic_write(updater.SYSTEMD_UNITS / unit, b'[Service]\n', 0o644)
            for name, contents in templates.items():
                path = directory / name
                updater.atomic_write(path, contents, 0o644)
                self.dropins[path] = contents
        self.registry = {'schema_version': 1, 'purpose': 'nodia_ai_runtime_consumers',
                         'units': {unit: dict(digests) for unit in updater.SERVICES},
                         'teacher_host': teacher, 'codex_cv_runtime': self.old}
        self.original_files = {
            updater.AI_CONSUMERS: json.dumps(self.registry, indent=2).encode() + b'\n\n',
            updater.CODEX_CV_ACTIVE: operator.encoded(self.old),
            updater.CODEX_CV_ENVIRONMENT: updater.codex_cv_environment_bytes(self.old),
        }
        for path, contents in self.original_files.items():
            updater.atomic_write(path, contents, 0o600 if path == updater.AI_CONSUMERS else 0o644)
        self.safe = SimpleNamespace(read_regular=self.read_regular)
        self.events = []
        self.running = True
        self.generation = 1
        self.active_timers = {updater.TIMERS[0]}
        self.process_environment = updater.CODEX_CV_ENVIRONMENT.read_bytes()
        self.public_failure = False
        self.activation = SimpleNamespace(preflight=Mock(side_effect=self.preflight),
                                          http_smoke=Mock(side_effect=self.local_smoke))
        resources.enter_context(patch.object(updater, 'codex_cv_process_environment',
                                             side_effect=self.check_process_environment))
        self.original_host = updater.Host
        resources.enter_context(patch.object(updater, 'Host', side_effect=self.make_host))

    def install_fixture_host(self, prefix, catalog):
        binary, manifest = f'host-{prefix}'.encode(), f'manifest-{prefix}'.encode()
        proof = {'schema_version': 1, 'source_sha': prefix * 40, 'source_tree_sha': prefix * 39 + '0',
                 'binary_sha512': hashlib.sha512(binary).hexdigest(),
                 'catalog_sha512': hashlib.sha512(catalog).hexdigest(),
                 'manifest_sha256': hashlib.sha256(manifest).hexdigest()}
        executable = updater.codex_cv_host_path(proof)
        updater.atomic_write(executable, binary, 0o755)
        updater.atomic_write(executable.with_suffix('.manifest.json'), manifest, 0o644)
        return proof

    def read_regular(self, path, mode=None):
        updater.protected(path, mode=mode)
        return path.read_bytes()

    def make_host(self, *args):
        host = self.original_host(*args)

        def verify_writers(release):
            self.assertEqual(updater.CURRENT.resolve(strict=True), release)
            self.assertTrue(self.running)
            for unit in updater.SERVICES:
                host.service_overrides(unit, self.service_state(unit))
            return {unit: '/system.slice/' + unit for unit in updater.SERVICES}

        host.verify_writers = verify_writers
        host.backup_environment = Mock()
        host.command = self.command
        host.show = self.service_state
        host.http = self.public_smoke
        host.node_action = lambda action: {'quiescent': action == 'inspect'}
        host.cgroup_empty = lambda _: not self.running
        return host

    def service_state(self, unit):
        if unit not in updater.SERVICES:
            return {'ActiveState': 'active' if unit in self.active_timers else 'inactive',
                    'UnitFileState': 'enabled'}
        index = updater.SERVICES.index(unit)
        files = sorted((updater.SYSTEMD_UNITS / (unit + '.d')).iterdir())
        return {'ActiveState': 'active' if self.running else 'inactive', 'Result': 'success',
                'MainPID': str(self.generation * 100 + index) if self.running else '0',
                'InvocationID': str(self.generation), 'ExecMainCode': '0', 'ExecMainStatus': '0',
                'DropInPaths': ' '.join(map(str, files))}

    def command(self, arguments, seconds=30):
        self.assertEqual(arguments[0], '/usr/bin/systemctl')
        operation, units = arguments[1], tuple(arguments[2:])
        self.events.append((operation, units))
        if units == updater.SERVICES:
            self.running = operation == 'start'
            if self.running:
                self.generation += 1
                self.process_environment = updater.CODEX_CV_ENVIRONMENT.read_bytes()
        elif units == updater.TIMERS and operation == 'stop':
            self.active_timers.clear()
        elif len(units) == 1 and units[0] in updater.TIMERS and operation == 'start':
            self.active_timers.update(units)
        else:
            self.assertEqual((operation, units), ('daemon-reload', ()))
        return ''

    def check_process_environment(self, pid, expected):
        self.assertIn(pid, {self.service_state(unit)['MainPID'] for unit in updater.SERVICES})
        self.assertEqual(self.process_environment, expected)
        self.events.append(('attested', pid))

    def preflight(self):
        self.assertTrue(updater.MAINTENANCE.exists())
        self.assertFalse(self.running)
        return {'read_only': True, 'client_tls_authorized': True, 'quiescent': True}

    def local_smoke(self):
        self.assertTrue(updater.MAINTENANCE.exists())
        self.assertTrue(self.running)

    def public_smoke(self, url, status):
        self.assertEqual(url, updater.PUBLIC_API)
        self.assertEqual(updater.MAINTENANCE.exists(), status == 503)
        self.events.append(('public', status))
        if status == 200:
            self.assertIn(updater.TIMERS[0], self.active_timers)
            for unit in updater.SERVICES:
                self.assertIn(('attested', self.service_state(unit)['MainPID']), self.events)
            if self.public_failure:
                raise ValueError('fixture_public_http_failed')

    def rotate(self, *, rollback=False, expected_tree=None):
        current = self.new if rollback else self.old
        return operator.rotation_change(updater, self.safe, policy, self.activation, {}, self.release,
                                        rollback=rollback, expected_tree=expected_tree or current['source_tree_sha'])

    def test_rotates_and_rolls_back_exact_files_with_both_writers_verified(self):
        receipt = self.rotate()
        self.assertEqual(receipt['status'], 'codex_cv_runtime_ready_for_cd')
        self.assertEqual(receipt['codex_cv_runtime'], self.new)
        self.assertEqual(receipt['previous_codex_cv_runtime'], self.old)
        self.assertEqual(receipt['offline_selection'], self.selection)
        self.assertEqual(receipt['provider_calls'], 0)
        self.assertEqual(updater.codex_cv_runtime_descriptor(), self.new)
        self.assertEqual(updater.registered_ai_runtimes()[0], {**self.registry, 'codex_cv_runtime': self.new})
        self.assertFalse(updater.MAINTENANCE.exists())

        self.prepared.unlink()
        receipt = self.rotate(rollback=True)
        self.assertEqual(receipt['status'], 'codex_cv_runtime_rotation_rolled_back')
        self.assertEqual(receipt['codex_cv_runtime'], self.old)
        self.assertEqual(updater.codex_cv_runtime_descriptor(), self.old)
        for path, contents in {**self.original_files, **self.dropins}.items():
            self.assertEqual(path.read_bytes(), contents)
        self.assertEqual(self.generation, 3)
        self.assertFalse(updater.MAINTENANCE.exists())

    def test_stale_expected_tree_never_enters_maintenance(self):
        with self.assertRaises((ValueError, policy.Rejected)):
            self.rotate(expected_tree='9' * 40)
        self.assertFalse(updater.MAINTENANCE.exists())
        self.assertFalse(self.rotation_attempt.exists())
        self.activation.preflight.assert_not_called()
        self.assertEqual(updater.AI_CONSUMERS.read_bytes(), self.original_files[updater.AI_CONSUMERS])

    def test_post_stop_preflight_detects_registry_drift_before_changing_runtime(self):
        drift = self.original_files[updater.AI_CONSUMERS] + b' '

        def change_registry():
            checked = self.preflight()
            updater.atomic_write(updater.AI_CONSUMERS, drift)
            return checked

        self.activation.preflight.side_effect = change_registry
        with self.assertRaises((ValueError, policy.Rejected)):
            self.rotate()
        self.assertEqual(updater.AI_CONSUMERS.read_bytes(), drift)
        self.assertEqual(updater.codex_cv_runtime_descriptor(), self.old)
        self.assertTrue(updater.MAINTENANCE.exists())
        self.assertTrue((self.rotation_attempt / 'failure.json').is_file())
        self.assertFalse(self.running)

    def test_rollback_rejects_a_rotation_receipt_for_a_different_release(self):
        self.rotate()
        complete = self.rotation_attempt / 'complete.json'
        amended = updater.unique_json(complete.read_bytes())
        amended['current_release'] = 'backend-abcdef123456-123456789abc'
        updater.atomic_write(complete, operator.encoded(amended))
        with self.assertRaises((ValueError, policy.Rejected)):
            self.rotate(rollback=True)
        self.assertFalse(updater.MAINTENANCE.exists())
        self.assertEqual(updater.codex_cv_runtime_descriptor(), self.new)
        self.assertEqual(self.generation, 2)

    def test_rollback_rejects_recorded_failure_even_if_completion_exists(self):
        self.rotate()
        updater.atomic_write(self.rotation_attempt / 'failure.json', operator.encoded({
            'phase': 'record_completion', 'preserve_state': True, 'automatic_retry_allowed': False,
        }))
        with self.assertRaises((ValueError, policy.Rejected)):
            self.rotate(rollback=True)
        self.assertFalse(updater.MAINTENANCE.exists())
        self.assertEqual(updater.codex_cv_runtime_descriptor(), self.new)
        self.assertEqual(self.generation, 2)

    def test_write_failure_preserves_closed_window_and_private_diagnostics(self):
        write = updater.atomic_write

        def fail_activation(filename, content, mode=0o600):
            if filename == updater.CODEX_CV_ACTIVE:
                raise OSError('fixture_descriptor_write_failed')
            return write(filename, content, mode)

        with patch.object(updater, 'atomic_write', side_effect=fail_activation):
            with self.assertRaisesRegex(OSError, 'fixture_descriptor_write_failed'):
                self.rotate()
        self.assertTrue(updater.MAINTENANCE.exists())
        failure = updater.unique_json((self.rotation_attempt / 'failure.json').read_bytes())
        self.assertFalse(failure['automatic_retry_allowed'])
        self.assertFalse((self.rotation_attempt / 'complete.json').exists())
        self.assertNotIn(('public', 200), self.events)
        self.assertFalse(self.running)

    def test_public_smoke_failure_restores_maintenance(self):
        self.public_failure = True
        with self.assertRaisesRegex(ValueError, 'fixture_public_http_failed'):
            self.rotate()
        self.assertIn(('public', 200), self.events)
        self.assertTrue(updater.MAINTENANCE.exists())
        self.assertTrue((self.rotation_attempt / 'failure.json').is_file())


if __name__ == '__main__':
    unittest.main()
