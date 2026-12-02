"""Real LocalService/Server process ownership and shared hosted HTTP fixtures."""

from contextlib import contextmanager
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen
import copy
import hashlib
import json
import secrets
import uuid

from _cli_serve import launch_serve
from _creation_result import created_document


def uid():
    return str(uuid.uuid4())


def digest(text):
    return hashlib.sha256(text.encode()).hexdigest()


class Server:
    request_timeout = 40

    def __init__(
        self, executable, args, hosted=False, *, expected_default_data_dir=None, evidence_parent=None
    ):
        self.owner = launch_serve(
            executable,
            args,
            hosted=hosted,
            expected_default_data_dir=expected_default_data_dir,
            evidence_parent=evidence_parent,
        )
        self.process = self.owner.process
        self.url, self.token = self.owner.ready['base'], self.owner.ready['token']
        self.hosted = hosted

    def __enter__(self):
        return self

    def __exit__(self, *_):
        self.close()

    def close(self):
        return self.owner.stop()

    def call(self, route, data=None, token=None, headers=None):
        if self.hosted:
            auth = {'Authorization': 'Bearer ' + (token or '')}
        else:
            auth = {'X-Weftext-Token': self.token}
        request = Request(
            self.url + route,
            data=None if data is None else json.dumps(data).encode(),
            headers={'Content-Type': 'application/json', **auth, **(headers or {})},
        )
        try:
            response = urlopen(request, timeout=self.request_timeout)
        except HTTPError as error:
            response = error
        with response:
            raw = response.read()
            value = json.loads(raw) if 'json' in response.headers.get('Content-Type', '') else raw
            return response.status, value, response.headers


def require(condition, message, detail=None):
    if not condition:
        raise AssertionError(f'{message}: {detail()}' if detail is not None else message)


def require_equal(actual, expected, detail=None):
    if actual != expected:
        message = f'Expected {repr(expected)[:500]}, got {repr(actual)[:500]}'
        raise AssertionError(f'{message}: {detail()}' if detail is not None else message)


