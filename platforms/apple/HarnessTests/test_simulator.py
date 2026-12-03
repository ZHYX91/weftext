"""Pure build qualification and ownership checks without Apple tools or OS processes."""
from pathlib import Path
from contextlib import nullcontext
import errno
import importlib.util
import json
import plistlib
import subprocess
import tempfile
import unittest
from unittest.mock import call, patch

ROOT = Path(__file__).resolve().parents[3]
SPEC = importlib.util.spec_from_file_location("weftext_apple_entry", ROOT / "scripts" / "apple.py")
ENTRY = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(ENTRY)


class SimulatorOwnershipTests(unittest.TestCase):
    UDID = "A9642E97-FC21-4E4B-B384-DA49AEAC78BF"
    NAME = "Weftext-39b8e279-5736-4da5-b7b4-b8511781b934"

    def device(self, **changes):
        value = {"udid": self.UDID, "name": self.NAME, "deviceTypeIdentifier": ENTRY.SIMULATOR_DEVICE_TYPE,
                 "isAvailable": True, "state": "Shutdown"}
        value.update(changes)
        return value

    def inventory(self, device=None, runtime=None):
        return {"devices": {runtime or ENTRY.SIMULATOR_RUNTIME: [device or self.device()]}}

    def test_actual_original_tuple_required_before_any_owned_action(self):
        self.assertEqual(ENTRY.owned_device(self.inventory(), self.UDID, self.NAME)["state"], "Shutdown")
        for changed in [{"name": "other"}, {"deviceTypeIdentifier": "other"}, {"isAvailable": False},
                        {"deviceTypeIdentifier": None}]:
            with self.subTest(changed=changed), self.assertRaises(ValueError):
                ENTRY.owned_device(self.inventory(self.device(**changed)), self.UDID, self.NAME)
        with self.assertRaises(ValueError):
            ENTRY.owned_device(self.inventory(runtime="foreign-runtime"), self.UDID, self.NAME)

    def test_scoped_inventory_cannot_substitute_or_include_other_devices(self):
        self.assertEqual(ENTRY.scoped_simulator_device(self.inventory(), self.UDID, self.NAME)["state"], "Shutdown")
        substitute = self.device(udid="F9A74953-0178-493A-A59C-BB6C58A23D28")
        with self.assertRaises(ValueError):
            ENTRY.scoped_simulator_device(self.inventory(substitute), self.UDID, self.NAME)
        inventory = self.inventory()
        inventory["devices"][ENTRY.SIMULATOR_RUNTIME].append(substitute)
        with self.assertRaises(ValueError):
            ENTRY.scoped_simulator_device(inventory, self.UDID, self.NAME)

    def test_duplicate_udid_cannot_be_hidden_in_another_runtime(self):
        inventory = self.inventory()
        inventory["devices"]["foreign-runtime"] = [self.device(name="other")]
        with self.assertRaises(ValueError):
            ENTRY.owned_device(inventory, self.UDID, self.NAME)

    def test_ambiguous_create_reconciles_only_new_exact_original_tuple(self):
        before = {"devices": {ENTRY.SIMULATOR_RUNTIME: []}}
        self.assertEqual(ENTRY.reconcile_created_device(self.inventory(), before, self.NAME), self.UDID)
        with self.assertRaises(ValueError):
            ENTRY.reconcile_created_device(self.inventory(), self.inventory(), self.NAME)
        with self.assertRaises(ValueError):
            ENTRY.reconcile_created_device(before, before, self.NAME)
        ambiguous = self.inventory()
        ambiguous["devices"][ENTRY.SIMULATOR_RUNTIME].append(self.device(udid="F9A74953-0178-493A-A59C-BB6C58A23D28"))
        with self.assertRaises(ValueError):
            ENTRY.reconcile_created_device(ambiguous, before, self.NAME)

    def test_uuid_aliases_are_not_os_identity_receipts(self):
        self.assertEqual(ENTRY.simulator_udid(self.UDID.lower()), self.UDID)
        for alias in ["{" + self.UDID + "}", self.UDID.replace("-", ""), " " + self.UDID, None]:
            with self.subTest(alias=alias), self.assertRaises((ValueError, TypeError)):
                ENTRY.simulator_udid(alias)

    def test_duplicate_inventory_keys_are_not_silently_rebound(self):
        with self.assertRaises(ValueError):
            ENTRY.strict_inventory('{"devices":{},"devices":{"different":[]}}')


