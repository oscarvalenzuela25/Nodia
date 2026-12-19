#!/usr/bin/env python3
"""Compact one verified secondary package in a closed backend deployment attempt."""
import argparse
from contextlib import ExitStack, contextmanager
import fcntl
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import signal
import stat
import subprocess
import sys
from types import ModuleType
import urllib.request
import zipfile


STATE = Path('/var/lib/nodia-updates')
LIB = Path('/usr/local/lib/nodia')
INSTALL_LOCK = Path('/var/lib/nodia-backend-setup/installation.lock')
CURRENT = Path('/opt/nodia/current')
MAINTENANCE = Path('/var/lib/nodia-maintenance/backend')
BACKUP_ENV = Path('/etc/nodia/backup-runner.env')
PUBLIC_API = 'https://166.0.112.187/api/v1'
MARGIN = 2 * 1024 ** 3
MAX_PACKAGE = 768 * 1024 ** 2
MAX_MANIFEST = 32 * 1024 ** 2
PREFIX = 'compact-backend-attempt-'
ARCHIVER = 'archive-completed-backend-upload.py'
RECEIVER = 'deploy-backend-receiver.py'
HEX32 = re.compile(r'[a-f0-9]{32}')
HEX64 = re.compile(r'[a-f0-9]{64}')
RELEASE = re.compile(r'backend-[a-f0-9]{12}-[a-f0-9]{12}')


def require(condition, code):
    if not condition:
        raise ValueError(code)


def encode(value):
    return json.dumps(value, sort_keys=True, separators=(',', ':')).encode()


def pinned_archiver():
    def read(path, mode, limit):
        def valid(info):
            return (stat.S_ISREG(info.st_mode) and info.st_uid == info.st_gid == 0
                    and info.st_nlink == 1 and stat.S_IMODE(info.st_mode) == mode
                    and 0 < info.st_size <= limit)

        info = path.lstat()
        require(path.resolve(strict=True) == path and valid(info), 'unprotected_compaction_asset')
        descriptor = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
        with os.fdopen(descriptor, 'rb') as stream:
            require(os.fstat(stream.fileno()) == info, 'compaction_asset_changed')
            raw = stream.read(limit + 1)
            after = os.fstat(stream.fileno())
        require(len(raw) == info.st_size and (after.st_mtime_ns, after.st_ctime_ns) ==
                (info.st_mtime_ns, info.st_ctime_ns), 'compaction_asset_changed')
        return raw

    for directory in (STATE, LIB):
        for parent in reversed((directory, *directory.parents)):
            info = parent.lstat()
            require(stat.S_ISDIR(info.st_mode) and info.st_uid == info.st_gid == 0
                    and not info.st_mode & 0o022, 'unprotected_compaction_asset_directory')
    settings = read(STATE / 'receiver-settings.json', 0o600, 16384)
    assets = json.loads(settings)['assets']
    path = LIB / ARCHIVER
    source = read(path, 0o644, 100 * 1024)
    require(hashlib.sha256(source).hexdigest() == assets[ARCHIVER], 'compaction_archiver_pin_mismatch')
    module = ModuleType('pinned_compaction_archiver')
    module.__file__ = str(path)
    exec(compile(source, str(path), 'exec'), module.__dict__)
    return module, hashlib.sha256(settings).hexdigest(), assets


