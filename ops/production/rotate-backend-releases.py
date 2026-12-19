#!/usr/bin/env python3
"""Retire one unreferenced backend tree after proving it can be reconstructed."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import sys
from types import ModuleType


LIB = Path('/usr/local/lib/nodia')
OPERATIONS = LIB / 'backend-release-operations'
STATE = Path('/var/lib/nodia-updates')
RELEASES = Path('/opt/nodia/releases')
PREFIX = 'retired-backend-release-'
OPERATION = re.compile(r'[a-f0-9]{32}')
RELEASE = re.compile(r'backend-[a-f0-9]{12}-[a-f0-9]{12}')
DIGEST = re.compile(r'[a-f0-9]{64}')


def require(condition, code):
    if not condition:
        raise ValueError(code)


def load_reviewed(path, digest):
    require(type(digest) is str and DIGEST.fullmatch(digest), 'release_operator_pin_invalid')
    info = path.lstat()
    require(path.resolve(strict=True) == path and info.st_uid == info.st_gid == 0 and
            info.st_nlink == 1 and path.is_file() and info.st_mode & 0o777 == 0o644 and
            0 < info.st_size < 100 * 1024, 'release_operator_path_invalid')
    raw = path.read_bytes()
    require(hashlib.sha256(raw).hexdigest() == digest, 'release_operator_pin_changed')
    module = ModuleType(path.stem.replace('-', '_'))
    module.__file__ = str(path)
    exec(compile(raw, str(path), 'exec'), module.__dict__)
    return module


def retirement_scope(host, maintenance, archiver, receiver, active, release_id, settings_sha, *, verify_tree=True):
    active_receipt, active_sha = active
    current, previous = active_receipt['current'], active_receipt['previous']
    rollback = active_receipt.get('rollback')
    require(type(rollback) is dict and rollback.get('release_id') == previous['release_id'] and
            rollback.get('ledger_sha256') == active_receipt['migration']['after_ledger_sha256'] and
            release_id not in (current['release_id'], previous['release_id']),
            'release_retirement_requires_local_rollback')
    live = maintenance.backend_status(receiver)
    require(live['current'] == current, 'release_retirement_active_changed')
    host.prepare_live(current['release_id'])
    require(host.runtime_registry_snapshot == active_receipt['runtime_registry_sha256'],
            'release_retirement_runtime_changed')
    host.verify_installed_release(previous)
    matches = []
    for key, group in archiver.reference_groups(receiver).items():
        if group['complete'] and group['source_sha'].startswith(release_id.split('-')[1]):
            for operation in sorted(group['operations']):
                phase, _ = archiver.state_reference(operation)
                if phase == 'complete':
                    state, _ = archiver.read_json(STATE / 'attempts' / operation / 'state.json')
                    if state.get('candidate_release') == release_id:
                        matches.append((key, group, operation))
    require(len(matches) == 1, 'release_retirement_original_not_unique')
    key, group, operation = matches[0]
    context, status, index, graph = maintenance.snapshot(archiver, receiver, operation, 'tar', settings_sha)
    require(context['release_id'] == release_id and status == live and
            context['packages']['zip']['sha256'] == graph[key]['digest'] == group['digest'],
            'release_retirement_original_changed')
    attempt_manifest = STATE / 'attempts' / operation / (release_id + '.manifest.json')
    manifest = archiver.unique_json(archiver.read_file(attempt_manifest, 0o600, 32 * 1024 ** 2))
    identity = host.p.release_identity(manifest)
    require(host.p.valid_release_identity(identity) and identity['release_id'] == release_id and
            identity['source_sha'] == group['source_sha'], 'release_retirement_identity_invalid')
    target = RELEASES / release_id
    maintenance.check_references(archiver, receiver, release_id, target)
    if verify_tree:
        host.verify_installed_release(identity)
        maintenance.check_in_use(target)
    scope = {'schema_version': 1, 'release': identity, 'current_receipt_sha256': active_sha,
             'current': current, 'rollback': previous, 'original': context['original'],
             'original_sha256': context['packages']['zip']['sha256'], 'operation_id': operation,
             'references': context['references']}
    return scope, live, index, graph


def run(host, maintenance, archiver, receiver, settings_sha, mode, release_id=None, approval=None):
    active = host.current_release_receipt()
    if mode == 'rotate':
        require(release_id is None, 'automatic_retirement_uses_receipt')
        superseded = active[0].get('superseded')
        if superseded is None:
            return {'status': 'no_superseded_rollback'}
        require(host.p.valid_release_identity(superseded), 'invalid_superseded_release')
        release_id = superseded['release_id']
    require(type(release_id) is str and RELEASE.fullmatch(release_id), 'invalid_release_retirement_target')
    journal = STATE / (PREFIX + release_id)
    target = RELEASES / release_id
    quarantine = RELEASES / ('.' + PREFIX + release_id)
    for existing in STATE.glob(PREFIX + '*'):
        archiver.protected(existing, 0o700, directory=True)
        require(existing == journal or os.path.lexists(existing / 'receipt.json'),
                'another_release_retirement_requires_reconciliation')
    if os.path.lexists(journal / 'receipt.json'):
        archived, _ = archiver.read_json(journal / 'receipt.json')
        require(archived.get('status') == 'retired' and archived.get('release_id') == release_id
                and not os.path.lexists(target) and not os.path.lexists(quarantine),
                'release_retirement_receipt_conflict')
        return archived

    resume = mode == 'resume'
    require(os.path.lexists(journal) == resume, 'release_retirement_requires_reconciliation')
    if resume:
        archiver.protected(journal, 0o700, directory=True)
    source_present = os.path.lexists(target)
    held = os.path.lexists(quarantine)
    require(resume or not held, 'unrecorded_release_quarantine')
    require((source_present != held) or (resume and os.path.lexists(journal / 'quarantined.json')
                                        and not source_present and not held), 'release_retirement_path_conflict')
    scope, live, index, graph = retirement_scope(
        host, maintenance, archiver, receiver, active, release_id, settings_sha, verify_tree=source_present)
    def tree_location(path):
        info = archiver.protected(path, directory=True)
        return [info.st_dev, info.st_ino]

    if resume:
        intent, _ = archiver.read_json(journal / 'intent.json')
        original_scope = intent['scope']
        scope_digest = archiver.sha(maintenance.encode(original_scope))
        require(intent['scope_sha256'] == scope_digest and all(original_scope[key] == scope[key] for key in
                ('release', 'original_sha256', 'operation_id')), 'release_retirement_journal_changed')
        tree_identity = original_scope['tree_identity']
        require(not (source_present or held) or
                tree_location(target if source_present else quarantine) == tree_identity,
                'release_retirement_tree_replaced')
    else:
        tree_identity = tree_location(target)
        scope = {**scope, 'tree_identity': tree_identity}
        scope_digest = archiver.sha(maintenance.encode(scope))
    if mode == 'preview':
        return {'status': 'preview', 'scope': scope, 'scope_sha256': scope_digest}
    if mode != 'rotate':
        require(type(approval) is str and approval == scope_digest, 'release_retirement_scope_changed')

    pids = maintenance.writers()
    maintenance.healthy()
    if not resume:
        journal.mkdir(mode=0o700)
        archiver.sync_directory(STATE)
        archiver.save_new(journal / 'intent.json', {'scope': scope, 'scope_sha256': scope_digest})

    if source_present:
        archiver.rename_noreplace(target, quarantine)
        archiver.sync_directory(RELEASES)
        held = True
    if not os.path.lexists(journal / 'quarantined.json'):
        require(held, 'release_quarantine_missing')
        archiver.save_new(journal / 'quarantined.json', {'scope_sha256': scope_digest})
    else:
        marker, _ = archiver.read_json(journal / 'quarantined.json')
        require(marker == {'scope_sha256': scope_digest}, 'release_quarantine_marker_changed')
    if held:
        require(tree_location(quarantine) == tree_identity, 'release_retirement_tree_replaced')
        maintenance.check_in_use(quarantine)
        require(shutil.rmtree.avoids_symlink_attacks, 'safe_release_tree_removal_unavailable')
        shutil.rmtree(quarantine)
        archiver.sync_directory(RELEASES)

    require(maintenance.backend_status(receiver) == live and maintenance.writers() == pids and
            archiver.archive_records() == index and archiver.reference_groups(receiver) == graph,
            'release_retirement_postcondition_failed')
    maintenance.healthy()
    result = {'status': 'retired', 'release_id': release_id, 'scope_sha256': scope_digest,
              'original_sha256': scope['original_sha256']}
    archiver.save_new(journal / 'receipt.json', result)
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    modes = parser.add_mutually_exclusive_group(required=True)
    modes.add_argument('--preview', action='store_true')
    modes.add_argument('--apply', metavar='SCOPE_SHA256')
    modes.add_argument('--resume', metavar='SCOPE_SHA256')
    modes.add_argument('--rotate', action='store_true')
    parser.add_argument('--release-id')
    args = parser.parse_args()
    require(os.geteuid() == 0 and Path(__file__).resolve() == OPERATIONS / 'rotate-backend-releases.py',
            'installed_release_operator_required')
    manifest = OPERATIONS / 'assets.json'
    for directory in reversed(manifest.parents):
        info = directory.lstat()
        require(directory.resolve(strict=True) == directory and directory.is_dir() and
                info.st_uid == info.st_gid == 0 and not info.st_mode & 0o022, 'release_operator_root_invalid')
    info = manifest.lstat()
    require(manifest.resolve(strict=True) == manifest and manifest.is_file() and
            info.st_uid == info.st_gid == 0 and info.st_mode & 0o777 == 0o600 and
            0 < info.st_size <= 16384, 'release_operator_assets_invalid')
    assets = json.loads(manifest.read_bytes())
    require(assets.get('schema_version') == 1 and hashlib.sha256(Path(__file__).read_bytes()).hexdigest() ==
            assets['operators']['rotate-backend-releases.py'], 'release_rotation_pin_changed')
    maintenance = load_reviewed(OPERATIONS / 'compact-backend-attempt.py',
                                assets['operators']['compact-backend-attempt.py'])
    archiver, settings_sha, receiver_assets = maintenance.pinned_archiver()
    with maintenance.locked(archiver):
        receiver, observed = archiver.load_receiver(receiver_assets[maintenance.RECEIVER])
        require(observed == settings_sha, 'release_rotation_receiver_pin_changed')
        settings, _ = archiver.read_json(STATE / 'settings.json')
        updater = load_reviewed(LIB / 'update-backend.py', settings['assets']['update-backend.py'])
        host = updater.load_installed_host()
        try:
            mode = 'rotate' if args.rotate else 'preview' if args.preview else 'resume' if args.resume else 'apply'
            result = run(host, maintenance, archiver, receiver, settings_sha, mode,
                         args.release_id, args.apply or args.resume)
        except (FileNotFoundError, host.p.Rejected) as error:
            if not args.rotate or (not (isinstance(error, FileNotFoundError) and
                        Path(error.filename or '') == STATE / 'current-release-receipt.json') and
                        str(error) != 'active_release_receipt_not_current'):
                raise
            result = {'status': 'no_active_release_receipt'}
        print(json.dumps(result, sort_keys=True))


if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        code = str(error)
        if not re.fullmatch(r'[a-z0-9_]{1,100}', code):
            code = 'release_retirement_failed_inspect_private_state'
        print(json.dumps({'status': 'failed', 'error_code': code, 'automatic_retry_allowed': False}))
        sys.exit(1)
