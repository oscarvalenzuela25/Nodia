"""Release rotation checks on disposable data only."""
import hashlib
import importlib.util
import io
import json
import os
from pathlib import Path
import sys
import tarfile
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch
import zipfile


def load(filename):
    source = Path(__file__).resolve().parents[1] / filename
    spec = importlib.util.spec_from_file_location(filename, source)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


rotation = load('rotate-backend-releases.py')
policy = load('backend_update.py')


def identity(source, tree):
    return {'source_sha': source * 40, 'package_tree_sha256': tree * 64,
            'release_id': f'backend-{source * 12}-{tree * 12}'}


ACTIVE, PREVIOUS, OLDER = identity('c', '3'), identity('b', '2'), identity('a', '1')


class ReceiptTests(unittest.TestCase):
    def test_migration_order_and_exact_identity_are_preserved(self):
        migration = policy.migration_receipt(
            {'before': 20, 'ledger_sha256': 'a' * 64},
            {'before': 20, 'target': 22, 'ledger_sha256': 'b' * 64, 'applied': 2,
             'applied_migrations': ['AddStatus1700000000000', 'FillStatus1700000000001']},
        )
        self.assertEqual(migration['applied_migrations'], ['AddStatus1700000000000', 'FillStatus1700000000001'])
        self.assertEqual(migration['before_ledger_sha256'], 'a' * 64)
        self.assertEqual(migration['after_ledger_sha256'], 'b' * 64)
        with self.assertRaisesRegex(policy.Rejected, 'migration_receipt_invalid'):
            policy.migration_receipt({'before': 20, 'ledger_sha256': 'a' * 64}, {'applied': 1})

    def test_rollback_only_for_exact_tested_pair_and_resulting_ledger(self):
        migration = {'after_ledger_sha256': 'e' * 64, 'applied_migrations': ['AddStatus1700000000000']}
        proof = {'schema_version': 1, 'status': 'passed', 'worker_started': True,
                 'baseline': PREVIOUS, 'candidate': ACTIVE, 'rollback': {
                     'ledger_sha256': 'e' * 64, 'previous_api_started': True,
                     'previous_worker_started': True, 'representative_reads_and_writes': True}}
        self.assertEqual(policy.rollback_compatibility(PREVIOUS, ACTIVE, migration, proof)['proof'],
                         'migration_rehearsal')
        self.assertIsNone(policy.rollback_compatibility(OLDER, ACTIVE, migration, proof))
        self.assertIsNone(policy.rollback_compatibility(PREVIOUS, ACTIVE, migration, {**proof, 'rollback': None}))
        self.assertIsNone(policy.rollback_compatibility(PREVIOUS, ACTIVE,
                         {**migration, 'after_ledger_sha256': 'f' * 64}, proof))
        self.assertEqual(policy.rollback_compatibility(PREVIOUS, identity('d', '2'),
                         {**migration, 'applied_migrations': []}, None)['proof'], 'identical_package')


