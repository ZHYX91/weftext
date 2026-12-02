import hashlib
from pathlib import Path
import tempfile
import unittest
import zipfile

import engine_build


class ArtifactReadback(unittest.TestCase):
    def test_decoded_symbols_reject_a_second_jni_or_worker_export(self):
        declarations = """\
     4: 0000 128 FUNC GLOBAL DEFAULT   12 JNI_OnLoad
     5: 0128  48 FUNC GLOBAL DEFAULT   12 weftext_frozen_worker_v1
     6: 0129  48 FUNC LOCAL  HIDDEN    12 weftext_worker_android_register
     7: 0000   0 FUNC GLOBAL DEFAULT  UND read@LIBC
"""
        self.assertEqual(engine_build.exports(declarations), engine_build.EXPORTS)
        duplicate = declarations + " 8: 0128 48 FUNC GLOBAL DEFAULT 12 Java_dispatch\n"
        self.assertNotEqual(engine_build.exports(duplicate), engine_build.EXPORTS)

    def test_packaged_both_abis_and_assets_must_match_original_members(self):
        expected = {}
        with tempfile.TemporaryDirectory() as directory:
            apk = Path(directory) / "fixture.apk"
            with zipfile.ZipFile(apk, "w") as archive:
                for abi in engine_build.ABIS:
                    data = abi.encode()
                    archive.writestr(f"lib/{abi}/{engine_build.LIBRARY}", data)
                    expected[abi] = {"bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()}
                archive.writestr("assets/default-style.typ", b"original style")
            actual = engine_build.verify_packaged(apk, "lib", expected)
            self.assertEqual(actual, {abi: fact["sha256"] for abi, fact in expected.items()})
            engine_build.verify_fixture_assets(
                apk, {"default-style.typ": hashlib.sha256(b"original style").hexdigest()})
            with self.assertRaises(ValueError):
                engine_build.verify_fixture_assets(
                    apk, {"default-style.typ": hashlib.sha256(b"substituted").hexdigest()})
            expected["arm64-v8a"]["sha256"] = hashlib.sha256(b"substituted").hexdigest()
            with self.assertRaises(ValueError):
                engine_build.verify_packaged(apk, "lib", expected)


if __name__ == "__main__":
    unittest.main()
