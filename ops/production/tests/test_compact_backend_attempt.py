"""Isolated release-attempt compaction regressions."""
from hashlib import sha256
import importlib.util
import json
import os
from pathlib import Path
import shutil
import sys
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch
import zipfile


PRODUCTION = Path(__file__).resolve().parents[1]


def load(name, file):
    spec = importlib.util.spec_from_file_location(name, PRODUCTION / file)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def write(path, payload):
    if isinstance(payload, dict):
        payload = json.dumps(payload, sort_keys=True).encode()
    path.write_bytes(payload)
    path.chmod(0o600)
    return sha256(payload).hexdigest()


@unittest.skipUnless(sys.platform.startswith('linux') and os.geteuid() == 0, 'requires Linux root fixture')
class CompactionTests(unittest.TestCase):
    def setUp(self):
        self.root = Path(self.enterContext(tempfile.TemporaryDirectory(prefix='compact-attempt-test-')))
        self.op = load('compact_attempt_test', 'compact-backend-attempt.py')
        self.archiver = load('archive_compact_test', 'archive-completed-backend-upload.py')
        self.state = self.op.STATE = self.archiver.STATE = self.root / 'state'
        self.state.mkdir(mode=0o700)
        for child in ('attempts', 'requests', 'submissions', 'archived-incoming', 'incoming'):
            (self.state / child).mkdir(mode=0o700)
        self.op.INSTALL_LOCK = self.root / 'install.lock'
        self.op.MAINTENANCE = self.root / 'maintenance'
        self.op.CURRENT = self.root / 'current'
        for lock in (self.state / 'receiver.lock', self.op.INSTALL_LOCK):
            write(lock, b'')
        self.active = 'backend-aaaaaaaaaaaa-bbbbbbbbbbbb'
        (self.root / self.active).mkdir()
        self.op.CURRENT.symlink_to(self.root / self.active)
        self.operation = 'f' * 32
        source, tree = '1' * 40, '2' * 64
        self.release = f'backend-{source[:12]}-{tree[:12]}'
        self.attempt = self.state / 'attempts' / self.operation
        self.attempt.mkdir(mode=0o700)
        self.tar = self.attempt / f'{self.release}.tar.gz'
        self.tar_content = b'archive fixture' * 8192
        tar_sha = write(self.tar, self.tar_content)
        manifest = self.attempt / f'{self.release}.manifest.json'
        manifest_sha = write(manifest, {'release_id': self.release, 'source_sha': source,
                                        'package_tree_sha256': tree})
        self.run, self.run_attempt, self.artifact = '123', '1', '456'
        ci = {'repository': 'oscarvalenzuela25/Nodia', 'run_id': self.run, 'run_attempt': self.run_attempt,
              'event': 'push', 'ref': 'refs/heads/master'}
        metadata = self.attempt / 'build-metadata.json'
        common = {'schema_version': 1, 'component': 'server', 'production_eligible': True,
                  'release_id': self.release, 'source_sha': source, 'package_tree_sha256': tree,
                  'archive_file': self.tar.name, 'archive_sha256': tar_sha, 'manifest_file': manifest.name,
                  'manifest_sha256': manifest_sha, 'ci': ci}
        metadata_sha = write(metadata, common)
        result = self.attempt / 'artifact-result.json'
        write(result, {**common, 'metadata_file': metadata.name, 'metadata_sha256': metadata_sha})
        self.original = self.state / 'archived-incoming' / 'server-123-1' / '456.zip'
        incoming = self.state / 'incoming' / self.original.parent.name / self.original.name
        incoming.parent.mkdir(mode=0o700)
        with zipfile.ZipFile(incoming, 'w') as archive:
            for member in (self.tar, manifest, metadata, result):
                archive.write(member, member.name)
        incoming.chmod(0o600)
        self.zip = self.attempt / self.original.name
        shutil.copyfile(incoming, self.zip)
        self.zip.chmod(0o600)
        self.original_digest = self.archiver.zip_digest(incoming)
        self.state_path = self.attempt / 'state.json'
        self.state_fields = {'schema_version': 1, 'operation_id': self.operation, 'phase': 'complete',
                             'candidate_release': self.release}
        write(self.state_path, self.state_fields)
        message = {'schema_version': 1, 'command': 'deploy', 'operation_id': self.operation, 'artifact_id': self.artifact,
                   'artifact_zip_sha256': self.original_digest[1], 'source_sha': source,
                   'expected_current_release': self.active, 'expected_current_tree_sha256': 'b' * 64,
                   'run_id': self.run, 'run_attempt': self.run_attempt}
        self.submission = self.state / 'submissions' / f'{self.operation}.json'
        write(self.submission, {'schema_version': 1, 'message': message, 'submitted_at': 'fixture'})
        self.request = self.state / 'requests' / f'{self.operation}.json'
        write(self.request, {**{key: value for key, value in message.items()
                                if key not in ('command', 'run_id', 'run_attempt')},
                             'schema_version': 1, 'artifact_directory': self.original.parent.name})
        self.log = self.attempt / 'operator.log'
        write(self.log, b'diagnostic retained')
        settings = self.state / 'receiver-settings.json'
        settings_sha = write(settings, {'assets': {self.op.RECEIVER: 'a' * 64}})
        self.status = {'status': 'deployment_ready', 'blocked': False,
                       'current': {'release_id': self.active, 'source_sha': 'a' * 40, 'package_tree_sha256': 'b' * 64},
                       'application': {'api_active': True, 'worker_active': True}}
        self.receiver = SimpleNamespace(deployment_status=lambda: self.status, validate_message=lambda value: value,
                                        application_service_guard=lambda: SimpleNamespace(prior_updates_blocked=lambda: False),
                                        operation_status=lambda _: {'phase': self.archiver.read_json(self.state_path)[0]['phase'],
                                                                    'automatic_retry_allowed': False,
                                                                    'deployment_performed': True})
        self.archiver.validate_environment = lambda: None
        self.archiver.load_receiver = lambda _: (self.receiver, settings_sha)
        self.archiver.archive_locked(self.operation, self.original_digest[1], 'a' * 64, self.receiver,
                                     settings_sha, apply=True)
        self.archive_record = self.state / f'archive-completed-upload-{self.operation}'
        preserved = (self.original, self.state_path, self.request, self.submission, result, metadata,
                     manifest, self.log, self.archive_record / 'intent.json', self.archive_record / 'receipt.json')
        self.preserved_bytes = {path: path.read_bytes() for path in preserved}
        self.op.pinned_archiver = lambda: (self.archiver, settings_sha, {self.op.RECEIVER: 'a' * 64})
        self.op.writers = lambda: {'nodia-api.service': 101, 'nodia-ai-worker.service': 102}
        self.op.healthy = lambda: None
        self.op.BACKUP_ENV = self.root / 'backup-runner.env'
        write(self.op.BACKUP_ENV, b'NODIA_AI_BACKUP_SCRIPT=/opt/nodia/current/backup.mjs\n')
        self.enterContext(patch.object(self.op.subprocess, 'check_output', return_value=b''))

    def preview(self, member):
        return self.op.operate(self.operation, member)

    def assert_preserved(self):
        for path, content in self.preserved_bytes.items():
            self.assertEqual(path.read_bytes(), content)
        self.assertEqual(self.op.CURRENT.resolve(strict=True).name, self.active)
        self.assertEqual(self.archiver.archive_records(), {(self.original.parent.name, self.artifact)})

    def test_loads_only_the_reviewed_archiver_under_protected_parents(self):
        module = load('pins_compact_test', 'compact-backend-attempt.py')
        with tempfile.TemporaryDirectory(prefix='compact-pins-', dir=Path.home()) as root:
            module.STATE, module.LIB = Path(root) / 'state', Path(root) / 'library'
            module.STATE.mkdir(mode=0o700)
            module.LIB.mkdir(mode=0o700)
            source = (PRODUCTION / module.ARCHIVER).read_bytes()
            installed = module.LIB / module.ARCHIVER
            installed.write_bytes(source)
            installed.chmod(0o644)
            assets = {module.ARCHIVER: sha256(source).hexdigest()}
            settings_sha = write(module.STATE / 'receiver-settings.json', {'assets': assets})
            _, observed, loaded = module.pinned_archiver()
            self.assertEqual((observed, loaded), (settings_sha, assets))
            installed.write_bytes(source + b'\n')
            with self.assertRaisesRegex(ValueError, 'compaction_archiver_pin_mismatch'):
                module.pinned_archiver()
            module.LIB.chmod(0o777)
            with self.assertRaisesRegex(ValueError, 'unprotected_compaction_asset_directory'):
                module.pinned_archiver()

    def test_compacts_only_exact_authorized_member_and_preserves_records(self):
        for member, selected, other in (('tar', self.tar, self.zip), ('zip', self.zip, self.tar)):
            plan = self.preview(member)
            self.assertTrue(selected.exists())
            digest = plan['scope_sha256']
            receipt = self.op.operate(self.operation, member, approval=digest)
            self.assertEqual(receipt['status'], 'compacted')
            self.assertEqual(receipt['path'], str(selected))
            self.assertFalse(selected.exists())
            if member == 'tar':
                self.assertTrue(other.exists())
            self.assertEqual(receipt, self.op.operate(self.operation, member, approval=digest))
        self.assert_preserved()

    def test_rejects_changed_scope_without_mutation(self):
        plan = self.preview('tar')
        old = self.tar.stat().st_mtime_ns
        os.utime(self.tar, ns=(old + 5, old + 5))
        with self.assertRaisesRegex(ValueError, 'compaction_approval_scope_mismatch'):
            self.op.operate(self.operation, 'tar', approval=plan['scope_sha256'])
        self.assertEqual(self.tar.read_bytes(), self.tar_content)
        self.assertFalse(list(self.state.glob(self.op.PREFIX + '*')))
        self.assert_preserved()

    def test_rejects_modified_secondary_before_preview(self):
        self.tar.write_bytes(b'changed')
        with self.assertRaisesRegex(ValueError, 'compaction_secondary_digest_mismatch'):
            self.preview('tar')
        self.assertTrue(self.tar.exists())
        self.assert_preserved()

    def test_rejects_a_structurally_complete_archive_index_with_different_provenance(self):
        for name in ('intent.json', 'receipt.json'):
            path = self.archive_record / name
            evidence, _ = self.archiver.read_json(path)
            write(path, {**evidence, 'artifact_zip_sha256': '0' * 64})
        self.assertTrue(self.archiver.archive_records())
        with self.assertRaisesRegex(ValueError, 'compaction_archive_receipt_mismatch'):
            self.preview('tar')
        self.assertTrue(self.tar.exists())

    def test_rejects_an_open_archive_reader(self):
        with self.tar.open('rb'):
            with self.assertRaisesRegex(ValueError, 'compaction_member_in_use'):
                self.preview('tar')
        self.assertEqual(self.preview('tar')['status'], 'preview')

    def test_rejects_a_protected_recovery_reference(self):
        write(self.attempt / 'post-migration-recovery-receipt.json', {'original': str(self.tar)})
        with self.assertRaisesRegex(ValueError, 'compaction_member_has_protected_reference'):
            self.preview('tar')

    def test_keeps_active_release_and_noncomplete_operations(self):
        self.status['current']['source_sha'] = '1' * 40
        with self.assertRaisesRegex(ValueError, 'compaction_candidate_protected'):
            self.preview('tar')
        self.status['current']['source_sha'] = 'a' * 40
        write(self.state_path, {**self.state_fields, 'phase': 'failed'})
        with self.assertRaisesRegex(ValueError, 'compaction_operation_not_closed'):
            self.preview('tar')
        self.assertEqual(self.tar.read_bytes(), self.tar_content)

    def test_recovers_a_pending_move_from_the_quarantine(self):
        plan = self.preview('tar')
        journal = self.state / f'{self.op.PREFIX}{self.operation}-tar'
        journal.mkdir(mode=0o700)
        self.archiver.save_new(journal / 'intent.json', {
            'schema_version': 1, 'scope_sha256': plan['scope_sha256'], 'scope': plan['scope'],
        })
        self.tar.rename(journal / 'secondary')
        with self.assertRaisesRegex(ValueError, 'compaction_needs_explicit_recovery'):
            self.preview('zip')
        receipt = self.op.operate(self.operation, 'tar', recovery=plan['scope_sha256'])
        self.assertEqual(receipt['status'], 'restored')
        self.assertEqual(self.tar.read_bytes(), self.tar_content)
        self.assertEqual(self.tar.stat().st_mtime_ns, plan['scope']['target_identity'][3])
        self.assert_preserved()

    def test_recovers_an_interrupted_reconstruction(self):
        plan = self.preview('zip')
        journal = self.state / f'{self.op.PREFIX}{self.operation}-zip'
        journal.mkdir(mode=0o700)
        self.archiver.save_new(journal / 'intent.json', {
            'schema_version': 1, 'scope_sha256': plan['scope_sha256'], 'scope': plan['scope'],
        })
        self.zip.unlink()
        write(journal / 'restore', b'partial')
        receipt = self.op.operate(self.operation, 'zip', recovery=plan['scope_sha256'])
        self.assertEqual(receipt['status'], 'restored')
        self.assertFalse((journal / 'restore').exists())
        self.assertEqual(self.archiver.zip_digest(self.zip), self.original_digest)
        self.assert_preserved()

    def test_recovers_after_an_unrelated_deployment_advances_current(self):
        plan = self.preview('tar')
        journal = self.state / f'{self.op.PREFIX}{self.operation}-tar'
        journal.mkdir(mode=0o700)
        self.archiver.save_new(journal / 'intent.json', {
            'schema_version': 1, 'scope_sha256': plan['scope_sha256'], 'scope': plan['scope'],
        })
        self.tar.rename(journal / 'secondary')
        self.active = 'backend-333333333333-444444444444'
        (self.root / self.active).mkdir()
        self.op.CURRENT.unlink()
        self.op.CURRENT.symlink_to(self.root / self.active)
        self.status['current'] = {'release_id': self.active, 'source_sha': '3' * 40, 'package_tree_sha256': '4' * 64}
        receipt = self.op.operate(self.operation, 'tar', recovery=plan['scope_sha256'])
        self.assertEqual(receipt['status'], 'restored')
        self.assertEqual(self.tar.read_bytes(), self.tar_content)
        self.assert_preserved()

    def test_reconstructs_after_post_purge_verification_failure(self):
        plan = self.preview('tar')
        failed = False

        def health():
            nonlocal failed
            if not failed and not self.tar.exists() and not list(self.state.glob(f'{self.op.PREFIX}*/secondary')):
                failed = True
                raise ValueError('injected_health_failure')

        self.op.healthy = health
        with self.assertRaisesRegex(ValueError, 'injected_health_failure'):
            self.op.operate(self.operation, 'tar', approval=plan['scope_sha256'])
        self.assertTrue(failed)
        self.assertEqual(self.tar.read_bytes(), self.tar_content)
        self.assertEqual(self.tar.stat().st_mtime_ns, plan['scope']['target_identity'][3])
        self.assertEqual(self.op.operate(self.operation, 'tar', recovery=plan['scope_sha256'])['status'], 'restored')
        self.assert_preserved()


if __name__ == '__main__':
    unittest.main()