class SimulatorQualificationTests(unittest.TestCase):
    def test_runtime_qualification_matches_the_observed_host_architecture(self):
        runtime = {"identifier": ENTRY.SIMULATOR_RUNTIME, "version": "18.5", "buildversion": "22F77",
                   "isAvailable": True, "supportedDeviceTypes": [{"identifier": ENTRY.SIMULATOR_DEVICE_TYPE}]}
        for architecture, other in (("arm64", "x86_64"), ("x86_64", "arm64")):
            with self.subTest(architecture=architecture):
                row = {**runtime, "supportedArchitectures": [architecture]}
                self.assertIs(ENTRY.simulator_runtime({"runtimes": [row]}, architecture), row)
                with self.assertRaises(ValueError):
                    ENTRY.simulator_runtime({"runtimes": [row]}, other)
                with self.assertRaises(ValueError):
                    ENTRY.simulator_runtime({"runtimes": [row, row]}, architecture)
        with self.assertRaises(ValueError):
            ENTRY.host_architecture("aarch64")

    def test_owned_shutdown_does_not_need_a_global_read_after_postboot_timeout(self):
        udid = SimulatorOwnershipTests.UDID
        primary = RuntimeError("TEST exact postboot query timed out")
        commands = {}
        record = {"hostArchitecture": "x86_64"}
        runtime = {"identifier": ENTRY.SIMULATOR_RUNTIME, "version": "18.5", "buildversion": "22F77",
                   "isAvailable": True, "supportedArchitectures": ["x86_64"],
                   "supportedDeviceTypes": [{"identifier": ENTRY.SIMULATOR_DEVICE_TYPE}]}

        def run_command(argv, run, label, env, timeout, receipt, cwd):
            commands[label] = argv
            device = {"udid": udid, "name": receipt["simulator"]["name"], "isAvailable": True,
                      "deviceTypeIdentifier": ENTRY.SIMULATOR_DEVICE_TYPE, "state": "Shutdown"}
            if label == "simulator-after-boot":
                raise primary
            replies = {
                "simulator-runtimes": {"runtimes": [runtime]},
                "simulator-device-types": {"devicetypes": [{"identifier": ENTRY.SIMULATOR_DEVICE_TYPE}]},
                "simulator-before-create": {"devices": {ENTRY.SIMULATOR_RUNTIME: []}},
                "simulator-after-create": {"devices": {ENTRY.SIMULATOR_RUNTIME: [device]}},
                "simulator-after-cleanup": {"devices": {ENTRY.SIMULATOR_RUNTIME: [device]}},
            }
            return udid if label == "simulator-create" else json.dumps(replies.get(label, {}))

        with tempfile.TemporaryDirectory() as directory:
            run = Path(directory)
            with patch.object(ENTRY, "qualify_simulator_tools", return_value={"simctl": "TEST-simctl"}), \
                    patch.object(ENTRY, "simulator_test_environment", return_value=({}, {})), \
                    patch.object(ENTRY, "run_command", side_effect=run_command), \
                    self.assertRaises(RuntimeError) as raised:
                ENTRY.run_simulator_tests(run, run, "TEST-scheme", {}, record)
            self.assertIs(raised.exception, primary)
            self.assertNotIn("simulator-before-cleanup", commands)
            self.assertNotIn("ios-simulator-tests", commands)
            self.assertEqual(commands["simulator-shutdown"], ["TEST-simctl", "shutdown", udid])
            self.assertEqual(commands["simulator-before-create"], ["TEST-simctl", "list", "--json", "devices"])
            for label in ("simulator-after-create", "simulator-after-boot", "simulator-after-cleanup"):
                self.assertEqual(commands[label], ["TEST-simctl", "list", "--json", "devices", udid])
            self.assertTrue(record["simulator"]["bootStatusCompleted"])
            self.assertFalse(record["simulator"]["cleanupUnknown"])
            self.assertEqual(record["simulator"]["finalState"], "Shutdown")
            self.assertFalse(record["simulator"]["testsPassed"])

    def test_xcresult_qualifies_only_the_exact_device_build_architecture_and_count(self):
        udid = SimulatorOwnershipTests.UDID
        counts = {"passedTests": 3, "failedTests": 0, "skippedTests": 0, "expectedFailures": 0}
        device = {"deviceId": udid, "architecture": "x86_64", "osVersion": "18.5", "osBuildNumber": "22F77",
                  "platform": "iOS Simulator", "modelName": "iPhone 16"}
        configuration = {"device": device, **counts}
        summary = {"result": "Passed", "totalTestCount": 3, "devicesAndConfigurations": [configuration], **counts}
        self.assertIs(ENTRY.simulator_test_receipt(summary, udid, "x86_64", "22F77", 3), device)
        for change in ({"architecture": "arm64"}, {"osBuildNumber": "22F88"}, {"osVersion": "18.4"},
                       {"deviceId": "9AEB2000-0000-4000-8000-000000000003"}):
            changed = {**configuration, "device": {**device, **change}}
            with self.subTest(change=change), self.assertRaises(ValueError):
                ENTRY.simulator_test_receipt({**summary, "devicesAndConfigurations": [changed]},
                                             udid, "x86_64", "22F77", 3)
        for change in ({"devicesAndConfigurations": [configuration, configuration]}, {"skippedTests": 1},
                       {"failedTests": 1}, {"totalTestCount": 4}):
            with self.subTest(change=change), self.assertRaises(ValueError):
                ENTRY.simulator_test_receipt({**summary, **change}, udid, "x86_64", "22F77", 3)

    def test_simulator_test_bundle_mach_o_matches_native_host(self):
        for host, binary in (("x86_64", "x86_64"), ("arm64", "arm64"), ("x86_64", "arm64")):
            with self.subTest(host=host, binary=binary), tempfile.TemporaryDirectory() as directory:
                run = Path(directory).resolve()
                bundle = run / "ios-tests" / "Build" / "Products" / "Test.xctest"
                bundle.mkdir(parents=True)
                (bundle / "Info.plist").write_bytes(plistlib.dumps({"CFBundleExecutable": "Test"}))
                (bundle / "Test").write_bytes(bytes.fromhex("cffaedfe") + bytes(28))
                record = {"simulatorTestsRequested": True, "hostArchitecture": host}
                observations = iter(("TEST Mach-O bundle", binary, "MH_BUNDLE"))
                with patch.object(ENTRY, "run_command", side_effect=lambda *args: next(observations)):
                    if host != binary:
                        with self.assertRaises(ValueError):
                            ENTRY.freeze_roles(run, run, {}, record, require_complete=False)
                    else:
                        ENTRY.freeze_roles(run, run, {}, record, require_complete=False)
                        self.assertEqual(record["roles"]["ios-simulator-test-bundle"]["architectures"], [host])

    def test_webkit_overlay_is_scoped_to_the_owned_xctest_process(self):
        with tempfile.TemporaryDirectory() as directory:
            bundle = Path(directory).resolve()
            library = bundle / "Contents/Resources/RuntimeRoot/System/Cryptexes/OS/usr/lib/swift/libswiftWebKit.dylib"
            library.parent.mkdir(parents=True)
            library.write_bytes(b"TEST overlay")
            original = {"DEVELOPER_DIR": "TEST Xcode"}
            runtime = {"bundlePath": str(bundle)}
            environment, receipt = ENTRY.simulator_test_environment(runtime, original)
            key = "TEST_RUNNER_DYLD_FALLBACK_LIBRARY_PATH"
            self.assertNotIn(key, original)
            self.assertEqual(environment[key], str(library.parent))
            self.assertEqual(receipt["library"], str(library))
            with self.assertRaises(ValueError):
                ENTRY.simulator_test_environment(runtime, environment)