class HostedFixture:
    """Start the real product over an owned library and directory."""

    def initialize(self, executable, folder):
        self.executable = Path(executable).resolve(strict=True)
        self.folder = Path(folder).resolve()
        self.root = self.folder / 'library'
        self.data = self.folder / 'state'
        self.config_path = self.folder / 'server.json'
        self.server = None
        self._ordered_drafts = {}

    @classmethod
    @contextmanager
    def create(cls, executable, folder):
        fixture = cls()
        fixture.initialize(executable, folder)
        try:
            fixture.seed()
            yield fixture
        finally:
            fixture.close()

    @classmethod
    @contextmanager
    def resume(cls, executable, folder, manifest):
        fixture = cls()
        fixture.initialize(executable, folder)
        for key, expected in [
            ('root', fixture.root),
            ('data', fixture.data),
            ('configPath', fixture.config_path),
        ]:
            require(
                Path(manifest[key]).resolve(strict=True) == expected,
                f'{key} is outside the owned fixture directory',
            )
        fixture.config = manifest['config']
        require(
            Path(fixture.config['root']).resolve(strict=True) == fixture.root,
            'Server configuration points outside the owned fixture library',
        )
        fixture.tokens = manifest['tokens']
        fixture.docs = manifest.get('docs', {})
        try:
            fixture.start()
            yield fixture
        finally:
            fixture.close()

    def seed(self):
        self.folder.mkdir()
        with Server(self.executable, ['--data-dir', str(self.data)]) as local:
            status, result, _ = local.call(
                '/api/library/create', {'path': str(self.root), 'operationId': uid()}
            )
            require_equal(status, 200, lambda: result)
            self.docs = {}
            for name, content in [
                ('Shared', '初始共同正文'),
                ('Other', '独立正文'),
                ('Secret', 'HIDDEN_PAYLOAD_987'),
            ]:
                status, doc, _ = local.call(
                    '/api/note/create',
                    {'root': str(self.root), 'parent': str(self.root), 'name': name, 'operationId': uid()},
                )
                require_equal(status, 200, lambda: doc)
                doc = created_document(doc)
                doc['source'] += content
                status, result, _ = local.call(
                    '/api/save',
                    {
                        'sessionId': doc['sessionId'],
                        'baseId': doc['baseId'],
                        'source': doc['source'],
                        'operationId': uid(),
                    },
                )
                require_equal(status, 200, lambda: result)
                self.docs[name] = doc
        self.tokens = {actor: secrets.token_urlsafe(32) for actor in ('alice', 'bob', 'reader', 'admin')}
        full = {'read': True, 'write': True, 'history': True, 'download': True}
        self.config = {
            'deployment': 'test',
            'bind': '127.0.0.1:0',
            'root': str(self.root),
            'adminTokenSha256': digest(self.tokens['admin']),
            'files': {
                name: {'path': f'{name}/{name}.typ', 'title': name, 'editable': True} for name in self.docs
            },
            'users': {
                'alice': {
                    'enabled': True,
                    'tokenSha256': digest(self.tokens['alice']),
                    'grants': {name: full.copy() for name in self.docs},
                },
                'bob': {
                    'enabled': True,
                    'tokenSha256': digest(self.tokens['bob']),
                    'grants': {name: full.copy() for name in ('Shared', 'Other')},
                },
                'reader': {
                    'enabled': True,
                    'tokenSha256': digest(self.tokens['reader']),
                    'grants': {'Shared': {'read': True}},
                },
            },
        }
        self.start()

    def write_config(self):
        self.config_path.write_text(json.dumps(self.config), 'utf-8')

    def start(self):
        self.close()
        self.write_config()
        self.server = Server(
            self.executable,
            ['--data-dir', str(self.data), '--server-config', str(self.config_path)],
            hosted=True,
        )

    def close(self):
        if self.server is not None:
            self.server.close()
            self.server = None

    def local(self, action):
        self.close()
        with Server(self.executable, ['--data-dir', str(self.data)]) as local:

            def api(route, data=None):
                status, result, _ = local.call(route, data)
                require_equal(status, 200, lambda: str(result)[:1500])
                return result

            result = action(api)
        self.start()
        return result

    def snapshot_policy(self):
        self.config['users'] = self.call('admin/policy', actor='admin')['users']

    def manifest(self, **details):
        return {
            **details,
            'root': str(self.root),
            'data': str(self.data),
            'configPath': str(self.config_path),
            'config': self.config,
            'tokens': self.tokens,
        }

    def call(self, route, data=None, actor='alice', status=200, headers=None):
        # Fresh authorized source Saves need a real durable ACK even when the
        # Save is expected to conflict; otherwise draftChanged masks the case.
        # Original retries reuse the already frozen request and ordinal.
        counters = self._ordered_drafts
        if route == 'save' and status in (200, 409) and data is not None and 'inputRevision' not in data:
            ack = self.call(
                'draft',
                {
                    'sessionId': data['sessionId'],
                    'baseId': data['baseId'],
                    'source': data['source'],
                    'inputId': uid(),
                    'inputRevision': counters.get(data['sessionId'], 0) + 1,
                },
                actor,
            )
            data['inputRevision'] = ack['inputRevision']
        if route == 'draft' and status == 200 and data is not None:
            data['inputRevision'] = max(data.get('inputRevision', 1), counters.get(data['sessionId'], 0) + 1)
        code, result, returned = self.server.call(
            '/api/hosted/' + route, data, self.tokens.get(actor, 'x' * 40), headers
        )
        if route == 'draft' and code == 200:
            counters[data['sessionId']] = result['inputRevision']
        require_equal(code, status, lambda: str(result)[:1500])
        if status == 200:
            require_equal(returned.get('Cache-Control'), 'no-store')
        return result

    def open(self, name='Shared', actor='alice'):
        return self.call('open', {'resource': name}, actor)

    def save(self, doc, source, actor='alice', status=200, op=None):
        req = {
            'sessionId': doc['sessionId'],
            'baseId': doc['baseId'],
            'source': source,
            'operationId': op or uid(),
        }
        return self.call('save', req, actor, status), req

    def save_current(self, doc, source):
        status, original = self.save(doc, source)
        return self.committed_document(doc, source, status, original)

    def committed_document(self, doc, source, status, original):
        require_equal(original['sessionId'], doc['sessionId'])
        require_equal(original['baseId'], doc['baseId'])
        require_equal(original['source'], source)
        require_equal(status['status'], 'committed')
        require_equal(status['operationId'], original['operationId'])
        require_equal(status['resource'], doc['resource'])
        require(isinstance(status['baseId'], str), 'Committed document base ID is not a string')
        require(status['baseId'], 'Committed document base ID is empty')
        require('recoveryIssue' not in status, 'Committed document returned a recovery issue')
        path = self.root / self.config['files'][status['resource']]['path']
        require_equal(path.read_bytes(), source.encode('utf-8'))
        return {**doc, 'source': source, 'baseId': status['baseId']}

    def policy(self, transform):
        old = self.call('admin/policy', actor='admin')
        users = copy.deepcopy(old['users'])
        transform(users)
        return self.call('admin/policy', {'expectedGeneration': old['generation'], 'users': users}, 'admin')
