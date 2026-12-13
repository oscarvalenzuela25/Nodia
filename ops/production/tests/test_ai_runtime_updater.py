"""Reviewed application extensions; no account, inference or updater effects."""
import ast
from contextlib import contextmanager
import importlib.util
import hashlib
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

BASE = Path(__file__).resolve().parents[1]


def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


adapter = load('ai_updater_host', BASE / 'update-backend.py')
policy = load('ai_updater_policy', BASE / 'backend_update.py')


def registry():
    return {'schema_version': 1, 'purpose': 'nodia_ai_runtime_consumers',
            'units': {unit: dict(adapter.AI_RUNTIME_HASHES) for unit in adapter.SERVICES}}


class RegistryContractTests(unittest.TestCase):
    def test_hashes_match_the_reviewed_provisioning_templates(self):
        self.assertEqual(adapter.AI_RUNTIME_TEMPLATES['70-codex-runtime.conf'],
                         (BASE / 'ai-runtime/codex-runtime.conf').read_bytes())
        source = ast.parse((BASE / 'ai-runtime/activate-ai-runtime.py').read_text(encoding='utf-8'))
        gemini = [node.value for node in ast.walk(source) if isinstance(node, ast.Constant)
                  and isinstance(node.value, bytes)
                  and node.value.startswith(b'[Unit]\nWants=nodia-gemini.service\n')]
        self.assertEqual(gemini, [adapter.AI_RUNTIME_TEMPLATES['71-gemini-runtime.conf']])
        self.assertEqual(adapter.ai_runtime_registry(registry()), registry())

    def test_only_both_application_units_and_two_pinned_hashes_are_allowed(self):
        mutations = [
            lambda value: value.update(schema_version=True),
            lambda value: value.update(purpose='arbitrary_root_dropins'),
            lambda value: value.update(extra='unknown'),
            lambda value: value['units'].pop('nodia-ai-worker.service'),
            lambda value: value['units'].update({'nodia-ai-backup.service': dict(adapter.AI_RUNTIME_HASHES)}),
            lambda value: value['units']['nodia-api.service'].pop('71-gemini-runtime.conf'),
            lambda value: value['units']['nodia-api.service'].update({'99-override.conf': 'a' * 64}),
            lambda value: value['units']['nodia-api.service'].update({'70-codex-runtime.conf': 'a' * 64}),
        ]
        for change in mutations:
            value = registry()
            change(value)
            with self.subTest(value=value), self.assertRaisesRegex(ValueError, 'ai_runtime_registry_invalid'):
                adapter.ai_runtime_registry(value)


