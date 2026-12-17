#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
mkdir -p "$HOME/dev/build/ZCode"
tmp="$(mktemp -d "$HOME/dev/build/ZCode/reuse.XXXXXXXX")"
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/ictrek.app/scripts"
cp "$root/ictrek.app/scripts/update_version.sh" "$tmp/ictrek.app/scripts/"
cd "$tmp"
echo '{"version":"4.2.0"}' > package.json
echo '4.2.0-vos.24' > ictrek.app/VERSION
preview() {
  bash ictrek.app/scripts/update_version.sh --dry-run "$@" 2>info
}
test "$(preview --reuse-images)" = 4.2.0-vos.25
grep -qx 'Service images: 4.2.0-vos.24' info
cp ictrek.app/VERSION ictrek.app/IMAGE_VERSION
echo '4.2.0-vos.25' > ictrek.app/VERSION
test "$(preview --reuse-images)" = 4.2.0-vos.26
grep -qx 'Service images: 4.2.0-vos.24' info
test "$(preview)" = 4.2.0-vos.26
test ! -s info
echo 'bad' > ictrek.app/IMAGE_VERSION
if preview --reuse-images; then exit 1; fi
test "$(cat ictrek.app/VERSION)" = 4.2.0-vos.25
