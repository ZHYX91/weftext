"""Production LocalService/Server provisioning for the hosted browser cases."""

import argparse
import base64
import io
import json
import os
from pathlib import Path
import secrets
import shutil
import zipfile

from _creation_result import created_document
from _hosted_fixture import digest, require, require_equal, uid
from test_local_features import tiny_png, units
from test_hosted_citations_outputs import HostedCitationsOutputsFixture
from test_hosted_content_import import HostedContentImportFixture, native_upload, bibliography_upload
from test_hosted_knowledge_links import HostedKnowledgeLinksFixture
from test_hosted_library import HostedLibraryFixture
from test_hosted_media import HostedMediaFixture
from test_hosted_navigation_registry import HostedNavigationRegistryFixture
from test_hosted_navigation_fragments import HostedNavigationFragmentsFixture
from test_hosted_owner_backup import HostedOwnerBackupFixture
from test_hosted_resource_collections import HostedResourceCollectionsFixture, image_docx
from test_hosted_office import HostedOfficeFixture
from test_hosted_scopes import HostedScopesFixture
from test_hosted_structure import HostedStructureFixture


def citations_outputs_setup(fixture):
    out = fixture.folder.parent
    fixture.prepare_fields()
    doc = fixture.open()
    fixture.save(
        doc,
        doc['source']
        .replace('private: read("hidden-value")', 'private: "FIELD_ONLY_PRIVATE_SOURCE_MARKER"')
        .replace('due: unknown()', 'due: none'),
    )
    fixture.prepare_office()
    original = fixture.deliver(fixture.output()[0])
    template = io.BytesIO()
    with zipfile.ZipFile(io.BytesIO(original)) as source_zip, zipfile.ZipFile(template, 'w') as dest:
        for entry in source_zip.infolist():
            data = source_zip.read(entry.filename)
            if entry.filename == 'word/document.xml':
                xml = data.decode()
                start = xml.index('<w:body>') + len('<w:body>')
                end = xml.index('<w:sectPr>')
                control = (
                    '<w:sdt><w:sdtPr><w:tag w:val="Status"/></w:sdtPr><w:sdtContent>'
                    '<w:p><w:r><w:t>OLD_SLOT</w:t></w:r></w:p></w:sdtContent></w:sdt>'
                )
                data = (xml[:start] + control + xml[end:]).encode()
            dest.writestr(entry.filename, data)
    (out / 'field-template.docx').write_bytes(template.getvalue())
    fixture.prepare_citations()
    fixture.policy(
        lambda u: u['fields']['grants']['Shared'].update(office={'export': True, 'download': True})
    )

    def readonly_other(users):
        for user in users.values():
            grant = user.get('grants', {}).get('Other')
            if grant:
                grant['write'] = False
                for field in grant.get('fields', {}).values():
                    field['write'] = False

    fixture.policy(readonly_other)
    source = fixture.open()['source']
    fixture.snapshot_policy()
    fixture.close()
    fixture.config['nativeWholeLibraryExport'] = True
    fixture.config['files']['Other']['editable'] = False
    return fixture.manifest(source=source, workRef=fixture.work_ref, private=fixture.PRIVATE)


