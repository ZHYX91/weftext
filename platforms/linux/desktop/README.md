---
source_language: zh-CN
translation_of: README.zh-CN.md
translation_status: synced
---

[简体中文](README.zh-CN.md)

# Linux controlled GTK viewer candidate

The viewer opens a single managed note with the existing controlled enrollment, private profile and worker policy. Rust opens the original App/Core in process through `NativeLocalHost::open_controlled`, acquires its original writer lease, and serves the actual embedded frontend from `NativeAssetPack`. Launch acceptance requires the original service identity and a qualified graphical session belonging to it. The existing service and viewer cannot own the profile concurrently.

The GTK window loads `weftext-bundle://app/index.html`. Its WebProcess extension binds the exact native main frame, App view and document generation. The default viewer opens the note in reading mode, allows read-only source display and rejects writes in Rust. Closing stops new renderer deliveries and drains the original Rust owner.

Append `--draft-author` to use the controlled Draft editing window for the qualified initial managed note. Source editing and reopening use the normal Core Draft. Ctrl+S checkpoints the current Draft and shows success after the matching Core acknowledgement. Closing requires the original Draft acknowledgement, freezes the actual editor, and lets Rust verify and retire that session before GTK shuts the window. An unconfirmed close keeps the editor open. The mode exposes no author-file Save, library mutation or second note session. It still needs native input and target-environment acceptance.

On a Linux candidate build host with GTK4 and WebKitGTK 6 development libraries, use `bash platforms/linux/desktop/build.sh /absolute/new-build-output`. Run the resulting `weftext-gtk-viewer` in the service-owned graphical session with absolute profile, enrollment, worker policy, managed note and library root arguments, in that order. The WebProcess extension must stay beside the binary under `web-process-extensions`. This build entry produces a testable viewer candidate. Distribution and the target graphical environment require separate acceptance.

The hosted test branch builds a qualification executable with `--qualification`. Its WebView must display the real managed Typst projection and return the seed digest and broker Render result through the original native port. It checks a direct native write refusal, an outside-root Open rejection and a foreign navigation rejection. The enrolled service UID uses separate, owned displays for the initial open and reopen. The supervisor verifies both source digests and that the GTK processes, worker cgroup and original broker exited.
