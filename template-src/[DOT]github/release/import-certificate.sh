#!/usr/bin/env bash
set -euo pipefail
umask 077
certificate="$RUNNER_TEMP/game-signing.p12"
trap 'rm -f "$certificate"' EXIT
printf '%s' "${CERTIFICATE_P12:?Missing signing certificate}" | base64 -D > "$certificate"
keychain="$RUNNER_TEMP/game-signing.keychain-db"
password=$(openssl rand -hex 32)
security create-keychain -p "$password" "$keychain"
security set-keychain-settings -lut 21600 "$keychain"
security unlock-keychain -p "$password" "$keychain"
security import "$certificate" -k "$keychain" -P "${CERTIFICATE_PASSWORD:?Missing certificate password}" -T /usr/bin/codesign
security set-key-partition-list -S apple-tool:,apple: -s -k "$password" "$keychain" >/dev/null
security list-keychains -d user -s "$keychain" "$HOME/Library/Keychains/login.keychain-db"
