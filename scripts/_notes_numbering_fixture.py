"""Prepare the local and hosted notes used by the real numbering browser test."""
import json
from pathlib import Path
import sys

from _creation_result import created_document
from _hosted_fixture import HostedFixture, Server, uid


BODY = """
= 一、重复标题 <alpha>

正文#footnote[*中文脚注*] <memo>。再次#footnote(<memo>)。

#figure(table(columns:2,[甲],[乙]),caption:[原始表题]) <tab>

$ x+y $

= 一、重复标题 <beta>
"""


def call(server, route, payload):
    code, value, _ = server.call('/api/' + route, payload)
    assert code == 200, value
    return value


def append_body(server, doc):
    source = doc['source'] + BODY
    call(server, 'save', {'sessionId': doc['sessionId'], 'baseId': doc['baseId'],
                          'source': source, 'operationId': uid()})
    return source


def grant_collections(users):
    for actor in ('alice', 'bob', 'reader'):
        users[actor]['resourceCollections'] = {
            'notes-assets': {'read': True, 'download': True, 'import': actor == 'alice'}}


def prepare(executable, output):
    with HostedFixture.create(executable, output / 'hosted-fixture') as fixture:
        fixture.close()
        with Server(executable, ['--data-dir', str(fixture.data)]) as local:
            doc = call(local, 'open', {'path': str(fixture.root / 'Shared/Shared.typ'), 'root': str(fixture.root)})
            source = append_body(local, doc)
        fixture.config['files']['Shared']['inputs'] = ['notes-assets/*']
        fixture.config['resourceCollections'] = {'notes-assets': {
            'owner': 'Shared', 'expectedOwner': {'workspaceId': doc['workspaceId'], 'nodeId': doc['nodeId']},
            'title': 'Notes assets'}}
        grant_collections(fixture.config['users'])
        fixture.start()
        fixture.policy(grant_collections)

    root = output / 'local-library'
    data = output / 'local-state'
    with Server(executable, ['--data-dir', str(data)]) as local:
        call(local, 'library/create', {'path': str(root), 'operationId': uid()})
        note = created_document(call(local, 'note/create', {
            'root': str(root), 'parent': str(root), 'name': 'Notes', 'operationId': uid()}))
        local_source = append_body(local, note)
    (output / 'fixture.json').write_text(json.dumps({
        'root': str(fixture.root), 'data': str(fixture.data), 'configPath': str(fixture.config_path),
        'tokens': fixture.tokens, 'source': source, 'localRoot': str(root), 'localData': str(data),
        'localPath': note['path'], 'localSource': local_source}, ensure_ascii=False), encoding='utf-8')


if __name__ == '__main__':
    prepare(Path(sys.argv[1]).resolve(strict=True), Path(sys.argv[2]).resolve(strict=True))
