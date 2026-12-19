"""Release rotation checks on disposable data only."""
import hashlib
import importlib.util
import json
from pathlib import Path
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch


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
