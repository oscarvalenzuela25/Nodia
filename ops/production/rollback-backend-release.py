#!/usr/bin/env python3
"""Return API and worker to the installed release accredited for the live schema."""
import argparse
from contextlib import contextmanager, ExitStack
import hashlib
import json
import os
from pathlib import Path
import re
import signal
import stat
import sys
from types import ModuleType


STATE = Path('/var/lib/nodia-updates')
LIB = Path('/usr/local/lib/nodia')
INSTALL_LOCK = Path('/var/lib/nodia-backend-setup/installation.lock')
OPERATION = re.compile(r'[a-f0-9]{32}')
DIGEST = re.compile(r'[a-f0-9]{64}')
RELEASE = re.compile(r'backend-[a-f0-9]{12}-[a-f0-9]{12}')


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def protected(path, mode=None, *, directory=False):
    info = path.lstat()
    require(path.resolve(strict=True) == path and info.st_uid == info.st_gid == 0
            and not info.st_mode & 0o022, 'unsafe_rollback_path')
    require(stat.S_ISDIR(info.st_mode) if directory
            else stat.S_ISREG(info.st_mode) and info.st_nlink == 1, 'invalid_rollback_path')
    require(mode is None or stat.S_IMODE(info.st_mode) == mode, 'invalid_rollback_path_mode')
    return info


def read_file(path, mode, limit):
    before = protected(path, mode)
    require(0 < before.st_size < limit, 'invalid_rollback_file_size')
    descriptor = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    with os.fdopen(descriptor, 'rb') as stream:
        require(os.path.samestat(before, os.fstat(stream.fileno())), 'rollback_file_changed')
        data = stream.read(limit)
    require(len(data) == before.st_size, 'rollback_file_changed')
    return data


def load_pinned_asset(name, digest):
    path = LIB / name
    raw = read_file(path, 0o644, 100 * 1024)
    require(hashlib.sha256(raw).hexdigest() == digest, 'rollback_asset_pin_mismatch')
    module = ModuleType('rollback_' + path.stem.replace('-', '_'))
    module.__file__ = str(path)
    exec(compile(raw, str(path), 'exec'), module.__dict__)
    return module


