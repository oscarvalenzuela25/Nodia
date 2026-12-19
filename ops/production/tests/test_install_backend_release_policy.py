"""Check the reviewed bundle before altering any installed backend asset."""
import importlib.util
import json
from pathlib import Path
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch


def load(name, filename):
    spec = importlib.util.spec_from_file_location(name, Path(__file__).resolve().parents[1] / filename)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


installer = load('installer', 'install-backend-release-policy.py')
io = load('reviewed_io', 'refresh-production-cd.py')


class ReleasePolicyInstallTests(unittest.TestCase):
    def setUp(self):
        root = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.bundle = root / 'bundle'
        self.bundle.mkdir()
        self.lib, self.state, self.units = (root / name for name in ('lib', 'state', 'units'))
        for directory in (self.lib, self.state, self.units):
            directory.mkdir()
        self.operations = self.lib / 'backend-release-operations'
        self.settings_file = self.state / 'settings.json'
        for name, path in {'LIB': self.lib, 'STATE': self.state, 'UNITS': self.units,
                           'OPERATIONS': self.operations, 'DESTINATION_SETTINGS': self.settings_file}.items():
            self.enterContext(patch.object(installer, name, path))
        self.previous = {name: f'# previous {name}\n'.encode() for name in installer.UPDATER}
        for name, source in self.previous.items():
            path = self.lib / name
            path.write_bytes(source)
            path.chmod(0o644)
        self.settings = {'schema_version': 1, 'assets': {name: io.sha(raw) for name, raw in self.previous.items()}}
        self.settings_raw = installer.encode(self.settings)
        self.settings_file.write_bytes(self.settings_raw)
        self.settings_file.chmod(0o600)
        self.live = {'status': 'deployment_ready', 'current': {'release_id': 'fixture'}}
        self.enterContext(patch.object(installer, 'installed',
                          side_effect=lambda _: (self.settings_raw, json.loads(self.settings_raw), self.live)))
        self.installed_host = Mock()
        self.enterContext(patch.object(installer, 'load', return_value=SimpleNamespace(
                          load_installed_host=self.installed_host)))
        self.new = {name: f'# reviewed {name}\n'.encode() for name in installer.ASSETS}
        for name, raw in self.new.items():
            (self.bundle / name).write_bytes(raw)
        self.manifest = {'schema_version': 1, 'expected_current': self.live['current'],
                         'previous_assets': self.settings['assets'],
                         'assets': {name: io.sha(raw) for name, raw in self.new.items()}}
        data = installer.encode(self.manifest)
        (self.bundle / 'backend-release-policy.json').write_bytes(data)
        self.digest = io.sha(data)

    def test_preview_and_drift_reject_leave_installed_files_intact(self):
        self.assertEqual(installer.adopt(io, self.bundle, self.digest, False)['status'], 'preview')
        (self.bundle / 'rollback-backend-release.py').write_text('# different bytes\n')
        with self.assertRaisesRegex(ValueError, 'release_policy_unreviewed_asset'):
            installer.adopt(io, self.bundle, self.digest, True)
        self.assertFalse(self.operations.exists())
        self.assertEqual(self.settings_file.read_bytes(), self.settings_raw)

    def test_installs_reviewed_bytes_with_old_assets_recoverable(self):
        result = installer.adopt(io, self.bundle, self.digest, True)
        self.assertEqual(result['status'], 'installed')
        self.assertFalse(result['rotation_timer_enabled'])
        self.installed_host.assert_called_once_with()
        journal = self.state / ('backend-release-policy-adoption-' + self.digest)
        for name, raw in self.previous.items():
            self.assertEqual((journal / name).read_bytes(), raw)
            self.assertEqual((self.lib / name).read_bytes(), self.new[name])
        for name in installer.OPERATORS:
            self.assertEqual((self.operations / name).read_bytes(), self.new[name])
        for name in installer.UNITS_FILES:
            self.assertEqual((self.units / name).read_bytes(), self.new[name])
        self.assertEqual(json.loads(self.settings_file.read_bytes())['assets'],
                         {name: io.sha(self.new[name]) for name in installer.UPDATER})

    def test_rotation_refresh_is_exact_and_preserves_the_other_installed_tools(self):
        installer.adopt(io, self.bundle, self.digest, True)
        previous = io.read_private(self.operations / 'assets.json')
        base = installer.refresh_rotation(io, None, None, False)
        candidate = b'# reviewed rotation revision\n'
        (self.bundle / installer.ROTATOR).write_bytes(candidate)
        raw = installer.encode({**base, 'rotation_sha256': io.sha(candidate)})
        (self.bundle / 'backend-rotation-refresh.json').write_bytes(raw)
        digest = io.sha(raw)
        self.assertEqual(installer.refresh_rotation(io, self.bundle, digest, False)['status'],
                         'rotation_refresh_preview')
        self.assertEqual(io.read_private(self.operations / 'assets.json'), previous)
        self.assertEqual(installer.refresh_rotation(io, self.bundle, digest, True)['status'],
                         'rotation_refreshed')
        self.assertEqual((self.operations / installer.ROTATOR).read_bytes(), candidate)
        self.assertEqual((self.state / ('backend-rotation-refresh-' + digest) / 'assets.json').read_bytes(), previous)
        for name in set(installer.OPERATORS) - {installer.ROTATOR}:
            self.assertEqual((self.operations / name).read_bytes(), self.new[name])

    def test_rotation_refresh_updates_the_two_reviewed_retention_tools_together(self):
        installer.adopt(io, self.bundle, self.digest, True)
        base = installer.refresh_rotation(io, None, None, False)
        revised = {
            installer.ROTATOR: b'# reviewed rotation revision\n',
            installer.COMPACTOR: b'# reviewed compaction revision\n',
        }
        for name, raw in revised.items():
            (self.bundle / name).write_bytes(raw)
        raw = installer.encode({**base, 'rotation_sha256': io.sha(revised[installer.ROTATOR]),
                                'compaction_sha256': io.sha(revised[installer.COMPACTOR])})
        (self.bundle / 'backend-rotation-refresh.json').write_bytes(raw)
        digest = io.sha(raw)
        compactor = self.bundle / installer.COMPACTOR
        compactor.write_bytes(b'# changed after review\n')
        with self.assertRaisesRegex(ValueError, 'release_rotation_baseline_changed'):
            installer.refresh_rotation(io, self.bundle, digest, True)
        for name in revised:
            self.assertEqual((self.operations / name).read_bytes(), self.new[name])
        compactor.write_bytes(revised[installer.COMPACTOR])
        self.assertEqual(installer.refresh_rotation(io, self.bundle, digest, True)['status'],
                         'rotation_refreshed')
        journal = self.state / ('backend-rotation-refresh-' + digest)
        for name, raw in revised.items():
            self.assertEqual((self.operations / name).read_bytes(), raw)
            self.assertEqual((journal / name).read_bytes(), self.new[name])
