#!/usr/bin/env python3
"""Replace the installed Codex CV preparation operator with explicit CAS and recovery."""

import argparse
from contextlib import ExitStack, suppress
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import stat
import sys
from types import SimpleNamespace


LIB = Path('/usr/local/lib/nodia')
STATE = Path('/var/lib/nodia-updates')
INSTALL_LOCK = Path('/var/lib/nodia-backend-setup/installation.lock')
REGISTRY = Path('/etc/nodia/ai-runtime/consumers.json')
MAINTENANCE = Path('/var/lib/nodia-maintenance/backend')
OPERATOR = 'ai-runtime/prepare-codex-cv-runtime.py'
RECEIVER = 'deploy-backend-receiver.py'
HELPER_SHA256 = 'bdb432360273384c61c4d308bdd17fd689bc16be5dc8dd4ed57988c7755dc632'
LEGACY_TRANSPORT = {RECEIVER, 'deploy-gateway.py'}
TRANSPORT = LEGACY_TRANSPORT | {'backend_upload.py', 'archive-completed-backend-upload.py'}
HEX = re.compile('[a-f0-9]{64}')
RELEASE = re.compile('backend-[a-f0-9]{12}-[a-f0-9]{12}')
METADATA_LIMIT = 16384


def require(condition, code):
    if not condition:
        raise ValueError(code)


def encoded(value):
    return (json.dumps(value, sort_keys=True) + '\n').encode('utf-8')


def io_policy():
    path = Path(__file__).resolve().with_name('upgrade-teacher-operators.py')
    maximum = 128 * 1024
    fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    with os.fdopen(fd, 'rb') as stream:
        info = os.fstat(stream.fileno())
        require(stat.S_ISREG(info.st_mode) and 0 < info.st_size <= maximum, 'reviewed_operator_io_required')
        raw = stream.read(maximum + 1)
    require(len(raw) == info.st_size and sha256(raw).hexdigest() == HELPER_SHA256, 'reviewed_operator_io_required')
    scope = {'__name__': 'reviewed_cv_refresh_io', '__file__': str(path)}
    exec(compile(raw, str(path), 'exec'), scope)
    return SimpleNamespace(**scope)


def lock(safe, stack, path):
    import fcntl
    info = safe.protected(path, mode=0o600)
    require(info.st_size == 0, 'invalid_codex_cv_operator_lock')
    fd = os.open(path, os.O_RDWR | os.O_NOFOLLOW | os.O_NONBLOCK)
    stream = stack.enter_context(os.fdopen(fd, 'r+b'))
    require(os.path.samestat(info, os.fstat(stream.fileno())), 'codex_cv_operator_lock_changed')
    fcntl.flock(stream.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)


def snapshot(safe, expected_release):
    require(not os.path.lexists(MAINTENANCE), 'backend_maintenance_active')
    metadata = {'updater': STATE / 'settings.json', 'receiver': STATE / 'receiver-settings.json',
                'consumers': REGISTRY}
    raw = {name: safe.read_source(path, installed=True, mode=0o600, bound=METADATA_LIMIT)
           for name, path in metadata.items()}
    settings, transport, registry = (safe.unique_json(raw[name]) for name in metadata)
    for value in (settings, transport, registry):
        require(type(value) is dict and type(value.get('schema_version')) is int
                and value['schema_version'] == 1, 'invalid_codex_cv_operator_metadata')
    assets = safe.digest_map(settings.get('assets'), safe.ASSETS)
    safe.digest_map(settings.get('service_hashes'), safe.BASE_UNITS)
    receiver_assets = transport.get('assets')
    require(type(receiver_assets) is dict and set(receiver_assets) in (LEGACY_TRANSPORT, TRANSPORT),
            'invalid_codex_cv_operator_transport')
    safe.digest_map(receiver_assets, set(receiver_assets))
    installed = {}
    for name, pin in {**assets, **receiver_assets}.items():
        mode = 0o755 if name == 'deploy-gateway.py' else 0o644
        installed[name] = safe.read_source(LIB / name, installed=True, mode=mode)
        require(safe.sha(installed[name]) == pin, 'codex_cv_operator_base_asset_changed')
    receiver = safe.load_bytes(installed[RECEIVER], LIB / RECEIVER, 'pinned_cv_refresh_receiver')
    status = safe.ready(receiver)
    current = status.get('current', {})
    require(current.get('release_id') == expected_release, 'codex_cv_operator_backend_changed')
    proof = registry.get('codex_cv_runtime')
    require(type(proof) is dict and proof and status.get('codex_cv_runtime') == proof,
            'codex_cv_operator_live_runtime_unverified')
    runtime = safe.snapshot(receiver, settings)
    return {'current': current,
            'metadata_sha256': {name: safe.sha(content) for name, content in raw.items()},
            'live_status_sha256': safe.sha(encoded(status)),
            'runtime_snapshot_sha256': safe.sha(encoded(runtime))}


def record_directory(safe, action, previous, expected):
    identity = safe.sha(encoded([previous, expected]))
    return STATE / f'codex-cv-operator-{action}-{identity}'


