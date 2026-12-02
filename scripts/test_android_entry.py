"""Android checkout, receipt and manifest checks without SDK/guest side effects."""
import hashlib
import json
import os
from pathlib import Path
import struct
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch
import zipfile

import android


runner = android.device_module()
hosted_runner = android.device_module("hosted_device_runner")


class AndroidEntryTests(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name).resolve()
        self.workspace = self.root / "project"
        self.primary = self.workspace / "repos" / "weftext"
        self.common = self.primary / ".git"
        (self.common / "objects").mkdir(parents=True)
        (self.primary / "README.md").write_text("Weftext", encoding="utf-8")

    def test_primary_and_reciprocal_linked_checkout_select_same_workspace(self):
        checkout = self.root / "elsewhere" / "candidate"
        checkout.mkdir(parents=True)
        registration = self.common / "worktrees" / "candidate"
        registration.mkdir(parents=True)
        (registration / "commondir").write_text("../..\n", encoding="utf-8")
        (registration / "gitdir").write_text(str(checkout / ".git") + "\n", encoding="utf-8")
        (checkout / ".git").write_text("gitdir: " + str(registration) + "\n", encoding="utf-8")

        self.assertEqual(runner.workspace_for(self.primary), self.workspace)
        self.assertEqual(runner.workspace_for(checkout), self.workspace)

        copied = self.root / "copy"
        copied.mkdir()
        (copied / ".git").write_bytes((checkout / ".git").read_bytes())
        with self.assertRaisesRegex(ValueError, "not reciprocal"):
            runner.workspace_for(copied)

    def test_android_state_is_confined_to_current_build_tree(self):
        allowed = self.workspace / "runtime" / "build"
        child = allowed / "android"
        self.assertEqual(runner.owned_build_path(self.workspace, child, exists=False), child)
        self.assertFalse(child.exists())
        for rejected in (allowed, self.workspace / ".workspace" / "build" / "android", self.root / "android"):
            with self.subTest(rejected=rejected), self.assertRaisesRegex(ValueError, "runtime/build"):
                runner.owned_build_path(self.workspace, rejected, exists=False)

    def test_ci_compile_requires_exact_hosted_checkout_and_fresh_attempt_path(self):
        checkout = self.primary
        temp = self.root / "runner-temp"
        temp.mkdir()
        attempt = temp / "weftext-android-18-2"
        environment = {"GITHUB_ACTIONS": "true", "RUNNER_ENVIRONMENT": "github-hosted", "RUNNER_ARCH": "X64",
                       "GITHUB_WORKSPACE": str(checkout), "GITHUB_SHA": "a" * 40, "RUNNER_TEMP": str(temp),
                       "GITHUB_RUN_ID": "18", "GITHUB_RUN_ATTEMPT": "2"}
        with (patch.dict(os.environ, environment, clear=True), patch.object(android.sys, "platform", "linux"),
              patch.object(android, "ROOT", checkout), patch.object(Path, "cwd", return_value=checkout),
              patch("check_ci_checkout.main", return_value=0) as verify_checkout):
            self.assertEqual(android.github_compile_state(str(attempt)), (attempt, "a" * 40))
            verify_checkout.assert_called_once_with()
            self.assertFalse(attempt.exists())

            with self.assertRaisesRegex(ValueError, "per-attempt RUNNER_TEMP"):
                android.github_compile_state(str(temp / "weftext-android-18-1"))
            attempt.mkdir()
            with self.assertRaisesRegex(ValueError, "must be fresh"):
                android.github_compile_state(str(attempt))
            with patch.dict(os.environ, {"RUNNER_ENVIRONMENT": "self-hosted"}), self.assertRaisesRegex(ValueError, "GitHub-hosted"):
                android.github_compile_state(str(attempt))

    def test_build_result_requires_origin_checkout_and_exact_instrumentation_role(self):
        run = self.workspace / "runtime" / "build" / "android" / "run"
        run.mkdir(parents=True)
        receipt = run / "result.json"
        apk = run / "fixture.apk"
        apk.write_bytes(b"artifact-role-placeholder")
        apk_sha = android.digest(apk)
        entry_sha = android.digest(android.ROOT / "scripts" / "android.py")
        result = {"kind": "androidHostBuild", "workspace": str(self.workspace), "repository": str(android.ROOT),
                  "runDirectory": str(run), "state": "passed", "exitCode": 0, "sourcesUnchanged": True,
                  "entrySha256": entry_sha, "sources": {"scripts/android.py": entry_sha},
                  "tasks": [":host:assembleDebugAndroidTest"], "artifacts": {apk.name: apk_sha},
                  "artifactRoles": {"osInstrumentation": {"path": apk.name, "sha256": apk_sha}}}
        receipt.write_text(json.dumps(result), encoding="utf-8")
        self.assertEqual(runner._build_proof(receipt, self.workspace), (result, apk, apk_sha))

        result["repository"] = str(self.primary)
        receipt.write_text(json.dumps(result), encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "immutable actual Android build"):
            runner._build_proof(receipt, self.workspace)

        result["repository"] = str(android.ROOT)
        result["kind"] = "androidHostedCompile"
        receipt.write_text(json.dumps(result), encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "immutable actual Android build"):
            runner._build_proof(receipt, self.workspace)

        result["kind"] = "androidHostBuild"
        result["artifactRoles"]["osInstrumentation"]["sha256"] = "0" * 64
        receipt.write_text(json.dumps(result), encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "actual build artifact map"):
            runner._build_proof(receipt, self.workspace)

    def test_driver_does_not_parse_changed_plan_bytes(self):
        plan = self.root / "plan.json"
        plan.write_bytes(b"{}"); original_sha = hashlib.sha256(b"{}").hexdigest()
        plan.write_bytes(b"{malformed")
        with self.assertRaisesRegex(ValueError, "exact SHA256"):
            runner.validate_plan(plan, original_sha, allow_supervisor_files=True)

    def test_aapt2_manifest_observation_requires_target_sdk_35(self):
        aapt = '''  E: manifest (line=2)
    A: package="org.weftext.android.host.test" (Raw: "org.weftext.android.host.test")
      E: uses-sdk (line=5)
        A: http://schemas.android.com/apk/res/android:minSdkVersion(0x0101020c)=30
        A: http://schemas.android.com/apk/res/android:targetSdkVersion(0x01010270)=35
      E: instrumentation (line=11)
        A: http://schemas.android.com/apk/res/android:name(0x01010003)="androidx.test.runner.AndroidJUnitRunner"
        A: http://schemas.android.com/apk/res/android:targetPackage(0x01010021)="org.weftext.android.host.test"
'''
        expected = {"package": "org.weftext.android.host.test", "runner": "androidx.test.runner.AndroidJUnitRunner",
                    "targetPackage": "org.weftext.android.host.test", "minSdkVersion": 30, "targetSdkVersion": 35}
        runner._verify_dump(aapt, expected)
        with self.assertRaisesRegex(ValueError, "Manifest observation disagrees"):
            runner._verify_dump(aapt.replace("=35", "=30"), expected)

    def test_native_probe_artifact_roles_verify_both_elf_machines_and_exclude_aar(self):
        apk = self.root / "fixture.apk"
        aar = self.root / "host.aar"
        native = "libweftext_storage_probe.so"

        def header(machine):
            image = bytearray(64)
            image[:7] = b"\x7fELF\x02\x01\x01"
            struct.pack_into("<HH", image, 16, 3, machine)
            return image

        with zipfile.ZipFile(apk, "w") as archive:
            archive.writestr(f"lib/x86_64/{native}", header(62))
            archive.writestr(f"lib/arm64-v8a/{native}", header(183))
        with zipfile.ZipFile(aar, "w") as archive:
            archive.writestr("AndroidManifest.xml", b"library manifest")
        self.assertEqual(runner.instrumentation_probe_libraries(apk, aar), {
            "x86_64": hashlib.sha256(header(62)).hexdigest(),
            "arm64-v8a": hashlib.sha256(header(183)).hexdigest(),
        })

        with zipfile.ZipFile(aar, "a") as archive:
            archive.writestr(f"jni/arm64-v8a/{native}", header(183))
        with self.assertRaisesRegex(ValueError, "must never ship in the host AAR"):
            runner.instrumentation_probe_libraries(apk, aar)

        with zipfile.ZipFile(apk, "w") as archive:
            archive.writestr(f"lib/x86_64/{native}", header(183))
        with self.assertRaisesRegex(ValueError, "ELF ABI mismatch"):
            runner.instrumentation_probe_libraries(apk)

    def test_emulator_probe_evidence_is_separate_from_persistent_identity(self):
        test_class = "org.weftext.android.host.FrozenWorkerBoundaryTest"
        storage = {"abi": "x86_64", "mechanismsObserved": True,
                   "qualifiedCoreIdentity": False, "powerLossVerified": False,
                   "exclusiveFileTokenObserved": False, "fileTokenErrno": 95}

        def output(facts):
            return (f"INSTRUMENTATION_STATUS: weftextPrivateStorageFacts={json.dumps(facts)}\n"
                    "INSTRUMENTATION_STATUS_CODE: 2\n"
                    f"INSTRUMENTATION_STATUS: class={test_class}\n"
                    "INSTRUMENTATION_STATUS: test=measureNativeAppPrivateStorageMechanisms\n"
                    "INSTRUMENTATION_STATUS: numtests=1\n"
                    "INSTRUMENTATION_STATUS_CODE: 0\n"
                    "INSTRUMENTATION_CODE: -1\n")

        self.assertEqual(runner._instrumentation(output(storage), test_class, 1)["privateStorage"], storage)
        with self.assertRaisesRegex(ValueError, "reviewed x86_64 mechanisms"):
            runner._instrumentation(output(dict(storage, qualifiedCoreIdentity=True)), test_class, 1)

    def test_hosted_emu_refuses_foreign_transport_before_any_device_command(self):
        heading = "List of devices attached\n"
        self.assertFalse(hosted_runner.require_device_list(heading))
        self.assertFalse(hosted_runner.require_device_list(heading + "emulator-5580 offline\n"))
        self.assertTrue(hosted_runner.require_device_list(heading + "emulator-5580 device product:sdk\n"))
        for listed in ("usb-device device\n", "emulator-5580 device\nlocalhost:5555 device\n"):
            with self.subTest(listed=listed), self.assertRaisesRegex(ValueError, "unexpected transport"):
                hosted_runner.require_device_list(heading + listed)

    def test_hosted_adb_uses_the_supported_named_loopback_listener_and_private_client(self):
        state = self.root / "weftext-android-device-17-2"
        state.mkdir()
        sdk = self.root / "sdk"
        owner = hosted_runner.EmulatorRun(state, sdk, self.root / "jdk", runner._ENVIRONMENT_UNSET)
        self.assertEqual(owner.adb_server_command(), [str(sdk / "platform-tools/adb"), "--one-device",
                         "weftext-no-usb-weftext-17-2", "-L", "tcp:localhost:5047", "nodaemon", "server"])
        self.assertEqual(owner.env["ADB_SERVER_SOCKET"], "tcp:127.0.0.1:5047")

    def test_hosted_namespace_reaps_only_observed_terminal_adopted_children(self):
        adopted = {"pid": 402, "state": "Z", "parentPid": 1, "processGroup": 92, "session": 92}
        with (patch.object(hosted_runner.os, "getpid", return_value=1),
              patch.object(hosted_runner, "namespace_processes", side_effect=[[adopted], []]),
              patch.object(hosted_runner.os, "WNOHANG", 1, create=True),
              patch.object(hosted_runner.os, "waitpid", return_value=(402, 15)) as wait,
              patch.object(hosted_runner.os, "waitstatus_to_exitcode", return_value=-15, create=True) as exit_code):
            reaped, remaining = hosted_runner.drain_adopted_children({81, 92}, seconds=0)
            wait.assert_called_once_with(402, 1)
            exit_code.assert_called_once_with(15)
            self.assertEqual(reaped, [{**adopted, "waitStatus": 15, "exitCode": -15}])
            self.assertEqual(remaining, [])

    def test_hosted_namespace_reports_live_foreign_and_original_leader_states(self):
        pending = [{"pid": 81, "state": "Z", "parentPid": 1}, {"pid": 402, "state": "S", "parentPid": 1},
                   {"pid": 403, "state": "Z", "parentPid": 402}]
        with (patch.object(hosted_runner.os, "getpid", return_value=1),
              patch.object(hosted_runner, "namespace_processes", return_value=pending),
              patch.object(hosted_runner.os, "waitpid") as wait):
            self.assertEqual(hosted_runner.drain_adopted_children({81, 92}, seconds=0), ([], pending))
            wait.assert_not_called()

    def test_storage_restart_requires_old_process_absence_then_same_uid_new_process(self):
        manifest = {"package": "org.weftext.android.host.test", "runner": "androidx.test.runner.AndroidJUnitRunner"}
        identifier = "a" * 32
        fixture = "weftext-storage-" + identifier
        fields = {"fixture": fixture, "phase": "complete", "mountId": 218, "uid": 10201}
        seed = {**fields, "stage": "seed", "pid": 55}
        verified = {**fields, "stage": "verify", "pid": 87, "mountId": 309}
        evidence = {"expectedUid": 10201, "passed": False}
        owner = SimpleNamespace(adb_call=Mock(side_effect=["seed", "", "PID\n1\n68", "verify"]))
        shared = SimpleNamespace(_instrumentation=Mock(side_effect=[{"privateStorage": seed}, {"privateStorage": verified}]))
        with patch.object(hosted_runner.uuid, "uuid4", return_value=SimpleNamespace(hex=identifier)):
            hosted_runner.exercise_storage_reopen(owner, shared, manifest, evidence)
        self.assertEqual(evidence, {"expectedUid": 10201, "passed": True, "seed": seed, "verify": verified,
                                    "seedProcessAbsentAfterExactPackageStop": True})
        calls = [call.args for call in owner.adb_call.call_args_list]
        self.assertEqual(calls[1], ("storage-stop-original", "shell", "am", "force-stop", "--user", "0", manifest["package"]))
        self.assertEqual(calls[2], ("storage-original-process-readback", "shell", "ps", "-A", "-o", "PID"))
        self.assertIn(fixture, calls[0])
        self.assertIn(fixture, calls[3])
        for conflicting in ({**verified, "pid": 55}, {**verified, "uid": 10202}):
            with self.assertRaisesRegex(ValueError, "fresh process running as the original app UID"):
                hosted_runner.storage_reopen_facts({"privateStorage": conflicting}, "verify", fixture, seed)

        owner.adb_call = Mock(side_effect=["seed", "", "PID\n1\n55"])
        evidence = {"expectedUid": 10201, "passed": False}
        shared._instrumentation = Mock(return_value={"privateStorage": seed})
        with (patch.object(hosted_runner.uuid, "uuid4", return_value=SimpleNamespace(hex=identifier)),
              self.assertRaisesRegex(ValueError, "remains present")):
            hosted_runner.exercise_storage_reopen(owner, shared, manifest, evidence)
        self.assertFalse(evidence["passed"])
        self.assertEqual(owner.adb_call.call_count, 3)

        owner.adb_call = Mock(side_effect=["seed", "", "PID\n1\n87", "verify"])
        evidence = {"expectedUid": 10201, "passed": False}
        shared._instrumentation = Mock(side_effect=[{"privateStorage": seed}, {"privateStorage": verified}])
        with (patch.object(hosted_runner.uuid, "uuid4", return_value=SimpleNamespace(hex=identifier)),
              self.assertRaisesRegex(ValueError, "already existed")):
            hosted_runner.exercise_storage_reopen(owner, shared, manifest, evidence)
        self.assertFalse(evidence["passed"])

    def test_hosted_fixture_is_same_attempt_source_and_apk(self):
        fixture = self.root / "fixture"
        fixture.mkdir()
        apk = fixture / "fixture.apk"
        apk.write_bytes(b"synthetic instrumentation APK")
        apk_sha = android.digest(apk)
        manifest = {"package": "org.weftext.android.host.test"}
        libraries = {"x86_64": "test-elf-digest"}
        sources = {"platforms/android/example": "source-digest"}
        build = {"kind": "androidHostedCompile", "scope": "hostLibraryCompileOnly", "state": "passed", "exitCode": 0,
                 "sourceCommit": "a" * 40, "workflowRunId": "17", "workflowRunAttempt": "2", "sourcesUnchanged": True,
                 "sources": sources, "entrySha256": "entry", "runtimeValidated": False,
                 "artifactRoles": {"osInstrumentation": {"path": "build/fixture.apk", "sha256": apk_sha}},
                 "artifacts": {"build/fixture.apk": apk_sha}, "instrumentationManifest": manifest,
                 "storageProbeLibraries": libraries}
        receipt = fixture / "result.json"
        receipt.write_text(json.dumps(build), encoding="utf-8")
        shared = SimpleNamespace(_sha=android.digest, instrumentation_manifest=lambda _: manifest,
                                 instrumentation_probe_libraries=lambda _: libraries)
        path, identity, proof = hosted_runner.fixture_identity(fixture, "a" * 40, "17", "2", sources, "entry", shared)
        self.assertEqual((path, identity, proof["apkSha256"]), (apk, manifest, apk_sha))
        self.assertEqual(proof["compileReceiptSha256"], android.digest(receipt))
        with self.assertRaisesRegex(ValueError, "workflow attempt and exact source"):
            hosted_runner.fixture_identity(fixture, "a" * 40, "17", "3", sources, "entry", shared)
        apk.write_bytes(b"different APK")
        with self.assertRaisesRegex(ValueError, "APK digest mismatch"):
            hosted_runner.fixture_identity(fixture, "a" * 40, "17", "2", sources, "entry", shared)


if __name__ == "__main__":
    unittest.main()
