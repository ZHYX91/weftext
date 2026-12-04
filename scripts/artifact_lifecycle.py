"""Small artifact ownership records and conservative, read-only retirement plans.

These records contain neither product qualification nor PASS evidence. A plan is
not deletion authority: activity, outside consumers and payload boundaries must
be checked again by the native owner immediately before any retirement.
"""
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import uuid

from package_inputs import is_reparse, parse_json, read_checked

SCHEMA = 'weftext-artifact-invocation/v1'
REGISTRY = 'weftext-lifecycle'
EVENTS = 'events'
EVENT_SCHEMA = 'weftext-artifact-event/v1'
NATIVE_RESULT_SCHEMA = 'weftext-artifact-native-result/v1'
CONTAINERS = {'frozen-artifacts': 'weftext-build-artifacts',
              'package-inputs': 'weftext-package-inputs', 'checks': 'weftext-checks'}
MAX_RECORD_BYTES = 1024 * 1024
MAX_RECEIPT_BYTES = 32 * 1024 * 1024  # Same bound as the build-input receipt reader.
MAX_RECORDS = 4096
RUN_FIELDS = {'schema', 'invocationId', 'sourceRoot', 'sourceIdentity', 'targetRoot', 'targetIdentity',
              'operation', 'state', 'startedAt', 'endedAt', 'members'}


def _path(value):
    path = Path(value).absolute()
    if '..' in path.parts:
        raise ValueError('Artifact paths must not contain parent traversal')
    return path


def _guard(path, *, missing=False):
    path = _path(path)
    for current in (*reversed(path.parents), path):
        try:
            info = current.lstat()
        except FileNotFoundError:
            if missing:
                continue
            raise
        if is_reparse(info):
            raise ValueError(f'Artifact lifecycle refuses a link/reparse path: {current}')
        if current != path and not stat.S_ISDIR(info.st_mode):
            raise ValueError(f'Artifact ancestor is not a directory: {current}')
    return path


def _mkdir(path):
    _guard(path, missing=True)
    path.mkdir(parents=True, exist_ok=True)
    _guard(path)


def _identity(path, *, directory=True):
    info = _guard(path).lstat()
    if not (stat.S_ISDIR(info.st_mode) if directory else stat.S_ISREG(info.st_mode)):
        raise ValueError(f'Unexpected artifact object type: {path}')
    result = {'device': info.st_dev, 'inode': info.st_ino}
    if not directory:
        result.update(size=info.st_size, modifiedNs=info.st_mtime_ns)
    return result


def _container(source, target, kind):
    if kind == 'dist':
        return source / 'dist'
    if kind not in CONTAINERS:
        raise ValueError(f'Unknown artifact kind: {kind}')
    return target / CONTAINERS[kind]


def _now():
    return datetime.now(timezone.utc).isoformat()


def _digest(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True, separators=(',', ':'),
                                     ensure_ascii=True).encode()).hexdigest()


def _receipt_digest(path, owner, identity):
    data = read_checked(path, owner, max_bytes=MAX_RECEIPT_BYTES)
    if len(data) != identity['size'] or _identity(path, directory=False) != identity:
        raise ValueError(f'Artifact receipt identity changed: {path}')
    return hashlib.sha256(data).hexdigest()


def _verify_receipt(receipt, owner):
    path = _path(receipt['path'])
    if (_identity(path, directory=False) != receipt['identity']
            or ('sha256' in receipt and _receipt_digest(path, owner, receipt['identity']) != receipt['sha256'])):
        raise ValueError(f'Artifact receipt changed: {path}')


def _directory_identity(value):
    return (isinstance(value, dict) and set(value) == {'device', 'inode'}
            and all(type(item) is int and item >= 0 for item in value.values()))


