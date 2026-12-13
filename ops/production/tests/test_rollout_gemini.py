import importlib.util
import io
import json
import os
from pathlib import Path
import sys
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch
import urllib.error


SOURCE = Path(__file__).resolve().parents[1] / 'ai-runtime' / 'rollout-gemini.py'
SPEC = importlib.util.spec_from_file_location('rollout_gemini', SOURCE)
rollout = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(rollout)


class BundleTrustTests(unittest.TestCase):
    def create_bundle(self, bundle):
        files = {rollout.ARCHIVE: b'fixture archive', rollout.RECEIVER: b'print("fixture receiver")\n',
                 rollout.OPERATOR: SOURCE.read_bytes()}
        for name, payload in files.items():
            (bundle / name).write_bytes(payload)
        raw = rollout.encoded({'schema_version': 1, 'source_sha': 'a' * 40, 'source_tree_sha': 'b' * 40,
                               'files': {name: rollout.sha(payload) for name, payload in files.items()}})
        (bundle / 'manifest.json').write_bytes(raw)
        return rollout.sha(raw)

    def test_rejects_drift_after_operator_reviews_bundle(self):
        with tempfile.TemporaryDirectory() as directory:
            bundle = Path(directory)
            review = self.create_bundle(bundle)
            manifest, _ = rollout.verify_bundle(bundle, review)
            self.assertEqual(manifest['source_tree_sha'], 'b' * 40)
            (bundle / rollout.ARCHIVE).write_bytes(b'modified archive')
            with self.assertRaisesRegex(ValueError, 'rollout_bundle_hash_mismatch'):
                rollout.verify_bundle(bundle, review)

    def test_rejects_manifest_that_does_not_match_the_independent_pin(self):
        with tempfile.TemporaryDirectory() as directory:
            bundle = Path(directory)
            self.create_bundle(bundle)
            with self.assertRaisesRegex(ValueError, 'reviewed_gemini_manifest_required'):
                rollout.verify_bundle(bundle, '0' * 64)


class LiveContractTests(unittest.TestCase):
    def check_schema(self, tokenless_status, paths):
        endpoint = 'http://127.0.0.1:8000/openapi.json'
        fixture_token = 'e' * 64
        gemini = Mock()
        gemini.private_file.return_value = ('GEMINI_SERVICE_TOKEN=' + fixture_token + '\n').encode()
        response = Mock()
        response.status = 200
        response.url = endpoint
        response.read = io.BytesIO(json.dumps({'paths': paths}).encode()).read
        opener = Mock()
        opener.open.side_effect = [urllib.error.HTTPError(endpoint, tokenless_status, 'fixture', {}, None),
                                   unittest.mock.MagicMock(__enter__=Mock(return_value=response))]
        with patch.object(rollout.urllib.request, 'build_opener', return_value=opener):
            rollout.verify_logout_contract(gemini)
        self.assertEqual(opener.open.call_args_list[0].args, (endpoint,))
        authenticated = opener.open.call_args_list[1].args[0]
        self.assertEqual(authenticated.get_method(), 'GET')
        self.assertEqual(authenticated.full_url, endpoint)
        self.assertEqual(authenticated.get_header('X-nodia-service-token'), fixture_token)

    def test_probes_only_the_read_only_private_schema(self):
        self.check_schema(401, {'/agentic/auth/login/logout': {'post': {}}})

    def test_rejects_a_healthy_adapter_without_logout(self):
        with self.assertRaisesRegex(ValueError, 'gemini_logout_route_missing'):
            self.check_schema(401, {})

    def test_rejects_wrong_protection_status(self):
        with self.assertRaisesRegex(ValueError, 'private_gemini_schema_authentication_unverified'):
            self.check_schema(404, {'/agentic/auth/login/logout': {'post': {}}})


