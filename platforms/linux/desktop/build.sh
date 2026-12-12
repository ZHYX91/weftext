#!/usr/bin/env bash
set -euo pipefail

[[ "$(uname -s)" == Linux && "$(id -u)" != 0 && $# -ge 1 && $# -le 2 ]]
viewer=weftext-gtk-viewer
test_sources=()
extension_flags=()
rust_profile=release
rust_output=release
if [[ $# == 2 ]]; then
  case "$2" in
    --qualification)
      viewer=weftext-gtk-viewer-qualification
      test_sources=(-DWF_GTK_VIEWER_QUALIFICATION platforms/linux/desktop/qualify.c)
      ;;
    --author-qualification) extension_flags=(-DWF_GTK_AUTHOR_QUALIFICATION) ;;
    *) exit 2 ;;
  esac
  rust_profile=dev
  rust_output=debug
fi
source_root="$(realpath -- "$(dirname "$0")/../../..")"
output="$(realpath -m -- "$1")"
[[ ! -e "$output" && ! -L "$output" ]]
rust_target="$(realpath -m -- "${CARGO_TARGET_DIR:-"$source_root/target"}")"
export CARGO_TARGET_DIR="$rust_target"
cd "$source_root"

pkg-config --exists 'gtk4 >= 4.14' 'glib-2.0 >= 2.74' 'webkitgtk-6.0 >= 2.48' \
  'webkitgtk-web-process-extension-6.0 >= 2.48' gmodule-2.0
npm --prefix app ci --ignore-scripts
npm --prefix app run build
mkdir -p -- "$(dirname -- "$output")"
mkdir -- "$output"
mkdir -- "$output/web-process-extensions"

cargo rustc --locked --profile "$rust_profile" -p weftext-app --example linux-gtk-desktop-owner \
  --features linux-gtk-desktop -- --print native-static-libs 2>&1 | tee "$output/rust-build.log"
mapfile -t native_links < <(sed -n 's/^note: native-static-libs: //p' "$output/rust-build.log")
[[ "${#native_links[@]}" == 1 ]]
read -r -a rust_libraries <<< "${native_links[0]}"
[[ "${#rust_libraries[@]}" -gt 0 ]]
for arg in "${rust_libraries[@]}"; do
  [[ "$arg" =~ ^-l[a-zA-Z0-9_+.-]+$ ]]
done
archive="$rust_target/$rust_output/examples/liblinux_gtk_desktop_owner.a"
[[ -f "$archive" ]]

cc -std=c17 -O2 -Wall -Wextra -Werror -o "$output/$viewer" \
  "${test_sources[@]}" platforms/linux/desktop/view.c platforms/linux/desktop/recovery.c "$archive" \
  $(pkg-config --cflags --libs gtk4 webkitgtk-6.0) "${rust_libraries[@]}"
cc -std=c17 -O2 -Wall -Wextra -Werror -fPIC -shared -Wl,-z,defs \
  "${extension_flags[@]}" \
  -o "$output/web-process-extensions/libweftext-gtk-viewer.so" platforms/linux/desktop/web-process-extension.c \
  $(pkg-config --cflags --libs webkitgtk-web-process-extension-6.0 gmodule-2.0)