def _read_run(path, target, *, check_members=True, verify_archived_run=None):
    path, target = _path(path), _path(target)
    _guard(path)
    encoded = read_checked(path, target / REGISTRY, max_bytes=MAX_RECORD_BYTES)
    data = parse_json(encoded)
    if (not isinstance(data, dict) or set(data) != RUN_FIELDS
            or data.get('schema') != SCHEMA or data.get('invocationId') != path.stem
            or str(uuid.UUID(path.stem)) != path.stem
            or path.parent != target / REGISTRY or data.get('targetRoot') != str(target)
            or not isinstance(data['operation'], str) or not data['operation'].strip()
            or data.get('state') not in {'started', 'finished', 'failed'}):
        raise ValueError('Invocation schema, identity, root or state does not match')
    if (not isinstance(data.get('startedAt'), str) or not data['startedAt']
            or (data['state'] == 'started' and data.get('endedAt') is not None)
            or (data['state'] != 'started'
                and (not isinstance(data.get('endedAt'), str) or not data['endedAt']))):
        raise ValueError('Invocation lifecycle timestamps do not match its state')
    source = _path(data['sourceRoot'])
    if str(source) != data['sourceRoot']:
        raise ValueError('Invocation source root is not absolute')
    if not _directory_identity(data['sourceIdentity']) or _identity(target) != data['targetIdentity']:
        raise ValueError('Invocation root identity changed')
    try:
        observed_source = _identity(source)
    except FileNotFoundError:
        if verify_archived_run is None:
            raise
        source_missing = True
    else:
        if observed_source != data['sourceIdentity']:
            raise ValueError('Invocation root identity changed')
        source_missing = False
    members = data['members']
    if not isinstance(members, list):
        raise ValueError('Invocation members must be a list')
    seen = set()
    for member in members:
        owned = _path(member['path'])
        if (str(owned) != member['path'] or owned in seen
                or owned.parent != _container(source, target, member['kind'])):
            raise ValueError('Invocation member is not an exact, unique owned child')
        seen.add(owned)
        if not _directory_identity(member['identity']):
            raise ValueError('Invalid artifact directory identity')
        if check_members and _identity(owned) != member['identity']:
            raise ValueError(f'Artifact directory identity changed: {owned}')
        if (not isinstance(member['references'], list)
                or any(not isinstance(ref, str) or str(_path(ref)) != ref for ref in member['references'])
                or not isinstance(member['retentionReasons'], list)
                or any(not isinstance(reason, str) or not reason.strip() for reason in member['retentionReasons'])):
            raise ValueError('Invalid artifact references or retention reasons')
        receipt = member['receipt']
        if receipt is not None:
            receipt_path = _path(receipt['path'])
            if (str(receipt_path) != receipt['path'] or not receipt_path.is_relative_to(owned)
                    or set(receipt) not in ({'path', 'identity'}, {'path', 'identity', 'sha256'})
                    or set(receipt['identity']) != {'device', 'inode', 'size', 'modifiedNs'}
                    or any(type(value) is not int or value < 0 for value in receipt['identity'].values())
                    or ('sha256' in receipt and (not isinstance(receipt['sha256'], str)
                                                  or not re.fullmatch(r'[0-9a-f]{64}', receipt['sha256'])))):
                raise ValueError(f'Artifact receipt changed or escaped its member: {owned}')
            if check_members:
                _verify_receipt(receipt, owned)
    data['_runSha256'] = hashlib.sha256(encoded).hexdigest()
    if source_missing:
        # A native owner can substantiate only this exact missing checkout and
        # invocation. Its outputs remain protected; recorded refs remain live.
        if verify_archived_run(path, data) is not True:
            raise ValueError(f'Invocation source is absent without native closure proof: {source}')
        try:
            _identity(source)
        except FileNotFoundError:
            data['_archivedSource'] = True
        else:
            raise ValueError(f'Invocation source reappeared during closure verification: {source}')
    return data


def _binding(run_path, run, member):
    return {'run': str(run_path), 'runSha256': run['_runSha256'],
            **{key: member[key] for key in ('path', 'kind', 'identity')}}


def _event_paths(target):
    directory = target / REGISTRY / EVENTS
    _guard(directory, missing=True)
    if not directory.exists():
        return []
    paths = []
    for path in directory.iterdir():
        if path.suffix == '.json':
            paths.append(path)
            if len(paths) > MAX_RECORDS:
                raise ValueError('Lifecycle events exceed their explicit record budget')
    return sorted(paths)