class ApfsProbeTests(unittest.TestCase):
    def test_apfs_reopen_needs_original_volume_parent_leaf_and_independent_syncs(self):
        exercise = {"volumeUuid": "a1642e97-fc21-4e4b-b384-da49aeac78bf", "rootObject": "0100000000000000",
                    "directoryObject": "0200000000000000", "publishedObject": "0300000000000000",
                    "syncErrnos": {"file": 0, "fullFile": 0, "directory": 0, "root": 0}}
        ENTRY.qualify_apfs_receipts(exercise, dict(exercise))
        for key in ("volumeUuid", "rootObject", "directoryObject", "publishedObject"):
            with self.subTest(key=key), self.assertRaises(ValueError):
                ENTRY.qualify_apfs_receipts(exercise, {**exercise, key: None})
        for key in exercise["syncErrnos"]:
            failed = {**exercise, "syncErrnos": {**exercise["syncErrnos"], key: errno.ENOTSUP}}
            with self.subTest(key=key), self.assertRaises(ValueError):
                ENTRY.qualify_apfs_receipts(failed, dict(exercise))

    def test_existing_output_is_rejected_before_any_apple_tool(self):
        with tempfile.TemporaryDirectory() as directory:
            temporary = Path(directory).resolve()
            tool = temporary / "Developer" / "usr" / "bin" / "xcodebuild"
            tool.parent.mkdir(parents=True)
            tool.touch()
            original = temporary / "existing"
            original.mkdir()
            with patch.object(ENTRY.sys, "platform", "darwin"), \
                    patch.object(ENTRY, "run_command") as command, self.assertRaises(FileExistsError):
                ENTRY.probe_apfs(original, temporary / "Developer")
            command.assert_not_called()
            self.assertEqual(list(original.iterdir()), [])