class RetirementTests(unittest.TestCase):
    def setUp(self):
        work = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.state, self.releases = work / 'state', work / 'releases'
        self.state.mkdir()
        self.releases.mkdir()
        self.enterContext(patch.object(rotation, 'STATE', self.state))
        self.enterContext(patch.object(rotation, 'RELEASES', self.releases))
        for release in (ACTIVE, PREVIOUS, OLDER):
            tree = self.releases / release['release_id']
            tree.mkdir()
            (tree / 'payload').write_text(release['source_sha'])
        self.target = self.releases / OLDER['release_id']
        self.held = self.releases / ('.' + rotation.PREFIX + OLDER['release_id'])
        self.archive = work / 'official.zip'
        self.archive.write_bytes(b'the verified original')
        self.receipt = {'current': ACTIVE, 'previous': PREVIOUS, 'superseded': OLDER}
        self.host = SimpleNamespace(current_release_receipt=lambda: (self.receipt, 'a' * 64), p=policy)
        self.status = {'current': ACTIVE}
        self.index = {'original'}
        self.graph = {}
        self.maintenance = SimpleNamespace(encode=lambda value: json.dumps(value, sort_keys=True).encode(),
            backend_status=Mock(return_value=self.status), writers=Mock(return_value={'api': 2, 'worker': 3}),
            healthy=Mock(), check_in_use=Mock())
        self.archiver = SimpleNamespace(
            sha=lambda raw: hashlib.sha256(raw).hexdigest(),
            protected=lambda path, mode=None, **unused: path.lstat(),
            save_new=lambda path, value: path.write_text(json.dumps(value)),
            read_json=lambda path: (json.loads(path.read_bytes()), None), sync_directory=Mock(),
            rename_noreplace=lambda source, target: source.rename(target),
            archive_records=lambda: self.index, reference_groups=lambda receiver: self.graph)
        self.scope = {'release': OLDER, 'current_receipt_sha256': 'a' * 64, 'original_sha256': 'b' * 64,
                      'operation_id': 'c' * 32}
        self.verify = self.enterContext(patch.object(rotation, 'retirement_scope',
                                        return_value=(self.scope, self.status, self.index, self.graph)))
        self.preserved = self.enterContext(patch.object(rotation, 'verify_preserved'))
        self.enterContext(patch.object(rotation, 'check_tree_in_use'))

    def run_mode(self, mode, **kwargs):
        return rotation.run(self.host, self.maintenance, self.archiver, object(), 'd' * 64, mode, **kwargs)

    def test_auto_retires_only_superseded_rollback_and_preserves_original(self):
        first = self.run_mode('rotate')
        self.assertEqual(first['status'], 'retired')
        self.assertFalse(self.target.exists())
        self.assertFalse(self.held.exists())
        self.assertTrue((self.releases / ACTIVE['release_id']).exists())
        self.assertTrue((self.releases / PREVIOUS['release_id']).exists())
        self.assertEqual(self.archive.read_bytes(), b'the verified original')
        self.assertEqual(self.run_mode('rotate'), first)

    def test_scope_mismatch_leaves_tree_and_records_intact(self):
        with self.assertRaisesRegex(ValueError, 'release_retirement_scope_changed'):
            self.run_mode('apply', release_id=OLDER['release_id'], approval='0' * 64)
        self.assertTrue(self.target.exists())
        self.assertEqual(list(self.state.iterdir()), [])

    def test_partial_delete_requires_explicit_resume_with_original_intent(self):
        proof = self.run_mode('preview', release_id=OLDER['release_id'])['scope_sha256']
        with patch.object(rotation.shutil, 'rmtree', side_effect=OSError('injected failure')) as purge:
            purge.avoids_symlink_attacks = True
            with self.assertRaises(OSError):
                self.run_mode('rotate')
        self.assertTrue(self.held.exists())
        self.assertFalse(self.target.exists())
        with self.assertRaisesRegex(ValueError, 'release_retirement_requires_reconciliation'):
            self.run_mode('rotate')
        result = self.run_mode('resume', release_id=OLDER['release_id'], approval=proof)
        self.assertEqual(result['status'], 'retired')
        self.assertFalse(self.held.exists())
        self.assertTrue(self.archive.exists())

    def test_orphaned_quarantine_is_not_adopted(self):
        self.target.rename(self.held)
        with self.assertRaisesRegex(ValueError, 'unrecorded_release_quarantine'):
            self.run_mode('rotate')
        self.assertTrue(self.held.exists())

    def test_resume_rejects_replaced_quarantine(self):
        proof = self.run_mode('preview', release_id=OLDER['release_id'])['scope_sha256']
        with patch.object(rotation.shutil, 'rmtree', side_effect=OSError('injected failure')) as purge:
            purge.avoids_symlink_attacks = True
            with self.assertRaises(OSError):
                self.run_mode('rotate')
        displaced = self.releases / '.displaced'
        self.held.rename(displaced)
        self.held.mkdir()
        with self.assertRaisesRegex(ValueError, 'release_retirement_tree_replaced'):
            self.run_mode('resume', release_id=OLDER['release_id'], approval=proof)
        self.assertTrue(self.held.is_dir())
        self.assertTrue((displaced / 'payload').exists())

    def test_preservation_failure_after_quarantine_never_purges(self):
        self.preserved.side_effect = ValueError('archive_index_changed')
        with self.assertRaisesRegex(ValueError, 'archive_index_changed'):
            self.run_mode('rotate')
        self.assertTrue((self.held / 'payload').exists())
        self.assertTrue(self.archive.exists())


