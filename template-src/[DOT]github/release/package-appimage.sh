#!/usr/bin/env bash
set -euo pipefail

target=${1:?Expected linux-x64, linux-arm64 or linux-proton-x64}
title=${2:?Expected the game title}
output=${3:?Expected the output AppImage path}
case "$target" in
    linux-x64|linux-proton-x64)
        arch=x86_64
        sha256=2fca8b443c92510f1483a883f60061ad09b46b978b2631c807cd873a47ec260d ;;
    linux-arm64)
        arch=aarch64
        sha256=00cbdfcf917cc6c0ff6d3347d59e0ca1f7f45a6df1a428a0d6d8a78664d87444 ;;
    *) echo "Unsupported AppImage target: $target" >&2; exit 1 ;;
esac

desktop="platform-desktop/build/releases/standalone/$target"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
appdir="$work/AppDir"
mkdir "$appdir"

cp -a "$desktop"/{game-release.jar,jre,libs,icon.png} "$appdir/"
if [[ -d "$desktop/natives" ]]; then cp -a "$desktop/natives" "$appdir/"; fi
if [[ "$target" == linux-proton-x64 ]]; then
    cp -a "$desktop/launcher-tools" "$appdir/"
    launcher=$(python3 -c 'import json, sys; print(json.load(sys.stdin)["launcher"])' < "$desktop/launcher-tools/bundle.json")
    cp -a "$desktop/$launcher" "$appdir/"
    ln -s "$launcher" "$appdir/.proton-launcher"
    cat > "$appdir/AppRun" <<'LAUNCHER'
#!/bin/sh
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd -P)
# Share the mounted game with the Steam Linux Runtime used by Proton.
export PRESSURE_VESSEL_FILESYSTEMS_RO="${PRESSURE_VESSEL_FILESYSTEMS_RO:+$PRESSURE_VESSEL_FILESYSTEMS_RO:}$root"
exec "$root/.proton-launcher" "$@"
LAUNCHER
else
    mkdir "$appdir/launcher-tools"
    cp -a "$desktop/launcher-tools/launch-game" "$appdir/launcher-tools/"
    cat > "$appdir/AppRun" <<'LAUNCHER'
#!/bin/sh
exec "$(dirname -- "$0")/launcher-tools/launch-game" "$@"
LAUNCHER
fi
chmod +x "$appdir/AppRun"
ln -s icon.png "$appdir/.DirIcon"
cat > "$appdir/game.desktop" <<DESKTOP
[Desktop Entry]
Type=Application
Name=$title
Exec=AppRun
Icon=icon
Categories=Game;
Terminal=false
DESKTOP

# A type 2 AppImage is the architecture-specific runtime followed by a SquashFS image.
curl -fsSL --retry 3 "https://github.com/AppImage/type2-runtime/releases/download/20251108/runtime-$arch" -o "$work/runtime"
printf '%s  %s\n' "$sha256" "$work/runtime" | sha256sum --check --status
mksquashfs "$appdir" "$work/game.squashfs" -noappend -all-root -comp gzip -no-progress
cat "$work/runtime" "$work/game.squashfs" > "$output"
chmod +x "$output"
