import hashlib
import json
from pathlib import Path
import tempfile
import unittest
import zipfile

import engine_build
import hosted_device_runner


class ArtifactReadback(unittest.TestCase):
    def test_font_must_be_the_uncompressed_original_apk_member_and_absent_from_elf(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            font = b"schema-qualified test font bytes"
            leaf = "Example.otf"
            facts = {leaf: {"bytes": len(font), "sha256": hashlib.sha256(font).hexdigest()}}
            (root / "fonts").mkdir()
            (root / "fonts" / leaf).write_bytes(font)
            binary = root / "binary"
            binary.write_bytes(b"unrelated synthetic ELF bytes")
            engine_build.reject_embedded_fonts(binary, root, facts)
            binary.write_bytes(b"header " + font + b" footer")
            with self.assertRaisesRegex(ValueError, "embeds"):
                engine_build.reject_embedded_fonts(binary, root, facts)
            apk = root / "fixture.apk"
            member = "assets/weftext/fonts/" + leaf
            with zipfile.ZipFile(apk, "w") as archive:
                archive.writestr(member, font)
            engine_build.verify_compiler_fonts(apk, facts)
            with zipfile.ZipFile(apk, "w", compression=zipfile.ZIP_DEFLATED) as archive:
                archive.writestr(member, font)
            with self.assertRaisesRegex(ValueError, "compressed"):
                engine_build.verify_compiler_fonts(apk, facts)

    def test_cargo_qualifies_the_original_emitted_worker_path(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            manifest = root / "crates/weftext-frozen-worker-ffi/Cargo.toml"
            release = root / "target/x86_64-linux-android/release"
            worker = release / "deps" / engine_build.LIBRARY
            log = root / "cargo.log"
            artifact = {"reason": "compiler-artifact", "manifest_path": str(manifest),
                        "target": {"name": "weftext_frozen_worker_ffi"},
                        "filenames": [str(worker)], "fresh": False}
            def write():
                log.write_text("\n".join(map(json.dumps, (
                    {"reason": "compiler-artifact", "manifest_path": str(root / "other/Cargo.toml"),
                     "filenames": [str(root / engine_build.LIBRARY)]},
                    artifact, {"reason": "build-finished", "success": True}))), encoding="utf-8")
            write()
            self.assertEqual(engine_build.cargo_library(log, manifest, release), worker)
            artifact["fresh"] = True
            write()
            with self.assertRaisesRegex(ValueError, "stale"):
                engine_build.cargo_library(log, manifest, release)
            artifact["fresh"] = False
            artifact["filenames"] = [str(root / engine_build.LIBRARY)]
            write()
            with self.assertRaisesRegex(ValueError, "out-of-tree"):
                engine_build.cargo_library(log, manifest, release)

    def test_a_missing_elf_and_a_real_oversize_elf_are_distinguished(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            binary = root / engine_build.LIBRARY
            args = (binary, 62, root / "readelf", {}, root / "elf.log")
            with self.assertRaisesRegex(ValueError, "absent"):
                engine_build.qualify_elf(*args)
            binary.write_bytes(b"small")
            with self.assertRaisesRegex(ValueError, "size 5 is outside"):
                engine_build.qualify_elf(*args)

    def test_engine_runtime_requires_every_original_worker_identity_and_death(self):
        observations = [
            {"case": case, "kind": kind, "ownerPid": 42, "ownerUid": 12000,
             "workerPid": 43 + index, "workerUid": 99000 + index, "bytes": 17,
             "sha256": "a" * 64, "terminated": True}
            for index, (case, kind) in enumerate(hosted_device_runner.ENGINE_CASES.items())
        ]

        def report():
            return {"testNames": list(hosted_device_runner.ENGINE_TESTS),
                    "statusEvents": [{"code": 2, "values": {"weftextEngineWorker": json.dumps(fact)}}
                                     for fact in observations]}

        self.assertEqual(hosted_device_runner.engine_worker_facts(report()), observations)
        observations[0]["terminated"] = False
        with self.assertRaises(ValueError):
            hosted_device_runner.engine_worker_facts(report())
        observations[0]["terminated"] = True
        observations[0]["workerUid"] = observations[0]["ownerUid"]
        with self.assertRaises(ValueError):
            hosted_device_runner.engine_worker_facts(report())
        observations[0]["workerUid"] = 99000
        observations.pop()
        with self.assertRaises(ValueError):
            hosted_device_runner.engine_worker_facts(report())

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