class RolloutWindowTests(unittest.TestCase):
    def run_window(self, fail_contract, *, renew=False, drift_key=None, wrong_pin=False, lock_busy=False,
                   unexpected_retained=False, drift_before_stop=False, config_write_interrupted=False,
                   rename_uncertain=False):
        old_image, new_image = 'sha256:' + 'a' * 64, 'sha256:' + 'b' * 64
        source, tree, digest = 'c' * 40, 'd' * 40, 'e' * 64
        events = []
        with tempfile.TemporaryDirectory() as directory:
            base = Path(directory)
            state, lib, updates, runtime = (base / name for name in ('state', 'lib', 'updates', 'runtime'))
            for path in (state, lib, updates, runtime):
                path.mkdir()
            current = base / 'backend-aaaaaaaaaaaa-bbbbbbbbbbbb'
            current.mkdir()
            attestation, install_lock = state / 'gemini-rollout-current.json', base / 'install.lock'
            for path in (install_lock, updates / 'receiver.lock'):
                path.touch()
            (updates / 'settings.json').write_bytes(rollout.encoded({'service_hashes': {'nodia-api.service': 'fixture'}}))
            (updates / 'receiver-settings.json').write_bytes(rollout.encoded({'assets': {rollout.RECEIVER: 'f' * 64}}))
            (lib / rollout.RECEIVER).write_bytes(b'old receiver')
            host = Mock()
            host.maintenance.side_effect = lambda enabled: events.append('maintenance-on' if enabled else 'maintenance-off')
            host.pause_timers.side_effect = lambda: events.append('pause-timers') or {}
            host.restore_timers.side_effect = lambda _: events.append('restore-timers')
            host.node_action.return_value = {'quiescent': True, 'read_only': True, 'client_tls_authorized': True}
            host.stop_writers.side_effect = lambda: events.append('stop-writers')
            host.command.side_effect = lambda command, *_: events.append(' '.join(command[1:]))
            updater = SimpleNamespace(
                Host=Mock(return_value=host), SERVICES=('nodia-api.service', 'nodia-ai-worker.service'),
                MAINTENANCE=base / 'maintenance',
                protected=lambda *_a, **_k: SimpleNamespace(st_size=0),
                atomic_write=lambda path, data, *_: path.write_bytes(data),
            )
            gemini = Mock(NAME='nodia-gemini-microservice', CONFIG=base / 'image.json')
            gemini.inspect.return_value = {'running': False, 'image': old_image}
            gemini.image_id.return_value = old_image
            gemini.private_file.return_value = rollout.encoded({'image_id': old_image})
            gemini.CONFIG.write_bytes(gemini.private_file.return_value)
            if config_write_interrupted:
                def write(path, data, *_):
                    if path == gemini.CONFIG and json.loads(data)['image_id'] == new_image:
                        raise OSError('candidate config write interrupted')
                    path.write_bytes(data)

                updater.atomic_write = write
            if rename_uncertain:
                def command(args, *_):
                    if args[1:3] == ['rename', gemini.NAME]:
                        raise OSError('rename response lost')
                    events.append(' '.join(args[1:]))

                host.command.side_effect = command
            old_runtime = {'schema_version': 1, 'image_id': old_image, 'source_sha': 'f' * 40,
                           'source_tree_sha': '1' * 40}
            old_current = {'container_id': '2' * 64, 'image_id': old_image, 'running': True,
                           'pid': 999, 'started_at': 'new_start'}
            proof = Mock(RECORD=state / 'gemini-cv-sdk-current.json')
            proof.protected_file.side_effect = lambda path, _: path.read_bytes()
            proof.unique_json.side_effect = json.loads
            proof.profile_epoch.return_value = 'fixture-epoch'
            proof.generation.return_value = old_current
            if drift_before_stop:
                proof.generation.return_value = {**old_current, 'pid': 1234}
            proof.docker_json.return_value = {'id': old_current['container_id'], 'image': old_image,
                                              'running': False, 'pid': 12 if unexpected_retained else 0}
            if rename_uncertain:
                proof.docker_json.side_effect = ValueError('gemini_cv_local_probe_failed')

            def cv_record(runtime, generation):
                return {'receipt': {**runtime, 'runtime_hash': 'fixture-runtime', 'policy_hash': 'fixture-policy'},
                        'container': generation, 'epoch_sha256': 'fixture-epoch',
                        'binary_sha512': 'fixture-binary', 'adapter_entry_hash': 'fixture-entry'}

            saved_cv = cv_record(old_runtime, {**old_current, 'pid': 555, 'started_at': 'old_start'})
            if drift_key:
                saved_cv[drift_key] = 'unexpected-change'
            saved_cv_raw = rollout.encoded(saved_cv)
            new_generation = {'container_id': '3' * 64, 'image_id': new_image, 'running': True,
                              'pid': 1111, 'started_at': 'candidate_start'}
            restored_generation = {**old_current, 'pid': 2222, 'started_at': 'restored_start'}
            proof.capture_attestation.side_effect = lambda runtime, *_: cv_record(
                runtime, new_generation if runtime['image_id'] == new_image else
                restored_generation if 'rename nodia-gemini-before-' + tree[:12] + ' ' + gemini.NAME in events
                else old_current)
            proof.cv_sdk_attestation.side_effect = lambda runtime: json.loads(proof.RECORD.read_bytes())['receipt']
            stager = Mock()
            stager.build_image.side_effect = lambda *_: events.append('build-sdk') or new_image
            ready = {'current': {'release_id': current.name}, 'blocked': False,
                     'application': {'api_active': True, 'worker_active': True}}
            receiver = SimpleNamespace(deployment_status=lambda: {
                **ready, **({'gemini_runtime': json.loads(attestation.read_bytes())} if attestation.exists() else {}),
                **({'gemini_cv_sdk': json.loads(proof.RECORD.read_bytes())['receipt']}
                   if renew and proof.RECORD.read_bytes() != saved_cv_raw else {}),
            })
            activation = Mock()
            activation.preflight.side_effect = lambda: events.append('post-stop-preflight')
            modules = {'update-backend.py': updater, 'backend_update.py': object(), rollout.RECEIVER: receiver,
                       'gemini-host.py': gemini, 'prepare-ai-runtime.py': object(), 'activate-ai-runtime.py': activation}
            def lock(fd, _):
                for path in (updates / 'receiver.lock', install_lock):
                    if os.path.samestat(os.fstat(fd), path.stat()):
                        events.append(path.name)
                        if lock_busy:
                            raise BlockingIOError('occupied')
                        return
                raise AssertionError('unexpected lock')

            fake_fcntl = SimpleNamespace(LOCK_EX=1, LOCK_NB=2, flock=lock)
            receiver_bytes = b'def verify_running_gemini_image(image):\n    return image\n'
            files = {rollout.RECEIVER: receiver_bytes, rollout.ARCHIVE: b'synthetic archive'}
            if renew:
                (lib / rollout.RECEIVER).write_bytes(receiver_bytes)
                files.update({rollout.SDK_PROOF: b'reviewed helper', rollout.SDK_ARCHIVE: b'reviewed SDK'})
                (runtime / rollout.SDK_PROOF).write_bytes(files[rollout.SDK_PROOF])
                attestation.write_bytes(rollout.encoded(old_runtime))
                proof.RECORD.write_bytes(saved_cv_raw)
                gemini.image_id.side_effect = lambda: json.loads(gemini.CONFIG.read_bytes())['image_id']
                gemini.private_file.side_effect = lambda path: path.read_bytes()
                if fail_contract:
                    gemini.inspect.side_effect = [gemini.inspect.return_value,
                                                  {'running': True, 'image': new_image,
                                                   'label': {'sh.nodia.runtime': 'agentic'}},
                                                  {'running': False, 'image': new_image}]
                if config_write_interrupted:
                    gemini.inspect.side_effect = [gemini.inspect.return_value, None]

            def check_contract(_):
                events.append('probe-contract')
                if fail_contract and events.count('probe-contract') == 1:
                    raise ValueError('gemini_logout_route_missing')

            with patch.multiple(rollout, LIB=lib, RUNTIME=runtime, STATE=state, UPDATES=updates,
                                CURRENT=current, ATTESTATION=attestation, INSTALL_LOCK=install_lock), \
                    patch.dict(sys.modules, {'fcntl': fake_fcntl}), patch.object(rollout.sys, 'platform', 'linux'), \
                    patch.object(rollout.os, 'geteuid', return_value=0, create=True), patch.object(rollout.os, 'umask'), \
                    patch.object(rollout, 'installed_module', side_effect=lambda path: modules[path.name]), \
                    patch.object(rollout, 'pinned_assets'), patch.object(rollout, 'verify_bundle', return_value=(
                        {'source_sha': source, 'source_tree_sha': tree, 'schema_version': 2 if renew else 1}, files)), \
                    patch.object(rollout, 'sdk_staging', return_value=(stager, proof, None, None)), \
                    patch.object(rollout, 'build_image', side_effect=lambda *_: events.append('build-and-test') or new_image), \
                    patch.object(rollout, 'verify_logout_contract', side_effect=check_contract):
                if renew:
                    def operation():
                        return rollout.activate(base, digest, current.name, 'catalog-model', 'medium',
                                               renew_receipt_sha256='0' * 64 if wrong_pin else rollout.sha(saved_cv_raw))
                    journal = state / ('gemini-rollout-' + tree)
                    if drift_key or wrong_pin:
                        expected = ('reviewed_gemini_cv_receipt_required' if wrong_pin else
                                    'gemini_cv_renewal_baseline_drift')
                        with self.assertRaisesRegex(ValueError, expected):
                            operation()
                        self.assertEqual(events, [])
                        self.assertFalse(journal.exists())
                        return
                    if lock_busy:
                        with self.assertRaises(BlockingIOError):
                            operation()
                        self.assertIn('receiver.lock', events)
                        self.assertNotIn('maintenance-on', events)
                        return
                    if drift_before_stop:
                        with self.assertRaisesRegex(ValueError, 'gemini_cv_renewal_generation_changed_before_stop'):
                            operation()
                        self.assertEqual(events[-2:], ['restore-timers', 'maintenance-off'])
                        self.assertNotIn('stop-writers', events)
                        self.assertEqual(proof.RECORD.read_bytes(), saved_cv_raw)
                        return
                    if unexpected_retained:
                        with self.assertRaisesRegex(ValueError, 'gemini_cv_recovery_identity_changed'):
                            operation()
                        self.assertNotIn('maintenance-off', events)
                        self.assertNotIn('start nodia-api.service nodia-ai-worker.service', events)
                        self.assertEqual(proof.RECORD.read_bytes(), saved_cv_raw)
                        return
                    if rename_uncertain:
                        with self.assertRaisesRegex(ValueError, 'gemini_cv_local_probe_failed'):
                            operation()
                        self.assertNotIn('maintenance-off', events)
                        self.assertNotIn('start nodia-api.service nodia-ai-worker.service', events)
                        self.assertEqual(proof.RECORD.read_bytes(), saved_cv_raw)
                        return
                    if fail_contract or config_write_interrupted:
                        error_class, error = ((OSError, 'candidate config write interrupted') if config_write_interrupted
                                              else (ValueError, 'gemini_logout_route_missing'))
                        with self.assertRaisesRegex(error_class, error):
                            operation()
                        self.assertEqual(json.loads((journal / 'failure.json').read_bytes())['phase'],
                                         'validation_failure_recovered')
                        self.assertTrue((journal / 'recovered.json').exists())
                        self.assertEqual(json.loads(proof.RECORD.read_bytes())['container'], restored_generation)
                        self.assertEqual(json.loads(attestation.read_bytes()), old_runtime)
                        self.assertEqual(json.loads(gemini.CONFIG.read_bytes())['image_id'], old_image)
                        if config_write_interrupted:
                            self.assertIn('rename nodia-gemini-before-' + tree[:12] + ' ' + gemini.NAME, events)
                            self.assertNotIn('rename ' + gemini.NAME + ' nodia-gemini-failed-' + tree[:12], events)
                    else:
                        result = operation()
                        self.assertEqual(result['gemini_cv_sdk']['image_id'], new_image)
                        self.assertEqual(json.loads(proof.RECORD.read_bytes())['container'], new_generation)
                    self.assertEqual((journal / 'before-gemini-cv-receipt.json').read_bytes(), saved_cv_raw)
                    self.assertEqual((runtime / rollout.SDK_PROOF).read_bytes(), files[rollout.SDK_PROOF])
                    stager.login.assert_not_called()
                    stager.publish_profile.assert_not_called()
                    self.assertLess(events.index('receiver.lock'), events.index('install.lock'))
                    self.assertLess(events.index('install.lock'), events.index('maintenance-on'))
                elif fail_contract:
                    with self.assertRaisesRegex(ValueError, 'gemini_logout_route_missing'):
                        rollout.activate(base, digest, current.name)
                    self.assertFalse(attestation.exists())
                    self.assertEqual((lib / rollout.RECEIVER).read_bytes(), b'old receiver')
                    self.assertFalse(any('start nodia-api.service' in event for event in events))
                    self.assertTrue((state / ('gemini-rollout-' + tree) / 'failure.json').is_file())
                else:
                    result = rollout.activate(base, digest, current.name)
                    self.assertEqual(result['gemini_runtime']['source_tree_sha'], tree)
                    self.assertEqual(result['gemini_runtime']['image_id'], new_image)
                    self.assertFalse(result['logout_requested'])
                    self.assertLess(events.index('build-and-test'), events.index('maintenance-on'))
                    self.assertLess(events.index('stop-writers'), events.index('stop nodia-gemini.service'))
                    self.assertLess(events.index('post-stop-preflight'), events.index('stop nodia-gemini.service'))
                    self.assertLess(events.index('probe-contract'), events.index('start nodia-api.service nodia-ai-worker.service'))
                    self.assertEqual(events[-2:], ['maintenance-off', 'restore-timers'])

    def test_validates_before_switch_and_attests_after_service_restoration(self):
        self.run_window(False)

    def test_missing_route_keeps_old_container_and_blocks_publication(self):
        self.run_window(True)

    def test_renewal_reuses_the_profile_after_a_restart(self):
        self.run_window(False, renew=True)

    def test_renewal_rejects_session_or_material_drift_before_building(self):
        for key in ('epoch_sha256', 'binary_sha512'):
            with self.subTest(key=key):
                self.run_window(False, renew=True, drift_key=key)

    def test_renewal_requires_the_independently_pinned_receipt(self):
        self.run_window(False, renew=True, wrong_pin=True)

    def test_renewal_fails_before_maintenance_when_the_receiver_lock_is_held(self):
        self.run_window(False, renew=True, lock_busy=True)

    def test_renewal_restores_the_timers_and_traffic_if_generation_changes_before_stop(self):
        self.run_window(False, renew=True, drift_before_stop=True)

    def test_renewal_restores_and_reaccredits_the_old_generation_on_validation_failure(self):
        self.run_window(True, renew=True)

    def test_renewal_never_restores_an_unverified_retained_container(self):
        self.run_window(True, renew=True, unexpected_retained=True)

    def test_renewal_restores_original_if_candidate_config_write_is_interrupted(self):
        self.run_window(False, renew=True, config_write_interrupted=True)

    def test_renewal_retains_maintenance_when_the_rename_cannot_be_verified(self):
        self.run_window(False, renew=True, rename_uncertain=True)