@contextmanager
def locked_host():
    import fcntl
    require(os.geteuid() == 0, 'root_required')
    for path in (STATE, LIB, INSTALL_LOCK.parent):
        for directory in reversed((path, *path.parents)):
            protected(directory, directory=True)
    with ExitStack() as locks:
        for path in (STATE / 'receiver.lock', INSTALL_LOCK):
            before = protected(path, 0o600)
            descriptor = os.open(path, os.O_RDWR | os.O_NOFOLLOW | os.O_NONBLOCK)
            stream = locks.enter_context(os.fdopen(descriptor, 'r+b'))
            require(os.path.samestat(before, os.fstat(stream.fileno())) and before.st_size == 0,
                    'invalid_rollback_lock')
            fcntl.flock(stream.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        settings = json.loads(read_file(STATE / 'settings.json', 0o600, 16384))
        updater = load_pinned_asset('update-backend.py', settings['assets']['update-backend.py'])
        receiver_settings = updater.unique_json(read_file(STATE / 'receiver-settings.json', 0o600, 16384))
        receiver = load_pinned_asset('deploy-backend-receiver.py',
                                     receiver_settings['assets']['deploy-backend-receiver.py'])
        receiver.transport_assets()
        yield updater.load_installed_host(), receiver, updater


def rollback_scope(host, receiver, operation):
    require(OPERATION.fullmatch(operation), 'invalid_rollback_operation_id')
    attempt = STATE / 'attempts' / operation
    require(not os.path.lexists(attempt) and not os.path.lexists(STATE / 'submissions' / (operation + '.json'))
            and not os.path.lexists(STATE / 'requests' / (operation + '.json')), 'operation_id_already_recorded')
    status = receiver.deployment_status()
    require(status['status'] == 'deployment_ready' and status['blocked'] is False
            and status['application'] == {'api_active': True, 'worker_active': True},
            'rollback_requires_healthy_reconciled_backend')
    try:
        receipt, receipt_digest = host.current_release_receipt()
    except FileNotFoundError as error:
        raise ValueError('rollback_release_receipt_required') from error
    current, target = receipt['current'], receipt['previous']
    rollback = receipt['rollback']
    ledger = receipt['migration']['after_ledger_sha256']
    require(current == status['current'] and type(rollback) is dict
            and rollback.get('release_id') == target['release_id']
            and rollback.get('ledger_sha256') == ledger and DIGEST.fullmatch(ledger)
            and RELEASE.fullmatch(target['release_id']) and target['release_id'] != current['release_id'],
            'rollback_not_accredited')
    host.prepare_live(current['release_id'])
    require(host.runtime_registry_snapshot == receipt['runtime_registry_sha256'],
            'rollback_runtime_evidence_changed')
    host.candidate = host.verify_installed_release(target)
    return {'schema_version': 1, 'operation_id': operation, 'release_receipt_sha256': receipt_digest,
            'from': current, 'to': target, 'ledger_sha256': ledger,
            'runtime_registry_sha256': host.runtime_registry_snapshot}


def run_rollback(host, receiver, updater, operation, approval=None):
    scope = rollback_scope(host, receiver, operation)
    scope_digest = hashlib.sha256(json.dumps(scope, sort_keys=True, separators=(',', ':')).encode()).hexdigest()
    if approval is None:
        return {**scope, 'status': 'preview', 'scope_sha256': scope_digest, 'live_ledger_verified': False}
    require(DIGEST.fullmatch(approval) and approval == scope_digest, 'rollback_scope_changed')
    state = {'schema_version': 1, 'operation_id': operation, 'phase': 'preparing',
             'operation_type': 'code_rollback', 'previous_release': scope['from']['release_id'],
             'candidate_release': scope['to']['release_id'], 'effects_started': False,
             'migration_requested': False, 'automatic_retry_allowed': False}
    host.begin({**scope, 'scope_sha256': scope_digest, 'operation_type': 'code_rollback'}, state)
    # Validate both manifests in chronological order, even after the code switch.
    verification_releases = (host.candidate, host.current)

    def phase(name):
        state['phase'] = name
        host.record(state)

    def verify_ledger():
        result = host.node_action('verify', releases=verification_releases)
        require(result.get('read_only') is True and result.get('migrations_executed') is False
                and result.get('ledger_sha256') == scope['ledger_sha256'], 'rollback_live_ledger_mismatch')

    try:
        # The duplicated checks protect the gap between preflight and stopping all writers.
        verify_ledger()
        host.probe_candidate()
        state['effects_started'] = True
        phase('pausing_timers')
        timers = host.pause_timers()
        state['timers_before'] = timers
        phase('enabling_maintenance')
        host.maintenance(True)
        phase('waiting_for_quiescence')
        host.require_quiescent(False, verification_releases=verification_releases)
        phase('stopping_writers')
        host.stop_writers()
        phase('writers_stopped')
        host.require_quiescent(True, verification_releases=verification_releases)
        verify_ledger()
        phase('switching_release')
        host.switch_release()
        phase('release_switched')
        host.start_and_verify(verification_releases=verification_releases)
        verify_ledger()
        host.codex_cv_attestation(host.candidate)
        phase('writers_verified')
        host.maintenance(False)
        host.public_smoke()
        host.public_cors_smoke()
        host.restore_timers(timers)
        final = receiver.deployment_status()
        require(final['current'] == scope['to'] and
                final['application'] == {'api_active': True, 'worker_active': True},
                'rollback_target_not_running')
        result = {**scope, 'status': 'complete', 'scope_sha256': scope_digest,
                  'migrations_executed': False, 'automatic_retry_allowed': False}
        receipt_path = host.attempt / 'rollback-receipt.json'
        receiver.save_new(receipt_path, result)
        pointer = {'schema_version': 1, 'operation_id': operation,
                   'release_id': scope['to']['release_id'], 'receipt_sha256': updater.sha_file(receipt_path)}
        updater.atomic_write(STATE / 'current-code-rollback.json', (json.dumps(pointer, sort_keys=True) + '\n').encode())
        phase('complete')
        return result
    except Exception as error:
        state['failed_phase'] = state['phase']
        state['phase'] = 'failed'
        state['error_code'] = safe_error(error)
        if state['effects_started']:
            # Keep the intent fenced. A partial switch must be reconciled by an operator.
            host.block(state)
            try:
                host.maintenance(True)
            except Exception:
                state['maintenance_reassertion_failed'] = True
        host.record(state)
        raise ValueError(state['error_code']) from error


def safe_error(error):
    value = str(error)
    if isinstance(error, BlockingIOError):
        return 'rollback_lock_busy'
    return value if re.fullmatch(r'[a-z0-9_]{1,100}', value) else 'rollback_failed_inspect_private_state'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--operation-id', required=True)
    modes = parser.add_mutually_exclusive_group(required=True)
    modes.add_argument('--preview', action='store_true')
    modes.add_argument('--apply', metavar='SCOPE_SHA256')
    args = parser.parse_args()
    require(OPERATION.fullmatch(args.operation_id), 'invalid_rollback_operation_id')

    def interrupted(_signal, _frame):
        raise ValueError('rollback_operator_interrupted')

    for number in (signal.SIGINT, signal.SIGTERM, signal.SIGHUP):
        signal.signal(number, interrupted)
    with locked_host() as (host, receiver, updater):
        print(json.dumps(run_rollback(host, receiver, updater, args.operation_id, args.apply)))


if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        print(json.dumps({'schema_version': 1, 'status': 'failed', 'error_code': safe_error(error),
                          'automatic_retry_allowed': False}))
        sys.exit(1)