def _native_result(result, binding):
    expected = {'schema', 'operation', 'status', 'run', 'runSha256', 'path', 'identity',
                'fingerprint', 'bytes', 'destination', 'nativeEvidence'}
    if (not isinstance(result, dict) or set(result) != expected
            or result['schema'] != NATIVE_RESULT_SCHEMA or result['status'] != 'completed'
            or result['operation'] not in {'recycle', 'handoff', 'restore'}
            or any(result[key] != binding[key] for key in ('run', 'runSha256', 'path', 'identity'))
            or not isinstance(result['fingerprint'], str)
            or re.fullmatch('[a-f0-9]{64}', result['fingerprint']) is None
            or type(result['bytes']) is not int or result['bytes'] < 0
            or not isinstance(result['destination'], str)
            or str(_path(result['destination'])) != result['destination']):
        raise ValueError('Native result is not one exact, completed artifact operation')
    proof = result['nativeEvidence']
    if (not isinstance(proof, dict) or set(proof) != {'path', 'snapshot'}
            or not isinstance(proof['path'], str) or str(_path(proof['path'])) != proof['path']
            or not isinstance(proof['snapshot'], dict) or not proof['snapshot']):
        raise ValueError('Native result requires an exact terminal evidence snapshot')


def _events(target, records):
    """Validate immutable metadata chains; never read retired artifact payloads."""
    decisions, dispositions, unknown = {}, {}, []
    for path in _event_paths(target):
        try:
            _guard(path)
            event = parse_json(read_checked(path, path.parent, max_bytes=MAX_RECORD_BYTES))
            if (event.get('schema') != EVENT_SCHEMA or event.get('eventId') != path.stem
                    or str(uuid.UUID(path.stem)) != path.stem
                    or event.get('targetRoot') != str(target)
                    or not isinstance(event.get('createdAt'), str) or not event['createdAt']):
                raise ValueError('Lifecycle event schema, identity or root differs')
            binding = event['artifact']
            run = records[binding['run']]
            matches = [member for member in run['members'] if member['path'] == binding['path']]
            if len(matches) != 1 or binding != _binding(binding['run'], run, matches[0]):
                raise ValueError('Lifecycle event does not bind the exact unchanged run/member')
            key = (binding['run'], binding['path'])
            if event['type'] == 'retention-decision':
                released = _decision_releases(run, matches[0], event['decision'])
                _decision_explanation(event['reason'], event['evidence'])
                if event['releases'] != released:
                    raise ValueError('Retention decision expands its allowed release')
                decisions.setdefault(key, set()).update(released)
            elif event['type'] == 'disposition':
                _native_result(event['nativeResult'], binding)
                if event['nativeEvidenceSha256'] != _digest(event['nativeResult']['nativeEvidence']['snapshot']):
                    raise ValueError('Native evidence snapshot digest differs')
                expected_state = 'restored' if event['nativeResult']['operation'] == 'restore' else 'retired'
                if event['state'] != expected_state:
                    raise ValueError('Disposition state differs from its native operation')
                dispositions.setdefault(key, {})[str(path)] = event
            else:
                raise ValueError('Unknown lifecycle event type')
        except (OSError, ValueError, KeyError, TypeError, AttributeError) as error:
            unknown.append({'run': str(path), 'reason': str(error)})
    latest = {}
    for key, chain in dispositions.items():
        try:
            previous, state, visited = None, 'live', set()
            while True:
                following = [(path, event) for path, event in chain.items() if event['previous'] == previous]
                if not following:
                    break
                if len(following) != 1:
                    raise ValueError('Disposition chain forks')
                path, event = following[0]
                if path in visited or (event['state'] == 'retired') != (state != 'retired'):
                    raise ValueError('Disposition chain repeats or has an invalid transition')
                if event['state'] == 'restored':
                    before = chain[previous]['nativeResult']
                    if (event['nativeResult']['fingerprint'] != before['fingerprint']
                            or event['nativeResult']['bytes'] != before['bytes']
                            or event['nativeResult']['destination'] != key[1]):
                        raise ValueError('Restoration changed the retired fingerprint, bytes or destination')
                visited.add(path)
                previous, state = path, event['state']
            if len(visited) != len(chain):
                raise ValueError('Disposition chain is disconnected')
            latest[key] = (previous, chain[previous])
        except (ValueError, KeyError, TypeError) as error:
            unknown.append({'run': key[0], 'reason': str(error)})
    return decisions, latest, unknown


