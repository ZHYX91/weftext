---
source_language: zh-CN
translation_of: README.zh-CN.md
translation_status: synced
---

[简体中文](README.zh-CN.md)

# Linux controlled GTK desktop candidate

The viewer opens a single managed note with the existing controlled enrollment, private profile and worker policy. Rust opens the original App/Core in process through `NativeLocalHost::open_controlled`, acquires its original writer lease, and serves the actual embedded frontend from `NativeAssetPack`. Launch acceptance requires the original service identity and a qualified graphical session belonging to it. The existing service and viewer cannot own the profile concurrently.

The GTK window loads `weftext-bundle://app/index.html`. Its WebProcess extension binds the exact native main frame, App view and document generation. The default viewer opens the note in reading mode, allows read-only source display and rejects writes in Rust. Closing stops new renderer deliveries and drains the original Rust owner.

Append `--draft-author` to use the controlled Draft editing window for the qualified initial managed note. Source editing and reopening use the normal Core Draft. Ctrl+S checkpoints the current Draft and shows success after the matching Core acknowledgement. Closing requires the original Draft acknowledgement, freezes the actual editor, and lets Rust verify and retire that session before GTK shuts the window. An unconfirmed close keeps the editor open. Hosted Ubuntu verified clean and edited closure and reopening with exact Draft bytes. [GTK Draft qualification](https://github.com/ZHYX91/weftext/actions/runs/46999964615)

The qualified author window can change **Interface language** between Simplified Chinese and English. The enrolled profile retains the confirmed choice through reopening, independently of the Typst document and Draft. The read-only viewer and the native pre-editor recovery window have their own interfaces. The `draft`, `managed-save`, and `installed` qualification drivers check the author language switch and reopen alongside the original author-byte checks. The same-candidate GTK run is required to establish that evidence.

A controlled launcher that knows the note's actual workspace and node identities can use `--draft-author --managed-note WORKSPACE_UUID NODE_UUID` to check the original save operation for that note. Supply the enrolled note's canonical UUIDs. A pending save opens a native GTK recovery window first, with read-only views of the original and planned contents. The window offers **Keep current file** only after verifying that the current file matches one of those originals. Once the operation has reached a terminal state, **Open editor** rechecks the same note and continues with the original App/Core. If verification fails or other changes are present, the review can be refreshed or closed.

Ctrl+S in the verified managed window submits the original file Save. An uncertain delivery is checked by its original operation ID. Hosted Ubuntu verified ordinary Save and reopen with the same physical file, and separately entered the editor through a native recovery window after an actual interrupted Save. The tests cover one enrolled note. Native IME and assistive technology retain separate acceptance. [GTK Save](https://github.com/ZHYX91/weftext/actions/runs/47005164066) · [GTK recovery](https://github.com/ZHYX91/weftext/actions/runs/47006697455)

An enrolled deployment can select a personal directory inside its controlled root. Run the following as the original service identity in its qualified graphical session.

```bash
weftext-gtk-viewer /absolute/controlled/personal-profile /absolute/enrollment.json /absolute/broker-policy.json --personal-library
```

The launcher uses sibling `core/` and `library/` directories under the personal directory. On first launch, one Core creation transaction creates the library and its ordinary Typst home note at `library/library.typ`. Reopening uses the retained creation record and the same physical home note. Interrupted creation can continue when the original Plan still qualifies. An occupied destination preserves existing files. A pending Save for the home note opens the native recovery window described above. Startup requires the actual enrollment and broker. Linux home directories outside an enrolled root still lack a qualified write backend.

On a Linux candidate build host with GTK4 and WebKitGTK 6 development libraries, use `bash platforms/linux/desktop/build.sh /absolute/new-build-output`. Run the resulting `weftext-gtk-viewer` in the service-owned graphical session with absolute profile, enrollment, worker policy, managed note and library root arguments, in that order. The WebProcess extension must stay beside the binary under `web-process-extensions`. This build entry produces a testable viewer candidate. Distribution and the target graphical environment require separate acceptance.

## Reproduce hosted acceptance from one revision

In the original repository’s [Linux controlled service acceptance](../../../.github/workflows/linux-controlled-service.yml) manual run, select the default branch, supply its full current reviewed commit SHA, and choose `viewer`, `draft`, `managed-save`, or `installed` in `gtk_scope`. The GitHub-hosted Ubuntu 24.04 disposable VM builds the product and its fixtures from that checkout, qualifies the controlled service, and then checks the selected GTK path. The default `none` runs the regular controlled service and in-process native acceptance.

- `viewer` checks the real managed Typst projection and broker Render, refusal of a direct write and an outside-root Open, and rejection of foreign navigation. The first open and reopen use separate displays owned by the enrolled service UID.
- `draft` checks that closing and reopening one managed note recovers the exact Draft while preserving every byte of the original file.
- `managed-save` checks one normal source Save, reopening with the same bytes, and the physical identity of the original file.
- `installed` builds one release Debian package and checks the archive, apt installation, dpkg ownership, and installed payload digests. The default viewer, personal-library first launch, and existing managed Save use the same installation, enrollment and broker, with a separate display session for each case. The personal library uses a fresh synthetic profile and verifies one creation transaction, real Ctrl+S, the original file identity and exact bytes after reopening. After the original processes exit, the job rechecks the installed digests, removes the test package, and retains the package, build receipt and acceptance evidence.

The workflow retains receipts for the original display identity and exit, the GTK process tree, and broker and delegated worker closeout. The separately linked candidate above records original Save recovery after an actual interruption.

## Ubuntu 24.04 Debian candidate

Build as an unprivileged user on Ubuntu 24.04 from a clean checkout of the specified commit. The build host needs Python 3.11 or later, `dpkg-dev`, a C compiler, `pkg-config`, `libgtk-4-dev` (GTK ≥ 4.14), `libwebkitgtk-6.0-dev` (WebKitGTK ≥ 2.48), and the project’s Node.js and Rust toolchains. Choose a new absolute output path outside the source tree.

```bash
commit="$(git rev-parse HEAD)"
python3 platforms/linux/desktop/package.py build /absolute/new-package-output --commit "$commit"
python3 platforms/linux/desktop/package.py check /absolute/new-package-output --commit "$commit"
```

The candidate uses the actual embedded frontend, GTK executable and adjacent WebProcess extension from the release build, with apt dependencies for the system runtime libraries. After checking the archive contents, permissions, owners and digests, the build writes `PACKAGE.json` with the Git commit and tree, lockfiles, frontend outputs, tool and build-library versions, and SHA-256 digests for the payload and package. Retain the `.deb` and its receipt together to run `check` independently before installing.

On the controlled target, install with `sudo apt install /absolute/path/to/candidate.deb`. The package provides `/usr/bin/weftext-gtk-viewer`. The enrolled service identity can pass the same paths and optional `--draft-author` argument in its qualified graphical session. The package installs the executable, extension, command link and license text. The existing deployment provides controlled enrollment, the private profile, worker broker and qualified graphical session. Archive verification, installation and graphical acceptance on the target, and public release have separate results.

Apt requires the system dependencies to be installed or available, and an offline machine needs the exact dependency packages separately. Hosted installation acceptance uses a VM with the build dependencies already installed. Dependency provisioning on a clean system, offline distribution, and upgrades require separate evidence.

On 2026-12-03, the Ubuntu 24.04 amd64 package at `077c8e3`, whose product files match `83cf4c6`, passed archive readback, apt installation and dpkg ownership verification. The enrolled service identity opened the installed default viewer and closed it normally with Alt+F4. The original note and out-of-library control retained exact bytes. The original display and worker processes exited and the test package was removed. [Current Ubuntu package and installed viewer](https://github.com/ZHYX91/weftext/actions/runs/47005984746)