def content_import_setup(fixture):
    out = fixture.folder.parent
    fixture.prepare_imports()
    fixture.close()
    for slot in ['ABA', 'Quota', 'Unknown', 'Revoke', 'Late', 'Conflict']:
        fixture.config['contentImportSlots'][slot] = {
            'parent': 'import-root',
            'name': slot,
            'title': slot,
            'inputs': [slot + '/*'],
        }
    fixture.start()
    fixture.grant_import(members={'read': True, 'write': True, 'history': True}, resources={'read': True})
    fixture.grant_import(actor='bob')
    fixture.policy(lambda users: users['bob'].update(grants={}))
    fixture.snapshot_policy()
    source = fixture.open()['source']
    native, manifest = native_upload(fixture.schema_source)
    loss, _ = native_upload(fixture.schema_source, derived=True)
    (out / 'native.weftext').write_bytes(native)
    (out / 'loss.weftext').write_bytes(loss)
    for file_format in ['bibtex', 'csl-json', 'ris']:
        (out / ('original.' + file_format)).write_bytes(
            bibliography_upload(file_format, 'Browser Publication ' + file_format)
        )
    publication = {
        'kind': 'record',
        'value': [
            {'key': 'kind', 'value': {'kind': 'text', 'value': 'article'}},
            {'key': 'title', 'value': {'kind': 'text', 'value': 'Preserved exact title'}},
        ],
    }
    (out / 'conflict.csl-json').write_text(
        json.dumps(
            [
                {
                    'id': 'originalKey',
                    'type': 'article-journal',
                    'title': 'Externally changed title',
                    'weftext': {'version': 1, 'publication': publication},
                }
            ]
        ),
        'utf-8',
    )
    return fixture.manifest(source=source, manifest=manifest)


def knowledge_links_setup(fixture):
    def schema(api):
        original = api('/api/data/schema', {'root': str(fixture.root)})
        plan = api(
            '/api/data/schema/prepare',
            {
                'root': str(fixture.root),
                'source': original['source'],
                'beforeSource': original['source'],
                'beforeRevision': original['revision'],
                'operationId': uid(),
            },
        )
        api('/api/data/schema/install', {'operationId': plan['operationId'], 'planId': plan['planId']})

    fixture.local(schema)
    shared = fixture.open()
    shared_ref = fixture.call('navigation/ref', {'sessionId': shared['sessionId']})['reference']
    other = fixture.replace_body(
        'Other',
        '白云山',
        '= 章节 <章>\n\n#link("' + shared_ref + '")[稳定回链]\n#link("../Shared/Shared.typ")[路径回链]',
        aliases=('OnlySchemaName', '重名'),
    )
    other_ref = fixture.call('navigation/ref', {'sessionId': other['sessionId']})['reference']
    secret = fixture.replace_body(
        'Secret', '山', 'SECRET_BODY_NOT_A_GRAPH_PREVIEW', aliases=('山南路', '重名')
    )
    secret_ref = fixture.call('navigation/ref', {'sessionId': secret['sessionId']})['reference']
    body = (
        '白云山南路 OnlySchemaName 重名 章节 章\n\n#link("'
        + other_ref
        + '#%E7%AB%A0")[*保持显示😀文字*]\n#link("../Other/Other.typ")[相对原文]\n#link("'
        + secret_ref
        + '")[隐藏目标]\n#link("file:///D:/authored/keep.typ#%E7%AB%A0")[*原作者文件地址*]'
    )
    body += '\n#link("' + other_ref + '#lost")[失效一]\n#link("' + other_ref + '#lost")[失效二]'
    shared = fixture.replace_body('Shared', '当前笔记', body)
    fixture.policy(
        lambda users: users['alice']['grants']['Secret'].update(fields={'core/aliases': {'read': True}})
    )

    def readonly_other(users):
        for user in users.values():
            grant = user.get('grants', {}).get('Other')
            if grant:
                grant['write'] = False
                for field in grant.get('fields', {}).values():
                    field['write'] = False

    fixture.policy(readonly_other)
    fixture.snapshot_policy()
    fixture.close()
    fixture.config['files']['Other']['editable'] = False
    return fixture.manifest(
        refs={'Shared': shared_ref, 'Other': other_ref, 'Secret': secret_ref},
        sources={'Shared': shared['source'], 'Other': other['source'], 'Secret': secret['source']},
    )


