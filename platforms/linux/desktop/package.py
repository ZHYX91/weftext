#!/usr/bin/env python3
"""Build and check the controlled GTK desktop Debian candidate."""

import argparse
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import subprocess
import sys
import tarfile
import tomllib

DESKTOP = Path(__file__).resolve().parent
ROOT = DESKTOP.parents[2]
NAME = "weftext-gtk-viewer"
PRIVATE = f"usr/lib/{NAME}"
VIEWER = f"{PRIVATE}/{NAME}"
EXTENSION = f"{PRIVATE}/web-process-extensions/libweftext-gtk-viewer.so"
COPYRIGHT = f"usr/share/doc/{NAME}/copyright"
COMMAND = f"usr/bin/{NAME}"
COMMAND_TARGET = f"../lib/{NAME}/{NAME}"
ABI_FLOORS = {"libgtk-4-1": "4.14", "libwebkitgtk-6.0-4": "2.48"}
BUILD_LIBRARIES = ("gtk4", "glib-2.0", "webkitgtk-6.0",
                   "webkitgtk-web-process-extension-6.0", "gmodule-2.0")
LOCKED_INPUTS = ("Cargo.lock", "app/package-lock.json")


def output(*args, cwd=None):
    return subprocess.check_output(args, cwd=cwd, text=True).strip()


def sha256(stream):
    digest = hashlib.sha256()
    while chunk := stream.read(1024 * 1024):
        digest.update(chunk)
    return digest.hexdigest()


def digest(path):
    with path.open("rb") as stream:
        return sha256(stream)


def require(condition, message):
    if not condition:
        raise ValueError(message)


def check_checkout(commit):
    require(output("git", "rev-parse", "HEAD", cwd=ROOT) == commit,
            f"Source checkout must be at {commit}")
    status = output("git", "status", "--porcelain=v1", "--untracked-files=all",
                    "--ignore-submodules=none", cwd=ROOT)
    require(not status, f"Source checkout must be clean:\n{status}")


def archive_contents(package, operation):
    members = {}
    with subprocess.Popen(["dpkg-deb", operation, package], stdout=subprocess.PIPE) as result:
        with tarfile.open(fileobj=result.stdout, mode="r|") as archive:
            for member in archive:
                name = member.name.removeprefix("./")
                require(member.uid == member.gid == 0, f"Non-root archive owner for {name}")
                require(name not in members, f"Duplicate archive member {name}")
                identity = {"mode": f"{member.mode:04o}"}
                if member.isdir():
                    identity["type"] = "directory"
                elif member.issym():
                    identity.update(type="symlink", target=member.linkname)
                elif member.isfile():
                    with archive.extractfile(member) as stream:
                        identity.update(type="file", sha256=sha256(stream))
                else:
                    raise ValueError(f"Unexpected archive member type for {name}")
                members[name] = identity
        # The tar reader can reach the EOF marker before dpkg-deb drains its padding.
        while result.stdout.read(64 * 1024):
            pass
        require(result.wait() == 0, f"Unable to read {operation} from {package}")
    return members


def check_package(package, receipt):
    files = receipt["payload_sha256"]
    require(set(files) == {VIEWER, EXTENSION, COPYRIGHT}, "Unexpected payload receipt paths")
    expected = {
        path: {"mode": "0755" if path == VIEWER else "0644", "type": "file", "sha256": checksum}
        for path, checksum in files.items()
    }
    expected[COMMAND] = {"mode": "0777", "type": "symlink", "target": COMMAND_TARGET}
    for name in tuple(expected):
        for parent in PurePosixPath(name).parents:
            expected[str(parent)] = {"mode": "0755", "type": "directory"}
    require(archive_contents(package, "--fsys-tarfile") == expected,
            "Debian payload differs from the required paths, modes, link or SHA-256 digests")
    control_digest = hashlib.sha256(package_control(receipt["debian"]).encode("utf-8")).hexdigest()
    require(control_digest == receipt["control_sha256"], "Debian control fields differ from the receipt")
    require(archive_contents(package, "--ctrl-tarfile") == {
        ".": {"mode": "0755", "type": "directory"},
        "control": {"mode": "0644", "type": "file", "sha256": control_digest},
    }, "Debian control archive differs from its receipt or contains extra entries")


