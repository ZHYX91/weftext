#!/usr/bin/env bash
# Qualify and hold the stock Bubblewrap policy for the original administrator run.
set -euo pipefail
umask 077

[[ "$(uname -s)" == Linux && "$(uname -m)" == x86_64 && "$(id -u)" != 0 && $# == 2 ]]
[[ "${RUNNER_ENVIRONMENT:-}" == github-hosted && -n "${RUNNER_TEMP:-}" ]]
[[ "${GITHUB_ACTIONS:-}" == true && "${GITHUB_EVENT_NAME:-}" == workflow_dispatch ]]
[[ "${GITHUB_REPOSITORY:-}" == ZHYX91/weftext && "${GITHUB_REF:-}" == "refs/heads/$DEFAULT_BRANCH" ]]
[[ "$(uname -r)" != *microsoft* && "$(uname -r)" != *WSL* ]]
[[ ! -v WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS ]]

expected_sha="$1"
case "$2" in
  viewer) gate=--gtk-viewer ;;
  draft) gate=--gtk-author ;;
  managed-save) gate=--gtk-managed-save ;;
  installed) gate=installed ;;
  *) exit 2 ;;
esac
[[ "$expected_sha" =~ ^[a-f0-9]{40}$ && "$expected_sha" == "$GITHUB_SHA" ]]
source_root="$(realpath -- "$(dirname "$0")/../../..")"
[[ "$(git -C "$source_root" rev-parse HEAD)" == "$expected_sha" ]]
cd "$source_root"
/usr/bin/python3 -B scripts/check_ci_checkout.py

results="$RUNNER_TEMP/weftext-linux-acceptance/gtk-kernel"
stock_profile="$RUNNER_TEMP/weftext-linux-acceptance/gtk-dependencies/bwrap-userns-restrict.apparmor"
mkdir "$results"

qualify_bwrap() {
  local label="$1"
  local code=0
  /usr/bin/timeout --kill-after=2s 12s /usr/bin/bwrap --unshare-user --unshare-pid --unshare-net \
    --unshare-uts --die-with-parent --ro-bind / / --proc /proc --dev /dev \
    /usr/bin/readlink /proc/self/ns/mnt >"$results/bwrap-$label.stdout.log" 2>"$results/bwrap-$label.stderr.log" || code=$?
  printf '%s\n' "$code" >"$results/bwrap-$label.exit-code"
  (( code == 0 )) || return 1
  local namespace
  namespace="$(cat "$results/bwrap-$label.stdout.log")"
  [[ "$namespace" =~ ^mnt:\[[0-9]+\]$ && "$namespace" != "$(readlink /proc/self/ns/mnt)" ]]
}

profile_lease=0
package_lease=0
package_name=weftext-gtk-viewer
command_path="/usr/bin/$package_name"
image_path="/usr/lib/$package_name/$package_name"
extension_path="/usr/lib/$package_name/web-process-extensions/libweftext-gtk-viewer.so"
license_path="/usr/share/doc/$package_name/copyright"
package_paths=("$command_path" "$image_path" "$extension_path" "$license_path")
namespace_restriction=/proc/sys/kernel/apparmor_restrict_unprivileged_userns
before_restriction="$(cat "$namespace_restriction")"
printf '%s\n' "$before_restriction" >"$results/userns-restriction.before"
active_bwrap_profiles() {
  sudo -n /usr/bin/cat /sys/kernel/security/apparmor/profiles \
    | awk '$1 == "bwrap" || $1 == "unpriv_bwrap" || $1 == "/usr/bin/bwrap" || $1 ~ /^bwrap\/\//'
}
package_paths_absent() {
  local path
  for path in "${package_paths[@]}"; do
    [[ ! -e "$path" && ! -L "$path" ]] || return 1
  done
}
package_status() {
  dpkg-query -W -f='${Version}|${Architecture}|${db:Status-Status}\n' "$package_name"
}
release_package() {
  local installed status=0
  local cgroup="/sys/fs/cgroup/system.slice/weftext-ci-$run_id.service"
  if [[ -d "$cgroup" ]] && ! grep -Fxq 'populated 0' "$cgroup/cgroup.events"; then
    printf '%s\n' 'owned-processes-remain' >"$package_results/closeout"
    return 1
  fi
  installed="$(package_status 2>"$package_results/query-before-remove.log")" || status=$?
  printf '%s\n' "$installed" >"$package_results/status-before-remove.log"
  if (( status == 1 )) && [[ -z "$installed" ]] && package_paths_absent; then
    printf '%s\n' 'never-installed' >"$package_results/closeout"
    return 0
  fi
  if (( status == 0 )) && [[ "$installed" == "$package_version|$package_arch|installed" ]] \
    && check_package_payload >"$package_results/removal-payload.log" 2>&1 \
    && sudo -n dpkg --remove "$package_name" >"$package_results/dpkg-remove.log" 2>&1; then
    status=0
    package_status >"$package_results/status-after-remove.log" \
      2>"$package_results/query-after-remove.log" || status=$?
    if (( status == 1 )) && [[ ! -s "$package_results/status-after-remove.log" ]] && package_paths_absent; then
      printf '%s\n' 'removed-original-package' >"$package_results/closeout"
      return 0
    fi
  fi
  printf '%s\n' 'unknown' >"$package_results/closeout"
  return 1
}