@unittest.skipUnless(sys.platform.startswith('linux') and os.geteuid() == 0, 'requires Linux root fixture')
class HistoricalProofTests(unittest.TestCase):
    def setUp(self):
        work = Path(self.enterContext(tempfile.TemporaryDirectory(prefix='release-history-test-')))
        self.state, self.releases = work / 'state', work / 'releases'
        self.state.mkdir(mode=0o700)
        self.releases.mkdir()
        for name in ('attempts', 'incoming', 'archived-incoming', 'submissions', 'requests'):
            (self.state / name).mkdir(mode=0o700)
        self.enterContext(patch.multiple(rotation, STATE=self.state, RELEASES=self.releases))
        self.archiver = load('archive-completed-backend-upload.py')
        self.archiver.STATE = self.state
        self.receiver = load('deploy-backend-receiver.py')
        self.receiver.STATE = self.state
        self.receiver.SUBMISSIONS = self.state / 'submissions'
        self.maintenance = load('compact-backend-attempt.py')
        self.maintenance.STATE = self.state
        self.maintenance.backend_status = Mock(return_value={'current': PREVIOUS})
        self.enterContext(patch.object(rotation, 'external_tree_pins'))
        self.enterContext(patch.object(rotation, 'check_tree_in_use'))
        self.updater = load('update-backend.py')
        self.updater.STATE = self.state
        self.host = self.updater.Host.__new__(self.updater.Host)
        self.host.p = policy
        self.host.stage = load('stage-backend-candidate.py')
        self.host.runtime_registry_snapshot = None
        self.host.prepare_live = Mock()
        self.host.verify_installed_release = Mock()
        self.active = ({'current': PREVIOUS, 'previous': OLDER,
                       'rollback': {'release_id': OLDER['release_id'], 'ledger_sha256': 'e' * 64},
                       'migration': {'after_ledger_sha256': 'e' * 64}, 'runtime_registry_sha256': None}, 'a' * 64)
        self.phase = load('tests/test_backend_update.py')
        receipt, evidence = self.phase.post_migration_fixture()
        self.recovered = receipt['current_release_id']
        self.operation = receipt['operation_id']
        self.attempt = self.state / 'attempts' / self.operation
        self.attempt.mkdir(mode=0o700)
        self.target = self.releases / self.recovered
        self.target.mkdir()
        self.manifest = evidence['manifest_bytes']
        self.write(self.target / 'release-manifest.json', self.manifest, mode=0o644)
        req = json.loads(evidence['request_bytes'])
        self.write_actions_zip(req, b'recovered deployment fixture\n', retain=True)
        evidence['request_bytes'] = rotation_json(req)
        receipt['request_sha256'] = self.archiver.sha(evidence['request_bytes'])
        intent = json.loads(evidence['recovery_intent_bytes'])
        intent['request_sha256'] = receipt['request_sha256']
        evidence['recovery_intent_bytes'] = rotation_json(intent)
        receipt['recovery_intent_sha256'] = self.archiver.sha(evidence['recovery_intent_bytes'])
        self.write(self.attempt / 'state.json', evidence['state_bytes'])
        self.write(self.attempt / 'request.json', evidence['request_bytes'])
        self.write(self.attempt / 'recovered-manifest.json', evidence['manifest_bytes'])
        self.write(self.state / 'BLOCKED.json', evidence['blocked_bytes'])
        for field, (name, _) in policy.POST_MIGRATION_EVIDENCE.items():
            self.write(self.attempt / name, evidence[field])
        self.ack = self.attempt / rotation.POST_ACK
        self.write(self.ack, receipt)

    def write_actions_zip(self, req, tar_content, *, retain):
        manifest_name, tar_name = self.recovered + '.manifest.json', self.recovered + '.tar.gz'
        self.original = self.state / 'incoming' / req['artifact_directory'] / (req['artifact_id'] + '.zip')
        self.original.parent.mkdir(mode=0o700, exist_ok=True)
        metadata = {'schema_version': 1, 'component': 'server', 'production_eligible': True,
                    'release_id': self.recovered, 'source_sha': req['source_sha'],
                    'package_tree_sha256': json.loads(self.manifest)['package_tree_sha256'], 'archive_file': tar_name,
                    'archive_sha256': self.archiver.sha(tar_content), 'manifest_file': manifest_name,
                    'manifest_sha256': self.archiver.sha(self.manifest),
                    'ci': {'repository': 'oscarvalenzuela25/Nodia', 'run_id': '123', 'run_attempt': '1',
                           'event': 'push', 'ref': 'refs/heads/master'}}
        metadata_raw = rotation_json(metadata)
        result = {**metadata, 'metadata_file': 'build-metadata.json', 'metadata_sha256': self.archiver.sha(metadata_raw)}
        records = ((manifest_name, self.manifest), ('build-metadata.json', metadata_raw),
                   ('artifact-result.json', rotation_json(result)))
        with zipfile.ZipFile(self.original, 'w') as archive:
            archive.writestr(tar_name, tar_content)
            for name, raw in records:
                archive.writestr(name, raw)
                if retain:
                    self.write(self.attempt / name, raw)
        self.original.chmod(0o600)
        self.original_digest = self.archiver.sha(self.original.read_bytes())
        req['artifact_zip_sha256'] = self.original_digest
        self.write(self.state / 'requests' / f'{self.operation}.json', req)
        message = {key: value for key, value in req.items() if key != 'artifact_directory'}
        self.write(self.state / 'submissions' / f'{self.operation}.json', {
            'schema_version': 1, 'message': {**message, 'command': 'deploy', 'run_id': '123', 'run_attempt': '1'},
            'submitted_at': 'fixture'})

    def replace_with_pre_migration_failure(self, *, reconciled, wrong_embedded_manifest=False):
        original_request, _ = self.archiver.read_json(self.attempt / 'request.json')
        for name in (rotation.POST_ACK, 'artifact-result.json', 'build-metadata.json', 'recovered-manifest.json',
                     self.recovered + '.manifest.json', *(name for name, _ in policy.POST_MIGRATION_EVIDENCE.values())):
            (self.attempt / name).unlink()
        payload = b'archived application fixture\n'
        files = [{'bytes': len(payload), 'mode': '0644', 'path': 'dist/main.js',
                  'sha256': self.archiver.sha(payload), 'type': 'file'}]
        tree = self.archiver.sha(json.dumps(files, separators=(',', ':')).encode())
        source = original_request['source_sha']
        self.recovered = f'backend-{source[:12]}-{tree[:12]}'
        self.target = self.releases / self.recovered
        self.target.mkdir()
        stage = self.host.stage
        identity = {'source_sha': source, 'release_id': self.recovered, 'package_tree_sha256': tree,
                    'schema_version': 1, 'source_provenance': 'git_archive', 'deployment_eligible': True,
                    'files': files, 'checks': {'status': 'passed', 'source_sha': source},
                    'source': {'source_sha': source, 'archive_sha256': 'a' * 64, 'source_manifest_sha256': 'b' * 64,
                               'snapshot_tree_sha256': 'c' * 64, 'files_verified': 1,
                               'source_provenance': 'git_archive', 'deployment_eligible': True, 'overlay': []}}
        self.manifest = rotation_json(dict.fromkeys(stage.MANIFEST_KEYS) | identity)
        self.write(self.target / 'release-manifest.json', self.manifest, mode=0o644)
        tar = io.BytesIO()
        with tarfile.open(fileobj=tar, mode='w:gz') as archive:
            for name in ('.', 'dist'):
                entry = tarfile.TarInfo(name)
                entry.type, entry.mode = tarfile.DIRTYPE, 0o755
                archive.addfile(entry)
            embedded = self.manifest + (b' ' if wrong_embedded_manifest else b'')
            for name, data in (('dist/main.js', payload), ('release-manifest.json', embedded)):
                entry = tarfile.TarInfo(name)
                entry.mode, entry.size = 0o644, len(data)
                archive.addfile(entry, io.BytesIO(data))
        self.write_actions_zip(original_request, tar.getvalue(), retain=reconciled)
        if reconciled:
            ack, evidence = self.phase.reconciliation_fixture(
                state_change={'candidate_release': self.recovered}, request_change=original_request)
            self.write(self.attempt / rotation.PRE_ACK, ack)
            self.write(self.attempt / 'recovered-manifest.json', evidence['manifest_bytes'])
            self.write(self.state / f'same-release-recovery-{self.operation}.json', evidence['recovery_bytes'])
            self.write(self.state / 'BLOCKED.json', evidence['blocked_bytes'])
            self.write(self.attempt / 'state.json', evidence['state_bytes'])
        else:
            (self.state / 'BLOCKED.json').unlink()
            self.write(self.attempt / 'state.json', {
                'schema_version': 1, 'operation_id': self.operation, 'phase': 'failed', 'failed_phase': 'preparing',
                'effects_started': False, 'migration_requested': False, 'automatic_retry_allowed': False})
        self.write(self.attempt / 'request.json', original_request)

    def write(self, path, value, *, mode=0o600):
        path.write_bytes(rotation_json(value) if isinstance(value, dict) else value)
        path.chmod(mode)

    def scope(self):
        return rotation.retirement_scope(self.host, self.maintenance, self.archiver, self.receiver,
                                         self.active, self.recovered, 'f' * 64)[0]

    def test_validated_recovery_names_are_historical_and_original_bytes_are_preserved(self):
        scope = self.scope()
        self.assertEqual(scope['release']['release_id'], self.recovered)
        self.assertEqual(scope['original'], str(self.original))
        self.assertEqual(scope['original_sha256'], self.original_digest)
        self.assertEqual(scope['origin_evidence'][str(self.ack.relative_to(self.state))],
                         self.archiver.sha(self.ack.read_bytes()))
        self.assertIn(str(self.ack.relative_to(self.state)), scope['historical_references'])
        self.assertEqual(self.receiver.operation_status(self.operation)['phase'], 'failed')
        self.assertFalse(self.host.prior_updates_blocked())
        self.assertTrue(self.target.exists())

    def test_incomplete_or_changed_recovery_cannot_prove_a_tree(self):
        receipt, _ = self.archiver.read_json(self.ack)
        self.ack.unlink()
        with self.assertRaisesRegex(ValueError, 'release_retirement_active_changed'):
            self.scope()
        self.write(self.ack, {**receipt, 'new_operation_allowed': False})
        with self.assertRaisesRegex(ValueError, 'release_retirement_active_changed'):
            self.scope()
        self.assertTrue(self.target.exists())

    def test_predecessor_named_by_a_valid_reconciliation_is_not_a_physical_pin(self):
        state, _ = self.archiver.read_json(self.attempt / 'state.json')
        predecessor = state['previous_release']
        inspect = rotation.operation_history(self.host, self.archiver, self.receiver)
        named = rotation.release_references(self.archiver, self.host, inspect, predecessor, self.releases / predecessor)
        self.assertIn(f'requests/{self.operation}.json', named)
        self.assertIn(f'attempts/{self.operation}/state.json', named)

    def test_remains_blocked_if_original_is_ambiguous_or_missing(self):
        archived = (self.state / 'archived-incoming' / self.original.parent.name / self.original.name)
        archived.parent.mkdir(mode=0o700)
        self.write(archived, self.original.read_bytes())
        with self.assertRaisesRegex(ValueError, 'release_retirement_original_location_unverified'):
            self.scope()
        archived.unlink()
        self.original.unlink()
        with self.assertRaisesRegex(ValueError, 'release_retirement_original_location_unverified'):
            self.scope()
        self.assertTrue(self.target.exists())

    def test_records_that_pin_the_physical_path_are_not_historical_names(self):
        operation = '5' * 32
        attempt = self.state / 'attempts' / operation
        attempt.mkdir(mode=0o700)
        self.write(attempt / 'state.json', {'operation_id': operation, 'phase': 'complete',
                                           'working_directory': str(self.target)})
        with self.assertRaisesRegex(ValueError, 'release_retirement_has_physical_reference'):
            self.scope()

    def test_installed_manifest_must_match_the_original(self):
        self.write(self.target / 'release-manifest.json', self.manifest + b' ', mode=0o644)
        with self.assertRaisesRegex(ValueError, 'release_retirement_installed_manifest_changed'):
            self.scope()

    def test_unpublished_candidate_has_own_original_distinct_from_the_pre_migration_ack(self):
        self.replace_with_pre_migration_failure(reconciled=True)
        scope = self.scope()
        self.assertEqual(scope['origin_kind'], rotation.PRE_ACK)
        self.assertEqual(scope['manifest_sha256'], self.archiver.sha(self.manifest))
        ack, _ = self.archiver.read_json(self.attempt / rotation.PRE_ACK)
        self.assertNotEqual(ack['current_release_id'], self.recovered)
        self.assertIn(f'attempts/{self.operation}/build-metadata.json', scope['origin_evidence'])
        self.write(self.attempt / 'build-metadata.json', {'changed': True})
        with self.assertRaisesRegex(ValueError, 'compaction_retained_metadata_mismatch'):
            self.scope()

    def test_preparation_failure_without_candidate_or_metadata_uses_the_immutable_request_and_zip(self):
        self.replace_with_pre_migration_failure(reconciled=False)
        before = sorted(path.name for path in self.attempt.iterdir())
        scope = self.scope()
        self.assertEqual(scope['origin_kind'], rotation.PREPARATION_FAILURE)
        self.assertEqual(scope['original_sha256'], self.original_digest)
        self.assertEqual(scope['release']['release_id'], self.recovered)
        self.assertEqual(sorted(path.name for path in self.attempt.iterdir()), before)
        state, _ = self.archiver.read_json(self.attempt / 'state.json')
        self.assertNotIn('candidate_release', state)
        self.assertEqual(self.receiver.operation_status(self.operation)['phase'], 'failed')
        self.write(self.attempt / 'request.json', {'changed': True})
        with self.assertRaisesRegex(ValueError, 'release_retirement_attempt_request_changed'):
            self.scope()

    def test_manual_first_install_requires_the_exact_archive_and_adoption(self):
        self.replace_with_pre_migration_failure(reconciled=False)
        with zipfile.ZipFile(self.original) as archive:
            tar = archive.read(self.recovered + '.tar.gz')
        custody = self.state / 'reviewed-first-install-original'
        custody.mkdir(mode=0o700)
        raw_archive = custody / (self.recovered + '.tar.gz')
        self.write(raw_archive, tar)
        archive_sha = self.archiver.sha(tar)
        record = self.state / 'first-install-adoption.json'
        identity = self.host.p.release_identity(json.loads(self.manifest))
        adoption = {'schema_version': 1, 'phase': 'complete', 'release_path': str(self.target),
                    'archive_sha256': archive_sha, 'current_target_verified': True, **identity}
        self.write(record, adoption)
        with patch.multiple(rotation, FIRST_INSTALL_RELEASE=self.recovered, FIRST_INSTALL_ADOPTION=record,
                            FIRST_INSTALL_ARCHIVE_SIZE=len(tar), FIRST_INSTALL_ARCHIVE_SHA256=archive_sha,
                            FIRST_INSTALL_MANIFEST_SHA256=self.archiver.sha(self.manifest)):
            origin = rotation.reconstructible_first_install(self.host, self.archiver, self.recovered, PREVIOUS)
            self.assertEqual(origin['release'], identity)
            self.assertEqual(origin['original_sha256'], archive_sha)
            self.write(raw_archive, bytes([tar[0] ^ 1]) + tar[1:])
            with self.assertRaisesRegex(ValueError, 'first_install_retirement_archive_changed'):
                rotation.reconstructible_first_install(self.host, self.archiver, self.recovered, PREVIOUS)
            self.write(raw_archive, tar)
            self.write(record, {**adoption, 'current_target_verified': False})
            with self.assertRaisesRegex(ValueError, 'first_install_retirement_receipt_unverified'):
                rotation.reconstructible_first_install(self.host, self.archiver, self.recovered, PREVIOUS)

    def test_outer_manifest_alone_does_not_prove_reconstruction(self):
        self.replace_with_pre_migration_failure(reconciled=False, wrong_embedded_manifest=True)
        with self.assertRaisesRegex(ValueError, 'release_retirement_embedded_manifest_changed'):
            self.scope()


def rotation_json(value):
    return (json.dumps(value, sort_keys=True) + '\n').encode()
