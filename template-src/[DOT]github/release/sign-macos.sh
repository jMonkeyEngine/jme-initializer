#!/usr/bin/env bash
set -euo pipefail
if [[ -z "$CERTIFICATE_P12$CERTIFICATE_PASSWORD$NOTARY_KEY_P8$NOTARY_KEY_ID$NOTARY_ISSUER" ]]; then
    echo "Using the packager's ad-hoc macOS signature."
    exit 0
fi
bash .github/release/import-certificate.sh
keychain="$RUNNER_TEMP/game-signing.keychain-db"
identity=$(security find-identity -v -p codesigning "$keychain" | awk '/"Developer ID Application:/ {print $2}')
[[ "$identity" =~ ^[0-9A-Fa-f]{40}$ ]] || { echo "Expected one Developer ID Application identity" >&2; exit 1; }
shopt -s nullglob
apps=("platform-desktop/build/releases/standalone/$TARGET"/*.app)
[[ ${#apps[@]} == 1 ]]
app=${apps[0]}
sign=(codesign --force --keychain "$keychain" --timestamp --options runtime --sign "$identity")
entitlements="$RUNNER_TEMP/game-jvm.plist"
cat > "$entitlements" <<'PLIST'
<plist version="1.0"><dict>
  <key>com.apple.security.cs.allow-jit</key><true/>
</dict></plist>
PLIST

# Sign inner code first. The bundled java process runs the JIT.
while IFS= read -r -d '' item; do
    if [[ -d "$item" ]]; then
        case "$item" in
            *.framework|*.jre|*.jdk|*.app) "${sign[@]}" "$item" ;;
        esac
    elif [[ "$(file -b "$item")" == *Mach-O* ]]; then
        case "$item" in
            */bin/java) "${sign[@]}" --entitlements "$entitlements" "$item" ;;
            *) "${sign[@]}" "$item" ;;
        esac
    fi
done < <(find "$app/Contents" -depth \( -type f -o -type d \) -print0)
"${sign[@]}" "$app"
codesign --verify --deep --strict "$app"
"$app/Contents/PlugIns/jre.jre/Contents/Home/bin/java" -version

if [[ -n "$NOTARY_KEY_P8$NOTARY_KEY_ID$NOTARY_ISSUER" ]]; then
    : "${NOTARY_KEY_P8:?Missing notary key}" "${NOTARY_KEY_ID:?Missing notary key ID}" "${NOTARY_ISSUER:?Missing notary issuer}"
    key="$RUNNER_TEMP/game-notary.p8"
    umask 077
    trap 'rm -f "$key"' EXIT
    printf '%s' "$NOTARY_KEY_P8" > "$key"
    ditto -c -k --keepParent "$app" "$RUNNER_TEMP/game-notary.zip"
    xcrun notarytool submit "$RUNNER_TEMP/game-notary.zip" --key "$key" --key-id "$NOTARY_KEY_ID" --issuer "$NOTARY_ISSUER" --wait
    xcrun stapler staple "$app"
    xcrun stapler validate "$app"
    spctl --assess --type execute "$app"
fi
