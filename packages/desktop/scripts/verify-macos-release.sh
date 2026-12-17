#!/usr/bin/env bash
set -euo pipefail
version="${1:?missing version}"
tag="v$version"
proof="mac-$GITHUB_RUN_ID-$GITHUB_RUN_ATTEMPT.cms"
cd release-assets
echo "Waiting for the release Mac to sign run $GITHUB_RUN_ID"
for attempt in {1..360}; do
  if gh release view "$tag" --json assets --jq '.assets[].name' | grep -Fxq "$proof"; then
    break
  fi
  sleep 30
done
gh release download "$tag" --pattern "$proof"
openssl cms -verify -binary -inform DER -in "$proof" -noverify -signer signer.pem -out manifest
test "$(grep -c 'BEGIN CERTIFICATE' signer.pem)" = 1
# Pin the Developer ID leaf that signs the release manifest.
test "$(openssl x509 -in signer.pem -outform DER | sha256sum | cut -d' ' -f1)" = '887a2c2b7ba55f3717e120e8d3b0580e8851d738d6a746134b97828b77565255'
test "$(head -1 manifest)" = "$GITHUB_REPOSITORY $GITHUB_SHA $GITHUB_RUN_ID $GITHUB_RUN_ATTEMPT $version"
tail -n +2 manifest > checksums
for arch in arm64 x64; do
  for ext in dmg zip; do
    file="ViviCode-$version-mac-$arch.$ext"
    grep -Fxq "$file" < <(cut -c67- checksums)
    gh release download "$tag" --pattern "$file"
  done
done
test "$(wc -l < checksums)" -eq 4
sha256sum --strict --check checksums