def library_setup(fixture):
    order_refs = {}

    def provision_order(api):
        order_refs['parent'] = api(
            '/api/navigation/capture', {'root': str(fixture.root), 'path': str(fixture.root / 'Shared')}
        )['targetRef']
        order_refs['hidden'] = api(
            '/api/navigation/capture', {'root': str(fixture.root), 'path': str(fixture.root / 'Secret')}
        )['targetRef']
        for name in ['Order-A', 'Order-B']:
            child = created_document(
                api(
                    '/api/note/create',
                    {
                        'root': str(fixture.root),
                        'parent': str(fixture.root / 'Shared'),
                        'name': name,
                        'operationId': uid(),
                    },
                )
            )
            order_refs[name] = api(
                '/api/navigation/capture',
                {'root': str(fixture.root), 'path': str(Path(child['path']).parent)},
            )['targetRef']
        fixture.config['directories'] = {
            'order-parent': {
                'path': 'Shared',
                'title': 'Author order parent',
                'reference': order_refs['parent'],
            },
            'hidden-order-parent': {
                'path': 'Secret',
                'title': 'Hidden order parent',
                'reference': order_refs['hidden'],
            },
        }

    fixture.local(provision_order)
    fixture.tokens['executor'] = secrets.token_urlsafe(32)

    def grants(users):
        users['alice']['library'] = {
            **{r: {'read': True, 'write': True} for r in fixture.ROLES},
            'styleUse': True,
            'reorderNodes': True,
        }
        users['alice']['navigation'] = {'directories': ['order-parent']}
        users['alice']['grants']['Shared'].update(
            office={'export': True, 'download': True}, query={'products': {'body': True}}
        )
        users['alice']['grants']['Other'].update(query={'products': {'body': True}})
        users['reader']['library'] = {'schema': {'read': True, 'write': False}, 'styleUse': False}
        users['bob'].update(grants={}, library={'style': {'read': True, 'write': True}, 'styleUse': False})
        users['executor'] = {
            'enabled': True,
            'tokenSha256': digest(fixture.tokens['executor']),
            'grants': {'Shared': {'read': True}},
            'library': {'styleUse': True},
        }

    fixture.policy(grants)
    fixture.snapshot_policy()
    return fixture.manifest(docs=fixture.docs, orderRefs=order_refs)


def media_setup(fixture):
    fixture.prepare_media(query=True)

    def grant(users):
        users['bob']['grants'] = {'Shared': users['bob']['grants']['Shared']}
        users['alice']['grants']['Shared'].update(
            fields={'tasks/status': {'read': True}}, query={'products': {'title': True}}
        )

    fixture.policy(grant)
    hidden = (
        'weftext-resource://'
        + fixture.assets['image']['resource'].split('://', 1)[1].split('/')[0]
        + '/'
        + uid()
    )
    doc = fixture.open()
    source = (
        doc['source']
        + '\n#link("'
        + fixture.assets['image']['resource']
        + '")[MEDIA_STABLE_IMAGE]\n#link("'
        + fixture.assets['pdf']['resource']
        + '#page=2")[MEDIA_PDF_LINK]\n#link("'
        + hidden
        + '")[HIDDEN_MEDIA_LINK]\n'
    )
    fixture.save(doc, source)
    fixture.snapshot_policy()
    return fixture.manifest(
        docs=fixture.docs,
        assets=fixture.assets,
        hidden=hidden,
        savedSource=source,
        payloads={a: base64.b64encode(b).decode() for a, (_, b) in fixture.payloads.items()},
    )


def media_trash(fixture, manifest):
    def readonly(users):
        for user in users.values():
            grant = user.get('grants', {}).get('Shared')
            if grant is not None:
                grant.update(write=False)
                grant.pop('annotations', None)
                grant.pop('office', None)
                for field in grant.get('fields', {}).values():
                    field['write'] = False

    fixture.policy(readonly)
    fixture.snapshot_policy()

    def trash(api):
        receipt = fixture.operation_local(api, {'kind': 'trashNode', 'source': str(fixture.root / 'Shared')})
        target = Path(receipt['path'])
        fixture.config['files']['Shared'].update(
            path=(target / 'Shared.typ').relative_to(fixture.root).as_posix(),
            editable=False,
            importable=False,
            lifecycle='trash',
            expectedNode=fixture.config['resources']['image']['expectedOwner'],
        )
        for resource in fixture.config['resources'].values():
            resource.update(
                path=(target / Path(resource['path']).name).relative_to(fixture.root).as_posix(),
                lifecycle='trash',
            )

    fixture.local(trash)
    manifest['config'] = fixture.config
    return manifest