def runtime_dependencies(build, staged):
    debian = build / "debian"
    (debian / "control").write_text(
        f"Source: {NAME}\nSection: editors\nPriority: optional\n\n"
        f"Package: {NAME}\nArchitecture: any\nDescription: Weftext controlled GTK desktop\n",
        encoding="utf-8",
    )
    staged_relative = staged.relative_to(build)
    result = output("dpkg-shlibdeps", "-O", staged_relative / VIEWER, staged_relative / EXTENSION,
                    cwd=build)
    require(result.startswith("shlibs:Depends="), "Missing Debian shared-library dependencies")
    dependencies = result.removeprefix("shlibs:Depends=").split(", ")
    for name, minimum in ABI_FLOORS.items():
        for index, dependency in enumerate(dependencies):
            match = re.fullmatch(rf"{re.escape(name)}(?: \(>= ([^()]+)\))?", dependency)
            if match:
                version = match[1]
                if not version or subprocess.run(
                    ["dpkg", "--compare-versions", version, "lt", minimum], check=False,
                ).returncode == 0:
                    dependencies[index] = f"{name} (>= {minimum})"
                break
        else:
            raise ValueError(f"Required ABI library {name} is missing from Debian dependencies")
    return ", ".join(dependencies)


def package_control(debian):
    return (
        f"Package: {NAME}\nVersion: {debian['version']}\nArchitecture: {debian['architecture']}\n"
        "Section: editors\nPriority: optional\n"
        "Maintainer: Weftext <noreply@github.com>\n"
        "Homepage: https://github.com/ZHYX91/weftext\n"
        f"Depends: {debian['depends']}\n"
        "Description: Weftext controlled GTK desktop candidate\n"
        " Opens one enrolled Weftext note in viewer or Draft mode.\n"
    )


