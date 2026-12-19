#!/usr/bin/env python3
"""Adopt the reviewed backend rollback and retention bundle without deploying it."""
import argparse
from contextlib import ExitStack
import fcntl
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import sys
from types import ModuleType


LIB = Path('/usr/local/lib/nodia')
STATE = Path('/var/lib/nodia-updates')
UNITS = Path('/etc/systemd/system')
LOCK = Path('/var/lib/nodia-backend-setup/installation.lock')
OPERATIONS = LIB / 'backend-release-operations'
DESTINATION_SETTINGS = STATE / 'settings.json'
UPDATER = ('update-backend-action.mjs', 'backend_update.py', 'update-backend.py')
OPERATORS = ('compact-backend-attempt.py', 'rollback-backend-release.py', 'rotate-backend-releases.py')
ROTATOR = 'rotate-backend-releases.py'
COMPACTOR = 'compact-backend-attempt.py'
UNITS_FILES = ('nodia-backend-release-rotation.service', 'nodia-backend-release-rotation.timer')
ASSETS = {*UPDATER, *OPERATORS, *UNITS_FILES}
IO = 'refresh-production-cd.py'
IO_SHA256 = '857d9203ea243f2049ffbf55864f35a3853238d18b3a086b803c41989289bc97'
RECEIVER = 'deploy-backend-receiver.py'
DIGEST = re.compile(r'[a-f0-9]{64}')


def snapshot(path, maximum=100 * 1024):
    descriptor = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    with os.fdopen(descriptor, 'rb') as stream:
        info = os.fstat(stream.fileno())
        if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1 or not 0 < info.st_size < maximum:
            raise ValueError('release_policy_invalid_asset')
        raw = stream.read(maximum)
        after = os.fstat(stream.fileno())
        if (len(raw) != info.st_size or after.st_size != info.st_size or
                (after.st_mtime_ns, after.st_ctime_ns) != (info.st_mtime_ns, info.st_ctime_ns)):
            raise ValueError('release_policy_asset_changed')
        return raw


def load(raw, path):
    module = ModuleType('nodia_release_policy_' + path.stem.replace('-', '_'))
    module.__file__ = str(path)
    exec(compile(raw, str(path), 'exec'), module.__dict__)
    return module


def encode(value):
    return (json.dumps(value, sort_keys=True, indent=2) + '\n').encode()


def new_file(io, path, raw, mode=0o600):
    with path.open('xb') as stream:
        os.fchmod(stream.fileno(), mode)
        stream.write(raw)
        stream.flush()
        os.fsync(stream.fileno())
    io.sync_directory(path.parent)


def installed(io):
    settings_raw = io.read_private(DESTINATION_SETTINGS)
    settings = io.unique_json(settings_raw)
    pins = settings['assets']
    io.require(set(pins) == {*UPDATER, 'stage-backend-candidate.py', 'probe-backend-dependencies.mjs'},
               'release_policy_updater_pins_invalid')
    receiver_settings = io.unique_json(io.read_private(STATE / 'receiver-settings.json'))
    for name, digest in (pins | receiver_settings['assets']).items():
        io.require(name in {*pins, RECEIVER, 'deploy-gateway.py', 'backend_upload.py',
                            'archive-completed-backend-upload.py'} and isinstance(digest, str) and
                   DIGEST.fullmatch(digest), 'release_policy_installed_pin_invalid')
        path = LIB / name
        io.protected(path, 0o755 if name == 'deploy-gateway.py' else 0o644)
        io.require(io.sha(snapshot(path)) == digest, 'release_policy_installed_asset_changed')
    receiver = load(snapshot(LIB / RECEIVER), LIB / RECEIVER)
    receiver.transport_assets()
    live = receiver.deployment_status()
    io.require(live['status'] == 'deployment_ready' and live['blocked'] is False and
               live['application'] == {'api_active': True, 'worker_active': True} and
               not receiver.application_service_guard().prior_updates_blocked(), 'release_policy_backend_not_ready')
    return settings_raw, settings, live