def navigation_registry_setup(fixture):
    source = fixture.open()['source']
    fixture.snapshot_policy()
    return fixture.manifest(source=source, reference=fixture.visible_ref)


def node_fragments_setup(fixture):
    other, other_ref = fixture.labelled(
        '😀 before\n\n= Target heading <target>\n\n= 中文标题 <章节一>\n\n= First duplicate <duplicate>\n\n= Second duplicate <duplicate>\n\n#if false [= Hidden <not-executed>]\n\n'
        + '#link("PLACEHOLDER")[当前个人标签]',
        resource='Other',
    )
    other, other_ref = fixture.labelled(
        other['source'].split('\n', 1)[1].replace('PLACEHOLDER', other_ref + '#personal'), resource='Other'
    )
    secret, secret_ref = fixture.labelled('= Secret target <secret>', resource='Secret')
    origin, origin_ref = fixture.labelled('= Origin heading <home>')
    links = [
        ('去中文编码', other_ref + '#%E7%AB%A0%E8%8A%82%E4%B8%80'),
        ('去中文字面', other_ref + '#章节一'),
        ('去标准目标', other_ref + '#target'),
        ('去缺失', other_ref + '#missing'),
        ('去歧义', other_ref + '#duplicate'),
        ('去未执行', other_ref + '#not-executed'),
        ('去空片段', other_ref + '#'),
        ('去坏编码', other_ref + '#%'),
        ('去非法UTF8', other_ref + '#%FF'),
        ('去多井号', other_ref + '#one#two'),
        ('去个人标签', other_ref + '#personal'),
        ('当前本篇定位', origin_ref + '#home'),
        ('隐藏目标', secret_ref + '#secret'),
    ]
    body = '= Origin heading <home>\n\n' + '\n\n'.join(
        ('#link(' + json.dumps(ref, ensure_ascii=False) + ')[' + label + ']' for label, ref in links)
    )
    origin, origin_ref = fixture.labelled(body)
    return fixture.manifest(
        refs={'Shared': origin_ref, 'Other': other_ref, 'Secret': secret_ref},
        sources={'Shared': origin['source'], 'Other': other['source'], 'Secret': secret['source']},
    )


def node_fragments_move(fixture, manifest):
    def move(api):
        plan = api(
            '/api/operations/prepare',
            {
                'root': str(fixture.root),
                'operationId': uid(),
                'intent': {'kind': 'renameNode', 'source': str(fixture.root / 'Other'), 'name': 'Moved'},
            },
        )
        receipt = api(
            '/api/operations/commit', {'operationId': plan['operationId'], 'planId': plan['planId']}
        )
        require_equal(receipt['status'], 'committed')
        fixture.config['files']['Other']['path'] = 'Moved/Moved.typ'

    fixture.local(move)
    manifest['config'] = fixture.config
    return manifest


def owner_backup_setup(fixture):
    fixture.enable_backup()
    fixture.policy(lambda users: users['reader'].update(ownerBackup={'read': True}))
    bob = fixture.open(actor='bob')
    fixture.call(
        'draft',
        {
            'sessionId': bob['sessionId'],
            'baseId': bob['baseId'],
            'inputId': uid(),
            'source': bob['source'] + '\nBOB_PRIVATE_BACKUP_DRAFT',
        },
        'bob',
    )
    fixture.call('close', {'sessionId': bob['sessionId']}, 'bob')
    (fixture.root / 'raw-backup.bin').write_bytes(b'RAW_BACKUP_CONTENT' + os.urandom(150000))
    (fixture.root / 'empty-backup-directory').mkdir()
    fixture.snapshot_policy()
    source = fixture.open()['source']
    return fixture.manifest(source=source, spool=str(fixture.spool))