check_package_payload() {
  [[ -L "$command_path" && "$(readlink -- "$command_path")" == "../lib/$package_name/$package_name" ]] \
    && [[ "$(readlink -f -- "$command_path")" == "$image_path" ]] \
    && [[ -f "$image_path" && ! -L "$image_path" && -f "$extension_path" && ! -L "$extension_path" ]] \
    && [[ -f "$license_path" && ! -L "$license_path" ]] \
    && sha256sum --check --strict "$package_results/expected-payload.sha256"
}

release_profile() {
  local result=$?
  trap - EXIT
  if (( package_lease )); then
    release_package || result=1
  fi
  if (( profile_lease )); then
    if [[ "$(sha256sum "$stock_profile")" == "$profile_identity" ]] \
      && sudo -n /usr/sbin/apparmor_parser --remove --skip-cache "$stock_profile" \
          >"$results/apparmor-remove.log" 2>&1 \
      && active_bwrap_profiles >"$results/apparmor-profile.after-removal.log" \
      && [[ ! -s "$results/apparmor-profile.after-removal.log" ]]; then
      printf '%s\n' 'removed-original-lease' >"$results/apparmor-profile.closeout"
    else
      printf '%s\n' 'unknown' >"$results/apparmor-profile.closeout"
      result=1
    fi
  fi
  if ! cat "$namespace_restriction" >"$results/userns-restriction.after" \
    || ! cmp -s "$results/userns-restriction.before" "$results/userns-restriction.after"; then
    result=1
  fi
  if [[ "$gate" == installed ]] \
    && ! /usr/bin/python3 -B scripts/check_ci_checkout.py >"$results/source-final.log" 2>&1; then
    result=1
  fi
  exit "$result"
}
trap release_profile EXIT
trap 'exit 143' TERM
trap 'exit 130' INT
if qualify_bwrap original; then
  printf '%s\n' 'original-kernel-policy-passed' >"$results/apparmor-profile.closeout"