def _registry(target, *, pending=None, verify_archived_run=None):
    """Read only bounded invocation metadata, never inventory artifact payloads."""
    directory = _guard(target / REGISTRY)
    paths = []
    for path in directory.iterdir():
        if path.suffix == '.json':
            paths.append(path)
            if len(paths) > MAX_RECORDS:
                raise ValueError('Invocation registry exceeds its explicit record budget')
    records, unknown = {}, []
    for path in sorted(paths):
        try:
            records[str(path)] = _read_run(path, target, check_members=False,
                                           verify_archived_run=verify_archived_run)
        except (OSError, ValueError, KeyError, TypeError, AttributeError) as error:
            unknown.append({'run': str(path), 'reason': str(error)})
    decisions, latest, failures = _events(target, records)
    unknown.extend(failures)
    for run_path, run in list(records.items()):
        try:
            for member in run['members']:
                key = (run_path, member['path'])
                final = latest.get(key)
                member['lifecycleState'] = final[1]['state'] if final else 'live'
                member['disposition'] = final[0] if final else None
                member['releasedRetentionReasons'] = sorted(decisions.get(key, ()))
                if key == pending:
                    continue  # Only record_disposition uses this after its native operation.
                owned = _guard(_path(member['path']), missing=True)
                if member['lifecycleState'] == 'retired':
                    if owned.exists():
                        raise ValueError(f'Retired artifact path contains an unrecorded object: {owned}')
                    continue
                if _identity(owned) != member['identity']:
                    raise ValueError(f'Artifact directory identity changed: {owned}')
                receipt = member['receipt']
                if receipt:
                    _verify_receipt(receipt, owned)
        except (OSError, ValueError, KeyError, TypeError, AttributeError) as error:
            unknown.append({'run': run_path, 'reason': str(error)})
            del records[run_path]
    return records, unknown


def _decision_releases(run, member, decision):
    if decision == 'resolved-failure' and run['state'] == 'failed':
        return ['invocation-failed']
    if (decision == 'superseded' and run['state'] != 'started'
            and 'frozen-delivery' in member['retentionReasons']):
        return ['frozen-delivery']
    raise ValueError('Decision cannot release this retention reason or a running invocation')


def _decision_explanation(reason, evidence):
    if (not isinstance(reason, str) or not reason.strip() or not isinstance(evidence, list)
            or not evidence or any(not isinstance(item, str) or not item.strip() for item in evidence)):
        raise ValueError('Retention release requires an explicit reason and evidence references')


def _selection(run_path, run, member):
    return {**_binding(run_path, run, member),
            'sourceRoot': run['sourceRoot'], 'targetRoot': run['targetRoot'],
            **{key: member[key] for key in ('receipt', 'references', 'lifecycleState', 'disposition')}}


def _exact_member(records, run_path, member_path):
    matches = [(path, run, member) for path, run in records.items()
               for member in run['members'] if _path(member['path']) == _path(member_path)]
    if (len(matches) != 1 or matches[0][0] != run_path
            or matches[0][2]['path'] != member_path):
        raise ValueError('Artifact selection has no single exact invocation owner')
    if matches[0][1].get('_archivedSource'):
        raise ValueError('Artifact mutation requires its original live source owner')
    return matches[0][1:]


def validate_selection(selection, *, state='live', verify_archived_run=None):
    """Check identity and event state, not retirement eligibility or inactivity.

    The native adapter must also re-plan the same pins/holds and check activity,
    external consumers and its payload fingerprint immediately before mutation.
    """
    if state not in {'live', 'retired'}:
        raise ValueError('Selection state must be live or retired')
    run_path, member_path = str(_path(selection['run'])), str(_path(selection['path']))
    target = _path(run_path).parent.parent
    records, unknown = _registry(target, verify_archived_run=verify_archived_run)
    if unknown:
        raise ValueError('Artifact registry has unknown records; preserve all members')
    run, member = _exact_member(records, run_path, member_path)
    if any(selection.get(key) != value for key, value in _binding(run_path, run, member).items()):
        raise ValueError('Artifact selection binding changed')
    if (member['lifecycleState'] == 'retired') != (state == 'retired'):
        raise ValueError('Artifact selection lifecycle state differs')
    return _selection(run_path, run, member)


def _write_event(target, artifact, **fields):
    if len(_event_paths(target)) >= MAX_RECORDS:
        raise ValueError('Lifecycle events exceed their explicit record budget')
    event_id = str(uuid.uuid4())
    path = target / REGISTRY / EVENTS / f'{event_id}.json'
    event = {'schema': EVENT_SCHEMA, 'eventId': event_id, 'targetRoot': str(target),
             'createdAt': _now(), 'artifact': artifact, **fields}
    encoded = (json.dumps(event, ensure_ascii=False, indent=2) + '\n').encode('utf-8')
    if len(encoded) > MAX_RECORD_BYTES:
        raise ValueError('Lifecycle event exceeds its explicit byte budget')
    _mkdir(path.parent)
    _guard(path, missing=True)
    with path.open('xb') as stream:
        stream.write(encoded)
        stream.flush()
        os.fsync(stream.fileno())
    return path