def resource_collections_setup(fixture):
    fixture.prepare_collections(query=True)
    other = fixture.call('navigation/ref', {'sessionId': fixture.open('Other')['sessionId']})['nodeRef']
    fixture.snapshot_policy()
    fixture.close()
    fixture.config['resourceCollections']['other-assets'] = {
        'owner': 'Other',
        'expectedOwner': other,
        'title': 'Other attachments',
    }
    fixture.start()

    def grant(users):
        users['alice']['resourceCollections']['other-assets'] = {
            'read': True,
            'download': True,
            'import': True,
        }
        users['reader']['grants'] = {}
        users['reader']['resourceCollections'] = {'attachments': {'read': True}}

    fixture.policy(grant)
    initial, _, _ = fixture.import_asset('initial.png')
    HostedOfficeFixture.import_slot(fixture)
    fixture.snapshot_policy()
    fixture.close()
    fixture.config['resourceCollections']['imported-assets'] = {
        'owner': 'Imported',
        'fromImportSlot': True,
        'title': 'Imported resources',
    }
    fixture.config['files']['Imported']['inputs'] = ['imported-assets/*']
    fixture.start()

    def bridge(users):
        users['alice']['resourceCollections']['imported-assets'] = {
            'read': True,
            'download': True,
            'import': True,
        }
        users['reader']['resourceCollections']['imported-assets'] = {'read': True}

    fixture.policy(bridge)
    fixture.snapshot_policy()
    return fixture.manifest(
        docs=fixture.docs,
        initial=initial,
        png=base64.b64encode(tiny_png()).decode(),
        docx=base64.b64encode(image_docx()).decode(),
        savedSource=(fixture.root / 'Shared/Shared.typ').read_text('utf-8'),
    )


def resource_collections_trash(fixture, manifest):
    def readonly(users):
        for user in users.values():
            if 'attachments' in user.get('resourceCollections', {}):
                user['resourceCollections']['attachments']['import'] = False
            grant = user.get('grants', {}).get('Shared')
            if grant is not None:
                grant.update(write=False)
                grant.pop('annotations', None)
                grant.pop('office', None)
                for field in grant.get('fields', {}).values():
                    field['write'] = False

    fixture.policy(readonly)
    fixture.snapshot_policy()

    def trash(api):
        receipt = fixture.operation_local(api, {'kind': 'trashNode', 'source': str(fixture.root / 'Shared')})
        target = Path(receipt['path'])
        fixture.config['files']['Shared'].update(
            path=(target / 'Shared.typ').relative_to(fixture.root).as_posix(),
            editable=False,
            importable=False,
            lifecycle='trash',
            expectedNode=fixture.config['resourceCollections']['attachments']['expectedOwner'],
        )
        fixture.config['resourceCollections']['attachments']['lifecycle'] = 'trash'

    fixture.local(trash)
    manifest['config'] = fixture.config
    return manifest


def scopes_setup(fixture):
    fixture.prepare_scopes()

    def rights(users):
        users['alice']['grants'] = {
            k: {
                'read': True,
                'write': True,
                'fields': {'tasks/status': {'read': True}},
                'query': {'definitions': True, 'definitionHistory': True},
                'office': {'export': True, 'download': True},
            }
            for k in ['Shared', 'Other', 'Child']
        }
        users['alice']['queryScopes'] = {'directories': ['root', 'shared', 'empty'], 'trash': True}
        users['fields']['queryScopes'] = {'directories': ['root', 'shared', 'empty'], 'trash': True}
        users['fieldreader']['queryScopes'] = {'directories': [], 'trash': False}

    fixture.policy(rights)
    fixture.snapshot_policy()
    first = fixture.add_definition(
        fixture.scope_plan(fixture.refs['shared'], False), label='weftext-query-scope'
    )
    fixture.add_definition(
        fixture.scope_plan(fixture.refs['root']), label='weftext-query-scope', key=first['definition']['key']
    )
    fixture.definition = first
    fixture.snapshot_policy()
    return fixture.manifest(refs=fixture.refs, docs=fixture.docs, definition=fixture.definition)


