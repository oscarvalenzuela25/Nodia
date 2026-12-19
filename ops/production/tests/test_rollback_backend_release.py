"""Rollback ordering and admission tests with disposable state and synthetic ports."""
import hashlib
import importlib.util
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import Mock, patch


def load_module(filename):
    path = Path(__file__).resolve().parents[1] / filename
    spec = importlib.util.spec_from_file_location(path.stem.replace('-', '_'), path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


rollback = load_module('rollback-backend-release.py')


def identity(source, tree):
    return {'release_id': f'backend-{source * 12}-{tree * 12}',
            'source_sha': source * 40, 'package_tree_sha256': tree * 64}


class RollbackTest(unittest.TestCase):
    def setUp(self):
        workspace = self.enterContext(TemporaryDirectory())
        self.state = Path(workspace) / 'updates'
        self.releases = Path(workspace) / 'releases'
        self.enterContext(patch.object(rollback, 'STATE', self.state))
        self.operation = '7' * 32
        self.active = identity('a', 'b')
        self.previous = identity('c', 'd')
        self.current = self.releases / self.active['release_id']
        self.target = self.releases / self.previous['release_id']
        self.ledger = '9' * 64
        self.registry = '8' * 64
        self.receipt = {'current': self.active, 'previous': self.previous,
                        'migration': {'after_ledger_sha256': self.ledger},
                        'rollback': {'release_id': self.previous['release_id'], 'ledger_sha256': self.ledger},
                        'runtime_registry_sha256': self.registry}
        self.host = Mock()
        self.host.current = self.current
        self.host.attempt = self.state / 'attempts' / self.operation
        self.host.runtime_registry_snapshot = self.registry
        self.host.verify_installed_release.return_value = self.target
        self.host.current_release_receipt.return_value = self.receipt, 'f' * 64
        self.host.node_action.return_value = {'read_only': True, 'migrations_executed': False,
                                             'ledger_sha256': self.ledger}
        self.host.pause_timers.return_value = {'nodia-ai-backup.timer': {'active': True}}
        self.host.record.side_effect = lambda state: self.states.append(dict(state))
        self.states = []
        self.receiver = Mock()
        self.receiver.deployment_status.return_value = self.status(self.active)
        self.updater = Mock()
        self.updater.sha_file.return_value = 'e' * 64

    def status(self, release, *, blocked=False):
        return {'status': 'deployment_ready', 'blocked': blocked, 'current': release,
                'application': {'api_active': True, 'worker_active': True}}

    def preview(self):
        return rollback.run_rollback(self.host, self.receiver, self.updater, self.operation)

    def apply(self, digest):
        return rollback.run_rollback(self.host, self.receiver, self.updater, self.operation, digest)

    def test_preview_verifies_installed_target_without_recording_effects(self):
        result = self.preview()
        self.assertEqual(result['status'], 'preview')
        self.assertEqual(result['to'], self.previous)
        self.assertFalse(result['live_ledger_verified'])
        self.host.verify_installed_release.assert_called_once_with(self.previous)
        self.host.begin.assert_not_called()
        self.host.node_action.assert_not_called()
        self.updater.atomic_write.assert_not_called()

    def test_checks_ledger_and_drains_writers_before_switch_without_migrating(self):
        digest = self.preview()['scope_sha256']
        self.receiver.deployment_status.side_effect = [self.status(self.active),
                                                       self.status(self.previous, blocked=True)]
        result = self.apply(digest)
        self.assertEqual(result['status'], 'complete')
        self.assertEqual(result['to'], self.previous)
        self.assertFalse(result['migrations_executed'])
        release_pair = (self.target, self.current)
        self.assertEqual([call.args for call in self.host.node_action.call_args_list],
                         [('verify',)] * 3)
        self.assertTrue(all(call.kwargs == {'releases': release_pair}
                            for call in self.host.node_action.call_args_list))
        self.host.start_and_verify.assert_called_once_with(verification_releases=release_pair)
        self.host.require_quiescent.assert_any_call(True, verification_releases=release_pair)
        self.receiver.save_new.assert_called_once_with(self.host.attempt / 'rollback-receipt.json', result)
        self.updater.sha_file.assert_called_once_with(self.host.attempt / 'rollback-receipt.json')
        path, raw = self.updater.atomic_write.call_args.args
        self.assertEqual(path, self.state / 'current-code-rollback.json')
        self.assertEqual(json.loads(raw), {'schema_version': 1, 'operation_id': self.operation,
                                          'release_id': self.previous['release_id'], 'receipt_sha256': 'e' * 64})
        self.assertEqual([state['phase'] for state in self.states],
                         ['pausing_timers', 'enabling_maintenance', 'waiting_for_quiescence',
                          'stopping_writers', 'writers_stopped', 'switching_release',
                          'release_switched', 'writers_verified', 'complete'])
        self.assertTrue(all(not state['migration_requested'] for state in self.states))
        self.host.migrate_once.assert_not_called()
        self.host.block.assert_not_called()

    def test_rejects_changed_scope_before_creating_an_attempt(self):
        digest = self.preview()['scope_sha256']
        self.host.current_release_receipt.return_value = self.receipt, 'e' * 64
        with self.assertRaisesRegex(ValueError, 'rollback_scope_changed'):
            self.apply(digest)
        self.host.begin.assert_not_called()

    def test_legacy_release_without_an_accredited_receipt_is_not_rollback_eligible(self):
        self.host.current_release_receipt.side_effect = FileNotFoundError
        with self.assertRaisesRegex(ValueError, 'rollback_release_receipt_required'):
            self.preview()
        self.host.begin.assert_not_called()

    def test_refuses_attempt_when_runtime_registry_has_changed(self):
        self.host.runtime_registry_snapshot = '2' * 64
        with self.assertRaisesRegex(ValueError, 'rollback_runtime_evidence_changed'):
            self.preview()
        self.host.begin.assert_not_called()

    def test_receipt_for_a_different_current_release_is_not_reusable(self):
        self.receiver.deployment_status.return_value = self.status(self.previous)
        with self.assertRaisesRegex(ValueError, 'rollback_not_accredited'):
            self.preview()
        self.host.begin.assert_not_called()

    def test_refuses_pending_or_unreconciled_operation(self):
        self.receiver.deployment_status.return_value = self.status(self.active, blocked=True)
        with self.assertRaisesRegex(ValueError, 'rollback_requires_healthy_reconciled_backend'):
            self.preview()
        self.host.begin.assert_not_called()

    def test_ledger_mismatch_before_effects_records_effect_free_failure(self):
        digest = self.preview()['scope_sha256']
        self.host.node_action.return_value['ledger_sha256'] = '0' * 64
        with self.assertRaisesRegex(ValueError, 'rollback_live_ledger_mismatch'):
            self.apply(digest)
        self.assertEqual(self.states[-1]['phase'], 'failed')
        self.assertFalse(self.states[-1]['effects_started'])
        self.host.maintenance.assert_not_called()
        self.host.block.assert_not_called()

    def test_ledger_mismatch_after_switch_keeps_maintenance_and_blocks_new_attempts(self):
        digest = self.preview()['scope_sha256']
        good = self.host.node_action.return_value
        self.host.node_action.side_effect = [good, good, {**good, 'ledger_sha256': '1' * 64}]
        with self.assertRaisesRegex(ValueError, 'rollback_live_ledger_mismatch'):
            self.apply(digest)
        self.assertEqual(self.states[-1]['failed_phase'], 'release_switched')
        self.assertTrue(self.states[-1]['effects_started'])
        self.host.block.assert_called_once()
        self.host.maintenance.assert_called_with(True)
        self.receiver.save_new.assert_not_called()
        self.updater.atomic_write.assert_not_called()

    def test_pointer_write_failure_does_not_mark_attempt_complete(self):
        digest = self.preview()['scope_sha256']
        self.receiver.deployment_status.side_effect = [self.status(self.active),
                                                       self.status(self.previous, blocked=True)]
        self.updater.atomic_write.side_effect = OSError('disk full')
        with self.assertRaisesRegex(ValueError, 'rollback_failed_inspect_private_state'):
            self.apply(digest)
        self.assertEqual(self.states[-1]['phase'], 'failed')
        self.assertNotIn('complete', [state['phase'] for state in self.states])
        self.host.block.assert_called_once()

    def test_refuses_an_already_recorded_operation(self):
        self.host.attempt.mkdir(parents=True)
        with self.assertRaisesRegex(ValueError, 'operation_id_already_recorded'):
            self.preview()
        self.host.begin.assert_not_called()

    def test_completed_receipt_is_accepted_by_forward_updater_as_schema_anchor(self):
        runtime = load_module('update-backend.py')
        policy = load_module('backend_update.py')

        def write_json(path, value):
            path.write_bytes((json.dumps(value, sort_keys=True) + '\n').encode())

        self.host.begin.side_effect = lambda _request, _state: self.host.attempt.mkdir(parents=True)
        self.receiver.save_new.side_effect = write_json
        self.host.record.side_effect = lambda state: write_json(self.host.attempt / 'state.json', state)
        self.updater.sha_file.side_effect = lambda path: hashlib.sha256(path.read_bytes()).hexdigest()
        self.updater.atomic_write.side_effect = lambda path, raw: path.write_bytes(raw)
        digest = self.preview()['scope_sha256']
        self.receiver.deployment_status.side_effect = [self.status(self.active),
                                                       self.status(self.previous, blocked=True)]
        self.apply(digest)

        forward = runtime.Host(policy, None, {})
        forward.current = self.target
        forward.previous_identity = self.previous
        with patch.multiple(runtime, STATE=self.state, protected=lambda path, **_kwargs: path.stat()), \
                patch.object(forward, 'verify_installed_release', return_value=self.current) as verify:
            self.assertEqual(forward.prepare_schema_baseline(), self.ledger)
        verify.assert_called_once_with(self.active)
        self.assertEqual(forward.schema_baseline, self.current)

if __name__ == '__main__':
    unittest.main()
