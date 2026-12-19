#!/usr/bin/env python3
"""Retire one unreferenced backend tree after proving it can be reconstructed."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tarfile
from types import ModuleType
import zipfile


LIB = Path('/usr/local/lib/nodia')
OPERATIONS = LIB / 'backend-release-operations'
STATE = Path('/var/lib/nodia-updates')
RELEASES = Path('/opt/nodia/releases')
RUNTIME_REGISTRY = Path('/etc/nodia/ai-runtime/consumers.json')
MAX_MANIFEST = 32 * 1024 ** 2
PRE_ACK = 'pre-migration-reconciliation.json'
POST_ACK = 'post-migration-reconciliation.json'
FIRST_INSTALL_RELEASE = 'backend-f01b49333688-ff33b6fdbbbc'
FIRST_INSTALL_ADOPTION = Path('/var/lib/nodia-backend-setup/private/release-adoption-status.json')
FIRST_INSTALL_ARCHIVE_SHA256 = 'b8ac639b2cc032839dd17769b81f1da85cb16263f39594230e06ed2e1f1b7f38'
FIRST_INSTALL_ARCHIVE_SIZE = 210068457
FIRST_INSTALL_MANIFEST_SHA256 = 'cf9fe8f3ac74522a60c9438ad54ebca21c2bafb2189107e15eeae7a460fc4ceb'
PREPARATION_FAILURE = 'failed_without_effects'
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


def reconciliation_proof(host, archiver, operation, attempt, state, phase):
    """Accept only the evidence that the pinned updater itself uses for admission."""
    acks = [name for name in (PRE_ACK, POST_ACK) if os.path.lexists(attempt / name)]
    if not acks:
        return None
    require(phase == state['phase'] == 'failed' and len(acks) == 1, 'release_retirement_reconciliation_unverified')
    ack = acks[0]
    paths = {'state_bytes': attempt / 'state.json', 'request_bytes': attempt / 'request.json',
             'manifest_bytes': attempt / 'recovered-manifest.json'}
    if ack == PRE_ACK:
        paths['recovery_bytes'] = STATE / f'same-release-recovery-{operation}.json'
    else:
        paths.update({field: attempt / name for field, (name, _) in host.p.POST_MIGRATION_EVIDENCE.items()})
    evidence = {field: archiver.read_file(path, maximum=MAX_MANIFEST if field == 'manifest_bytes' else 16384)
                for field, path in paths.items()}
    ack_raw = archiver.read_file(attempt / ack)
    acknowledgment = archiver.unique_json(ack_raw)
    require(acknowledgment['operation_id'] == operation and archiver.unique_json(evidence['state_bytes']) == state,
            'release_retirement_reconciliation_unverified')
    blocked = STATE / 'BLOCKED.json'
    blocked_raw = archiver.read_file(blocked) if os.path.lexists(blocked) else None
    if blocked_raw is not None and archiver.unique_json(blocked_raw)['operation_id'] != operation:
        blocked_raw = None
    validator = (host.p.validate_pre_migration_reconciliation if ack == PRE_ACK
                 else host.p.validate_post_migration_reconciliation)
    validator(acknowledgment, blocked_bytes=blocked_raw, **evidence)
    bound = {str(path.relative_to(STATE)): archiver.sha(evidence[field]) for field, path in paths.items()}
    bound[str((attempt / ack).relative_to(STATE))] = archiver.sha(ack_raw)
    return {'kind': ack, 'receipt': acknowledgment, 'files': bound}


def operation_history(host, archiver, receiver):
    dispositions = {}

    def inspect(operation):
        if operation in dispositions:
            return dispositions[operation]
        require(OPERATION.fullmatch(operation), 'release_retirement_operation_unverified')
        attempt = STATE / 'attempts' / operation
        archiver.protected(attempt, 0o700, directory=True)
        state, state_sha = archiver.read_json(attempt / 'state.json')
        require(state['operation_id'] == operation, 'release_retirement_operation_unverified')
        # A local code rollback has no receiver submission. Its immutable receipt
        # is evidence only and can never authorize provenance for an Actions ZIP.
        if state.get('operation_type') == 'code_rollback':
            rollback_path = attempt / 'rollback-receipt.json'
            rollback, digest = archiver.read_json(rollback_path)
            require(state['phase'] == 'complete' and rollback['status'] == 'complete'
                    and rollback['operation_id'] == operation and rollback['migrations_executed'] is False
                    and host.p.valid_release_identity(rollback['from']) and host.p.valid_release_identity(rollback['to'])
                    and rollback['from']['release_id'] == state['previous_release']
                    and rollback['to']['release_id'] == state['candidate_release'],
                    'release_retirement_operation_unverified')
            history = {'kind': 'code_rollback', 'files': {str(rollback_path.relative_to(STATE)): digest}}
        else:
            status = receiver.operation_status(operation)
            phase = status['phase']
            require(state['phase'] == phase and phase in ('complete', 'failed')
                    and status['deployment_performed'] is (phase == 'complete')
                    and status['automatic_retry_allowed'] is False,
                    'release_retirement_operation_unverified')
            history = reconciliation_proof(host, archiver, operation, attempt, state, phase)
            if history is None:
                if phase == 'complete' and status['deployment_performed'] is True:
                    history = {'kind': 'complete', 'files': {}}
                elif (phase == 'failed' and status['deployment_performed'] is False
                      and state.get('effects_started') is False and state.get('migration_requested') is False):
                    history = {'kind': PREPARATION_FAILURE, 'files': {}}
            require(history is not None, 'release_retirement_has_protected_reference')
        dispositions[operation] = (state, state_sha, history)
        return dispositions[operation]

    return inspect


def release_references(archiver, host, inspect, release_id, target):
    """Pin paths and unknown references. Exact historical identities may outlive their tree."""
    release, physical = release_id.encode(), os.fsencode(target)
    references = {}
    fields = {'state.json': ('candidate_release', 'previous_release'),
              'request.json': ('expected_current_release',)}

    def check(path, operation, *, submission=False, record_name=None):
        if not os.path.lexists(path):
            return
        raw = archiver.read_file(path, maximum=MAX_MANIFEST if path.name == 'recovered-manifest.json' else 65536)
        if release not in raw and physical not in raw:
            return
        require(physical not in raw, 'release_retirement_has_physical_reference')
        _, _, history = inspect(operation)
        key, digest = str(path.relative_to(STATE)), archiver.sha(raw)
        if key in history['files']:
            require(history['files'][key] == digest, 'release_retirement_historical_evidence_changed')
        else:
            document = archiver.unique_json(raw)
            described = document['message'] if submission else document
            ignore = fields.get(record_name or path.name, ('expected_current_release',) if submission else ())
            for name in ignore:
                if described.get(name) == release_id:
                    del described[name]
            # Manual rollback requests carry typed identities, not consumer paths.
            if history['kind'] == 'code_rollback' and path.name == 'request.json':
                for name in ('from', 'to'):
                    identity = described.get(name)
                    if host.p.valid_release_identity(identity) and identity['release_id'] == release_id:
                        del described[name]
            require(release not in json.dumps(document).encode(), 'release_retirement_has_unclassified_reference')
        references[key] = digest

    for folder in ('requests', 'submissions'):
        for path in archiver.reference_files(STATE / folder):
            check(path, path.stem, submission=folder == 'submissions',
                  record_name='request.json' if folder == 'requests' else None)
    attempts = STATE / 'attempts'
    historical_names = (PRE_ACK, POST_ACK, 'recovered-manifest.json', 'rollback-receipt.json',
                        *(name for name, _ in host.p.POST_MIGRATION_EVIDENCE.values()))
    for attempt in attempts.iterdir():
        archiver.protected(attempt, 0o700, directory=True)
        for name in (*fields, *historical_names):
            check(attempt / name, attempt.name)
        recovery = STATE / f'same-release-recovery-{attempt.name}.json'
        check(recovery, attempt.name)
    return references


def external_tree_pins(host, maintenance, archiver, current, target):
    tokens = (target.name.encode(), os.fsencode(target))
    backup = archiver.read_file(maintenance.BACKUP_ENV)
    registry = archiver.read_file(RUNTIME_REGISTRY) if os.path.lexists(RUNTIME_REGISTRY) else None
    require((archiver.sha(registry) if registry is not None else None) == host.runtime_registry_snapshot,
            'release_retirement_runtime_changed')
    require(not any(token in backup or token in (registry or b'') for token in tokens),
            'release_retirement_has_runtime_reference')
    pointer_path = STATE / 'current-code-rollback.json'
    if os.path.lexists(pointer_path):
        pointer, _ = archiver.read_json(pointer_path, 4096)
        require(pointer['schema_version'] == 1 and OPERATION.fullmatch(pointer['operation_id'])
                and DIGEST.fullmatch(pointer['receipt_sha256']) and RELEASE.fullmatch(pointer['release_id'])
                and pointer['release_id'] != current['release_id'], 'release_retirement_has_active_schema_anchor')
    units = {*host.settings['service_hashes'], 'nodia-api.service', 'nodia-ai-worker.service',
             'nodia-ai-backup.service', 'nodia-ai-backup-rotate.service', 'nodia-ai-journal-reconcile.service'}
    properties = ('ExecStart', 'ExecStartPre', 'ExecStartPost', 'ExecReload', 'ExecStop', 'ExecStopPost',
                  'WorkingDirectory', 'RootDirectory', 'RootImage', 'BindPaths', 'BindReadOnlyPaths', 'EnvironmentFiles')
    for unit in sorted(units):
        configuration = subprocess.check_output(
            ['/usr/bin/systemctl', 'show', *[f'--property={name}' for name in properties], unit], timeout=15)
        require(not any(token in configuration for token in tokens), 'release_retirement_has_service_reference')


def check_tree_in_use(maintenance, target):
    maintenance.check_in_use(target)
    # mountinfo can expose a bind source even when its mountpoint is elsewhere
    # or is only visible inside another process's mount namespace.
    def mounts(process):
        for line in (process / 'mountinfo').read_bytes().splitlines():
            _, _, device, root, point, *_ = line.split()
            paths = [os.fsdecode(re.sub(rb'\\([0-7]{3})', lambda m: bytes((int(m[1], 8),)), value))
                     for value in (root, point)]
            yield device, Path(paths[0]), Path(paths[1])

    proc = Path('/proc')
    device, root, point = max((entry for entry in mounts(proc / 'self') if target.is_relative_to(entry[2])),
                              key=lambda entry: len(entry[2].parts))
    source = root / target.relative_to(point)
    namespaces = set()
    for process in proc.iterdir():
        if not process.name.isdecimal():
            continue
        try:
            namespace = (process / 'ns/mnt').stat()
            identity = (namespace.st_dev, namespace.st_ino)
            if identity in namespaces:
                continue
            rows = list(mounts(process))
        except (FileNotFoundError, ProcessLookupError):
            continue
        namespaces.add(identity)
        require(not any((dev == device and bound.is_relative_to(source)) or mount.is_relative_to(target)
                        for dev, bound, mount in rows), 'release_retirement_tree_mounted')


def verify_embedded_archive(host, archiver, original, original_identity, tar_name, manifest_raw):
    descriptor = os.open(original, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    with os.fdopen(descriptor, 'rb') as stream:
        require(list(archiver.file_identity(os.fstat(stream.fileno()))) == original_identity,
                'release_retirement_original_changed')
        with zipfile.ZipFile(stream) as package, package.open(tar_name) as member:
            with tarfile.open(fileobj=member, mode='r:gz') as archive:
                plan = host.stage.read_plan(archive, allow_git_release=True)
                require(plan['manifest_bytes'] == manifest_raw, 'release_retirement_embedded_manifest_changed')
        require(list(archiver.file_identity(os.fstat(stream.fileno()))) == original_identity,
                'release_retirement_original_changed')


def reconstructible_original(host, maintenance, archiver, graph, index, inspect, release_id, current):
    matches = []
    for key, group in graph.items():
        if group['source_sha'].startswith(release_id.split('-')[1]):
            for operation in sorted(group['operations']):
                phase, _ = archiver.state_reference(operation)
                if phase not in ('complete', 'failed'):
                    continue
                attempt = STATE / 'attempts' / operation
                state, _ = archiver.read_json(attempt / 'state.json')
                candidate = state.get('candidate_release')
                early_failure = (phase == 'failed' and 'candidate_release' not in state
                                 and state.get('failed_phase') == 'preparing'
                                 and state.get('effects_started') is False and state.get('migration_requested') is False)
                if candidate != release_id and not early_failure:
                    continue
                _, _, history = inspect(operation)
                if (early_failure and history['kind'] == PREPARATION_FAILURE
                        or candidate == release_id and history['kind'] in ('complete', PRE_ACK, POST_ACK)):
                    matches.append((key, group, operation))
    require(len(matches) == 1, 'release_retirement_original_not_unique')
    (run, run_attempt, artifact), group, operation = matches[0]
    attempt = STATE / 'attempts' / operation
    state, state_sha, history = inspect(operation)
    references, source = group['references'], group['source_sha']
    require(group['operations'] == group['requests'] == group['submissions'] == {operation}
            and set(references) ==
            {f'requests/{operation}.json', f'submissions/{operation}.json', f'attempts/{operation}/state.json'}
            and references[f'attempts/{operation}/state.json'] == state_sha and source != current['source_sha']
            and (group['complete'] == (history['kind'] == 'complete')),
            'release_retirement_origin_not_closed')
    request = attempt / 'request.json'
    request_sha = archiver.sha(archiver.read_file(request))
    require(request_sha == references[f'requests/{operation}.json'], 'release_retirement_attempt_request_changed')
    folder, filename = f'server-{run}-{run_attempt}', f'{artifact}.zip'
    locations = [STATE / lane / folder / filename for lane in ('incoming', 'archived-incoming')]
    present = [path for path in locations if os.path.lexists(path)]
    require(len(present) == 1 and not any(os.path.lexists(path.with_suffix('.zip.part')) for path in locations)
            and (present[0] == locations[1]) == ((folder, artifact) in index),
            'release_retirement_original_location_unverified')
    original = present[0]
    for directory in (original.parent.parent, original.parent):
        archiver.protected(directory, 0o700, directory=True)
    original_identity = list(archiver.file_identity(archiver.protected(original, 0o600)))
    ci = {'repository': 'oscarvalenzuela25/Nodia', 'run_id': run, 'run_attempt': run_attempt,
          'event': 'push', 'ref': 'refs/heads/master'}
    metadata_names = ('artifact-result.json', 'build-metadata.json', release_id + '.manifest.json')
    retained = attempt
    if history['kind'] == PREPARATION_FAILURE and not any(
            os.path.lexists(attempt / name) for name in metadata_names):
        retained = None
    packages = maintenance.deployment_package(archiver, original, group['digest'], retained, release_id, source, ci,
                                              include_manifest=True)
    archive_proof = maintenance.archived_original_proof(archiver, operation, original, packages['zip'],
                                                        source, references)
    manifest_raw = packages['manifest_bytes']
    identity = host.p.release_identity(archiver.unique_json(manifest_raw))
    manifest_sha = archiver.sha(manifest_raw)
    require(host.p.valid_release_identity(identity) and identity['release_id'] == release_id
            and identity['source_sha'] == source
            and (state.get('candidate_release') == release_id or history['kind'] == PREPARATION_FAILURE),
            'release_retirement_identity_invalid')
    if history['kind'] in (PRE_ACK, POST_ACK):
        ack = history['receipt']
        require(ack['request_sha256'] == request_sha, 'release_retirement_recovered_identity_mismatch')
        if history['kind'] == POST_ACK:
            require(ack['current_release_id'] == release_id and ack['package_tree_sha256'] == identity['package_tree_sha256']
                    and ack['current_manifest_sha256'] == manifest_sha, 'release_retirement_recovered_identity_mismatch')
        else:
            require(state['migration_requested'] is False and ack['current_release_id'] == state['previous_release']
                    and state['previous_release'] != release_id, 'release_retirement_reconciled_candidate_mismatch')
    if history['kind'] in (PRE_ACK, PREPARATION_FAILURE):
        verify_embedded_archive(host, archiver, original, original_identity, packages['tar']['name'], manifest_raw)
    evidence = history['files'] | {str(request.relative_to(STATE)): request_sha}
    if retained is not None:
        for name in metadata_names:
            raw = archiver.read_file(retained / name, maximum=MAX_MANIFEST if name.endswith('.manifest.json') else 65536)
            evidence[str((retained / name).relative_to(STATE))] = archiver.sha(raw)
    require(list(archiver.file_identity(original.lstat())) == original_identity, 'release_retirement_original_changed')
    return {'release': identity, 'manifest_sha256': manifest_sha, 'operation_id': operation,
            'origin_kind': history['kind'],
            'original': str(original), 'original_identity': original_identity, 'original_size': packages['zip']['size_bytes'],
            'original_sha256': packages['zip']['sha256'], 'archive_proof': archive_proof,
            'references': references, 'origin_evidence': evidence}


def first_install_receipt(archiver, release_id):
    receipt, digest = archiver.read_json(FIRST_INSTALL_ADOPTION)
    require(receipt.get('schema_version') == 1 and receipt.get('phase') == 'complete' and
            receipt.get('release_id') == release_id == FIRST_INSTALL_RELEASE and
            receipt.get('release_path') == str(RELEASES / release_id) and
            receipt.get('archive_sha256') == FIRST_INSTALL_ARCHIVE_SHA256 and
            receipt.get('current_target_verified') is True, 'first_install_retirement_receipt_unverified')
    return receipt, digest


def reconstructible_first_install(host, archiver, release_id, current):
    receipt, receipt_sha = first_install_receipt(archiver, release_id)
    original = STATE / 'reviewed-first-install-original' / (release_id + '.tar.gz')
    archiver.protected(original.parent, 0o700, directory=True)
    info = archiver.protected(original, 0o600)
    original_identity = archiver.file_identity(info)
    require(info.st_size == FIRST_INSTALL_ARCHIVE_SIZE, 'first_install_retirement_archive_size_changed')
    descriptor = os.open(original, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    with os.fdopen(descriptor, 'rb') as stream:
        require(archiver.file_identity(os.fstat(stream.fileno())) == original_identity and
                hashlib.file_digest(stream, 'sha256').hexdigest() == FIRST_INSTALL_ARCHIVE_SHA256,
                'first_install_retirement_archive_changed')
        stream.seek(0)
        with tarfile.open(fileobj=stream, mode='r:gz') as archive:
            plan = host.stage.read_plan(archive, allow_git_release=True)
        require(archiver.file_identity(os.fstat(stream.fileno())) == original_identity ==
                archiver.file_identity(original.lstat()), 'first_install_retirement_archive_changed')
    identity = host.p.release_identity(plan['manifest'])
    require(host.p.valid_release_identity(identity) and all(identity[key] == receipt[key] for key in identity) and
            identity['source_sha'] != current['source_sha'] and plan['manifest_sha256'] == FIRST_INSTALL_MANIFEST_SHA256,
            'first_install_retirement_identity_changed')
    return {'release': identity, 'manifest_sha256': plan['manifest_sha256'], 'operation_id': None,
            'origin_kind': 'first_install', 'original': str(original), 'original_identity': list(original_identity),
            'original_size': info.st_size, 'original_sha256': FIRST_INSTALL_ARCHIVE_SHA256,
            'archive_proof': {'first_install_adoption_sha256': receipt_sha}, 'references': {}, 'origin_evidence': {}}


def retirement_scope(host, maintenance, archiver, receiver, active, release_id, settings_sha, *, verify_tree=True):
    active_receipt, active_sha = active
    current, previous = active_receipt['current'], active_receipt['previous']
    rollback = active_receipt.get('rollback')
    require(type(rollback) is dict and rollback.get('release_id') == previous['release_id'] and
            rollback.get('ledger_sha256') == active_receipt['migration']['after_ledger_sha256'] and
            release_id not in (current['release_id'], previous['release_id']),
            'release_retirement_requires_local_rollback')
    live = maintenance.backend_status(receiver)
    require(live['current'] == current and not host.prior_updates_blocked(), 'release_retirement_active_changed')
    host.prepare_live(current['release_id'])
    require(host.runtime_registry_snapshot == active_receipt['runtime_registry_sha256'],
            'release_retirement_runtime_changed')
    host.verify_installed_release(previous)
    index, graph = archiver.archive_records(), archiver.reference_groups(receiver)
    inspect = operation_history(host, archiver, receiver)
    target = RELEASES / release_id
    external_tree_pins(host, maintenance, archiver, current, target)
    history = release_references(archiver, host, inspect, release_id, target)
    if release_id == FIRST_INSTALL_RELEASE:
        require(not any(group['source_sha'].startswith(release_id.split('-')[1]) for group in graph.values()),
                'first_install_retirement_origin_ambiguous')
        origin = reconstructible_first_install(host, archiver, release_id, current)
    else:
        origin = reconstructible_original(host, maintenance, archiver, graph, index, inspect, release_id, current)
    if verify_tree:
        host.verify_installed_release(origin['release'])
        manifest = archiver.read_file(target / 'release-manifest.json', 0o644, MAX_MANIFEST)
        require(archiver.sha(manifest) == origin['manifest_sha256'], 'release_retirement_installed_manifest_changed')
        check_tree_in_use(maintenance, target)
    scope = {'schema_version': 1, 'current_receipt_sha256': active_sha, 'current': current, 'rollback': previous,
             'receiver_settings_sha256': settings_sha, 'historical_references': history, **origin}
    return scope, live, index, graph


def verify_preserved(host, maintenance, archiver, receiver, scope, live, index, graph, pids):
    original = Path(scope['original'])
    require(maintenance.backend_status(receiver) == live and maintenance.writers() == pids
            and not host.prior_updates_blocked() and archiver.archive_records() == index
            and archiver.reference_groups(receiver) == graph
            and host.current_release_receipt()[1] == scope['current_receipt_sha256']
            and archiver.read_json(STATE / 'receiver-settings.json')[1] == scope['receiver_settings_sha256']
            and list(archiver.file_identity(archiver.protected(original, 0o600))) == scope['original_identity'],
            'release_retirement_postcondition_failed')
    package = {'size_bytes': scope['original_size'], 'sha256': scope['original_sha256']}
    release = scope['release']['release_id']
    if scope.get('origin_kind') == 'first_install':
        _, receipt_sha = first_install_receipt(archiver, release)
        proof = {'first_install_adoption_sha256': receipt_sha}
    else:
        proof = maintenance.archived_original_proof(archiver, scope['operation_id'], original, package,
                                                    scope['release']['source_sha'], scope['references'])
    require(proof == scope['archive_proof'], 'release_retirement_original_changed')
    for relative, digest in (scope['origin_evidence'] | scope['historical_references']).items():
        require(archiver.sha(archiver.read_file(STATE / relative, maximum=MAX_MANIFEST)) == digest,
                'release_retirement_historical_evidence_changed')
    external_tree_pins(host, maintenance, archiver, scope['current'], RELEASES / release)
    maintenance.healthy()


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
    verify_preserved(host, maintenance, archiver, receiver, scope, live, index, graph, pids)
    if held:
        require(tree_location(quarantine) == tree_identity, 'release_retirement_tree_replaced')
        check_tree_in_use(maintenance, quarantine)
        require(shutil.rmtree.avoids_symlink_attacks, 'safe_release_tree_removal_unavailable')
        shutil.rmtree(quarantine)
        archiver.sync_directory(RELEASES)

    verify_preserved(host, maintenance, archiver, receiver, scope, live, index, graph, pids)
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