def scopes_trash(fixture, manifest):
    fixture.refs = manifest['refs']
    fixture.trash_shared()
    fixture.definition = manifest['definition']
    fixture.snapshot_policy()
    return fixture.manifest(refs=fixture.refs, docs=fixture.docs, definition=fixture.definition)


def scopes_replace(fixture, manifest):
    fixture.refs = manifest['refs']
    original = fixture.root / 'Empty'
    held = fixture.root / 'OwnedHeldEmpty'
    require(
        original.resolve().is_relative_to(fixture.root)
        and held.resolve().is_relative_to(fixture.root)
        and not held.exists(),
        'Replacement paths must belong to the owned fixture',
    )
    original.rename(held)
    shutil.copytree(held, original)
    fixture.definition = manifest['definition']
    fixture.snapshot_policy()
    return fixture.manifest(refs=fixture.refs, docs=fixture.docs, definition=fixture.definition)


def structure_setup(fixture):
    fixture.prepare_structure()

    def provision(api):
        for key in ['Builtin', 'CopyTree', 'Late', 'Storage', 'Fence', 'Opaque', 'Revoke', 'ActorLate']:
            fixture.config['structureSlots'][key] = {
                'parent': 'root',
                'namePolicy': {'kind': 'fixed', 'name': key},
            }
            fixture.config['files'][key] = {'path': key + '/' + key + '.typ', 'title': key, 'editable': True}
        fixture.config['structureSlots']['Created']['types'] = ['tasks/task']
        doc = api('/api/open', {'root': str(fixture.root), 'path': str(fixture.root / 'Shared/Shared.typ')})
        source = doc['source'] + '\n模板参数槽😀\n#image("模板资源.png",width:20pt)\n'
        api(
            '/api/save',
            {'sessionId': doc['sessionId'], 'baseId': doc['baseId'], 'source': source, 'operationId': uid()},
        )
        doc = api('/api/open', {'root': str(fixture.root), 'path': doc['path']})
        imported = api(
            '/api/resources/prepare-import',
            {
                'sessionId': doc['sessionId'],
                'name': '模板资源.png',
                'bytes': base64.b64encode(tiny_png()).decode(),
                'operationId': uid(),
            },
        )
        api('/api/operations/commit', {'operationId': imported['operationId'], 'planId': imported['planId']})
        context = dict(
            sessionId=doc['sessionId'],
            baseId=doc['baseId'],
            source=doc['source'],
            serial=0,
            path=doc['path'],
            root=str(fixture.root),
            nodeId=doc['nodeId'],
            workspaceId=doc['workspaceId'],
            dirty=False,
        )
        marker = '模板参数槽😀'
        start = source.index(marker)
        registration = api(
            '/api/knowledge/prepare',
            {
                'operationId': uid(),
                'context': context,
                'intent': {
                    'kind': 'templateRegister',
                    'title': '准确原生模板',
                    'parameters': [
                        {
                            'name': 'body',
                            'kind': 'markup',
                            'from': units(source[:start]),
                            'to': units(source[: start + len(marker)]),
                        }
                    ],
                },
            },
        )
        api(
            '/api/operations/commit',
            {
                'operationId': registration['operationId'],
                'planId': registration['planId'],
                'context': context,
            },
        )
        fixture.config['structureTemplates'] = {
            'registered': {'source': 'Shared', 'templateId': registration['preview']['templateAfter']['id']}
        }
        fixture.config['resourceCollections'] = {
            'template-assets': {
                'owner': 'Template',
                'fromStructureSlot': True,
                'title': 'Created template assets',
            }
        }
        fixture.config['files']['Template']['inputs'] = ['template-assets/*']

    fixture.local(provision)
    sources = {
        key: {
            'rename': True,
            'move': True,
            'trash': True,
            'restore': True,
            'copy': True,
            'template': True,
            'treeRead': True,
            'treeExport': True,
        }
        for key in ['Shared', 'Other', 'Renamed', 'Moved', 'Restored']
    }
    for key in ['Storage', 'Fence']:
        sources[key] = {'rename': True}
    destinations = {key: {'create': True, 'receive': True} for key in fixture.config['structureSlots']}

    def grant(users):
        for key in fixture.config['structureSlots']:
            users['alice']['grants'][key] = {'read': True, 'write': True, 'history': True}
        users['alice']['grants']['Created']['fields'] = {'tasks/status': {'read': True, 'write': True}}
        users['alice']['library'] = {'schema': {'read': True}}
        users['alice']['structure'] = {'sources': sources, 'destinations': destinations}
        users['alice']['resourceCollections'] = {'template-assets': {'read': True, 'download': True}}
        users['reader']['grants']['Opaque'] = {'read': True}
        users['bob']['structure'] = {'destinations': {'Opaque': {'create': True}}, 'sources': {}}

    fixture.policy(grant)
    fixture.snapshot_policy()
    docs = {key: fixture.open(key) for key in ['Shared', 'Other']}
    refs = {
        key: fixture.call('navigation/ref', {'sessionId': doc['sessionId']})['reference']
        for key, doc in docs.items()
    }
    return fixture.manifest(sources={key: doc['source'] for key, doc in docs.items()}, refs=refs)


