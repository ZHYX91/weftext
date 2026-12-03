"""Synthetic native tag packages shared by the HTTP and browser checks."""
import hashlib
import io
import json
from pathlib import Path
import sys
import uuid
import zipfile


def native_tags(schema, count=3, mutate=None):
    """A real complete upload, with no foreign Core records or claimed custody."""
    workspace, node = str(uuid.uuid4()), str(uuid.uuid4())
    ids = [str(uuid.uuid4()) for _ in range(count)]
    document = {'version': 2, 'tags': [dict(tagId=tag, displayName='同名/path',
        parentTagId=ids[index - 1] if index else None) for index, tag in enumerate(ids)]}
    if mutate:
        mutate(document)
    leaf = f'weftext-tag://{workspace}/{ids[-1]}'
    source = (f'#metadata((id: "{node}", types: ("person",), tags: ((ref: "{leaf}",), '
              f'(text: "{leaf}",)))) <weftext>\n原始引用文字保留😀\n')
    files = {'.weftext-schema.json': schema.encode(),
             '.weftext-tags.json': json.dumps(document, ensure_ascii=False).encode(),
             'Imported/Imported.typ': source.encode()}
    roles = {'.weftext-schema.json': {'role': 'schema'},
             '.weftext-tags.json': {'role': 'tags'},
             'Imported/Imported.typ': {'role': 'source', 'nodeId': node}}
    manifest = dict(format='weftext.native-package', version=2, packageId=str(uuid.uuid4()),
        workspaceId=workspace, scope='library', schemaPath='.weftext-schema.json', losses=[],
        entries={name: {**roles[name], 'bytes': len(value),
                       'sha256': hashlib.sha256(value).hexdigest()} for name, value in files.items()})
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, 'w', zipfile.ZIP_DEFLATED) as archive:
        archive.writestr('manifest.json', json.dumps(manifest))
        for name, value in files.items():
            archive.writestr(name, value)
    return buffer.getvalue(), document, manifest, source


def write_scale_packages(directory):
    schema = (directory / 'schema.json').read_text(encoding='utf-8')
    for count in (5000, 5001):
        payload, tree, manifest, source = native_tags(schema, count)
        (directory / f'chain-{count}.weftext').write_bytes(payload)
        original = {'tree': tree, 'manifest': manifest, 'source': source}
        (directory / f'original-{count}.json').write_text(json.dumps(original, ensure_ascii=False), encoding='utf-8')


if __name__ == '__main__':
    write_scale_packages(Path(sys.argv[1]))
