#!/usr/bin/env bash
set -euo pipefail
umask 077

: "${RUNNER_TEMP:?Run this script on the macOS CI runner}"
: "${PACKAGE_VERSION:?Missing release version}"
case "${TARGET_ARCH:-}" in
  arm64) app="packages/desktop/dist/mac-arm64/ViviCode.app" ;;
  x64) app="packages/desktop/dist/mac/ViviCode.app" ;;
  *) echo "Expected arm64 or x64 for TARGET_ARCH" >&2; exit 1 ;;
esac

asset="packages/desktop/dist/ViviCode-${PACKAGE_VERSION}-mac-${TARGET_ARCH}"
scratch="$(mktemp -d "$RUNNER_TEMP/vivicode-macos.XXXXXX")"
keychain="$scratch/release.keychain-db"
snapshot=()
cleanup() {
  if [[ -f "$keychain" ]]; then
    if (( ${#snapshot[@]} )); then
      security list-keychains -d user -s "${snapshot[@]}"
    fi
    security delete-keychain "$keychain"
  fi
  rm -rf "$scratch"
}
trap cleanup EXIT

notarize() {
  local artifact="$1"
  local result="$scratch/notary.json"
  local id
  xcrun notarytool submit "$artifact" --key "$scratch/AuthKey.p8" \
    --key-id "$VIVICODE_APPLE_KEY_ID" --issuer "$VIVICODE_APPLE_ISSUER" \
    --wait --output-format json > "$result"
  if ! jq -e '.status == "Accepted"' "$result" >/dev/null; then
    id="$(jq -r '.id // empty' "$result")"
    if [[ -n "$id" ]]; then
      xcrun notarytool log "$id" --key "$scratch/AuthKey.p8" \
        --key-id "$VIVICODE_APPLE_KEY_ID" --issuer "$VIVICODE_APPLE_ISSUER"
    fi
    return 1
  fi
  echo "Apple accepted ${artifact##*/}"
}

case "${1:-}" in
  sign)
    : "${APPLE_SIGNING_IDENTITY:?Missing Developer ID signing identity}"
    : "${VIVICODE_MAC_P12:?Missing Developer ID certificate}"
    : "${VIVICODE_MAC_P12_PASSWORD:?Missing Developer ID certificate password}"
    printf '%s' "$VIVICODE_MAC_P12" | base64 -D > "$scratch/release.p12"
    while IFS= read -r line; do
      line="${line#*\"}"
      snapshot+=("${line%\"*}")
    done < <(security list-keychains -d user)
    password="$(openssl rand -hex 32)"
    security create-keychain -p "$password" "$keychain"
    security set-keychain-settings -lut 21600 "$keychain"
    security unlock-keychain -p "$password" "$keychain"
    security list-keychains -d user -s "$keychain" "${snapshot[@]}"
    security import "$scratch/release.p12" -k "$keychain" -P "$VIVICODE_MAC_P12_PASSWORD" -T /usr/bin/codesign
    security set-key-partition-list -S apple-tool:,apple: -s -k "$password" "$keychain"
    unset VIVICODE_MAC_P12 VIVICODE_MAC_P12_PASSWORD password
    rm -f "$scratch/release.p12"
    export ZCODE_ENABLE_MAC_SIGN=1
    pnpm bundle:desktop -- --os mac --arch "$TARGET_ARCH"
    codesign --verify --deep --strict "$app"
    codesign --force --timestamp --sign "$APPLE_SIGNING_IDENTITY" "$asset.dmg"
    codesign --verify --strict "$asset.dmg"
    ;;
  notarize)
    : "${VIVICODE_APPLE_KEY:?Missing notarization key}"
    : "${VIVICODE_APPLE_KEY_ID:?Missing notarization key ID}"
    : "${VIVICODE_APPLE_ISSUER:?Missing notarization issuer}"
    printf '%s' "$VIVICODE_APPLE_KEY" | base64 -D > "$scratch/AuthKey.p8"
    unset VIVICODE_APPLE_KEY
    notarize "$asset.dmg"
    xcrun stapler staple "$app"
    xcrun stapler validate "$app"
    xcrun stapler staple "$asset.dmg"
    xcrun stapler validate "$asset.dmg"
    spctl --assess --type execute --verbose "$app"
    rm -f "$asset.zip"
    ditto -c -k --sequesterRsrc --keepParent "$app" "$asset.zip"
    ;;
  *) echo "Usage: $0 sign|notarize" >&2; exit 1 ;;
esac