def read_recovery(safe, previous, expected, before):
    original = record_directory(safe, 'install', expected, previous)
    safe.protected(original, mode=0o700, directory=True)
    intent = safe.unique_json(safe.read_source(original / 'intent.json', installed=True, mode=0o600,
                                              bound=METADATA_LIMIT))
    require(type(intent) is dict and intent.get('status') == 'codex_cv_operator_install_intent'
            and intent.get('operator') == OPERATOR and intent.get('previous_sha256') == expected
            and intent.get('sha256') == previous, 'codex_cv_operator_recovery_record_invalid')
    require(intent.get('current') == before['current']
            and intent.get('metadata_sha256', {}).get('consumers') == before['metadata_sha256']['consumers'],
            'codex_cv_operator_recovery_runtime_changed')
    return safe.read_source(original / 'previous.py', installed=True, mode=0o600)


def refresh(action, previous, expected, expected_release, *, source=None, apply=False, baseline=None):
    require(sys.platform == 'linux' and os.geteuid() == 0, 'linux_root_required')
    require(all(isinstance(value, str) and HEX.fullmatch(value) for value in (previous, expected))
            and previous != expected, 'distinct_reviewed_operator_digests_required')
    require(isinstance(expected_release, str) and RELEASE.fullmatch(expected_release),
            'expected_backend_release_required')
    require(action in ('install', 'rollback') and (source is not None) == (action == 'install')
            and type(apply) is bool and (baseline is not None) == apply
            and (not apply or isinstance(baseline, str) and HEX.fullmatch(baseline)),
            'invalid_codex_cv_operator_refresh_request')
    safe = io_policy()
    target = LIB / OPERATOR
    record = record_directory(safe, action, previous, expected)
    with ExitStack() as locks:
        lock(safe, locks, STATE / 'receiver.lock')
        lock(safe, locks, INSTALL_LOCK)
        require(not os.path.lexists(record), 'codex_cv_operator_intent_exists_no_replay')
        installed = safe.read_source(target, installed=True)
        require(safe.sha(installed) == previous, 'codex_cv_operator_installed_cas_mismatch')
        before = snapshot(safe, expected_release)
        if action == 'install':
            replacement = safe.read_source(source)
        else:
            replacement = read_recovery(safe, previous, expected, before)
        require(safe.sha(replacement) == expected and b'\r' not in replacement,
                'codex_cv_operator_replacement_digest_or_lf_invalid')
        replacement.decode('utf-8')
        compile(replacement, str(target), 'exec')
        report = {**before, 'schema_version': 1, 'action': action, 'operator': OPERATOR,
                  'previous_sha256': previous, 'sha256': expected, 'record_directory': record.name,
                  'automatic_retry_allowed': False, 'services_restarted': False, 'runtime_activated': False}
        report['baseline_sha256'] = safe.sha(encoded(report))
        if not apply:
            return {**report, 'status': f'codex_cv_operator_{action}_dry_run'}
        require(report['baseline_sha256'] == baseline, 'codex_cv_operator_preflight_changed')
        record.mkdir(mode=0o700)
        safe.sync_directory(STATE)
        phase = 'backup'
        try:
            safe.exclusive(record / 'intent.json', encoded({**report, 'status': f'codex_cv_operator_{action}_intent'}))
            backup = record / 'previous.py'
            safe.exclusive(backup, installed)
            require(safe.read_source(backup, installed=True, mode=0o600) == installed,
                    'codex_cv_operator_backup_changed')
            phase = 'compare_and_replace'
            require(snapshot(safe, expected_release) == before, 'codex_cv_operator_baseline_changed')
            require(safe.read_source(target, installed=True) == installed, 'codex_cv_operator_installed_cas_mismatch')
            safe.replace(target, replacement, 0o644)
            phase = 'verify'
            require(safe.read_source(target, installed=True) == replacement, 'codex_cv_operator_replacement_changed')
            require(snapshot(safe, expected_release) == before, 'codex_cv_operator_baseline_changed')
            completed = 'installed' if action == 'install' else 'rolled_back'
            receipt = {**report, 'status': f'codex_cv_operator_{completed}'}
            safe.exclusive(record / 'receipt.json', encoded(receipt))
            return receipt
        except BaseException:
            with suppress(OSError, ValueError):
                safe.exclusive(record / 'failure.json', encoded({'phase': phase, 'automatic_retry_allowed': False}))
            raise


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest='action', required=True)
    for action in ('install', 'rollback'):
        command = commands.add_parser(action)
        command.add_argument('--previous-sha256', required=True)
        command.add_argument('--sha256', required=True)
        command.add_argument('--expected-backend-release', required=True)
        command.add_argument('--baseline-sha256')
        command.add_argument('--apply', action='store_true')
        if action == 'install':
            command.add_argument('--source', type=Path, required=True)
    args = parser.parse_args()
    result = refresh(args.action, args.previous_sha256, args.sha256, args.expected_backend_release,
                     source=getattr(args, 'source', None), apply=args.apply, baseline=args.baseline_sha256)
    print(json.dumps(result, sort_keys=True))


if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        code = str(error)
        print(json.dumps({'schema_version': 1, 'status': 'failed', 'automatic_retry_allowed': False,
                          'error_code': code if re.fullmatch('[a-z0-9_]{1,100}', code) else
                          'codex_cv_operator_refresh_failed_inspect_state'}))
        raise SystemExit(1) from None