class RuntimeDropinGuardTests(unittest.TestCase):
    def setUp(self):
        # On Linux these are real root-owned POSIX files. Windows cannot model Unix
        # owner/mode bits: content/inventory tests there explicitly mock that boundary.
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        root = Path(self.temporary.name).resolve()
        self.units = root / 'systemd'
        self.units.mkdir()
        self.registry = root / 'consumers.json'
        self.host = adapter.Host(policy, None, {'service_hashes': {}})
        for unit in adapter.SERVICES:
            path = self.units / unit
            path.write_bytes(b'synthetic reviewed base unit\n')
            path.chmod(0o644)
            self.host.settings['service_hashes'][unit] = adapter.sha_file(path)
        self.addCleanup(patch.stopall)
        patch.object(adapter, 'SYSTEMD_UNITS', self.units).start()
        patch.object(adapter, 'AI_CONSUMERS', self.registry).start()
        self.real_protected = adapter.protected
        if os.name == 'nt':
            def filesystem_metadata(path, **_):
                if path.is_symlink():
                    raise ValueError('unsafe_protected_path')
                return path.stat()
            patch.object(adapter, 'protected', side_effect=filesystem_metadata).start()
        else:
            # tempfile's shared /tmp parent is intentionally writable, unlike /etc.
            # Validate actual fixture nodes; do not reinterpret /tmp as production.
            def filesystem_metadata(path, **kwargs):
                if path in self.registry.parents and path not in (root,):
                    return path.stat()
                return self.real_protected(path, **kwargs)
            patch.object(adapter, 'protected', side_effect=filesystem_metadata).start()

    def state(self, unit='nodia-api.service'):
        return {'DropInPaths': ' '.join(str(self.units / (unit + '.d') / name)
                                       for name in adapter.AI_RUNTIME_HASHES)}

    def configure(self):
        self.registry.write_text(json.dumps(registry()), encoding='utf-8')
        self.registry.chmod(0o600)
        for unit in adapter.SERVICES:
            parent = self.units / (unit + '.d')
            parent.mkdir()
            parent.chmod(0o755)
            for name, data in adapter.AI_RUNTIME_TEMPLATES.items():
                child = parent / name
                child.write_bytes(data)
                child.chmod(0o644)

    @contextmanager
    def symlink(self, link, target):
        try:
            link.symlink_to(target)
        except OSError as error:
            if os.name != 'nt' or getattr(error, 'winerror', None) != 1314:
                raise
            # An unprivileged Windows account can lack SeCreateSymbolicLinkPrivilege.
            # Model only this path at the existing Windows metadata boundary.
            link.touch(exist_ok=False)
            try:
                with patch.object(Path, 'is_symlink', lambda path: path == link):
                    yield
            finally:
                link.unlink()
        else:
            try:
                yield
            finally:
                link.unlink()

    def test_absent_registry_preserves_no_dropin_legacy(self):
        for unit in adapter.SERVICES:
            self.host.service_overrides(unit, {'DropInPaths': ''})
        with self.assertRaises(policy.Rejected):
            self.host.service_overrides('nodia-api.service', self.state())

    def test_exact_extensions_pass_pre_and_post_observation_without_mutation(self):
        self.configure()
        before = {p: p.read_bytes() for p in self.units.rglob('*') if p.is_file()}
        for _ in range(2):
            for unit in adapter.SERVICES:
                self.host.service_overrides(unit, self.state(unit))
        self.assertEqual(before, {p: p.read_bytes() for p in self.units.rglob('*') if p.is_file()})

    def storefront(self):
        environment = self.units.parent / 'ecommerce-storefront.env'
        environment.write_bytes(b'SYNTHETIC=fixture\n')
        environment.chmod(0o600)
        patch.object(adapter, 'ECOMMERCE_STOREFRONT_ENVIRONMENT', environment).start()
        target = self.units / 'nodia-api.service.d' / '60-ecommerce-storefront.conf'
        target.parent.mkdir(exist_ok=True)
        target.write_bytes(b'[Service]\nEnvironmentFile=/etc/nodia/ecommerce-storefront.env\n')
        target.chmod(0o644)
        self.host.settings['ecommerce_storefront_dropin_sha256'] = adapter.sha_file(target)
        return target, environment

    def test_storefront_requires_explicit_exact_pin_even_without_ai_registry(self):
        target, _ = self.storefront()
        state = {'DropInPaths': str(target)}
        self.host.service_overrides('nodia-api.service', state)
        self.host.service_overrides('nodia-ai-worker.service', {'DropInPaths': ''})
        for pin in (None, False, '1' * 64):
            self.host.settings['ecommerce_storefront_dropin_sha256'] = pin
            with self.subTest(pin=pin), self.assertRaisesRegex(policy.Rejected, 'ecommerce_storefront_pin_invalid'):
                self.host.service_overrides('nodia-api.service', state)
        del self.host.settings['ecommerce_storefront_dropin_sha256']
        with self.assertRaisesRegex(policy.Rejected, 'installed_service_changed_or_overridden'):
            self.host.service_overrides('nodia-api.service', state)

    def test_storefront_is_api_only_and_preserves_exact_registered_runtime_inventory(self):
        self.configure()
        target, _ = self.storefront()
        state = {'DropInPaths': str(target) + ' ' + self.state()['DropInPaths']}
        worker = 'nodia-ai-worker.service'
        self.host.service_overrides('nodia-api.service', state)
        self.host.service_overrides(worker, self.state(worker))
        self.assertEqual(json.loads(self.registry.read_bytes()), registry())
        self.assertNotIn(target.name, adapter.AI_RUNTIME_HASHES)
        with self.assertRaisesRegex(policy.Rejected, 'installed_service_changed_or_overridden'):
            self.host.service_overrides('nodia-api.service', self.state())
        worker_target = self.units / (worker + '.d') / target.name
        worker_target.write_bytes(target.read_bytes())
        worker_target.chmod(0o644)
        with self.assertRaisesRegex(policy.Rejected, 'ai_runtime_dropin_inventory_changed'):
            self.host.service_overrides(worker, self.state(worker))
        with self.assertRaisesRegex(policy.Rejected, 'installed_service_changed_or_overridden'):
            self.host.service_overrides(worker, {'DropInPaths': str(worker_target) + ' ' + self.state(worker)['DropInPaths']})
        target.write_bytes(target.read_bytes().replace(b'storefront', b'storefr0nt'))
        with self.assertRaisesRegex(policy.Rejected, 'ai_runtime_dropin_changed'):
            self.host.service_overrides('nodia-api.service', state)
        target.unlink()
        with self.assertRaisesRegex(policy.Rejected, 'ai_runtime_dropin_inventory_changed'):
            self.host.service_overrides('nodia-api.service', state)

    def test_storefront_environment_must_be_private_regular_and_nonempty(self):
        target, environment = self.storefront()
        state = {'DropInPaths': str(target)}
        if os.name == 'posix':
            environment.chmod(0o644)
            with self.assertRaisesRegex(ValueError, 'protected_mode_mismatch'):
                self.host.service_overrides('nodia-api.service', state)
            environment.chmod(0o600)
        environment.write_bytes(b'')
        with self.assertRaisesRegex(policy.Rejected, 'ecommerce_storefront_environment_invalid'):
            self.host.service_overrides('nodia-api.service', state)
        environment.unlink()
        with self.assertRaises(FileNotFoundError):
            self.host.service_overrides('nodia-api.service', state)
        with self.symlink(environment, target), self.assertRaisesRegex(ValueError, 'unsafe_protected_path'):
            self.host.service_overrides('nodia-api.service', state)

    def test_storefront_and_registered_cv_runtime_share_the_api_inventory(self):
        self.configure()
        storefront, _ = self.storefront()
        value = registry()
        value['teacher_host'] = {'environment_sha256': 'a' * 64, 'binary_sha512': 'b' * 128}
        value['codex_cv_runtime'] = {
            'schema_version': 1, 'source_sha': '1' * 40, 'source_tree_sha': '2' * 40,
            'binary_sha512': '3' * 128, 'catalog_sha512': '4' * 128, 'manifest_sha256': '5' * 64,
        }
        paths = {}
        templates = {
            adapter.TEACHER_RUNTIME_NAME: adapter.TEACHER_RUNTIME_TEMPLATE,
            adapter.CODEX_CV_RUNTIME_NAME: adapter.CODEX_CV_RUNTIME_TEMPLATE,
        }
        for unit in adapter.SERVICES:
            directory = self.units / (unit + '.d')
            paths[unit] = [str(directory / name) for name in adapter.AI_RUNTIME_HASHES]
            for name, template in templates.items():
                dropin = directory / name
                dropin.write_bytes(template)
                dropin.chmod(0o644)
                value['units'][unit][name] = adapter.sha_file(dropin)
                paths[unit].append(str(dropin))
        paths['nodia-api.service'].insert(0, str(storefront))
        self.registry.write_text(json.dumps(value), encoding='utf-8')
        with patch.object(adapter, 'teacher_runtime_descriptor', return_value=value['teacher_host']), \
                patch.object(adapter, 'codex_cv_runtime_descriptor', return_value=value['codex_cv_runtime']):
            for unit in adapter.SERVICES:
                self.host.service_overrides(unit, {'DropInPaths': ' '.join(paths[unit])})

    def test_teacher_extension_pins_environment_and_binary_and_rejects_drift(self):
        self.configure()
        root = self.units.parent
        environment = root / 'teacher-runtime.env'
        hosts = root / 'hosts'; hosts.mkdir()
        content = b'Synthetic host, never executed.\n'
        checksum = hashlib.sha512(content).hexdigest()
        target = hosts / ('host-' + checksum)
        target.write_bytes(content); target.chmod(0o755)
        environment.write_bytes((f'NODIA_CODEX_TEACHER_HOST=/usr/local/lib/nodia/teacher-runtime/host-{checksum}\n'
                                 f'NODIA_CODEX_TEACHER_HOST_SHA512={checksum}\n').encode())
        environment.chmod(0o644)
        patch.object(adapter, 'TEACHER_ENVIRONMENT', environment).start()
        patch.object(adapter, 'TEACHER_HOST_ROOT', hosts).start()
        value = registry()
        value['teacher_host'] = adapter.teacher_runtime_descriptor()
        extra_hash = hashlib.sha256(adapter.TEACHER_RUNTIME_TEMPLATE).hexdigest()
        states = {}
        for unit in adapter.SERVICES:
            value['units'][unit][adapter.TEACHER_RUNTIME_NAME] = extra_hash
            path = self.units / (unit + '.d') / adapter.TEACHER_RUNTIME_NAME
            path.write_bytes(adapter.TEACHER_RUNTIME_TEMPLATE); path.chmod(0o644)
            states[unit] = {'DropInPaths': self.state(unit)['DropInPaths'] + ' ' + str(path)}
        self.registry.write_text(json.dumps(value), encoding='utf-8')
        for unit in adapter.SERVICES:
            self.host.service_overrides(unit, states[unit])
        target.write_bytes(b'X' * len(content))
        with self.assertRaisesRegex(ValueError, 'teacher_runtime_binary_changed'):
            self.host.service_overrides('nodia-api.service', states['nodia-api.service'])
        target.write_bytes(content)
        environment.write_bytes(environment.read_bytes() + b'JWT_SECRET=forbidden\n')
        with self.assertRaisesRegex(ValueError, 'teacher_runtime_environment_invalid'):
            self.host.service_overrides('nodia-ai-worker.service', states['nodia-ai-worker.service'])

    def test_backup_units_never_accept_ai_or_arbitrary_dropins(self):
        self.configure()
        for unit in (*adapter.BACKUPS, *adapter.TIMERS):
            self.host.service_overrides(unit, {'DropInPaths': ''})
            with self.subTest(unit=unit), self.assertRaises(policy.Rejected):
                self.host.service_overrides(unit, self.state(unit))

    def test_extra_loaded_or_unloaded_dropins_are_rejected(self):
        self.configure()
        with self.assertRaises(policy.Rejected):
            self.host.service_overrides('nodia-api.service',
                {'DropInPaths': self.state()['DropInPaths'] + ' /run/systemd/system/override.conf'})
        extra = self.units / 'nodia-api.service.d/99-extra.conf'
        extra.write_bytes(b'[Service]\nUser=root\n')
        extra.chmod(0o644)
        with self.assertRaisesRegex(policy.Rejected, 'ai_runtime_dropin_inventory_changed'):
            self.host.service_overrides('nodia-api.service', self.state())

    def test_changed_bytes_or_missing_dropin_do_not_get_repaired(self):
        self.configure()
        target = self.units / 'nodia-api.service.d/70-codex-runtime.conf'
        changed = b'[Service]\nExecStart=/bin/sh\n'
        target.write_bytes(changed)
        with self.assertRaisesRegex(policy.Rejected, 'ai_runtime_dropin_changed'):
            self.host.service_overrides('nodia-api.service', self.state())
        self.assertEqual(target.read_bytes(), changed)
        target.unlink()
        with self.assertRaisesRegex(policy.Rejected, 'ai_runtime_dropin_inventory_changed'):
            self.host.service_overrides('nodia-api.service', self.state())

    def test_registry_removal_or_replacement_mid_update_is_rejected(self):
        self.configure()
        self.host.service_overrides('nodia-api.service', self.state())
        self.registry.unlink()
        with self.assertRaisesRegex(policy.Rejected, 'ai_runtime_registry_changed_during_update'):
            self.host.service_overrides('nodia-ai-worker.service', self.state('nodia-ai-worker.service'))
        self.registry.write_text(json.dumps(registry(), indent=2), encoding='utf-8')
        self.registry.chmod(0o600)
        with self.assertRaisesRegex(policy.Rejected, 'ai_runtime_registry_changed_during_update'):
            self.host.service_overrides('nodia-api.service', self.state())

    def test_base_unit_hash_is_still_pinned(self):
        self.configure()
        self.host.service_overrides('nodia-api.service', self.state())
        target = self.units / 'nodia-api.service'
        target.write_bytes(b'[Service]\nUser=root\n')
        with self.assertRaisesRegex(policy.Rejected, 'installed_service_changed_or_overridden'):
            self.host.service_overrides('nodia-api.service', self.state())

    def test_symlink_and_mutable_files_cannot_gain_trust_from_registry(self):
        self.configure()
        target = self.units / 'nodia-api.service.d/70-codex-runtime.conf'
        original = target.read_bytes()
        target.unlink()
        with self.symlink(target, self.units / 'nodia-api.service'), self.assertRaises(ValueError):
            self.host.service_overrides('nodia-api.service', self.state())
        target.write_bytes(original)
        if os.name == 'posix':
            target.chmod(0o666)
            with self.assertRaises(ValueError):
                self.host.service_overrides('nodia-api.service', self.state())
        else:
            with patch.object(adapter, 'protected', side_effect=ValueError('unsafe_protected_path')):
                with self.assertRaises(ValueError):
                    self.host.service_overrides('nodia-api.service', self.state())


if __name__ == '__main__':
    unittest.main(verbosity=2)
