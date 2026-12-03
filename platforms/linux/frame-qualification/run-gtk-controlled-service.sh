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
namespace_restriction=/proc/sys/kernel/apparmor_restrict_unprivileged_userns
before_restriction="$(cat "$namespace_restriction")"
printf '%s\n' "$before_restriction" >"$results/userns-restriction.before"
active_bwrap_profiles() {
  sudo -n /usr/bin/cat /sys/kernel/security/apparmor/profiles \
    | awk '$1 == "bwrap" || $1 == "unpriv_bwrap" || $1 == "/usr/bin/bwrap" || $1 ~ /^bwrap\/\//'
}
release_profile() {
  local result=$?
  trap - EXIT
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

sudo -n /usr/bin/python3 -B scripts/qualify_linux_controlled_service.py \
  administer "$GITHUB_RUN_ID-$GITHUB_RUN_ATTEMPT" --runner "$RUNNER_ENVIRONMENT" \
  --commit "$expected_sha" --tree "$(git rev-parse 'HEAD^{tree}')" --image "${ImageVersion:-unknown}" "$gate"