def adopt(io, bundle, expected, apply):
    settings_raw, settings, live = installed(io)
    baseline = {'schema_version': 1, 'expected_current': live['current'],
                'previous_assets': settings['assets']}
    if bundle is None:
        return baseline
    raw = snapshot(bundle / 'backend-release-policy.json', 16384)
    io.require(isinstance(expected, str) and DIGEST.fullmatch(expected) and io.sha(raw) == expected,
               'release_policy_manifest_digest_changed')
    manifest = io.unique_json(raw)
    io.require(set(manifest) == {*baseline, 'assets'} and
               all(manifest[key] == value for key, value in baseline.items()) and
               set(manifest['assets']) == ASSETS, 'release_policy_baseline_changed')
    sources = {name: snapshot(bundle / name) for name in ASSETS}
    for name, data in sources.items():
        io.require(manifest['assets'][name] == io.sha(data) and b'\r' not in data,
                   'release_policy_unreviewed_asset')
        data.decode('utf-8')
        if name.endswith('.py'):
            compile(data, name, 'exec')

    journal = STATE / ('backend-release-policy-adoption-' + expected)
    io.require(not any(os.path.lexists(path) for path in (journal, OPERATIONS, *(UNITS / name for name in UNITS_FILES))),
               'release_policy_adoption_requires_reconciliation')
    if not apply:
        return {'status': 'preview', 'manifest_sha256': expected, 'current': live['current']}
    previous = {name: snapshot(LIB / name) for name in UPDATER}
    io.require(all(io.sha(previous[name]) == baseline['previous_assets'][name] for name in UPDATER) and
               io.read_private(DESTINATION_SETTINGS) == settings_raw, 'release_policy_baseline_changed')
    journal.mkdir(mode=0o700)
    io.sync_directory(STATE)
    new_file(io, journal / 'backend-release-policy.json', raw)
    new_file(io, journal / 'settings.json', settings_raw)
    for name, data in previous.items():
        new_file(io, journal / name, data)
    OPERATIONS.mkdir(mode=0o755)
    io.sync_directory(LIB)
    for name in OPERATORS:
        new_file(io, OPERATIONS / name, sources[name], 0o644)
    new_file(io, OPERATIONS / 'assets.json',
             encode({'schema_version': 1, 'operators': {name: manifest['assets'][name] for name in OPERATORS}}))
    for name in UNITS_FILES:
        new_file(io, UNITS / name, sources[name], 0o644)
    for name in UPDATER:
        io.replace(LIB / name, sources[name], 0o644)
    settings['assets'] = {**settings['assets'], **{name: manifest['assets'][name] for name in UPDATER}}
    io.replace(DESTINATION_SETTINGS, encode(settings), 0o600)
    load(sources['update-backend.py'], LIB / 'update-backend.py').load_installed_host()
    io.require(installed(io)[2] == live, 'release_policy_adoption_status_changed')
    receipt = {'status': 'installed', 'manifest_sha256': expected, 'current': live['current'],
               'rotation_timer_enabled': False, 'deployment_requested': False}
    new_file(io, journal / 'receipt.json', encode(receipt))
    return receipt


def verified_operators(io):
    io.protected(OPERATIONS, directory=True)
    pins_raw = io.read_private(OPERATIONS / 'assets.json')
    pins = io.unique_json(pins_raw)
    io.require(set(pins) == {'schema_version', 'operators'} and pins['schema_version'] == 1 and
               set(pins['operators']) == set(OPERATORS), 'release_operator_pins_invalid')
    for name, digest in pins['operators'].items():
        path = OPERATIONS / name
        io.protected(path, 0o644)
        io.require(io.sha(snapshot(path)) == digest, 'release_operator_pin_changed')
    return pins_raw, pins['operators']


