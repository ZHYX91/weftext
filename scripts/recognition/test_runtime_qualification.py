"""Private native qualification reuse over small, self-created tool fixtures."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

import worker


class QualificationTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory(prefix='weftext-runtime-qualification-')
        self.addCleanup(self.directory.cleanup)
        self.base = Path(self.directory.name)
        self.root = self.base / 'runtime'
        self.root.mkdir()
        source = self.base / 'source'
        fake_worker = source / 'scripts/recognition/worker.py'
        fake_worker.parent.mkdir(parents=True)
        fake_worker.write_text('# owned fixture', encoding='utf-8')
        self.enterContext(patch.object(worker, '__file__', str(fake_worker)))
        self.contents = {'venv/Lib/site-packages/fixture.py': b'original',
                         'tesseract/tesseract.exe': b'fixed-native-tool',
                         'tessdata/eng.traineddata': b'fixed-model'}
        for name, data in self.contents.items():
            path = self.root / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
        sha = lambda name: hashlib.sha256(self.contents[name]).hexdigest()
        lock = {'packages': [{'runtimeFiles': {'fixture.py': {'sha256': sha('venv/Lib/site-packages/fixture.py')}}}],
                'tesseract': {'binarySha256': sha('tesseract/tesseract.exe'),
                              'files': {'tesseract.exe': {'sha256': sha('tesseract/tesseract.exe')}}},
                'models': {'files': {'eng': {'sha256': sha('tessdata/eng.traineddata')}}}}
        lock_bytes = json.dumps(lock).encode()
        lock_path = source / 'resources/recognition/runtime-lock.json'
        lock_path.parent.mkdir(parents=True)
        lock_path.write_bytes(lock_bytes)
        manifest = {'version': 1, 'python': {'path': sys.executable, 'version': sys.version.split()[0]},
                    'runtimeLockSha256': hashlib.sha256(lock_bytes).hexdigest(),
                    'tesseract': {'path': str(self.root / 'tesseract/tesseract.exe'),
                                  'sha256': sha('tesseract/tesseract.exe'), 'version': 'TEST'},
                    'models': {'eng': {'path': str(self.root / 'tessdata/eng.traineddata'),
                                       'sha256': sha('tessdata/eng.traineddata'), 'version': 'TEST'}},
                    'pdfium': {'version': 'TEST'}, 'pillow': {'version': 'TEST'}}
        (self.root / 'installation.json').write_text(json.dumps(manifest), encoding='utf-8')

    def test_native_metadata_reuses_only_unchanged_versioned_inputs(self):
        with patch.object(worker.hashlib, 'file_digest', wraps=hashlib.file_digest) as hashed:
            with worker.RuntimeQualification(self.root, ['eng']) as selected:
                self.assertEqual(hashed.call_count, 3)
                selected.check()
                selected.check()
                self.assertEqual(hashed.call_count, 3)
                proof = selected.proof
            self.assertEqual(hashed.call_count, 3)
            hashed.reset_mock()
            with worker.RuntimeQualification(self.root, ['eng'], proof) as selected:
                actual = selected.proof
                for key in ('rootIdentity', 'manifestSha256', 'runtimeLockSha256'):
                    self.assertEqual(actual[key], proof[key])
                self.assertEqual(set(actual['files']), set(self.contents))
                self.assertEqual(set(proof['files']), set(self.contents))
                observations = []
                for name, contents in self.contents.items():
                    prior, current = proof['files'][name], actual['files'][name]
                    wanted = hashlib.sha256(contents).hexdigest()
                    self.assertEqual(prior['sha256'], wanted)
                    self.assertEqual(current['sha256'], wanted)
                    before, after = prior['stamp'], current['stamp']
                    reusable = after['nativeChangeVersion'] is not None and before == after
                    observations.append({
                        'nativeVersionAvailable': after['nativeChangeVersion'] is not None,
                        'changedFields': sorted(key for key in set(before) | set(after)
                                                if before.get(key) != after.get(key)),
                        'reused': reusable,
                    })
                requalified = sum(not item['reused'] for item in observations)
                print(json.dumps({'nativeQualification': observations,
                                  'reusedFiles': len(observations) - requalified,
                                  'requalifiedFiles': requalified}), flush=True)
                self.assertEqual(hashed.call_count, requalified)
                selected.check()
                self.assertEqual(hashed.call_count, requalified)
            self.assertEqual(hashed.call_count, requalified)

    def test_stable_native_version_policy_reuses_qualified_content(self):
        # This narrow policy test injects stable metadata; it is not a claim
        # that the host filesystem supplies a usable native change version.
        original_stamp = worker.RuntimeQualification.stamp
        snapshots = {}
        def stable_metadata(selected, stream):
            actual = original_stamp(selected, stream)
            identity = (actual['volume'], actual['fileId'])
            return snapshots.setdefault(identity, {**actual, 'nativeChangeVersion': 'fixture-version'})
        with patch.object(worker.RuntimeQualification, 'stamp', stable_metadata):
            with patch.object(worker.hashlib, 'file_digest', wraps=hashlib.file_digest) as hashed:
                with worker.RuntimeQualification(self.root, ['eng']) as selected:
                    self.assertEqual(hashed.call_count, 3)
                    proof = selected.proof
                self.assertEqual(hashed.call_count, 3)
                hashed.reset_mock()
                with worker.RuntimeQualification(self.root, ['eng'], proof) as selected:
                    self.assertEqual(hashed.call_count, 0)
                    self.assertEqual(selected.proof, proof)
                self.assertEqual(hashed.call_count, 0)

    def test_same_size_rewrite_with_restored_mtime_invalidates_the_native_proof(self):
        with worker.RuntimeQualification(self.root, ['eng']) as selected:
            proof = selected.proof
        path = self.root / 'venv/Lib/site-packages/fixture.py'
        original = path.stat()
        path.write_bytes(b'changed!')
        os.utime(path, ns=(original.st_atime_ns, original.st_mtime_ns))
        with self.assertRaisesRegex(worker.Refusal, 'runtime-file-changed'):
            with worker.RuntimeQualification(self.root, ['eng'], proof):
                self.fail('A same-size changed dependency was accepted')

    def test_unknown_native_change_version_requalifies_instead_of_guessing_unchanged(self):
        original_stamp = worker.RuntimeQualification.stamp
        def unversioned(selected, stream):
            return {**original_stamp(selected, stream), 'nativeChangeVersion': None}
        with patch.object(worker.RuntimeQualification, 'stamp', unversioned):
            with worker.RuntimeQualification(self.root, ['eng']) as selected:
                proof = selected.proof
            with patch.object(worker.hashlib, 'file_digest', wraps=hashlib.file_digest) as hashed:
                with worker.RuntimeQualification(self.root, ['eng'], proof):
                    self.assertEqual(hashed.call_count, 3)

    def test_replaced_file_identity_cannot_inherit_an_old_qualification(self):
        with worker.RuntimeQualification(self.root, ['eng']) as selected:
            proof = selected.proof
        path = self.root / 'venv/Lib/site-packages/fixture.py'
        path.rename(path.with_suffix('.original'))
        path.write_bytes(b'changed!')
        with self.assertRaisesRegex(worker.Refusal, 'runtime-file-changed'):
            with worker.RuntimeQualification(self.root, ['eng'], proof):
                self.fail('A different file inherited original qualification')

    def test_runtime_directory_link_is_rejected_without_reading_its_contents(self):
        actual = self.root / 'venv/Lib/site-packages'
        retained = self.root / 'venv/Lib/retained-packages'
        actual.rename(retained)
        if os.name == 'nt':
            result = subprocess.run(['cmd.exe', '/d', '/c', 'mklink', '/J', str(actual), str(retained)],
                                    stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=5)
            self.assertEqual(result.returncode, 0, result.stderr)
        else:
            actual.symlink_to(retained, target_is_directory=True)
        with self.assertRaisesRegex(worker.Refusal, 'runtime-path'):
            with worker.RuntimeQualification(self.root, ['eng']):
                self.fail('An unqualified directory link was followed')
        self.assertEqual((retained / 'fixture.py').read_bytes(), b'original')

    def test_live_native_qualification_blocks_dependency_write_and_replacement(self):
        path = self.root / 'venv/Lib/site-packages/fixture.py'
        if os.name == 'nt':
            with worker.RuntimeQualification(self.root, ['eng']):
                with self.assertRaises(OSError):
                    path.write_bytes(b'changed!')
                with self.assertRaises(OSError):
                    path.rename(path.with_suffix('.moved'))
        else:
            with self.assertRaisesRegex(worker.Refusal, 'runtime-changed-during-job'):
                with worker.RuntimeQualification(self.root, ['eng']) as selected:
                    path.write_bytes(b'changed!')
                    selected.check()


if __name__ == '__main__':
    unittest.main()
