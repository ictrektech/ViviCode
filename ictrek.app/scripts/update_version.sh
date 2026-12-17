#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../.."

dry_run=false
reuse=false
for option in "$@"; do
  case "$option" in
    --dry-run) dry_run=true ;;
    --reuse-images) reuse=true ;;
    *) echo "Usage: $0 [--dry-run] [--reuse-images]" >&2; exit 2 ;;
  esac
done
current="$(cat ictrek.app/VERSION 2>/dev/null || true)"
upstream="$(python3 -c 'import json; print(json.load(open("package.json"))["version"])')"
[[ "$upstream" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]
next=1
if [[ "$current" == "$upstream"-vos.* ]]; then
  counter="${current##*.}"
  [[ "$counter" =~ ^(0[1-9]|[1-9][0-9])$ ]]
  next=$((10#$counter + 1))
fi
if (( next > 99 )); then
  echo "VOS counter exhausted for upstream $upstream" >&2
  exit 1
fi
version="$(printf '%s-vos.%02d' "$upstream" "$next")"
image_version="$version"
if $reuse; then
  image_version="$current"
  if [[ -f ictrek.app/IMAGE_VERSION ]]; then
    image_version="$(cat ictrek.app/IMAGE_VERSION)"
  fi
  [[ "$image_version" =~ ^[0-9]+\.[0-9]+\.[0-9]+-vos\.(0[1-9]|[1-9][0-9])$ ]] || {
    echo "Invalid service image version" >&2; exit 1;
  }
  echo "Service images: $image_version" >&2
fi
if $dry_run; then
  printf '%s\n' "$version"
  exit
fi
[[ -z "$(git status --porcelain)" ]] || { echo "Commit all release changes first" >&2; exit 1; }
trigger="vos-zcode-v$version"
public="v$version"
[[ -z "$(git ls-remote --tags origin "refs/tags/$trigger" "refs/tags/$public")" ]] || {
  echo "Release tag already exists for $version" >&2; exit 1;
}
for tag in "$trigger" "$public"; do
  if git show-ref --verify --quiet "refs/tags/$tag"; then
    echo "Local tag already exists: $tag" >&2
    exit 1
  fi
done
[[ "$(uname -s)" == Darwin && -r "$HOME/.apple.json" ]] || {
  echo "Start the paired release on the signing Mac with ~/.apple.json" >&2
  exit 1
}
if $reuse; then
  for target in amd arm; do
    python3 ictrek.app/scripts/release_images.py read "$target" "$image_version"
  done
fi
printf '%s\n' "$image_version" > ictrek.app/IMAGE_VERSION
printf '%s\n' "$version" > ictrek.app/VERSION
git add ictrek.app/VERSION ictrek.app/IMAGE_VERSION
git commit -m "chore: release zcode $version for VOS"
git tag "$trigger"
git push --atomic origin HEAD "refs/tags/$trigger"
python3 packages/desktop/scripts/sign-vivicode.py