def record_retention_decision(run_path, member_path, *, decision, reason, evidence, verify_archived_run=None):
    """Append an owner's narrow release decision; never overwrite a run or PASS.

    Evidence is an explicit list of explanatory references, not a claim that
    this module reran tests. Decisions cannot waive live/unknown/external holds.
    Native callers serialize decisions and mutations with their existing lock.
    """
    run_path, member_path = str(_path(run_path)), str(_path(member_path))
    target = _path(run_path).parent.parent
    records, unknown = _registry(target, verify_archived_run=verify_archived_run)
    if unknown:
        raise ValueError('Unknown lifecycle records prevent a retention release')
    run, member = _exact_member(records, run_path, member_path)
    if member['lifecycleState'] == 'retired':
        raise ValueError('A retired member has no live retention to release')
    releases = _decision_releases(run, member, decision)
    _decision_explanation(reason, evidence)
    return _write_event(target, _binding(run_path, run, member), type='retention-decision',
                        decision=decision, releases=releases, reason=reason, evidence=evidence)


def record_disposition(selection, native_result, *, previous=None, verify_archived_run=None):
    """Append one adapter-verified terminal native result; never move anything.

    The adapter must validate its native owner's receipt before supplying this
    closed result. This writer binds a snapshot of that receipt, verifies path
    absence/destination identity, and connects restoration to the retired event.
    A failed or unknown native action supplies no successful disposition.
    """
    run_path, member_path = str(_path(selection['run'])), str(_path(selection['path']))
    target = _path(run_path).parent.parent
    records, unknown = _registry(target, pending=(run_path, member_path),
                                 verify_archived_run=verify_archived_run)
    if unknown:
        raise ValueError('Unknown lifecycle records prevent a disposition')
    run, member = _exact_member(records, run_path, member_path)
    binding = _binding(run_path, run, member)
    if any(selection.get(key) != value for key, value in binding.items()):
        raise ValueError('Disposition selection binding changed')
    _native_result(native_result, binding)
    previous = str(_path(previous)) if previous is not None else selection.get('disposition')
    if previous != member['disposition']:
        raise ValueError('Disposition does not extend the current exact event')
    source = _guard(_path(member_path), missing=True)
    destination = _guard(_path(native_result['destination']))
    if _identity(destination) != member['identity']:
        raise ValueError('Native destination does not retain the original directory identity')
    operation = native_result['operation']
    if operation == 'restore':
        if not previous or member['lifecycleState'] != 'retired' or destination != source:
            raise ValueError('Restoration must reverse the previous retired event to its original path')
        before = parse_json(read_checked(_path(previous), target / REGISTRY / EVENTS,
                                         max_bytes=MAX_RECORD_BYTES))['nativeResult']
        if (native_result['fingerprint'] != before['fingerprint']
                or native_result['bytes'] != before['bytes']):
            raise ValueError('Restoration changed the retired fingerprint or bytes')
        old_destination = _guard(_path(before['destination']), missing=True)
        if old_destination.exists():
            raise ValueError('Previous native destination still exists after restoration')
    elif member['lifecycleState'] == 'retired' or source.exists():
        raise ValueError('Retirement requires a live member whose original path is now absent')
    proof = native_result['nativeEvidence']
    proof_path = _guard(_path(proof['path']))
    if proof_path.is_relative_to(source) or proof_path.is_relative_to(destination):
        raise ValueError('Native evidence must be outside the retired/restored payload')
    observed = parse_json(read_checked(proof_path, proof_path.parent, max_bytes=MAX_RECORD_BYTES))
    if _digest(observed) != _digest(proof['snapshot']):
        raise ValueError('Native evidence changed before disposition recording')
    return _write_event(target, binding, type='disposition', previous=previous,
                        state='restored' if operation == 'restore' else 'retired',
                        nativeResult=native_result, nativeEvidenceSha256=_digest(observed))


