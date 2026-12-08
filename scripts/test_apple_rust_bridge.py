"""Portable tests for the separate Apple Rust bridge build qualification."""
import json
from pathlib import Path
import struct
import tempfile
import unittest
from unittest.mock import patch

import apple_rust_bridge as bridge


def object_bytes(native_platform, major):
    version = struct.pack("<6I", 0x32, 24, native_platform, major << 16, 0, 0)
    return struct.pack("<8I", 0xFEEDFACF, 0x0100000C, 0, 1, 1, len(version), 0, 0) + version


class AppleRustBridgeBuildTests(unittest.TestCase):
    def test_macos_frontend_entry_names_only_available_same_build_assets(self):
        files = {name: {"bytes": 10} for name in ("assets/main.js", "assets/module.mjs", "assets/main.css")}
        html = ('<script type="module" src="/assets/main.js"></script>'
                '<link rel="modulepreload" href="./assets/module.mjs">'
                '<link rel="stylesheet" href="assets/main.css">')
        self.assertEqual(bridge.macos_frontend_entry(html, files), list(files))
        with self.assertRaisesRegex(ValueError, "overrides its bundled asset base"):
            bridge.macos_frontend_entry('<base href="/another-location/">' + html, files)
        for before, after in (("module.mjs", "Module.mjs"), ("main.css", "main.js"),
                              ("/assets/main.js", "https://app/assets/main.js"),
                              ("/assets/main.js", "//app/assets/main.js"),
                              ("/assets/main.js", "/assets/main.js?dynamic"),
                              ("/assets/main.js", "/assets/%6dain.js"),
                              ("/assets/main.js", "/src/main.ts")):
            with self.subTest(after=after), self.assertRaisesRegex(ValueError, "unavailable"):
                bridge.macos_frontend_entry(html.replace(before, after), files)
        with self.assertRaisesRegex(ValueError, "no frontend module"):
            bridge.macos_frontend_entry('<div id="app"></div>', files)
        files["assets/main.js"] = {"bytes": 0}
        with self.assertRaisesRegex(ValueError, "unavailable module"):
            bridge.macos_frontend_entry(html, files)

    def test_linked_executable_requires_its_original_platform_and_file_type(self):
        payload = bytearray(object_bytes(2, 16))
        struct.pack_into("<I", payload, 12, 2)
        self.assertEqual(bridge.compiled_object(payload, 2, "16.0", executable=True)["fileType"], "MH_EXECUTE")
        with self.assertRaises(ValueError):
            bridge.compiled_object(payload, 2, "16.0")
        with self.assertRaises(ValueError):
            bridge.compiled_object(payload, 7, "16.0", executable=True)

    def test_link_flags_have_one_exact_rustc_source(self):
        report = 'note: native-static-libs: -framework Security -lSystem -L "/tmp/Exact SDK"\n'
        self.assertEqual(bridge.original_native_link_flags(report),
                         ["-framework", "Security", "-lSystem", "-L", "/tmp/Exact SDK"])
        for invalid in ("", report + report):
            with self.assertRaises(ValueError):
                bridge.original_native_link_flags(invalid)

    def test_sandbox_fixture_is_explicit_and_needs_the_linked_fixture(self):
        with self.assertRaisesRegex(ValueError, "requires the linked fixture"):
            bridge.build(Path(), Path(), "", sandbox_profile=True)

    def test_device_ios_and_macos_mach_o_cannot_substitute_for_each_other(self):
        self.assertEqual(bridge.compiled_object(object_bytes(1, 13), 1, "13.0")["minimumOS"], "13.0")
        self.assertEqual(bridge.compiled_object(object_bytes(2, 16), 2, "16.0")["platform"], 2)
        invalid = (object_bytes(7, 16), object_bytes(2, 15), object_bytes(2, 16)[:-1],
                   object_bytes(2, 16)[:4] + bytes(4) + object_bytes(2, 16)[8:])
        for original in invalid:
            with self.subTest(original=original.hex()), self.assertRaises(ValueError):
                bridge.compiled_object(original, 2, "16.0")

    def test_freezes_explicit_emission_without_adopting_per_codegen_unit_files(self):
        with tempfile.TemporaryDirectory() as temporary:
            run = Path(temporary)
            target = "aarch64-apple-ios"
            output = run / "cargo-target" / target / "debug"
            (output / "deps").mkdir(parents=True)
            (run / "roles").mkdir()
            stem = bridge.LIBRARY + "-1234567890abcdef"
            (output / "deps" / (stem + ".o")).write_bytes(object_bytes(2, 16))
            (output / "deps" / (stem + ".rcgu.o")).touch()
            (output / ("lib" + bridge.LIBRARY + ".rlib")).write_bytes(b"!<arch>\nexact test archive")
            roles = bridge.target_roles(run, target, 2, "16.0")
            self.assertEqual((run / roles["object"]["artifact"]).read_bytes(), object_bytes(2, 16))
            (output / "deps" / (bridge.LIBRARY + "-0123456789abcdef.o")).touch()
            with self.assertRaises(ValueError):
                bridge.target_roles(run, target, 2, "16.0")

    def test_passes_exact_sdk_and_deployment_environment_to_the_real_build_plan(self):
        with tempfile.TemporaryDirectory() as temporary:
            workspace = Path(temporary).resolve()
            checkout = workspace / "checkout"
            source = checkout / "app"
            source.mkdir(parents=True)
            developer = workspace / "Xcode" / "Developer"
            (developer / "usr/bin").mkdir(parents=True)
            (developer / "usr/bin/xcodebuild").touch()
            sdks = {sdk: developer / sdk for sdk, *_ in bridge.TARGETS.values()}
            for sdk in sdks.values():
                sdk.mkdir()
            state = workspace / "output"
            commit = "a" * 40
            toolchain = "1.99.1"
            (checkout / "rust-toolchain.toml").write_text(
                f'[toolchain]\nchannel = "{toolchain}"\n', encoding="utf-8")
            for input_name in ("Cargo.lock", "app/package-lock.json",
                               "platforms/apple/Sources/CWeftextAppleLocalHost/include/weftext_apple_local_host_v1.h"):
                path = checkout / input_name
                path.parent.mkdir(parents=True, exist_ok=True)
                path.touch()

            commands = {}

            def command(argv, run, label, env, timeout, record, cwd):
                commands[label] = (argv, env)
                if label == "frontend-build":
                    (source / "dist/assets").mkdir(parents=True)
                    (source / "dist/index.html").write_bytes(b'<script type="module" src="/assets/main.js"></script>')
                    (source / "dist/assets/main.js").write_bytes(b"export {};\n")
                if label.endswith("-sdk"):
                    return str(sdks[argv[2]]) + "\n"
                return {
                    "git-head": commit, "git-after-head": commit,
                    "rustc": f"host: aarch64-apple-darwin\nrelease: {toolchain}",
                    "macos-observer-contract": "test result: ok. 1 passed; 0 failed; 0 ignored",
                }.get(label, "")

            with patch.object(bridge, "ROOT", checkout), patch.object(bridge.sys, "platform", "darwin"), \
                    patch.object(bridge.platform, "machine", return_value="arm64"), \
                    patch.object(bridge, "run_command", side_effect=command), \
                    patch.object(bridge, "target_roles", return_value={"retained": True}), \
                    patch.object(bridge, "verify_swift_link", return_value={"linked": True}):
                bridge.build(state, developer, commit, swift_link=True)
            self.assertIn("ci", commands["frontend-install"][0])
            self.assertEqual(commands["frontend-build"][0], ["npm", "--prefix", "app", "run", "build"])
            for target, (sdk, variable, minimum, _) in bridge.TARGETS.items():
                argv, env = commands[target + "-codegen"]
                self.assertIn("--locked", argv)
                self.assertIn(bridge.CRATE, argv)
                self.assertIn(target, argv)
                self.assertIn("--emit=link,obj", argv)
                self.assertEqual(env["SDKROOT"], str(sdks[sdk]))
                self.assertEqual(env[variable], minimum)
            self.assertEqual([label for label in commands if "observer" in label], ["macos-observer-contract"])
            receipt = json.loads((state / "result.json").read_text(encoding="utf-8"))
            self.assertEqual(set(receipt["targets"]), set(bridge.TARGETS))
            self.assertEqual(receipt["state"], "passed")
            self.assertEqual(receipt["macosFrontendEntry"], ["assets/main.js"])
            self.assertTrue(receipt["swiftLinked"])
            self.assertFalse(receipt["runtimeValidated"])


if __name__ == "__main__":
    unittest.main()