class BuildQualificationTests(unittest.TestCase):
    def test_runtime_inventory_only_required_for_requested_simulator_execution(self):
        for simulator_tests in (False, True):
            with self.subTest(simulator_tests=simulator_tests), tempfile.TemporaryDirectory() as directory:
                root = Path(directory).resolve()
                (root / "apple.py").touch()
                package = root / "platforms" / "apple"
                tests = package / "Tests" / "WeftextAppleHostTests"
                tests.mkdir(parents=True)
                (tests / "NativeWebSurfaceTests.swift").write_text("func testBridge() {}", encoding="utf-8")
                developer = root / "Developer"
                tool = developer / "usr" / "bin" / "xcodebuild"
                tool.parent.mkdir(parents=True)
                tool.touch()
                state = root / "state"
                runtime_failure = RuntimeError("TEST runtime inventory unavailable")
                commands = []

                def run_command(argv, run, label, env, timeout, record, cwd=package):
                    commands.append((argv, label))
                    if Path(argv[0]).name == "simctl" and "runtimes" in argv:
                        raise runtime_failure
                    return {
                        "architecture": "x86_64",
                        "macos-tests": "Test Case testBridge passed",
                        "schemes": '{"workspace":{"schemes":["WeftextAppleHost"]}}',
                    }.get(label, "")

                with patch.object(ENTRY.sys, "platform", "darwin"), patch.object(ENTRY, "ROOT", root), \
                        patch.object(ENTRY, "PACKAGE", package), patch.object(ENTRY, "__file__", root / "apple.py"), \
                        patch.object(ENTRY, "run_command", side_effect=run_command), \
                        patch.object(ENTRY, "freeze_roles"), patch.object(ENTRY, "print", create=True), \
                        patch.object(ENTRY, "qualify_simulator_tools", return_value={"simctl": "/test/simctl"}) as qualify:
                    if simulator_tests:
                        with self.assertRaises(RuntimeError) as raised:
                            ENTRY.build(state, developer, simulator_tests=True)
                        self.assertIs(raised.exception, runtime_failure)
                    else:
                        self.assertEqual(ENTRY.build(state, developer), 0)

                self.assertIn("ios-sdk-build", [label for _, label in commands])
                simulator_commands = [label for argv, label in commands if Path(argv[0]).name == "simctl"]
                self.assertEqual(qualify.call_count, int(simulator_tests))
                if simulator_tests:
                    self.assertEqual(simulator_commands, ["simulator-runtimes"])
                else:
                    self.assertEqual(simulator_commands, [])
                receipt = json.loads(next(state.glob("*/result.json")).read_text(encoding="utf-8"))
                self.assertEqual(receipt["state"], "failed" if simulator_tests else "passed")
                self.assertEqual(receipt["mechanismValidation"]["iOSSimulatorRuntime"], "not run")
                if simulator_tests:
                    self.assertFalse(receipt["simulator"]["createAttempted"])
                    self.assertFalse(receipt["simulator"]["bootAttempted"])
                    self.assertIsNone(receipt["simulator"]["udid"])
                    self.assertFalse(receipt["simulator"]["cleanupUnknown"])