def frozen_owner_source(target, directory):
    """Resolve an exact live frozen member to its original checkout root."""
    directory = _path(directory)
    try:
        records, _unknown = _registry(_path(target))
    except FileNotFoundError:
        return None
    matches = [Path(run['sourceRoot']) for run in records.values() for member in run['members']
               if member['kind'] == 'frozen-artifacts' and member['lifecycleState'] != 'retired'
               and _path(member['path']) == directory]
    if len(matches) > 1:
        raise ValueError('Frozen member has multiple invocation owners')
    return next(iter(matches), None)


class ArtifactInvocation:
    """Own newly created directories for one call; context success is not PASS.

    Multiple invocations use different records. This does not replace the build
    target lock or establish inactivity of browsers, guests or other consumers.
    """
    def __init__(self, source_root, target_root, *, operation='build'):
        self.source_root, self.target_root = _path(source_root), _path(target_root)
        self.invocation_id = str(uuid.uuid4())
        self.path = self.target_root / REGISTRY / f'{self.invocation_id}.json'
        self.operation, self.data, self._written = operation, None, None

    def __enter__(self):
        if self.data is not None:
            raise ValueError('Invocation context cannot be entered twice')
        source_identity = _identity(self.source_root)
        _mkdir(self.target_root)
        _mkdir(self.path.parent)
        self.data = {'schema': SCHEMA, 'invocationId': self.invocation_id,
                     'sourceRoot': str(self.source_root), 'sourceIdentity': source_identity,
                     'targetRoot': str(self.target_root), 'targetIdentity': _identity(self.target_root),
                     'operation': self.operation, 'state': 'started', 'startedAt': _now(),
                     'endedAt': None, 'members': []}
        self._save()
        return self

    def _active(self):
        if self.data is None or self.data['state'] != 'started':
            raise ValueError('Artifact invocation is not started')

    def _save(self):
        encoded = (json.dumps(self.data, ensure_ascii=False, indent=2) + '\n').encode('utf-8')
        if len(encoded) > MAX_RECORD_BYTES:
            raise ValueError('Invocation record exceeds its explicit byte budget')
        _guard(self.path, missing=True)
        if self._written is None:
            with self.path.open('xb') as stream:
                stream.write(encoded)
                stream.flush()
                os.fsync(stream.fileno())
        else:
            if read_checked(self.path, self.path.parent, max_bytes=MAX_RECORD_BYTES) != self._written:
                raise ValueError('Invocation record changed outside its owner')
            temporary = self.path.with_name(f'.{self.invocation_id}.{uuid.uuid4().hex}.tmp')
            with temporary.open('xb') as stream:
                stream.write(encoded)
                stream.flush()
                os.fsync(stream.fileno())
            _guard(self.path)
            os.replace(temporary, self.path)
        self._written = encoded

    def _member(self, path):
        self._active()
        for member in self.data['members']:
            if member['path'] == str(_path(path)):
                if _identity(_path(path)) != member['identity']:
                    raise ValueError('Artifact directory identity changed')
                return member
        raise ValueError('Directory is not owned by this invocation')

    def create_directory(self, kind, name=None):
        self._active()
        name = str(uuid.uuid4()) if name is None else name
        if (not isinstance(name, str) or not name or name in {'.', '..'}
                or name.rstrip(' .') != name or Path(name).name != name
                or any(char in name for char in '/\\:<>"|?*')
                or name.split('.')[0].upper() in {'CON', 'PRN', 'AUX', 'NUL',
                                                *(f'COM{i}' for i in range(1, 10)),
                                                *(f'LPT{i}' for i in range(1, 10))}):
            raise ValueError('Artifact member name must be one ordinary path component')
        container = _container(self.source_root, self.target_root, kind)
        _mkdir(container)
        path = container / name
        _guard(path, missing=True)
        path.mkdir()  # Existing directories are never adopted as owned artifacts.
        self.data['members'].append({'kind': kind, 'path': str(path), 'identity': _identity(path),
                                     'references': [], 'receipt': None, 'retentionReasons': []})
        self._save()
        return path

    def add_reference(self, consumer, dependency, *, allow_unknown=False):
        member, dependency = self._member(consumer), str(_path(dependency))
        known = any(_path(item['path']) == _path(dependency) for item in self.data['members'])
        if not known:
            records, unknown = _registry(self.target_root)
            known = not unknown and sum(_path(item['path']) == _path(dependency)
                                        and item['lifecycleState'] != 'retired'
                                        for run in records.values() for item in run['members']) == 1
        if not known:
            if not allow_unknown:
                raise ValueError('Dependency has no exact invocation owner in this target')
            _identity(_path(dependency))
            reason = 'unknown-dependency-owner:' + dependency
            if reason not in member['retentionReasons']:
                member['retentionReasons'].append(reason)
        if dependency not in member['references']:
            member['references'].append(dependency)
            self._save()
        return known

    def bind_receipt(self, member, receipt_path):
        owned = self._member(member)
        path = _path(receipt_path)
        if not path.is_relative_to(_path(member)):
            raise ValueError('Receipt must be inside its owned artifact directory')
        identity = _identity(path, directory=False)
        receipt = {'path': str(path), 'identity': identity, 'sha256': _receipt_digest(path, _path(member), identity)}
        if owned['receipt'] is not None and owned['receipt'] != receipt:
            raise ValueError('An artifact receipt cannot be rebound')
        owned['receipt'] = receipt
        self._save()

    def retain(self, member, reason):
        owned = self._member(member)
        if not isinstance(reason, str) or not reason.strip():
            raise ValueError('Retention requires an explicit reason')
        if reason not in owned['retentionReasons']:
            owned['retentionReasons'].append(reason)
            self._save()

    def finish(self, *, success=True):
        self._active()
        if not isinstance(success, bool):
            raise ValueError('Invocation success must be a boolean')
        self.data.update(state='finished' if success else 'failed', endedAt=_now())
        self._save()

    def __exit__(self, exception_type, exception, traceback):
        try:
            if self.data['state'] == 'started':
                self.finish(success=exception_type is None)
            elif exception_type is not None and self.data['state'] == 'finished':
                self.data.update(state='failed', endedAt=_now())
                self._save()
        except BaseException as recording_error:
            if exception is None:
                raise
            exception.add_note(f'Artifact lifecycle finalization also failed: {recording_error!r}')
        return False