@contextmanager
def locked(archiver):
    archiver.validate_environment()
    with ExitStack() as stack:
        for path in (STATE / 'receiver.lock', INSTALL_LOCK):
            info = archiver.protected(path, 0o600)
            require(info.st_size == 0, 'invalid_compaction_lock')
            stream = stack.enter_context(os.fdopen(os.open(path, os.O_RDONLY | os.O_NOFOLLOW), 'rb'))
            identity = archiver.file_identity(info)
            require(archiver.file_identity(os.fstat(stream.fileno())) == identity, 'compaction_lock_changed')
            fcntl.flock(stream.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
            require(archiver.file_identity(path.lstat()) == identity, 'compaction_lock_changed')
        yield


def backend_status(receiver):
    status = receiver.deployment_status()
    require(status['status'] == 'deployment_ready' and status['blocked'] is False
            and status['application'] == {'api_active': True, 'worker_active': True}
            and CURRENT.resolve(strict=True).name == status['current']['release_id']
            and not os.path.lexists(MAINTENANCE)
            and not receiver.application_service_guard().prior_updates_blocked(),
            'backend_not_ready_for_compaction')
    return status


def writers():
    pids = {}
    for unit in ('nodia-api.service', 'nodia-ai-worker.service'):
        pid = subprocess.check_output(
            ['/usr/bin/systemctl', 'show', '-p', 'MainPID', '--value', unit], timeout=15,
        ).strip()
        require(pid.isdigit() and int(pid) > 1, 'compaction_writer_pid_unverified')
        pids[unit] = int(pid)
    return pids


def healthy():
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    with opener.open(PUBLIC_API, timeout=15) as response:
        require(response.url == PUBLIC_API and response.status == 200
                and response.read(128).strip() == b'Hello World!', 'compaction_https_unhealthy')


def check_in_use(target):
    def within(value):
        value = value.removesuffix(' (deleted)')
        return value == str(target) or value.startswith(str(target) + '/')

    for line in Path('/proc/self/mountinfo').read_text().splitlines():
        value = re.sub(r'\\([0-7]{3})', lambda match: chr(int(match[1], 8)), line.split()[4])
        require(not within(value), 'compaction_member_mounted')
    for process in Path('/proc').iterdir():
        if process.name.isdecimal():
            try:
                links = [process / 'cwd', process / 'exe', *(process / 'fd').iterdir()]
                mappings = (process / 'maps').read_bytes().splitlines()
            except (FileNotFoundError, ProcessLookupError):
                continue
            for row in mappings:
                columns = row.split(maxsplit=5)
                if len(columns) == 6:
                    require(not within(os.fsdecode(columns[5])), 'compaction_member_in_use')
            for link in links:
                try:
                    value = os.readlink(link)
                except (FileNotFoundError, ProcessLookupError):
                    continue
                require(not within(value), 'compaction_member_in_use')


def check_references(archiver, receiver, release, target):
    tokens = release.encode(), os.fsencode(target)
    for folder in ('requests', 'submissions'):
        for path in archiver.reference_files(STATE / folder):
            raw = archiver.read_file(path, 0o600, 65536)
            require(not any(token in raw for token in tokens)
                    or receiver.operation_status(path.stem)['phase'] == 'complete',
                    'compaction_member_has_protected_reference')
    for directory in (STATE / 'attempts').iterdir():
        archiver.protected(directory, 0o700, directory=True)
        for name in ('state.json', 'request.json', 'pre-migration-reconciliation.json',
                     'post-migration-reconciliation.json', 'post-migration-recovery-intent.json',
                     'post-migration-recovery-receipt.json', 'recovered-manifest.json'):
            path = directory / name
            if os.path.lexists(path):
                raw = archiver.read_file(path, 0o600, MAX_MANIFEST)
                require(not any(token in raw for token in tokens)
                        or (name in ('state.json', 'request.json')
                            and receiver.operation_status(directory.name)['phase'] == 'complete'),
                        'compaction_member_has_protected_reference')
    backup = archiver.read_file(BACKUP_ENV)
    require(not any(token in backup for token in tokens), 'compaction_member_referenced_by_backup')
    for unit in ('nodia-api.service', 'nodia-ai-worker.service', 'nodia-ai-backup.service',
                 'nodia-ai-backup-rotate.service', 'nodia-ai-journal-reconcile.service'):
        configuration = subprocess.check_output(
            ['/usr/bin/systemctl', 'show', '-p', 'ExecStart', '-p', 'WorkingDirectory', unit], timeout=15,
        )
        require(not any(token in configuration for token in tokens), 'compaction_member_referenced_by_service')


def deployment_package(archiver, original, expected, attempt, release, source, ci, *, include_manifest=False):
    """Validate the Actions ZIP. Callers prove when retained metadata can be absent."""
    info = archiver.protected(original, 0o600)
    identity = archiver.file_identity(info)
    size, digest = archiver.zip_digest(original)
    require(digest == expected, 'compaction_original_zip_mismatch')
    result_name, metadata_name = 'artifact-result.json', 'build-metadata.json'
    manifest_name, tar_name = release + '.manifest.json', release + '.tar.gz'
    descriptor = os.open(original, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    with os.fdopen(descriptor, 'rb') as stream, zipfile.ZipFile(stream) as archive:
        require(archiver.file_identity(os.fstat(stream.fileno())) == identity, 'compaction_original_changed')
        require(sorted(archive.namelist()) == sorted((result_name, metadata_name, manifest_name, tar_name)),
                'compaction_original_inventory_mismatch')
        checked = {}
        for name, limit in ((result_name, 65536), (metadata_name, 65536), (manifest_name, MAX_MANIFEST)):
            require(0 < archive.getinfo(name).file_size <= limit, 'compaction_original_member_size')
            raw = archive.read(name)
            require(attempt is None or raw == archiver.read_file(attempt / name, 0o600, limit),
                    'compaction_retained_metadata_mismatch')
            checked[name] = archiver.unique_json(raw), archiver.sha(raw)
            if name == manifest_name:
                manifest_bytes = raw
        result, _ = checked[result_name]
        require(result['schema_version'] == 1 and result['component'] == 'server'
                and result['production_eligible'] is True and result['source_sha'] == source
                and result['release_id'] == release and result['archive_file'] == tar_name
                and result['manifest_file'] == manifest_name and result['metadata_file'] == metadata_name
                and result['ci'] == ci, 'compaction_original_release_mismatch')
        metadata, metadata_sha = checked[metadata_name]
        manifest, manifest_sha = checked[manifest_name]
        tree = result['package_tree_sha256']
        require(HEX64.fullmatch(tree) and release == f'backend-{source[:12]}-{tree[:12]}'
                and all(manifest[key] == result[key] for key in ('release_id', 'source_sha', 'package_tree_sha256'))
                and metadata_sha == result['metadata_sha256'] and manifest_sha == result['manifest_sha256']
                and all(metadata[key] == result[key] for key in
                        ('schema_version', 'component', 'production_eligible', 'release_id', 'source_sha',
                         'package_tree_sha256', 'archive_file', 'archive_sha256', 'manifest_file',
                         'manifest_sha256', 'ci')), 'compaction_original_provenance_mismatch')
        tar_size = archive.getinfo(tar_name).file_size
        require(0 < tar_size <= MAX_PACKAGE, 'compaction_original_member_size')
        with archive.open(tar_name) as member:
            tar_sha = hashlib.file_digest(member, 'sha256').hexdigest()
        require(tar_sha == result['archive_sha256'], 'compaction_original_tar_mismatch')
        require(archiver.file_identity(os.fstat(stream.fileno())) == identity
                and archiver.file_identity(original.lstat()) == identity, 'compaction_original_changed')
    package = {
        'zip': {'name': original.name, 'size_bytes': size, 'sha256': digest},
        'tar': {'name': tar_name, 'size_bytes': tar_size, 'sha256': tar_sha},
    }
    if include_manifest:
        package['manifest_bytes'] = manifest_bytes
    return package


def archived_original_proof(archiver, operation, original, package, source, references):
    if original.parent.parent == STATE / 'incoming':
        return None
    record = STATE / f'archive-completed-upload-{operation}'
    archiver.protected(record, 0o700, directory=True)
    _, intent_sha = archiver.read_json(record / 'intent.json', 1024 * 1024)
    receipt, receipt_sha = archiver.read_json(record / 'receipt.json', 1024 * 1024)
    require(receipt['archived_relative_path'] == str(original.relative_to(STATE))
            and receipt['artifact_zip_sha256'] == package['sha256'] and receipt['bytes'] == package['size_bytes']
            and receipt['source_sha'] == source and receipt['reference_sha256'] == references
            and receipt['submission_sha256'] == references[f'submissions/{operation}.json']
            and receipt['request_sha256'] == references[f'requests/{operation}.json']
            and receipt['state_sha256'] == references[f'attempts/{operation}/state.json'],
            'compaction_archive_receipt_mismatch')
    return {'intent_sha256': intent_sha, 'receipt_sha256': receipt_sha}


def snapshot(archiver, receiver, operation, member, settings_sha):
    status = backend_status(receiver)
    index = archiver.archive_records()
    groups = archiver.reference_groups(receiver)
    matches = [(key, group) for key, group in groups.items() if operation in group['operations']]
    require(len(matches) == 1, 'compaction_operation_not_unique')
    (run, run_attempt, artifact), group = matches[0]
    require(group['complete'] and group['operations'] == group['requests'] == group['submissions'] == {operation}
            and set(group['references']) ==
            {f'requests/{operation}.json', f'submissions/{operation}.json', f'attempts/{operation}/state.json'},
            'compaction_operation_not_closed')
    observed = receiver.operation_status(operation)
    require(observed['phase'] == 'complete' and observed['deployment_performed'] is True
            and observed['automatic_retry_allowed'] is False, 'compaction_operation_not_closed')
    attempt = STATE / 'attempts' / operation
    archiver.protected(attempt, 0o700, directory=True)
    state, state_sha = archiver.read_json(attempt / 'state.json')
    release, source = state['candidate_release'], group['source_sha']
    require(state['operation_id'] == operation and state['phase'] == 'complete'
            and state_sha == group['references'][f'attempts/{operation}/state.json']
            and RELEASE.fullmatch(release) and release != status['current']['release_id']
            and source != status['current']['source_sha'], 'compaction_candidate_protected')
    folder, filename = f'server-{run}-{run_attempt}', f'{artifact}.zip'
    locations = [STATE / parent / folder / filename for parent in ('incoming', 'archived-incoming')]
    present = [path for path in locations if os.path.lexists(path)]
    require(len(present) == 1 and not any(os.path.lexists(path.with_suffix('.zip.part')) for path in locations)
            and (present[0] == locations[1]) == ((folder, artifact) in index),
            'compaction_original_location_unverified')
    original = present[0]
    for parent in (original.parent.parent, original.parent):
        archiver.protected(parent, 0o700, directory=True)
    identity = archiver.file_identity(archiver.protected(original, 0o600))
    ci = {'repository': 'oscarvalenzuela25/Nodia', 'run_id': run, 'run_attempt': run_attempt,
          'event': 'push', 'ref': 'refs/heads/master'}
    packages = deployment_package(archiver, original, group['digest'], attempt, release, source, ci)
    archive_proof = archived_original_proof(archiver, operation, original, packages['zip'], source,
                                           group['references'])
    target = attempt / packages[member]['name']
    check_references(archiver, receiver, release, target)
    require(archiver.file_identity(original.lstat()) == identity, 'compaction_original_changed')
    context = {'schema_version': 1, 'operation_id': operation, 'member': member, 'release_id': release,
               'source_sha': source, 'archive_proof': archive_proof,
               'current': status['current'], 'receiver_settings_sha256': settings_sha,
               'original': str(original), 'original_identity': list(identity), 'target': str(target),
               'packages': packages, 'references': group['references']}
    return context, status, index, groups


def free_bytes():
    info = os.statvfs(STATE)
    return info.f_bavail * info.f_frsize


def member_info(archiver, path, scope):
    info = archiver.protected(path, 0o600)
    wanted = scope['packages'][scope['member']]
    require(archiver.zip_digest(path) == (wanted['size_bytes'], wanted['sha256']),
            'compaction_secondary_digest_mismatch')
    return info


def plan(archiver, context):
    target = Path(context['target'])
    info = member_info(archiver, target, context)
    require(info.st_dev == STATE.stat().st_dev
            and {Path(context['original']).stat().st_dev, target.parent.stat().st_dev} == {info.st_dev},
            'compaction_filesystem_mismatch')
    check_in_use(target)
    reserve = max(info.st_size, info.st_blocks * 512)
    require(free_bytes() > MARGIN + reserve, 'insufficient_compaction_recovery_space')
    return {**context, 'target_identity': list(archiver.file_identity(info)),
            'allocated_bytes': info.st_blocks * 512}


def journal_status(archiver, journal):
    archiver.protected(journal, 0o700, directory=True)
    available = {path.name for path in journal.iterdir()}
    require(available <= {'intent.json', 'receipt.json', 'secondary', 'restore'}, 'compaction_journal_unexpected_file')
    if 'receipt.json' not in available:
        return None
    require(available == {'intent.json', 'receipt.json'}, 'compaction_journal_uncertain')
    receipt, _ = archiver.read_json(journal / 'receipt.json')
    intent, _ = archiver.read_json(journal / 'intent.json')
    require(receipt.get('status') in ('compacted', 'restored')
            and receipt.get('scope_sha256') == intent['scope_sha256']
            and archiver.sha(encode(intent['scope'])) == intent['scope_sha256'],
            'compaction_journal_uncertain')
    return receipt


def move_member(archiver, source, target):
    archiver.rename_noreplace(source, target)
    archiver.sync_directory(source.parent)
    archiver.sync_directory(target.parent)


def restore_member(archiver, journal, scope):
    target, original, held = Path(scope['target']), Path(scope['original']), journal / 'secondary'
    staged = journal / 'restore'
    mtime = scope['target_identity'][3]

    def verify(path):
        require(member_info(archiver, path, scope).st_mtime_ns == mtime, 'compaction_restored_timestamp_mismatch')

    if os.path.lexists(staged):
        require(not os.path.lexists(target) and not os.path.lexists(held), 'compaction_restore_ambiguous')
        archiver.protected(staged, 0o600)
        check_in_use(staged)
        staged.unlink()
        archiver.sync_directory(journal)
    if os.path.lexists(target):
        require(not os.path.lexists(held), 'compaction_restore_ambiguous')
        verify(target)
        return
    if os.path.lexists(held):
        verify(held)
        move_member(archiver, held, target)
    else:
        package = scope['packages']['zip']
        require(archiver.zip_digest(original) == (package['size_bytes'], package['sha256']),
                'compaction_recovery_original_mismatch')
        require(free_bytes() > MARGIN + scope['packages'][scope['member']]['size_bytes'],
                'insufficient_compaction_recovery_space')
        descriptor = os.open(staged, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600)
        with os.fdopen(descriptor, 'wb') as output:
            os.fchmod(output.fileno(), 0o600)
            if scope['member'] == 'zip':
                with original.open('rb') as stream:
                    shutil.copyfileobj(stream, output, 1024 * 1024)
            else:
                with zipfile.ZipFile(original) as archive, archive.open(target.name) as stream:
                    shutil.copyfileobj(stream, output, 1024 * 1024)
            output.flush()
            os.utime(staged, ns=(mtime, mtime), follow_symlinks=False)
            os.fsync(output.fileno())
        verify(staged)
        move_member(archiver, staged, target)
    verify(target)


def verify_transaction(archiver, receiver, baseline, pids):
    context, status, index, groups = baseline
    original = Path(context['original'])
    require(backend_status(receiver) == status and writers() == pids
            and archiver.archive_records() == index and archiver.reference_groups(receiver) == groups
            and archived_original_proof(archiver, context['operation_id'], original, context['packages']['zip'],
                                        context['source_sha'], context['references']) == context['archive_proof']
            and archiver.read_json(STATE / 'receiver-settings.json')[1] == context['receiver_settings_sha256']
            and list(archiver.file_identity(original.lstat())) == context['original_identity'],
            'compaction_protected_state_changed')
    check_references(archiver, receiver, context['release_id'], Path(context['target']))
    healthy()


def finish(archiver, journal, scope_sha, status, **result):
    receipt = {'schema_version': 1, 'status': status, 'scope_sha256': scope_sha, **result}
    archiver.save_new(journal / 'receipt.json', receipt)
    return receipt


def recover(archiver, receiver, journal, baseline, scope_sha):
    archiver.protected(journal, 0o700, directory=True)
    intent, _ = archiver.read_json(journal / 'intent.json')
    scope, context = intent['scope'], baseline[0]
    recovery_keys = ('schema_version', 'operation_id', 'member', 'release_id', 'source_sha', 'target',
                     'packages', 'references')
    require(intent['scope_sha256'] == scope_sha == archiver.sha(encode(scope))
            and all(scope[key] == context[key] for key in recovery_keys), 'compaction_recovery_scope_mismatch')
    # An unrelated rollout can advance current or archive the original while the journal waits.
    pids = writers()
    restore_member(archiver, journal, {**scope, 'original': context['original']})
    verify_transaction(archiver, receiver, baseline, pids)
    return finish(archiver, journal, scope_sha, 'restored', path=scope['target'])


def apply(archiver, receiver, journal, baseline, scope, scope_sha):
    target, held = Path(scope['target']), journal / 'secondary'
    pids = writers()
    verify_transaction(archiver, receiver, baseline, pids)
    journal.mkdir(mode=0o700)
    archiver.sync_directory(journal.parent)
    archiver.save_new(journal / 'intent.json', {'schema_version': 1, 'scope_sha256': scope_sha, 'scope': scope})
    start_free = free_bytes()
    try:
        needed = max(scope['allocated_bytes'], scope['packages'][scope['member']]['size_bytes'])
        require(start_free > MARGIN + needed, 'insufficient_compaction_recovery_space')
        require(list(archiver.file_identity(target.lstat())) == scope['target_identity'],
                'compaction_secondary_changed')
        check_in_use(target)
        move_member(archiver, target, held)
        verify_transaction(archiver, receiver, baseline, pids)
        check_in_use(held)
        require(member_info(archiver, held, scope).st_mtime_ns == scope['target_identity'][3],
                'compaction_quarantine_mismatch')
        held.unlink()
        archiver.sync_directory(journal)
        require(not os.path.lexists(target), 'compaction_secondary_reappeared')
        verify_transaction(archiver, receiver, baseline, pids)
        end_free = free_bytes()
        return finish(archiver, journal, scope_sha, 'compacted', path=str(target),
                      allocated_bytes=scope['allocated_bytes'], free_before=start_free, free_after=end_free,
                      free_delta=end_free - start_free)
    except (OSError, ValueError, RuntimeError, KeyboardInterrupt):
        # An interrupted receipt write must remain visible for reconciliation.
        if not os.path.lexists(journal / 'receipt.json'):
            restore_member(archiver, journal, scope)
            verify_transaction(archiver, receiver, baseline, pids)
            finish(archiver, journal, scope_sha, 'restored', path=str(target))
        raise


def operate(operation, member, *, approval=None, recovery=None):
    require(os.geteuid() == 0, 'root_required')
    require(HEX32.fullmatch(operation) and member in ('zip', 'tar'), 'invalid_compaction_target')
    require(not (approval and recovery)
            and all(value is None or HEX64.fullmatch(value) for value in (approval, recovery)),
            'invalid_compaction_scope')
    archiver, settings_sha, assets = pinned_archiver()
    journal = STATE / f'{PREFIX}{operation}-{member}'
    with locked(archiver):
        receiver, observed_sha = archiver.load_receiver(assets[RECEIVER])
        require(observed_sha == settings_sha, 'compaction_settings_changed')
        for candidate in STATE.glob(PREFIX + '*'):
            require(re.fullmatch(PREFIX + r'[a-f0-9]{32}-(zip|tar)', candidate.name),
                    'invalid_compaction_journal_path')
            receipt = journal_status(archiver, candidate)
            if receipt is None:
                require(candidate == journal and recovery, 'compaction_needs_explicit_recovery')
            elif candidate == journal:
                require((approval or recovery) == receipt['scope_sha256'], 'compaction_scope_already_closed')
                return receipt
        baseline = snapshot(archiver, receiver, operation, member, settings_sha)
        if recovery:
            return recover(archiver, receiver, journal, baseline, recovery)
        scope = plan(archiver, baseline[0])
        scope_sha = archiver.sha(encode(scope))
        if approval:
            require(approval == scope_sha, 'compaction_approval_scope_mismatch')
            return apply(archiver, receiver, journal, baseline, scope, scope_sha)
        return {'schema_version': 1, 'status': 'preview', 'scope': scope, 'scope_sha256': scope_sha,
                'free_bytes': free_bytes()}


def interrupted(signum, _frame):
    raise InterruptedError(f'compaction_interrupted_by_signal_{signum}')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--operation-id', required=True)
    parser.add_argument('--member', choices=('zip', 'tar'), required=True)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--preview', action='store_true')
    mode.add_argument('--apply', metavar='SCOPE_SHA256')
    mode.add_argument('--restore', metavar='SCOPE_SHA256')
    args = parser.parse_args()
    for signum in (signal.SIGTERM, signal.SIGINT, signal.SIGHUP):
        signal.signal(signum, interrupted)
    print(json.dumps(operate(args.operation_id, args.member, approval=args.apply, recovery=args.restore), sort_keys=True))


if __name__ == '__main__':
    try:
        main()
    except (OSError, ValueError, RuntimeError, KeyError, TypeError, zipfile.BadZipFile) as error:
        print(json.dumps({'status': 'stopped', 'error': str(error)}, sort_keys=True), flush=True)
        sys.exit(1)