class CommandProcess:
    pid = 1243

    def __init__(self, waits):
        self.waits = list(waits)
        self.wait_timeouts = []
        self.returncode = None

    def wait(self, timeout):
        self.wait_timeouts.append(timeout)
        outcome = self.waits.pop(0)
        if isinstance(outcome, BaseException):
            raise outcome
        self.returncode = outcome
        return outcome

    def poll(self):
        return self.returncode


class CommandSupervisionTests(unittest.TestCase):
    def exercise(self, waits, signals, expected=None, clock=None):
        process = CommandProcess(waits)
        record = {"commands": []}
        output = b"TEST original command bytes\n"

        def spawn(argv, **options):
            self.assertEqual(argv, ["TEST-owned-command"])
            self.assertTrue(options["start_new_session"])
            options["stdout"].write(output)
            options["stdout"].flush()
            return process

        with tempfile.TemporaryDirectory() as directory:
            run = Path(directory)
            with patch.object(ENTRY.subprocess, "Popen", side_effect=spawn), \
                    patch.object(ENTRY.os, "killpg", side_effect=signals, create=True) as group, \
                    patch.object(ENTRY.signal, "SIGKILL", 9, create=True), \
                    patch.object(ENTRY.time, "sleep"), \
                    (patch.object(ENTRY.time, "monotonic", side_effect=clock) if clock is not None else nullcontext()):
                failure = None
                if expected:
                    with self.assertRaises(expected) as raised:
                        ENTRY.run_command(["TEST-owned-command"], run, "runtimes", {}, 60, record, run)
                    failure = raised.exception
                else:
                    self.assertEqual(ENTRY.run_command(["TEST-owned-command"], run, "runtimes", {}, 60, record, run), output.decode())
                signals_sent = list(group.call_args_list)
            saved = json.loads((run / "result.json").read_text(encoding="utf-8"))
            self.assertEqual(saved, record)
            self.assertEqual((run / "runtimes.log").read_bytes(), output)
        self.assertEqual(process.wait_timeouts, [60, 10])
        return process, record["commands"][0], signals_sent, failure

    def test_deadline_and_denied_signal_keep_original_cause_and_reap_original_leader(self):
        denied = PermissionError(errno.EPERM, "TEST signal denied")
        process, entry, signals, failure = self.exercise(
            [subprocess.TimeoutExpired("TEST-owned-command", 60), 0], [None, denied], RuntimeError)
        self.assertEqual(signals, [call(process.pid, 0), call(process.pid, 9)])
        self.assertEqual(entry["terminationReason"], "deadline")
        self.assertEqual(entry["cleanupErrors"][0]["phase"], "groupSignal")
        self.assertEqual(entry["cleanupErrors"][0]["errno"], errno.EPERM)
        self.assertTrue(entry["ownedLeaderReaped"])
        self.assertFalse(entry["ownedGroupGone"])
        self.assertTrue(entry["cleanupUnknown"])
        self.assertEqual(entry["exitCode"], 0)
        self.assertEqual(entry["state"], "failed")
        self.assertIn("deadline", str(failure))
        self.assertIs(failure.__cause__, denied)

    def test_denied_probe_does_not_signal_or_skip_original_leader_wait(self):
        process, entry, signals, _ = self.exercise(
            [subprocess.TimeoutExpired("TEST-owned-command", 60), 0],
            [PermissionError(errno.EPERM, "TEST probe denied")], RuntimeError)
        self.assertEqual(signals, [call(process.pid, 0)])
        self.assertEqual(entry["terminationReason"], "deadline")
        self.assertEqual(entry["cleanupErrors"][0]["phase"], "groupProbe")
        self.assertTrue(entry["ownedLeaderReaped"])
        self.assertTrue(entry["cleanupUnknown"])
        self.assertEqual(entry["state"], "failed")

    def test_probe_after_signal_error_keeps_deadline_and_does_not_repeat_signal(self):
        process, entry, signals, _ = self.exercise(
            [subprocess.TimeoutExpired("TEST-owned-command", 60), 0],
            [None, None, OSError(errno.EIO, "TEST later probe failed")], RuntimeError,
            clock=[0, 1, 2, 3])
        self.assertEqual(signals, [call(process.pid, 0), call(process.pid, 9), call(process.pid, 0)])
        self.assertEqual(entry["terminationReason"], "deadline")
        self.assertEqual(entry["cleanupErrors"][0]["phase"], "groupProbeAfterSignal")
        self.assertTrue(entry["ownedLeaderReaped"])
        self.assertTrue(entry["cleanupUnknown"])

    def test_leader_wait_failure_records_both_cleanup_errors_without_overwriting_deadline(self):
        _, entry, _, _ = self.exercise(
            [subprocess.TimeoutExpired("TEST-owned-command", 60), subprocess.TimeoutExpired("TEST-owned-command", 10)],
            [None, PermissionError(errno.EPERM, "TEST signal denied")], RuntimeError)
        self.assertEqual(entry["terminationReason"], "deadline")
        self.assertEqual([error["phase"] for error in entry["cleanupErrors"]], ["groupSignal", "leaderWait"])
        self.assertFalse(entry["ownedLeaderReaped"])
        self.assertIsNone(entry["exitCode"])
        self.assertTrue(entry["cleanupUnknown"])
        self.assertEqual(entry["state"], "failed")

    def test_original_command_exception_survives_cleanup_permission_error(self):
        original = ValueError("TEST original command observation failed")
        _, entry, _, failure = self.exercise(
            [original, 7], [PermissionError(errno.EPERM, "TEST probe denied")], ValueError)
        self.assertIs(failure, original)
        self.assertEqual(entry["terminationReason"], "ValueError")
        self.assertEqual(entry["exitCode"], 7)
        self.assertEqual(entry["state"], "failed")

    def test_group_still_unverified_after_bounded_signal_wait_cannot_pass(self):
        process, entry, signals, _ = self.exercise(
            [subprocess.TimeoutExpired("TEST-owned-command", 60), 0],
            [None, None], RuntimeError, clock=[0, 1, 11, 12])
        self.assertEqual(signals, [call(process.pid, 0), call(process.pid, 9)])
        self.assertFalse(entry["ownedGroupGone"])
        self.assertTrue(entry["ownedLeaderReaped"])
        self.assertTrue(entry["cleanupUnknown"])
        self.assertEqual(entry["terminationReason"], "deadline")
        self.assertEqual(entry["state"], "failed")

    def test_known_gone_group_and_reaped_zero_leader_preserve_success(self):
        process, entry, signals, _ = self.exercise([0, 0], [ProcessLookupError()])
        self.assertEqual(signals, [call(process.pid, 0)])
        self.assertTrue(entry["ownedGroupGone"])
        self.assertTrue(entry["ownedLeaderReaped"])
        self.assertFalse(entry["cleanupUnknown"])
        self.assertNotIn("cleanupErrors", entry)
        self.assertEqual(entry["exitCode"], 0)
        self.assertEqual(entry["state"], "passed")

    def test_known_gone_group_cannot_promote_nonzero_command_to_success(self):
        _, entry, _, failure = self.exercise([7, 7], [ProcessLookupError()], RuntimeError)
        self.assertFalse(entry["cleanupUnknown"])
        self.assertEqual(entry["exitCode"], 7)
        self.assertEqual(entry["state"], "failed")
        self.assertIn("exit 7", str(failure))


if __name__ == "__main__":
    unittest.main()
