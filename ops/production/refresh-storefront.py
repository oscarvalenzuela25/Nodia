#!/usr/bin/env python3
"""Register the exact Ecommerce API environment drop-in after a rejected CD baseline."""
import argparse
import fcntl
import hashlib
import json
import os
from pathlib import Path
import re
import stat
from types import SimpleNamespace


IO_POLICIES = {
    'refresh-production-cd.py': '857d9203ea243f2049ffbf55864f35a3853238d18b3a086b803c41989289bc97',
    'refresh-post-migration-cd.py': '494fd9d3867b201eeada312e0c802042df1d36341b488efc0a499a5739183d34',
}
CANDIDATES = {'update-backend.py': 'd79359df43b25c2793d12d78397854f05e6b9ff3d47c3fe44d2fbc02e516b8e4'}
PREVIOUS = 'ef9e6f97f4b4ba36551a98b685ffca3a364901e1f6dd55f4da4253880bca4451'
STOREFRONT = '4c6e946ad3a6ee0f835ac09c7cfbc9f6ac2519135265ed0ee6f2647601a39d4d'
PIN = 'ecommerce_storefront_dropin_sha256'
MANIFEST = 'storefront-adoption.json'


def require(condition, code):
    if not condition:
        raise ValueError(code)


def pinned(path, expected, maximum=100 * 1024):
    descriptor = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    with os.fdopen(descriptor, 'rb') as stream:
        info = os.fstat(stream.fileno())
        require(stat.S_ISREG(info.st_mode) and info.st_nlink == 1 and 0 < info.st_size < maximum,
                'invalid_reviewed_source')
        raw = stream.read(maximum)
    require(len(raw) == info.st_size and hashlib.sha256(raw).hexdigest() == expected,
            'reviewed_digest_mismatch')
    return raw


def load_bundle(directory, expected):
    modules = []
    for name, digest in IO_POLICIES.items():
        path = directory / name
        scope = {'__file__': str(path), '__name__': 'reviewed_refresh_io'}
        exec(compile(pinned(path, digest), str(path), 'exec'), scope)
        modules.append(SimpleNamespace(**scope))
    io, reuse = modules
    raw = pinned(directory / MANIFEST, expected, 16384)
    manifest = io.unique_json(raw)
    require(type(manifest) is dict and set(manifest) == {
        'schema_version', 'expected_current', 'previous_assets',
    } and type(manifest['schema_version']) is int and manifest['schema_version'] == 1,
            'invalid_storefront_adoption_manifest')
    previous = manifest['previous_assets']
    require(type(previous) is dict and set(previous) == reuse.UPDATER_ASSETS | reuse.RECEIVER_ASSETS and
            all(map(reuse.digest, previous.values())) and
            previous['update-backend.py'] == PREVIOUS,
            'invalid_previous_assets')
    current = manifest['expected_current']
    require(type(current) is dict and set(current) == {'source_sha', 'package_tree_sha256', 'release_id'} and
            type(current['source_sha']) is str and re.fullmatch(r'[a-f0-9]{40}', current['source_sha']) and
            reuse.digest(current['package_tree_sha256']) and current['release_id'] ==
            'backend-' + current['source_sha'][:12] + '-' + current['package_tree_sha256'][:12],
            'invalid_expected_current')
    sources = {name: pinned(directory / name, digest) for name, digest in CANDIDATES.items()}
    return io, reuse, manifest, raw, sources


def require_baseline_rejection(receiver):
    try:
        receiver.deployment_status()
    except ValueError as error:
        if str(error) == 'installed_service_changed_or_overridden':
            return
        raise
    raise ValueError('expected_unregistered_override')


def check_host(reuse, receiver, sources, snapshots, settings, current):
    lib = reuse.LIB
    receiver.transport_assets()
    receiver.transport_adoption_guard()
    updater = reuse.module(sources[reuse.UPDATER], lib / reuse.UPDATER)
    policy = reuse.module(snapshots[lib / reuse.POLICY][0], lib / reuse.POLICY)
    stage = reuse.module(snapshots[lib / reuse.STAGE][0], lib / reuse.STAGE)
    host = updater.Host(policy, stage, settings)
    require(not os.path.lexists(updater.MAINTENANCE), 'maintenance_already_active')
    require(not host.prior_updates_blocked(), 'prior_update_requires_reconciliation')
    for path in receiver.SUBMISSIONS.glob('*.json'):
        require(receiver.operation_status(path.stem)['phase'] in ('complete', 'failed'),
                'unresolved_operation')
    release = updater.CURRENT.resolve(strict=True)
    require(release == updater.RELEASES / current['release_id'], 'unexpected_release')
    actual = host.manifest(release)
    require(all(actual.get(key) == value for key, value in current.items()), 'release_identity_changed')
    for name, digest in settings['service_hashes'].items():
        path = updater.SYSTEMD_UNITS / name
        updater.protected(path, mode=0o644)
        require(updater.sha_file(path) == digest, 'base_unit_changed')
        state = receiver.unit_state(name)
        require(state.get('NeedDaemonReload') == 'no' and state.get('FragmentPath') == str(path),
                'unit_not_current')
        host.service_overrides(name, state)
    host.verify_writers(release)
    host.backup_environment(release)
    host.http('http://127.0.0.1:3000/api/v1', 200)
    return {unit: host.show(unit)['MainPID'] for unit in updater.SERVICES}