FIXTURES = {
    'citations_outputs': (
        HostedCitationsOutputsFixture,
        {
            'setup': citations_outputs_setup,
        },
    ),
    'content_import': (
        HostedContentImportFixture,
        {
            'setup': content_import_setup,
        },
    ),
    'knowledge_links': (
        HostedKnowledgeLinksFixture,
        {
            'setup': knowledge_links_setup,
        },
    ),
    'library': (
        HostedLibraryFixture,
        {
            'setup': library_setup,
        },
    ),
    'media': (
        HostedMediaFixture,
        {
            'setup': media_setup,
            'trash': media_trash,
        },
    ),
    'navigation_registry': (
        HostedNavigationRegistryFixture,
        {
            'setup': navigation_registry_setup,
        },
    ),
    'node_fragments': (
        HostedNavigationFragmentsFixture,
        {
            'setup': node_fragments_setup,
            'move': node_fragments_move,
        },
    ),
    'owner_backup': (
        HostedOwnerBackupFixture,
        {
            'setup': owner_backup_setup,
        },
    ),
    'resource_collections': (
        HostedResourceCollectionsFixture,
        {
            'setup': resource_collections_setup,
            'trash': resource_collections_trash,
        },
    ),
    'scopes': (
        HostedScopesFixture,
        {
            'setup': scopes_setup,
            'trash': scopes_trash,
            'replace': scopes_replace,
        },
    ),
    'structure': (
        HostedStructureFixture,
        {
            'setup': structure_setup,
        },
    ),
}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('scenario', choices=FIXTURES)
    parser.add_argument('phase')
    parser.add_argument('executable', type=Path)
    parser.add_argument('evidence', type=Path)
    args = parser.parse_args()
    fixture_type, phases = FIXTURES[args.scenario]
    if args.phase not in phases:
        parser.error(f'Unknown {args.scenario} fixture phase: {args.phase}')

    out = args.evidence.resolve(strict=True)
    fixture_folder = out / 'fixture'
    manifest_path = out / 'fixture.json'
    provision = phases[args.phase]
    if args.phase == 'setup':
        require(not manifest_path.exists(), 'Fixture manifest must be new')
        with fixture_type.create(args.executable, fixture_folder) as fixture:
            manifest = provision(fixture)
    else:
        manifest = json.loads(manifest_path.read_text('utf-8'))
        with fixture_type.resume(args.executable, fixture_folder, manifest) as fixture:
            manifest = provision(fixture, manifest)

    fixture.write_config()
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False), 'utf-8')


if __name__ == '__main__':
    main()