def refresh_rotation(io, bundle, expected, apply):
    _, _, live = installed(io)
    pins_raw, pins = verified_operators(io)
    baseline = {'schema_version': 1, 'expected_current': live['current'], 'previous_operators': pins}
    if bundle is None:
        return baseline
    raw = snapshot(bundle / 'backend-rotation-refresh.json', 16384)
    io.require(isinstance(expected, str) and DIGEST.fullmatch(expected) and io.sha(raw) == expected,
               'release_rotation_manifest_digest_changed')
    manifest = io.unique_json(raw)
    fields = {'rotation_sha256': ROTATOR}
    if 'compaction_sha256' in manifest:
        fields['compaction_sha256'] = COMPACTOR
    candidates = {name: snapshot(bundle / name) for name in fields.values()}
    reviewed = {field: io.sha(candidates[name]) for field, name in fields.items()}
    next_pins = {**pins, **{name: reviewed[field] for field, name in fields.items()}}
    io.require(manifest == {**baseline, **reviewed} and
               all(b'\r' not in raw and next_pins[name] != pins[name] for name, raw in candidates.items()),
               'release_rotation_baseline_changed')
    for name, raw_source in candidates.items():
        compile(raw_source.decode('utf-8'), name, 'exec')
    previous = {name: snapshot(OPERATIONS / name) for name in candidates}
    io.require(all(io.sha(raw_source) == pins[name] for name, raw_source in previous.items())
               and verified_operators(io)[0] == pins_raw,
               'release_rotation_original_changed')
    journal = STATE / ('backend-rotation-refresh-' + expected)
    io.require(not os.path.lexists(journal), 'release_rotation_refresh_requires_reconciliation')
    receipt = {'status': 'rotation_refresh_preview', 'manifest_sha256': expected,
               **reviewed, 'current': live['current'], 'deployment_requested': False}
    if not apply:
        return receipt

    journal.mkdir(mode=0o700)
    io.sync_directory(STATE)
    new_file(io, journal / 'backend-rotation-refresh.json', raw)
    new_file(io, journal / 'assets.json', pins_raw)
    for name, raw_source in previous.items():
        new_file(io, journal / name, raw_source)
    for name, raw_source in candidates.items():
        io.replace(OPERATIONS / name, raw_source, 0o644)
    io.replace(OPERATIONS / 'assets.json', encode({'schema_version': 1, 'operators': next_pins}), 0o600)
    io.require(verified_operators(io)[1] == next_pins and installed(io)[2] == live,
               'release_rotation_refresh_status_changed')
    receipt['status'] = 'rotation_refreshed'
    new_file(io, journal / 'receipt.json', encode(receipt))
    return receipt


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument('--inspect', action='store_true')
    modes.add_argument('--apply', action='store_true')
    parser.add_argument('--bundle', type=Path)
    parser.add_argument('--manifest-sha256')
    parser.add_argument('--refresh-rotation', action='store_true')
    args = parser.parse_args()
    if os.geteuid() != 0 or (args.inspect and args.bundle is not None) or (not args.inspect and args.bundle is None):
        raise ValueError('release_policy_operator_arguments_required')
    io_file = Path(__file__).resolve().with_name(IO)
    raw = snapshot(io_file)
    if hashlib.sha256(raw).hexdigest() != IO_SHA256:
        raise ValueError('release_policy_io_pin_mismatch')
    io = load(raw, io_file)
    for root in (LIB, STATE, LOCK.parent, UNITS):
        for path in reversed((root, *root.parents)):
            io.protected(path, directory=True)
    with ExitStack() as locks:
        for path in (STATE / 'receiver.lock', LOCK):
            info = io.protected(path, 0o600)
            descriptor = os.open(path, os.O_RDWR | os.O_NOFOLLOW)
            stream = locks.enter_context(os.fdopen(descriptor, 'r+b'))
            io.require(info.st_size == 0 and os.path.samestat(info, os.fstat(stream.fileno())),
                       'release_policy_lock_invalid')
            fcntl.flock(stream.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        operation = refresh_rotation if args.refresh_rotation else adopt
        print(json.dumps(operation(io, args.bundle, args.manifest_sha256, args.apply), sort_keys=True))


if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        code = str(error)
        if not re.fullmatch(r'[a-z0-9_]{1,100}', code):
            code = 'release_policy_adoption_failed_inspect_private_state'
        print(json.dumps({'status': 'failed', 'error_code': code, 'automatic_retry_allowed': False}))
        sys.exit(1)