def build_candidate(destination, commit):
    require(os.getuid() != 0, "Build the candidate as an unprivileged user")
    os_release = Path("/etc/os-release").read_text(encoding="utf-8").splitlines()
    require("ID=ubuntu" in os_release and 'VERSION_ID="24.04"' in os_release,
            "The candidate build requires Ubuntu 24.04")
    check_checkout(commit)
    arch = output("dpkg", "--print-architecture")
    app_version = tomllib.loads((ROOT / "crates/weftext-app/Cargo.toml").read_text(
        encoding="utf-8"))["package"]["version"]
    version = app_version.replace("-", "~", 1)
    subprocess.run(["dpkg", "--validate-version", version], check=True)

    destination.mkdir(mode=0o700)
    built = destination / "build"
    subprocess.run(["bash", DESKTOP / "build.sh", built], cwd=ROOT, check=True)
    check_checkout(commit)

    staged = built / "debian" / NAME
    inputs = {
        VIEWER: built / NAME,
        EXTENSION: built / "web-process-extensions" / "libweftext-gtk-viewer.so",
        COPYRIGHT: ROOT / "LICENSE",
    }
    payload = {}
    for path, source in inputs.items():
        mode = "0755" if path == VIEWER else "0644"
        subprocess.run(["install", "-D", "-m", mode, source, staged / path], check=True)
        payload[path] = digest(source)
    (staged / COMMAND).parent.mkdir(parents=True)
    (staged / COMMAND).symlink_to(COMMAND_TARGET)
    control = staged / "DEBIAN" / "control"
    control.parent.mkdir()
    debian = {"name": NAME, "version": version, "architecture": arch,
              "depends": runtime_dependencies(built, staged)}
    control.write_text(package_control(debian), encoding="utf-8")
    for directory in (staged, *(path for path in staged.rglob("*") if path.is_dir())):
        directory.chmod(0o755)
    control.chmod(0o644)
    package = destination / f"{NAME}_{version}_{arch}.deb"
    epoch = output("git", "show", "-s", "--format=%ct", commit, cwd=ROOT)
    subprocess.run(["dpkg-deb", "--root-owner-group", "--build", staged, package],
                   env={**os.environ, "SOURCE_DATE_EPOCH": epoch}, check=True)

    frontend = ROOT / "app/dist"
    receipt = {
        "commit": commit,
        "tree": output("git", "rev-parse", f"{commit}^{{tree}}", cwd=ROOT),
        "build_profile": "release",
        "build_host": "Ubuntu 24.04",
        "input_sha256": {path: digest(ROOT / path) for path in LOCKED_INPUTS},
        "tool_versions": {tool: output(tool, "--version").splitlines()[0]
                          for tool in ("cargo", "rustc", "node", "npm", "cc", "dpkg-deb")},
        "build_library_versions": {name: output("pkg-config", "--modversion", name)
                                   for name in BUILD_LIBRARIES},
        "embedded_frontend_sha256": {path.relative_to(frontend).as_posix(): digest(path)
                                     for path in sorted(frontend.rglob("*")) if path.is_file()},
        "rust_build_log_sha256": digest(built / "rust-build.log"),
        "debian": debian,
        "control_sha256": digest(control),
        "payload_sha256": payload,
        "package_sha256": digest(package),
    }
    check_package(package, receipt)
    check_checkout(commit)
    (destination / "PACKAGE.json").write_text(json.dumps(receipt, indent=2, sort_keys=True) + "\n",
                                              encoding="utf-8")
    print(package)


def check_candidate(destination, commit):
    receipt = json.loads((destination / "PACKAGE.json").read_text(encoding="utf-8"))
    require(receipt["commit"] == commit, "Package receipt has a different source commit")
    require(receipt["tree"] == output("git", "rev-parse", f"{commit}^{{tree}}", cwd=ROOT)
            and receipt["build_profile"] == "release" and receipt["build_host"] == "Ubuntu 24.04",
            "Unexpected source tree or build scope in package receipt")
    locked_inputs = {
        path: hashlib.sha256(subprocess.check_output(["git", "show", f"{commit}:{path}"], cwd=ROOT)).hexdigest()
        for path in LOCKED_INPUTS
    }
    require(receipt["input_sha256"] == locked_inputs, "Package receipt has different locked source inputs")
    debian = receipt["debian"]
    version = debian["version"]
    architecture = debian["architecture"]
    require(debian["name"] == NAME and re.fullmatch(r"[0-9][a-zA-Z0-9.+:~\-]*", version)
            and re.fullmatch(r"[a-z0-9-]+", architecture), "Invalid package receipt identity")
    package = destination / f"{NAME}_{version}_{architecture}.deb"
    require(digest(package) == receipt["package_sha256"], "Debian package SHA-256 mismatch")
    check_package(package, receipt)
    print(package)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("operation", choices=("build", "check"))
    parser.add_argument("output_directory", type=Path)
    parser.add_argument("--commit", required=True)
    args = parser.parse_args()
    if not args.output_directory.is_absolute():
        parser.error("output_directory must be absolute")
    if not re.fullmatch("[0-9a-f]{40}", args.commit):
        parser.error("--commit must be a full Git commit SHA")
    try:
        if args.operation == "build":
            build_candidate(args.output_directory, args.commit)
        else:
            check_candidate(args.output_directory, args.commit)
    except (OSError, ValueError, KeyError, subprocess.CalledProcessError, tarfile.TarError) as error:
        parser.exit(1, f"{error}\n")


if __name__ == "__main__":
    sys.exit(main())