else
  [[ "$before_restriction" == 1 && -f "$stock_profile" && ! -L "$stock_profile" ]]
  [[ "$(cat "$results/bwrap-original.exit-code")" == 1 ]]
  grep -Fx -e 'bwrap: setting up uid map: Permission denied' \
    -e 'bwrap: loopback: Failed RTM_NEWADDR: Operation not permitted' "$results/bwrap-original.stderr.log"
  active_bwrap_profiles >"$results/apparmor-profile.before.log"
  [[ ! -s "$results/apparmor-profile.before.log" ]]
  # An existing executable attachment is owned by the image and is never replaced.
  profile_list_code=0
  sudo -n /usr/bin/grep -REls '(^|[[:space:]])/usr/bin/bwrap([[:space:]]|$)' /etc/apparmor.d \
    >"$results/apparmor-bwrap-attachments.log" || profile_list_code=$?
  [[ "$profile_list_code" == 1 && ! -s "$results/apparmor-bwrap-attachments.log" ]]
  for override in /etc/apparmor.d/local/bwrap-userns-restrict /etc/apparmor.d/local/unpriv_bwrap; do
    [[ ! -e "$override" && ! -L "$override" ]]
  done
  /usr/sbin/apparmor_parser --names "$stock_profile" >"$results/apparmor-packaged-policy-names.log"
  grep -Fx bwrap "$results/apparmor-packaged-policy-names.log"
  grep -Ex '(bwrap//)?unpriv_bwrap' "$results/apparmor-packaged-policy-names.log"
  ! grep -Evx 'bwrap|(bwrap//)?unpriv_bwrap' "$results/apparmor-packaged-policy-names.log" || exit 1
  profile_identity="$(sha256sum "$stock_profile")"
  printf '%s\n' "$profile_identity" >"$results/apparmor-stock-profile.sha256"
  sudo -n /usr/sbin/apparmor_parser --add --skip-cache "$stock_profile" >"$results/apparmor-add.log" 2>&1
  profile_lease=1
  active_bwrap_profiles >"$results/apparmor-profile.during.log"
  grep -Eq '^bwrap[[:space:]]' "$results/apparmor-profile.during.log"
  grep -Eq '^(bwrap//)?unpriv_bwrap[[:space:]]' "$results/apparmor-profile.during.log"
  qualify_bwrap packaged-profile
fi

run_id="$GITHUB_RUN_ID-$GITHUB_RUN_ATTEMPT"
administer() {
  local fixture="$1"
  shift
  sudo -n /usr/bin/python3 -B scripts/qualify_linux_controlled_service.py \
    administer "$fixture" --runner "$RUNNER_ENVIRONMENT" --commit "$expected_sha" \
    --tree "$(git rev-parse 'HEAD^{tree}')" --image "${ImageVersion:-unknown}" "$@"
}

if [[ "$gate" != installed ]]; then
  administer "$run_id" "$gate"
  exit
fi

package_results="$RUNNER_TEMP/weftext-linux-acceptance/gtk-package"
package_output="$RUNNER_TEMP/weftext-linux-package"
mkdir "$package_results"
/usr/bin/python3 -B platforms/linux/desktop/package.py check "$package_output" --commit "$expected_sha" \
  >"$package_results/archive-check.log" 2>&1
deb="$(cat "$package_results/archive-check.log")"
[[ "$deb" == "$package_output/"*.deb && -f "$deb" && ! -L "$deb" ]]
package_version="$(dpkg-deb --field "$deb" Version)"
package_arch="$(dpkg-deb --field "$deb" Architecture)"
[[ "$(dpkg-deb --field "$deb" Package)" == "$package_name" && "$package_arch" == "$(dpkg --print-architecture)" ]]
receipt="$package_output/PACKAGE.json"
/usr/bin/python3 -B - "$receipt" >"$package_results/expected-payload.sha256" <<'PY'
import json
import sys
with open(sys.argv[1], encoding="utf-8") as receipt:
    for path, digest in json.load(receipt)["payload_sha256"].items():
        print(f"{digest}  /{path}")
PY
absent_status=0
package_status >"$package_results/status-before-install.log" \
  2>"$package_results/query-before-install.log" || absent_status=$?
[[ "$absent_status" == 1 && ! -s "$package_results/status-before-install.log" ]]
package_paths_absent
chmod 0711 "$package_output"
chmod 0644 "$deb"
package_lease=1
sudo -n apt-get install -y --no-install-recommends "$deb" >"$package_results/apt-install.log" 2>&1
package_status >"$package_results/status-installed.log"
[[ "$(cat "$package_results/status-installed.log")" == "$package_version|$package_arch|installed" ]]
dpkg-query -L "$package_name" >"$package_results/installed-paths.log"
for path in "${package_paths[@]}"; do
  grep -Fxq "$path" "$package_results/installed-paths.log"
  [[ "$(dpkg-query -S -- "$path")" == "$package_name: $path" ]]
done
check_package_payload >"$package_results/installed-payload.log"
administer "$run_id" --gtk-installed "$receipt"