def refresh_locked(io, reuse, manifest, raw, sources, apply):
    lib, state = reuse.LIB, reuse.STATE
    settings_path = state / 'settings.json'
    journal = state / ('storefront-refresh-' + io.sha(raw))
    require(not os.path.lexists(journal), 'refresh_intent_exists_inspect_private_state')
    snapshots, settings = reuse.installed_assets(io, manifest)
    receiver_path = lib / reuse.RECEIVER
    receiver = reuse.module(snapshots[receiver_path][0], receiver_path)
    current = manifest['expected_current']
    updated = settings[settings_path]
    require(PIN not in updated, 'storefront_already_registered')
    require_baseline_rejection(receiver)
    updated[PIN] = STOREFRONT
    updated['assets'].update(CANDIDATES)
    before = check_host(reuse, receiver, sources, snapshots, updated, current)
    result = {'schema_version': 1, 'manifest_sha256': io.sha(raw), 'assets_sha256': CANDIDATES,
              'deployment_requested': False, 'automatic_retry_allowed': False, 'current': current,
              'application_pids': before, 'application_services_restarted': False, PIN: STOREFRONT}
    if not apply:
        return {**result, 'status': 'storefront_dry_run'}

    writes = {lib / reuse.UPDATER: (sources[reuse.UPDATER], 0o644),
              settings_path: (reuse.json_bytes(updated), 0o600)}
    journal.mkdir(mode=0o700)
    io.sync_directory(state)
    reuse.save_new(journal / MANIFEST, raw, io)
    for path in writes:
        reuse.save_new(journal / path.name, snapshots[path][0], io)
    reuse.verify_files(io, snapshots)
    for path, (content, mode) in writes.items():
        io.replace(path, content, mode)
    reuse.verify_files(io, {**snapshots, **writes})
    status = receiver.deployment_status()
    require(status.get('status') == 'deployment_ready' and status.get('blocked') is False and
            status.get('current') == current and
            status.get('application') == {'api_active': True, 'worker_active': True},
            'unexpected_production_status')
    after = check_host(reuse, receiver, sources, snapshots, updated, current)
    require(after == before, 'production_baseline_changed_during_adoption')
    result = {**result, 'status': 'storefront_adopted'}
    reuse.save_new(journal / 'receipt.json', reuse.json_bytes(result), io)
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--bundle', type=Path, required=True)
    parser.add_argument('--manifest-sha256', required=True)
    parser.add_argument('--apply', action='store_true')
    args = parser.parse_args()
    require(os.geteuid() == 0, 'root_required')
    io, reuse, manifest, raw, sources = load_bundle(args.bundle, args.manifest_sha256)
    for directory in (reuse.LIB, reuse.STATE, reuse.INSTALL_LOCK.parent):
        for parent in reversed((directory, *directory.parents)):
            io.protected(parent, directory=True)
    locks = (reuse.STATE / 'receiver.lock', reuse.INSTALL_LOCK)
    for lock in locks:
        require(io.protected(lock, 0o600).st_size == 0, 'invalid_adoption_lock')
    with locks[0].open('r+b') as receiver_lock, locks[1].open('r+b') as installer_lock:
        for lock in (receiver_lock, installer_lock):
            fcntl.flock(lock.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        print(json.dumps(refresh_locked(io, reuse, manifest, raw, sources, args.apply)))


if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        code = str(error) if re.fullmatch(r'[a-z0-9_]{1,100}', str(error)) else 'adoption_failed_inspect_state'
        print(json.dumps({'schema_version': 1, 'status': 'failed', 'error_code': code,
                          'automatic_retry_allowed': False}))
        raise SystemExit(1) from None
