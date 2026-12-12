"""Android checkout, receipt and manifest checks without SDK/guest side effects."""
import base64
import errno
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
storage_build = android.device_module("storage_build")
engine_build = android.device_module("engine_build")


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

    def test_compile_sdk_metadata_requires_platform_36_and_the_hosted_revision(self):
        sdk = self.root / "sdk"
        platform = sdk / "platforms/android-36"
        build_tools = sdk / "build-tools/35.0.0/source.properties"
        build_tools.parent.mkdir(parents=True)
        build_tools.write_text("Pkg.Revision=35.0.0\n", encoding="utf-8")
        (sdk / "platforms/android-35").mkdir(parents=True)
        with self.assertRaisesRegex(ValueError, "Installed SDK Platform 36"):
            android.compile_sdk_info(sdk, runner, hosted=True)
        platform.mkdir()
        (platform / "android.jar").touch()
        properties = platform / "source.properties"
        properties.write_text("AndroidVersion.ApiLevel=35\nPkg.Revision=2\n", encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "Actual SDK Platform 36"):
            android.compile_sdk_info(sdk, runner, hosted=True)
        properties.write_text("AndroidVersion.ApiLevel=36\nPkg.Revision=1\n", encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "Platform 36 revision 2"):
            android.compile_sdk_info(sdk, runner, hosted=True)
        properties.write_text("AndroidVersion.ApiLevel=36\nPkg.Revision=2\n", encoding="utf-8")
        self.assertEqual(android.compile_sdk_info(sdk, runner, hosted=True),
                         {"AndroidVersion.ApiLevel": "36", "Pkg.Revision": "2"})
        build_tools.write_text("Pkg.Revision=36.0.0\n", encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "Build Tools 35.0.0"):
            android.compile_sdk_info(sdk, runner, hosted=True)

    def test_local_host_gradle_home_requires_the_same_successful_standard_build(self):
        standard = self.root / "weftext-android-18-2"
        launcher = self.root / "weftext-android-local-host-18-2"
        run = standard / "runs" / "fixture-id"
        run.mkdir(parents=True)
        home = standard / "gradle-user-home"
        home.mkdir()
        receipt = run / "result.json"
        expected = {"sourceCommit": "a" * 40, "workflowRunId": "18", "workflowRunAttempt": "2",
                    "sources": {"platforms/android/AndroidManifest.xml": "exact"},
                    "entrySha256": "entry", "repository": "exact checkout",
                    "gradleHome": "pinned Gradle", "sdk": "pinned SDK", "javaHome": "pinned Java",
                    "ndk": {"clangSha256": "exact compiler"}}
        record = {**expected, "kind": "androidHostedCompile", "scope": "hostLibraryCompileOnly",
                  "runDirectory": str(run), "tasks": android.TASKS, "state": "passed",
                  "exitCode": 0, "compiled": True, "sourcesUnchanged": True}
        receipt.write_text(json.dumps(record), encoding="utf-8")
        with patch.dict(os.environ, {"GITHUB_JOB": "unrelated-runner"}):
            with self.assertRaisesRegex(ValueError, "same runner"):
                android.prepared_host_gradle(launcher, expected)
        with patch.dict(os.environ, {"GITHUB_JOB": "android-host-compile"}):
            self.assertEqual(android.prepared_host_gradle(launcher, expected), (home, android.digest(receipt)))
            for altered in ({"workflowRunAttempt": "1"}, {"sourceCommit": "b" * 40},
                            {"state": "failed"}, {"entrySha256": "changed entry"},
                            {"ndk": {"clangSha256": "other compiler"}}):
                with self.subTest(altered=altered):
                    receipt.write_text(json.dumps({**record, **altered}), encoding="utf-8")
                    with self.assertRaisesRegex(ValueError, "does not match"):
                        android.prepared_host_gradle(launcher, expected)
            with self.assertRaisesRegex(ValueError, "missing from this workflow attempt"):
                android.prepared_host_gradle(launcher, {**expected, "workflowRunAttempt": "3"})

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

    def test_aapt2_manifest_observation_requires_target_sdk_36(self):
        aapt = '''  E: manifest (line=2)
    A: package="org.weftext.android.host.test" (Raw: "org.weftext.android.host.test")
      E: uses-sdk (line=5)
        A: http://schemas.android.com/apk/res/android:minSdkVersion(0x0101020c)=30
        A: http://schemas.android.com/apk/res/android:targetSdkVersion(0x01010270)=36
      E: instrumentation (line=11)
        A: http://schemas.android.com/apk/res/android:name(0x01010003)="androidx.test.runner.AndroidJUnitRunner"
        A: http://schemas.android.com/apk/res/android:targetPackage(0x01010021)="org.weftext.android.host.test"
'''
        expected = {"package": "org.weftext.android.host.test", "runner": "androidx.test.runner.AndroidJUnitRunner",
                    "targetPackage": "org.weftext.android.host.test", "minSdkVersion": 30, "targetSdkVersion": 36}
        runner._verify_dump(aapt, expected)
        with self.assertRaisesRegex(ValueError, "Manifest observation disagrees"):
            runner._verify_dump(aapt.replace("=36", "=35"), expected)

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
        directory = {"device": 690, "inode": 123, "errno": 0, "generation": 0}
        source = {"device": 690, "inode": 124, "errno": 0, "generation": 0xffffffff}
        seeded_generation = {"filesystemType": "0xef53", "originalDirectory": directory, "originalSource": source,
                             "replacementDirectory": None, "replacementSource": None}
        verified_generation = {**seeded_generation,
                               "replacementDirectory": dict(directory, inode=125, generation=28),
                               "replacementSource": dict(source, inode=126, errno=errno.ENOTTY, generation=None)}
        seed = {**fields, "stage": "seed", "pid": 55, "inodeGeneration": seeded_generation}
        verified = {**fields, "stage": "verify", "pid": 87, "mountId": 309, "inodeGeneration": verified_generation}
        evidence = {"expectedUid": 10201, "passed": False}
        owner = SimpleNamespace(adb_call=Mock(side_effect=["seed", "", "PID\n1\n68", "verify"]))
        shared = SimpleNamespace(_instrumentation=Mock(side_effect=[{"privateStorage": seed}, {"privateStorage": verified}]))
        with patch.object(hosted_runner.uuid, "uuid4", return_value=SimpleNamespace(hex=identifier)):
            hosted_runner.exercise_storage_reopen(owner, shared, manifest, evidence)
        self.assertEqual(evidence, {"expectedUid": 10201, "passed": True, "seed": seed, "verify": verified,
                                    "seedProcessAbsentAfterExactPackageStop": True,
                                    "inodeGenerationRelations": {
                                        "directoryAcrossProcesses": "same",
                                        "sourceAcrossProcesses": "same",
                                        "directoryOnCopiedTokenReplacement": "different",
                                        "sourceOnCopiedTokenReplacement": "unavailable",
                                    }})
        calls = [call.args for call in owner.adb_call.call_args_list]
        self.assertEqual(calls[1], ("storage-stop-original", "shell", "am", "force-stop", "--user", "0", manifest["package"]))
        self.assertEqual(calls[2], ("storage-original-process-readback", "shell", "ps", "-A", "-o", "PID"))
        self.assertIn(fixture, calls[0])
        self.assertIn(fixture, calls[3])
        for conflicting in ({**verified, "pid": 55}, {**verified, "uid": 10202}):
            with self.assertRaisesRegex(ValueError, "fresh process running as the original app UID"):
                hosted_runner.storage_reopen_facts({"privateStorage": conflicting}, "verify", fixture, seed)

        for key, fact, error in (
            ("originalDirectory", dict(directory, inode=212), "original device and inode"),
            ("replacementDirectory", directory, "distinct inode"),
            ("replacementSource", dict(source, inode=126, errno=errno.EACCES), "original errno"),
            ("replacementSource", dict(source, inode=126, generation=None), "32-bit value"),
        ):
            with self.subTest(key=key, error=error), self.assertRaisesRegex(ValueError, error):
                conflicting = dict(verified, inodeGeneration={**verified_generation, key: fact})
                hosted_runner.storage_reopen_facts({"privateStorage": conflicting}, "verify", fixture, seed)

        equal_generation = dict(directory, inode=125)
        same = dict(verified, inodeGeneration=dict(verified_generation, replacementDirectory=equal_generation))
        self.assertEqual(hosted_runner.storage_reopen_facts({"privateStorage": same}, "verify", fixture, seed), same)
        self.assertEqual(hosted_runner.inode_generation_relation(directory, equal_generation), "same")
        denied = dict(source, inode=126, generation=None, errno=errno.EACCES)
        self.assertEqual(hosted_runner.inode_generation_relation(source, denied), "unavailable")

        owner.adb_call = Mock(side_effect=["seed", "", "PID\n1\n55"])
        evidence = {"expectedUid": 10201, "passed": False}
        shared._instrumentation = Mock(return_value={"privateStorage": seed})
        with (patch.object(hosted_runner.uuid, "uuid4", return_value=SimpleNamespace(hex=identifier)),
              patch.object(hosted_runner.time, "monotonic", side_effect=[0, 0, 10]),
              patch.object(hosted_runner.time, "sleep"),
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

    def test_guest_readiness_requires_a_changed_kernel_boot_id_to_finish_reboot(self):
        old_boot = "67e6c958-badf-4ab1-8a80-73e622720dc3"
        new_boot = "9ee19be3-3b91-449c-a072-ec56ee9694d5"
        device = "List of devices attached\nemulator-5580 device"
        offline = "List of devices attached\nemulator-5580 offline"
        owner = SimpleNamespace(processes={"emulator": Mock(poll=Mock(return_value=None))},
                                adb_call=Mock(side_effect=[device, "1", old_boot, offline, device, "0",
                                                          device, "1", new_boot]))
        with patch.object(hosted_runner.time, "sleep") as idle:
            observed = hosted_runner.EmulatorRun.wait_guest_boot(owner, "storage-reboot-", previous_boot_id=old_boot)
        self.assertEqual(observed, new_boot)
        self.assertEqual(idle.call_count, 3)
        for unchanged in ("", old_boot):
            owner.adb_call = Mock(side_effect=[device, "1", unchanged])
            with (patch.object(hosted_runner.time, "monotonic", side_effect=[0, 0, 301]),
                  patch.object(hosted_runner.time, "sleep"),
                  self.assertRaisesRegex(ValueError, "changed kernel boot ID")):
                hosted_runner.EmulatorRun.wait_guest_boot(owner, "storage-reboot-", previous_boot_id=old_boot)
        with self.assertRaisesRegex(ValueError, "did not report a kernel boot ID"):
            hosted_runner.kernel_boot_id("random-or-malformed")

    def test_storage_reboot_uses_original_package_and_records_identity_changes(self):
        manifest = {"package": "org.weftext.android.host.test", "runner": "androidx.test.runner.AndroidJUnitRunner"}
        nonce = "b" * 32
        fixture = "weftext-storage-" + nonce
        old_boot = "67e6c958-badf-4ab1-8a80-73e622720dc3"
        new_boot = "9ee19be3-3b91-449c-a072-ec56ee9694d5"
        directory = {"device": 690, "inode": 123, "errno": 0, "generation": 15}
        original = {"device": 690, "inode": 124, "errno": 0, "generation": 18}
        seed_generation = {"filesystemType": "0xef53", "originalDirectory": directory, "originalSource": original,
                           "replacementDirectory": None, "replacementSource": None}
        verify_generation = {
            **seed_generation,
            "originalDirectory": dict(directory, device=720, generation=20),
            "originalSource": dict(original, device=720, inode=127, errno=errno.ENOTTY, generation=None),
            "replacementDirectory": dict(directory, device=720, inode=125, generation=20),
            "replacementSource": dict(original, device=720, inode=126, generation=26),
        }
        common = {"fixture": fixture, "phase": "complete", "uid": 10201, "pid": 55}
        seed = {**common, "stage": "seed", "mountId": 218, "inodeGeneration": seed_generation}
        verify = {**common, "stage": "verify", "mountId": 309, "inodeGeneration": verify_generation}
        evidence = {"expectedUid": 10201, "rebootVerified": False, "passed": False}
        device = "List of devices attached\nemulator-5580 device"
        package = "package:" + manifest["package"] + " uid:10201"
        owner = SimpleNamespace(adb_call=Mock(side_effect=["seed", "", "PID\n1\n68", device, package, old_boot,
                                                          "", package, "verify"]),
                                wait_guest_boot=Mock(return_value=new_boot),
                                guest_identity=Mock(return_value={"ro.boot.qemu.avd_name": "weftext-17-2"}))
        shared = SimpleNamespace(_instrumentation=Mock(side_effect=[{"privateStorage": seed}, {"privateStorage": verify}]))
        with patch.object(hosted_runner.uuid, "uuid4", return_value=SimpleNamespace(hex=nonce)):
            hosted_runner.exercise_storage_reopen(owner, shared, manifest, evidence, reboot=True)
        self.assertEqual((evidence["seed"], evidence["verify"]), (seed, verify))
        self.assertEqual((evidence["bootIdBefore"], evidence["bootIdAfter"]), (old_boot, new_boot))
        self.assertTrue(evidence["rebootVerified"])
        self.assertTrue(evidence["passed"])
        self.assertEqual(evidence["inodeGenerationRelations"], {
            "directoryAcrossBoots": "different", "sourceAcrossBoots": "unavailable",
            "directoryOnCopiedTokenReplacement": "same", "sourceOnCopiedTokenReplacement": "unavailable",
        })
        self.assertEqual(evidence["deviceAndInodeAcrossBoots"], {
            "originalDirectory": {"device": "different", "inode": "same"},
            "originalSource": {"device": "different", "inode": "different"},
        })
        self.assertEqual([call.args[0] for call in owner.adb_call.call_args_list], [
            "storage-reboot-seed", "storage-reboot-stop-original", "storage-reboot-original-process-readback",
            "storage-reboot-before-devices", "storage-reboot-package-before", "storage-reboot-boot-id-before",
            "storage-reboot-request", "storage-reboot-package-after", "storage-reboot-verify",
        ])
        owner.adb_call.assert_any_call("storage-reboot-request", "reboot", seconds=20)
        owner.wait_guest_boot.assert_called_once_with("storage-reboot-", previous_boot_id=old_boot)
        owner.guest_identity.assert_called_once_with("storage-reboot-guest")

        for replies, phase in (([device, package[:-1] + "2"], "before"),
                               ([device, package, old_boot, "", package[:-1] + "2"], "after")):
            evidence = {"expectedUid": 10201, "rebootVerified": False}
            owner.adb_call = Mock(side_effect=replies)
            with self.assertRaisesRegex(ValueError, f"fixture UID changed {phase} reboot"):
                hosted_runner.reboot_storage_guest(owner, manifest["package"], evidence)
            self.assertFalse(evidence["rebootVerified"])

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

    def test_native_example_apks_bind_both_original_libraries_and_exact_cargo_source(self):
        for profile in (storage_build.STORAGE, storage_build.LOCAL_HOST):
            with self.subTest(profile=profile.gradle_module):
                self.assert_example_apk_identity(profile)

    def test_launcher_instrumentation_apk_cannot_augment_the_application_jni(self):
        run = self.root / "application-build"
        outputs = run / "build/application/outputs/apk"
        launcher = outputs / "debug/launcher.apk"
        test = outputs / "androidTest/debug/test.apk"
        for apk, package in ((launcher, "org.weftext.android"), (test, "org.weftext.android.test")):
            apk.parent.mkdir(parents=True)
            with zipfile.ZipFile(apk, "w") as archive:
                archive.writestr("AndroidManifest.xml", b"synthetic APK")
            (apk.parent / "output-metadata.json").write_text(json.dumps({
                "artifactType": {"type": "APK"}, "applicationId": package,
                "elements": [{"outputFile": apk.name}],
            }), encoding="utf-8")
        roles = android.application_roles(run)
        self.assertEqual(roles["androidApplicationDebug"]["sha256"], android.digest(launcher))
        self.assertEqual(roles["androidApplicationInstrumentation"]["sha256"], android.digest(test))
        with zipfile.ZipFile(test, "a") as archive:
            archive.writestr("lib/x86_64/libandroid_local_host_fixture.so", b"fixture")
        with self.assertRaisesRegex(ValueError, "must use the application's original JNI"):
            android.application_roles(run)

    def assert_example_apk_identity(self, profile):
        fixture = self.root / profile.gradle_module
        fixture.mkdir()
        apk = fixture / "fixture.apk"
        expected = {}
        with zipfile.ZipFile(apk, "w") as archive:
            for abi, (target, machine) in engine_build.ABIS.items():
                header = b"\x7fELF\x02\x01\x01" + b"\0" * 9 + struct.pack("<HH", 3, machine) + b"\0" * 44
                archive.writestr(f"lib/{abi}/{profile.library}", header)
                expected[abi] = {"target": target, "machine": machine, "api": 30, "exitCode": 0,
                                 "exports": sorted(profile.exports), "bytes": len(header),
                                 "sha256": hashlib.sha256(header).hexdigest()}
        apk_sha = android.digest(apk)
        manifest = {"package": profile.app_package}
        libraries = {abi: item["sha256"] for abi, item in expected.items()}
        android_sources = {"platforms/android/example": "digest"}
        cargo_sources = dict.fromkeys(profile.sources, "cargo-digest")
        prefix = profile.receipt_prefix
        build = {"kind": profile.kind, "scope": profile.scope, "state": "passed", "exitCode": 0,
                 "sourceCommit": "b" * 40, "workflowRunId": "17", "workflowRunAttempt": "2", "sourcesUnchanged": True,
                 "sources": android_sources, "entrySha256": "entry", "runtimeValidated": False,
                 "artifactRoles": {profile.role: {"path": "build/fixture.apk", "sha256": apk_sha}},
                 "artifacts": {"build/fixture.apk": apk_sha}, "instrumentationManifest": manifest,
                 prefix + "Sources": cargo_sources, prefix + "Native": expected, prefix + "ApkLibraries": libraries}
        launcher_manifest = {"package": "org.weftext.android.test", "targetPackage": "org.weftext.android",
                             "runner": "androidx.test.runner.AndroidJUnitRunner", "minSdkVersion": 30,
                             "targetSdkVersion": 36}
        if profile == storage_build.LOCAL_HOST:
            launcher = fixture / "launcher.apk"
            production = storage_build.APPLICATION
            with zipfile.ZipFile(launcher, "w") as archive, zipfile.ZipFile(apk) as original:
                for abi in engine_build.ABIS:
                    header = original.read(f"lib/{abi}/{profile.library}")
                    archive.writestr(f"lib/{abi}/{production.library}", header)
            with zipfile.ZipFile(fixture / "launcher-test.apk", "w") as archive:
                archive.writestr("AndroidManifest.xml", b"synthetic test manifest")
            for role_name, filename in hosted_runner.LAUNCHER_APKS:
                key, sha = f"build/{filename}", android.digest(fixture / filename)
                build["artifactRoles"][role_name] = {"path": key, "sha256": sha}
                build["artifacts"][key] = sha
            build.update(applicationSources={path: cargo_sources[path] for path in production.sources},
                         applicationNative=expected,
                         androidApplication={"scope": "readOnlyLauncherCompileOnly", "runtimeValidated": False,
                                             "productionLibraries": libraries})
        (fixture / "result.json").write_text(json.dumps(build), encoding="utf-8")

        def observe_manifest(path, *, target_package=None):
            if path.name == "launcher-test.apk":
                self.assertEqual(target_package, launcher_manifest["targetPackage"])
                return launcher_manifest
            return manifest

        shared = SimpleNamespace(_sha=android.digest, instrumentation_manifest=observe_manifest)
        arguments = (fixture, "b" * 40, "17", "2", android_sources, "entry", shared,
                     engine_build, storage_build, profile)
        _, _, proof = hosted_runner.fixture_identity(*arguments, example_sources=cargo_sources)
        self.assertEqual(proof[prefix + "Libraries"], libraries)
        if profile == storage_build.LOCAL_HOST:
            application = proof["androidApplication"]
            self.assertEqual(application["instrumentationManifest"], launcher_manifest)
            self.assertEqual(application["productionLibraries"], libraries)
            self.assertEqual(application["apkSha256"]["launcher.apk"], android.digest(launcher))
            with zipfile.ZipFile(launcher, "a") as archive:
                archive.writestr("unexpected", b"tampered")
            with self.assertRaisesRegex(ValueError, "Exact launcher APK digest mismatch"):
                hosted_runner.fixture_identity(*arguments, example_sources=cargo_sources)
        with self.assertRaisesRegex(ValueError, "exact Cargo source"):
            hosted_runner.fixture_identity(*arguments, example_sources={"wrong": "source"})
        aar = fixture / "fixture.aar"
        with zipfile.ZipFile(aar, "w") as archive:
            archive.writestr(f"jni/x86_64/{profile.library}", b"fixture-only JNI")
        with self.assertRaisesRegex(ValueError, "instrumentation-only"):
            storage_build.verify_packaged(apk, expected, engine_build, aar=aar, profile=profile)
        with zipfile.ZipFile(apk, "a") as archive:
            archive.writestr("lib/x86_64/foreign.so", b"foreign")
        with self.assertRaisesRegex(ValueError, "Unexpected or duplicate"):
            storage_build.verify_packaged(apk, expected, engine_build, profile=profile)

    def test_launcher_runtime_binds_activity_evidence_to_the_installed_target_uid(self):
        badging = ("package: name='org.weftext.android' versionCode='1'\n"
                   "minSdkVersion:'30'\ntargetSdkVersion:'36'\n"
                   "launchable-activity: name='org.weftext.android.MainActivity' label='Weftext'\n"
                   "native-code: 'arm64-v8a' 'x86_64'")
        hosted_runner.verify_launcher_badging(badging)
        with self.assertRaisesRegex(ValueError, "original APK must be"):
            hosted_runner.verify_launcher_badging(badging.replace("targetSdkVersion:'36'", "targetSdkVersion:'35'"))
        for field in ("MainActivity", "targetSdkVersion", "org.weftext.android"):
            with self.subTest(field=field), self.assertRaisesRegex(ValueError, "original APK must be"):
                hosted_runner.verify_launcher_badging(badging.replace(field, "other"))
        with self.assertRaisesRegex(ValueError, "original APK must be"):
            hosted_runner.verify_launcher_badging(badging.replace("'arm64-v8a' ", ""))

        fact = {"package": "org.weftext.android", "api": 35, "abi": "x86_64", "uid": 10210, "pid": 315,
                "unadmittedIntentRefused": True, "originalSourceVisible": True, "originalOwnerClosed": True,
                "systemBackClosedOwner": True,
                "originalLeaseReacquired": True, "originalUnchanged": True,
                "systemPickerSelectedOriginal": True, "canceledPickerPublishedNothing": True,
                "originalRequest": "00000000-0000-4000-8000-000000000000", "originalInode": 317,
                "originalSha256": "a" * 64, "originalLength": 32}

        def report(value):
            return {"testNames": [hosted_runner.LAUNCHER_TEST_NAME],
                    "statusEvents": [{"code": 2, "values": {"weftextAndroidLauncher": json.dumps(value)}}]}

        self.assertEqual(hosted_runner.launcher_facts(report(fact), 10210), fact)
        for invalid in ({**fact, "uid": 10211}, {**fact, "package": "org.weftext.android.test"},
                        {**fact, "originalSourceVisible": False}, {**fact, "originalLeaseReacquired": 1},
                        {**fact, "systemBackClosedOwner": False}):
            with self.assertRaisesRegex(ValueError, "Activity proof differs"):
                hosted_runner.launcher_facts(report(invalid), 10210)
        reopened = {key: fact[key] for key in (
            "package", "api", "abi", "uid", *hosted_runner.LAUNCHER_ORIGINAL_FACTS)}
        reopened["pid"] = 316

        def reopen_report(value):
            return {"testNames": [hosted_runner.LAUNCHER_REOPEN_TEST], "statusEvents": [
                {"code": 2, "values": {"weftextAndroidLauncherReopen": json.dumps(value)}}]}

        self.assertEqual(hosted_runner.launcher_reopen_facts(reopen_report(reopened), fact), reopened)
        for invalid in ({**reopened, "pid": 315}, {**reopened, "originalInode": 318},
                        {**reopened, "originalSha256": "b" * 64}):
            with self.assertRaisesRegex(ValueError, "different original or did not use a new process"):
                hosted_runner.launcher_reopen_facts(reopen_report(invalid), fact)

    def test_guest_exit_requires_valid_process_table_and_original_adb_owner(self):
        for invalid in ("", "PID", "PID\n123", "PID\n1\nerror", "PID\n1\n0", "NAME\n1"):
            owner = SimpleNamespace(adb_call=Mock(return_value=invalid))
            with self.subTest(invalid=invalid), self.assertRaisesRegex(ValueError, "guest process listing"):
                hosted_runner.wait_for_process_exit(owner, "readback", 2841)
            owner.adb_call.assert_called_once()
        owner = SimpleNamespace(adb_call=Mock(side_effect=["PID\n1\n2841", ValueError("owner changed")]))
        with (patch.object(hosted_runner.time, "sleep"), self.assertRaisesRegex(ValueError, "owner changed")):
            hosted_runner.wait_for_process_exit(owner, "readback", 2841)

    def test_launcher_waits_for_exit_and_rejects_preexisting_reopen_pid(self):
        for restarted in (3767, 99):
            evidence = {"instrumentationManifest": {"package": "org.weftext.android.test", "runner": "Runner"},
                        "apkSha256": {"launcher.apk": "digest", "launcher-test.apk": "digest"}}
            reads = {"launcher-process-readback": "  PID\n  1\n 2841",
                     "launcher-process-readback-2": "  PID\n  1\n 99",
                     "launcher-uid": "package:org.weftext.android uid:10210"}

            def adb_call(label, *arguments, **kwargs):
                return "Success" if label.startswith("install-") else reads.get(label, "")

            owner = SimpleNamespace(adb_call=Mock(side_effect=adb_call), state=self.root)
            shared = SimpleNamespace(_sha=lambda _: "digest", _instrumentation_events=Mock())
            with (self.subTest(restarted=restarted),
                  patch.object(hosted_runner, "launcher_facts", return_value={"pid": 2841}),
                  patch.object(hosted_runner, "require_launcher_picker_grant"),
                  patch.object(hosted_runner, "launcher_reopen_facts", return_value={"pid": restarted}),
                  patch.object(hosted_runner.time, "monotonic", side_effect=[0, 0, 0.25]),
                  patch.object(hosted_runner.time, "sleep") as sleep):
                if restarted == 99:
                    with self.assertRaisesRegex(ValueError, "already existed"):
                        hosted_runner.exercise_launcher(owner, self.root, shared, evidence)
                else:
                    hosted_runner.exercise_launcher(owner, self.root, shared, evidence)
                sleep.assert_called_once()
                calls = owner.adb_call.call_args_list
                labels = [call.args[0] for call in calls]
                start = labels.index("stop-launcher")
                self.assertEqual(labels[start:start+4], ["stop-launcher", "launcher-process-readback",
                                                       "launcher-process-readback-2", "instrument-launcher-reopen"])
                self.assertLess(calls[start+2].kwargs["seconds"], calls[start+1].kwargs["seconds"])
                self.assertTrue(evidence["originalProcessAbsent"])

    def test_launcher_removes_both_packages_after_uncertain_second_install(self):
        evidence = {"instrumentationManifest": {"package": "org.weftext.android.test"},
                    "apkSha256": {"launcher.apk": "digest", "launcher-test.apk": "digest"}}
        operations, packages = [], set()

        def adb_call(label, *arguments, **_):
            operations.append(label)
            if label.startswith("install-"):
                package = "org.weftext.android" + (".test" if label.endswith("-test.apk") else "")
                packages.add(package)
                if package.endswith(".test"):
                    raise TimeoutError("second install result unknown")
                return "Success"
            if label.startswith("uninstall-"):
                packages.remove(arguments[-1])
                return "Success"
            return "\n".join(f"package:{package}" for package in sorted(packages) if arguments[-1] in package)

        with self.assertRaisesRegex(TimeoutError, "second install result unknown"):
            hosted_runner.exercise_launcher(SimpleNamespace(adb_call=adb_call), self.root,
                                            SimpleNamespace(_sha=lambda _: "digest"), evidence)
        self.assertEqual(operations[-6:], ["removal-check-launcher-test.apk", "uninstall-launcher-test.apk",
                                           "after-launcher-test.apk", "removal-check-launcher.apk",
                                           "uninstall-launcher.apk", "after-launcher.apk"])
        self.assertEqual(evidence["packagesRemoved"], {"org.weftext.android.test": True, "org.weftext.android": True})
        self.assertEqual(packages, set())

    def test_launcher_picker_binds_evidence_to_its_download_and_read_grant(self):
        name = "weftext-abcdef789012.typ"
        contents = b"synthetic Typst bytes"
        digest = hashlib.sha256(contents).hexdigest()
        uid = 10210
        published = {"package": hosted_runner.LAUNCHER_PACKAGE, "uid": uid, "pid": 42,
                     "expectedName": name, "displayName": name, "relativePath": "Download/", "pending": 0,
                     "mediaStoreUri": "content://media/external_primary/downloads/71",
                     "documentId": "msf:71",
                     "documentUri": "content://com.android.providers.downloads.documents/document/msf%3A71",
                     "mediaStoreLength": len(contents), "mediaStoreSha256": digest, "downloadsRootSelected": True}
        completed = {**published, "phase": "verified", "grantedBeforeSelection": False,
                     "grantedAfterSelection": True, "grantedSha256": digest}
        original = {"pid": 42, "originalLength": len(contents), "originalSha256": digest}

        def output(evidence):
            return "INSTRUMENTATION_STATUS: weftextAndroidPickerEvidence=" + json.dumps(evidence) + "\n"

        path = self.root / "picker-failure.jpg"
        facts = hosted_runner.launcher_picker_evidence(output(completed), self.root, uid)
        self.assertEqual(facts, completed)
        hosted_runner.require_launcher_picker_grant(facts, original)
        self.assertFalse(path.exists())
        for invalid in ({**facts, "grantedAfterSelection": False}, {**facts, "grantedSha256": "0" * 64},
                        {**facts, "pid": 43}):
            with self.assertRaisesRegex(ValueError, "do not match"):
                hosted_runner.require_launcher_picker_grant(invalid, original)
        with self.assertRaisesRegex(ValueError, "exact synthetic download"):
            hosted_runner.launcher_picker_evidence(output({**completed, "documentId": "msf:72"}), self.root, uid)

        jpeg = b"\xff\xd8synthetic\xff\xd9"
        image = "INSTRUMENTATION_STATUS: weftextAndroidPickerImage=" + base64.b64encode(jpeg).decode() + "\n"
        failure = {**published, "phase": "select", "failure": "fixture filename not visible",
                   "activeWindowPackage": "com.google.android.documentsui", "controls": []}
        with self.assertRaisesRegex(ValueError, "outside the synthetic failure scope"):
            hosted_runner.launcher_picker_evidence(output({**failure, "activeWindowPackage": "other"}) + image,
                                                   self.root, uid)
        self.assertFalse(path.exists())
        evidence = hosted_runner.launcher_picker_evidence(output(failure) + image, self.root, uid)
        self.assertEqual(evidence["picture"]["sha256"], hashlib.sha256(jpeg).hexdigest())
        self.assertEqual(path.read_bytes(), jpeg)

    def test_local_host_jni_registration_preserves_exact_deny_outcomes(self):
        profile = storage_build.LOCAL_HOST
        fact = {"package": profile.app_package, "api": 35, "abi": "x86_64", "pid": 315, "uid": 10210,
                "unissuedIssue": 0, "unissuedRetire": 1, "unissuedBinding": "androidLocalSurfaceUnavailable",
                "unissuedContract": "androidLocalSurfaceUnavailable", "unissuedCapabilities": "androidLocalSurfaceUnavailable",
                "unissuedSave": "androidLocalIntentRejected", "hostFailure": "androidLocalOwnerUnavailable",
                "closePermitted": False}

        names = sorted(profile.test_names)

        def outcome(value, test_names=names):
            return {"testNames": test_names,
                    "statusEvents": [{"code": 2, "values": {"weftextAndroidLocalHostJni": json.dumps(value)}}]}

        self.assertEqual(hosted_runner.local_host_jni_facts(outcome(fact), profile, 10210), fact)
        for invalid in ({**fact, "uid": 10211}, {**fact, "unissuedRetire": 2},
                        {**fact, "unissuedIssue": False}, {**fact, "closePermitted": True}):
            with self.assertRaisesRegex(ValueError, "differs from the reviewed case"):
                hosted_runner.local_host_jni_facts(outcome(invalid), profile, 10210)
        with self.assertRaisesRegex(ValueError, "exact Android local host JNI case"):
            hosted_runner.local_host_jni_facts(outcome(fact, list(storage_build.STORAGE.test_names)), profile, 10210)

    def test_local_host_settled_core_binds_locks_original_process_and_reduced_response(self):
        profile = storage_build.LOCAL_HOST
        registration = {"uid": 10210, "pid": 315}
        denials = dict.fromkeys(
            ("sameBytesAlternatePath", "foreignRoot", "missingRoot", "pathAlias", "sessionReopen"), "outsideRoot")
        denials.update(save="androidLocalIntentRejected", draftPersist="androidLocalIntentRejected")
        original_open = {"appStatus": 200, "boundSession": True, "originalBytesRetained": True,
                         "draftEvidenceRetained": True, "closePermitted": True, "denials": denials}
        fact = {"package": profile.app_package, "api": 35, "abi": "x86_64", **registration,
                "wrongOriginalToken": -20, "preheldOriginalLock": -26, "activeOriginalLockErrno": 11,
                "releasedOriginalLock": 0, "originalReopened": True, "nonemptyJournal": -21,
                "originalSourceRead": True,
                "actualAppStatus": 200, "boundReply": True, "capabilityCount": 9,
                "ordinaryFileAuthority": False, "writeAuthority": False, "closePermitted": True,
                "staleAfterBindingDrop": 1, "version": "0.7.0-rc.11", "originalOpen": original_open}

        def outcome(value):
            return {"statusEvents": [{"code": 2, "values": {"weftextAndroidSettledCore": json.dumps(value)}}]}

        self.assertEqual(hosted_runner.local_host_settled_facts(outcome(fact), profile, registration), fact)
        for invalid in ({**fact, "pid": 316}, {**fact, "activeOriginalLockErrno": 13},
                        {**fact, "releasedOriginalLock": False}, {**fact, "writeAuthority": True},
                        {**fact, "nonemptyJournal": 0}, {**fact, "actualAppStatus": 500},
                        {**fact, "originalSourceRead": False},
                        {**fact, "originalOpen": {**original_open, "boundSession": 1}},
                        {**fact, "originalOpen": {**original_open, "denials": {**denials, "draftPersist": "accepted"}}}):
            with self.assertRaisesRegex(ValueError, "differs from the reviewed case"):
                hosted_runner.local_host_settled_facts(outcome(invalid), profile, registration)

    def test_local_host_author_binds_original_operation_and_installed_process(self):
        profile = storage_build.LOCAL_HOST
        registration = {"uid": 10210, "pid": 315}
        fact = {"package": profile.app_package, "api": 35, "abi": "x86_64", **registration,
                "operationId": "875e67a8-cc21-493d-9b77-072eb080419a", "result": 0}

        def outcome(*values):
            return {"statusEvents": [
                {"code": 2, "values": {"weftextAndroidPrivateAuthor": json.dumps(value)}} for value in values]}

        self.assertEqual(hosted_runner.local_host_author_facts(outcome(fact), profile, registration), fact)
        for invalid in ({**fact, "pid": 316}, {**fact, "result": False}, {**fact, "result": 102},
                        {**fact, "operationId": fact["operationId"].upper()}):
            with self.assertRaisesRegex(ValueError, "differs from the reviewed case"):
                hosted_runner.local_host_author_facts(outcome(invalid), profile, registration)
        for invalid in (outcome(), outcome(fact, fact)):
            with self.assertRaisesRegex(ValueError, "one private native author observation"):
                hosted_runner.local_host_author_facts(invalid, profile, registration)

    def test_core_storage_facts_require_exact_test_and_installed_application_uid(self):
        profile = storage_build.STORAGE
        package = profile.app_package
        self.assertEqual(hosted_runner.installed_fixture_uid(f"package:{package} uid:10210", package), 10210)
        for text in (f"package:{package} uid:99001", f"package:{package}.foreign uid:10210",
                     f"package:{package} uid:10210\npackage:foreign uid:10211"):
            with self.subTest(text=text), self.assertRaisesRegex(ValueError, "No unique application UID"):
                hosted_runner.installed_fixture_uid(text, package)
        fact = {"package": package, "api": 35, "abi": "x86_64", "pid": 302, "uid": 10210, "result": 0,
                "hardLinkOutcome": "coreRejected", "hardLinkErrno": 0,
                "publicationOutcome": "verified", "publicationResult": 0}

        def outcome(value, name=profile.test_names[0]):
            return {"testNames": [name],
                    "statusEvents": [{"code": 2, "values": {"weftextAndroidCoreCapability": json.dumps(value)}}]}

        self.assertEqual(hosted_runner.core_storage_facts(outcome(fact), profile, 10210), fact)
        for error in (1, 13):
            denied = {**fact, "hardLinkOutcome": "platformDenied", "hardLinkErrno": error}
            self.assertEqual(hosted_runner.core_storage_facts(outcome(denied), profile, 10210), denied)
        for label, error in (("coreRejected", 13), ("platformDenied", 0), ("platformDenied", 95),
                             ("platformDenied", True)):
            invalid = {**fact, "hardLinkOutcome": label, "hardLinkErrno": error}
            with self.assertRaisesRegex(ValueError, "exact hard-link outcome"):
                hosted_runner.core_storage_facts(outcome(invalid), profile, 10210)
        with self.assertRaisesRegex(ValueError, "reviewed Core capability case"):
            hosted_runner.core_storage_facts(outcome(fact, "other"), profile, 10210)
        for fabricated in ({**fact, "uid": 10211}, {**fact, "abi": "arm64-v8a"}, {**fact, "result": False},
                           {**fact, "publicationResult": False},
                           {**fact, "publicationOutcome": "publicationRejected",
                            "publicationResult": 37 * 4096 + 95},
                           {**fact, "publicationOutcome": "publicationUnconfirmed",
                            "publicationResult": 40 * 4096 + 5},
                           {**fact, "publicationOutcome": "originalJournalFixtureFailed",
                            "publicationResult": 64 * 4096},
                           {**fact, "publicationOutcome": "originalDraftFixtureFailed",
                            "publicationResult": 78 * 4096},
                           {**fact, "publicationOutcome": "orderedSaveFixtureFailed",
                            "publicationResult": 88 * 4096}):
            with self.assertRaisesRegex(ValueError, "exact installed app"):
                hosted_runner.core_storage_facts(outcome(fabricated), profile, 10210)

    def test_engine_device_entry_uses_the_hosted_runtime_test_inventory(self):
        arguments = SimpleNamespace(profile="engine", state_root=str(self.root / "state"),
                                    fixture=str(self.root / "fixture"), sdk=str(self.root / "sdk"),
                                    avdmanager=str(self.root / "avdmanager"), java_home=str(self.root / "java"))
        run = Mock(return_value=0)
        hosted = SimpleNamespace(run=run, ENGINE_TESTS=hosted_runner.ENGINE_TESTS)
        modules = {"device_runner": SimpleNamespace(_path=Path), "hosted_device_runner": hosted,
                   "engine_build": engine_build}
        with (patch.object(android, "device_module", side_effect=lambda name="device_runner": modules[name]),
              patch.object(android, "github_compile_state", return_value=(Path(arguments.state_root), "a" * 40)),
              patch.object(android, "absolute_directory", side_effect=Path),
              patch.object(android, "check", return_value={"sources": {}})):
            self.assertEqual(android.run_hosted_device(arguments), 0)
        self.assertEqual(run.call_args.kwargs["test_count"], len(hosted.ENGINE_TESTS))


if __name__ == "__main__":
    unittest.main()