def plan_retirement(run_paths, *, keep_receipts=None, keep_runs=None, verified_current=None,
                    verify_archived_run=None):
    """Plan exact selected runs; explicit pin mappings are {path: reason}.

    A current AND distinct previous-verified frozen candidate must be explicitly
    pinned in each source/target pair to consider frozen binaries, package
    inputs or dist. Labels express the caller's retention decision, not test
    evidence. Finished checks do not need those pins. Other runs, failures,
    started calls and explicit holds retain their cross-run reference closure.
    A native caller may verify an older frozen candidate that predates invocation
    records. Its exact path can serve only as the distinct current pin.
    A native caller may also substantiate a missing, closed source for an exact
    invocation. Its output and reference closure remain protected.
    """
    requested = {str(_path(path)) for path in run_paths}
    if not requested:
        raise ValueError('Retirement planning requires exact invocation record paths')
    keep_receipts = {str(_path(path)): reason for path, reason in (keep_receipts or {}).items()}
    keep_runs = {str(_path(path)): reason for path, reason in (keep_runs or {}).items()}
    if any(not isinstance(reason, str) or not reason.strip()
           for reason in (*keep_receipts.values(), *keep_runs.values())):
        raise ValueError('Every retained receipt/run needs an explicit reason')
    targets = {_path(path).parent.parent for path in requested if _path(path).parent.name == REGISTRY}
    records, unknown, blocked_targets = {}, [], set()
    for target in targets:
        try:
            found, failures = _registry(target, verify_archived_run=verify_archived_run)
        except (OSError, ValueError) as error:
            found, failures = {}, [{'run': str(target / REGISTRY), 'reason': str(error)}]
        records.update(found)
        unknown.extend(failures)
        if failures:
            blocked_targets.add(str(target))
    for path in sorted(requested - records.keys()):
        unknown.append({'run': path, 'reason': 'Requested invocation is missing or unknown'})
    members, reasons, pins, matched_receipts, owners, retired = {}, {}, {}, set(), {}, []
    for run_path, run in records.items():
        target = run['targetRoot']
        group = (target, run['sourceRoot'])
        for member in run['members']:
            path = member['path']
            if _path(path) in owners:
                blocked_targets.update((owners[_path(path)], target))
                unknown.append({'run': run_path, 'reason': f'Multiple invocation owners: {path}'})
                continue
            owners[_path(path)] = target
            if member['lifecycleState'] == 'retired':
                if run_path in requested:
                    retired.append(_selection(run_path, run, member))
                continue
            members[path] = {**member, 'run': run_path, 'targetRoot': target, 'group': group}
            released = member['releasedRetentionReasons']
            holds = [reason for reason in member['retentionReasons'] if reason not in released]
            archived = run.get('_archivedSource', False)
            if archived:
                holds.append('archived-source-custody')
            receipt = member['receipt']
            if receipt is not None and 'sha256' not in receipt:
                holds.append('legacy-receipt-no-content-proof')
            can_pin = (not archived and run['state'] == 'finished' and member['kind'] == 'frozen-artifacts'
                       and receipt and 'sha256' in receipt)
            if run_path not in requested:
                holds.append('outside-requested-runs')
            if run['state'] != 'finished' and 'invocation-' + run['state'] not in released:
                holds.append('invocation-' + run['state'])
            if run_path in keep_runs:
                holds.append(keep_runs[run_path])
                if can_pin:
                    pins.setdefault(group, {}).setdefault(keep_runs[run_path], set()).add(path)
            receipt_path = receipt['path'] if receipt else None
            if receipt_path in keep_receipts:
                reason = keep_receipts[receipt_path]
                holds.append(reason)
                if can_pin:
                    pins.setdefault(group, {}).setdefault(reason, set()).add(path)
                matched_receipts.add(receipt_path)
            reasons[path] = set(holds)
    groups = {(run['targetRoot'], run['sourceRoot']) for run in records.values()}
    for group, current in (verified_current or {}).items():
        if group not in groups:
            raise ValueError('Verified current candidate has no matching source and target')
        target, source = map(_path, group)
        current = _path(current)
        if current.parent != _container(source, target, 'frozen-artifacts') or current in owners:
            raise ValueError('Verified current candidate must be an unregistered exact frozen directory')
        _identity(current)
        pins.setdefault(group, {}).setdefault('current', set()).add(str(current))
    unmatched = (set(keep_runs) - records.keys()) | (set(keep_receipts) - matched_receipts)
    for path in sorted(unmatched):
        unknown.append({'run': path, 'reason': 'Retained receipt/run has no valid exact owner'})
    if unmatched:
        blocked_targets.update(str(target) for target in targets)
    reference_paths = {_path(path): path for path in members}
    for path, member in members.items():
        target = member['targetRoot']
        if target in blocked_targets:
            reasons[path].add('unknown-invocation-records')
        selected = pins.get(member['group'], {})
        baseline = any(current != previous for current in selected.get('current', ())
                       for previous in selected.get('previous-verified', ()))
        if member['kind'] != 'checks' and not baseline:
            reasons[path].add('current-and-previous-candidates-not-explicit')
        if any(_path(reference) not in reference_paths for reference in member['references']):
            reasons[path].add('unknown-reference-owner')
        member['resolvedReferences'] = [reference_paths[_path(reference)]
                                        for reference in member['references']
                                        if _path(reference) in reference_paths]
    # Native owners retire one exact member at a time. Even another selected
    # consumer still exists until its completed disposition is recorded; its
    # dependencies must survive a refusal or interruption of that consumer.
    for path, member in members.items():
        for reference in member['resolvedReferences']:
            if reference in reasons:
                reasons[reference].add('referenced-by-live-member:' + path)
    changed = True
    while changed:
        changed = False
        for path, member in members.items():
            if reasons[path]:
                for reference in member['resolvedReferences']:
                    reason = 'referenced-by-retained-member:' + path
                    if reference in reasons and reason not in reasons[reference]:
                        reasons[reference].add(reason)
                        changed = True
    candidates, retained = [], []
    for path, member in sorted(members.items()):
        if member['run'] not in requested:
            continue
        item = _selection(member['run'], records[member['run']], member)
        item['reasons'] = sorted(reasons[path])
        (retained if item['reasons'] else candidates).append(item)
    return {'schema': 'weftext-artifact-retirement-plan/v1', 'observedAt': _now(),
            'planningOnly': True, 'deletionAuthorized': False, 'nonAtomic': True,
            'externalConsumers': 'unknown; verify activity and exact references before retirement',
            'requiredRevalidation': ['invocation/events and exact directory/receipt identities',
                                     'active tasks and consumers outside these records',
                                     'payload links and native owner retirement preconditions'],
            'requestedRuns': sorted(requested), 'candidates': candidates, 'retained': retained,
            'retired': retired,
            'unknown': unknown}
