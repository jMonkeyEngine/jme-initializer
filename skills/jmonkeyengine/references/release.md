# Release a jMonkeyEngine game

Build and playtest the game's release artifacts for the channels and architectures the user wants. Confirm the game identity, version, and publishing channel. Keep local test exports available for smoke tests.

## Shared game data

Place models, textures, and sounds under `game-assets/src/main/assets/`. Preserve the case and paths used by the game's AssetManager calls. If migrating an older starter, move game data from `app/src/main/resources/` and keep classpath configuration, service declarations and other Java metadata there.

- Desktop packages game data as resource-only JARs. The parent directory assigns each asset to a stable bucket. Updating a file changes its bucket's archive without rewriting the other packs. Files are sorted and stored with fixed timestamps and no compression. Keep the bucket count, default 16, stable between updates. Set `jmeAssetBuckets` before release if the game needs more buckets. For large collections, use asset subdirectories to control grouping. Compare archive hashes and measure actual updates in SteamPipe for the published game.
- Android sideload APKs put game data in Android `assets/`. To ship it separately from the base module on Google Play, use `:platform-android:bundleRelease -PjmePlayAssets=true`. The generated install-time `game_assets` pack is delivered with the app and is available through the Android AssetManager. Test the AAB with the intended Play test track or bundletool. Use the usual Android signing configuration for production. [Play Asset Delivery](https://developer.android.com/guide/playcore/asset-delivery)
- iOS uses libJGLIOS to copy the data into the app bundle as resource files. Build and sign with the iOS toolchain and test both the selected renderer and actual asset loading. [libJGLIOS 0.10](https://github.com/NostrGameEngine/libJGLIOS/tree/0.10)

## Desktop profiles

```sh
./gradlew :platform-desktop:stageDesktopRelease
./gradlew :platform-desktop:releaseDesktop -PjmeReleaseProfile=standalone -PjmeReleaseTarget=linux-x64
./gradlew :platform-desktop:releaseDesktop -PjmeReleaseProfile=steam -PjmeReleaseTarget=windows-x64
```

In PowerShell use `.\gradlew.bat`. Run the release task once per target. It writes an application directory under `platform-desktop/build/releases/<profile>/<target>/`. Both profiles bundle the Java runtime, using Temurin 21 for Java 11 or 21 bytecode and Temurin 25 for Java 25 bytecode. Set `jmeReleaseJava` to select a pinned version compatible with the game's bytecode.

| Target | Standalone | Steam |
| --- | --- | --- |
| `windows-x64` | Run the Windows executable | Upload the Windows directory to its depot. Use the Windows depot for Steam Proton. |
| `linux-x64`, `linux-arm64` | Run `./play`. UMU uses the corresponding Steam Linux Runtime 4 without Proton. | Upload the native directory for the architecture Steam serves to your users. Set the runtime and executable in Steamworks. |
| `macos-x64`, `macos-arm64` | Run the generated app bundle | Upload the bundle to its macOS depot. |
| `linux-proton-x64` | Run `./play` on Linux x86-64. UMU starts the Windows build with Proton. Select Windows when generating the project to enable this target. | Use `windows-x64` and let Steam launch it. |

On the first Linux standalone launch, `play` downloads the pinned UMU Launcher from upstream, checks its SHA-256 and caches it for later runs. UMU provisions the required Steam Linux Runtime and Proton when selected. Python 3 and the [UMU host dependencies](https://github.com/Open-Wine-Components/umu-launcher#requirements) are required. Preserve executable bits when archiving Linux outputs and bundle symlinks when archiving macOS outputs. Use the full uncompressed directory tree as SteamPipe input, so it can deduplicate and patch the underlying files. Use the app and depot IDs assigned by Steamworks. [SteamPipe upload](https://partner.steamgames.com/doc/sdk/upload) · [Developing for SteamOS and Linux](https://partner.steamgames.com/doc/store/application/platforms/linux)

## Conveyor setup and native libraries

The Gradle task downloads Conveyor 22.4 from Hydraulic and verifies the pinned SHA-256. Automatic setup covers Linux x86-64, macOS Intel and Apple Silicon, and Windows x86-64. Export Linux ARM64 from a supported build host. An existing compatible CLI can be selected with `-PjmeConveyorExecutable=/path/to/conveyor`. The linker and target JDK archives are pinned to Adoptium releases in `gradle/libs/desktop-release-jdks.json` and verified before Conveyor uses them.

Conveyor has its own license terms and authorizations. After the user accepts version 1 of the agreement, they can pass `-PjmeConveyorLicenseAgreement=1` for noninteractive use. Verify the licensing terms for the game before distribution. For local tests Conveyor creates a self-signed macOS bundle and an unsigned Windows app by default. To set project-specific Conveyor options or production signing, pass `-PjmeConveyorConfig=/path/to/release.conf` and use `-PjmeReleaseSign=true` when signing is configured. Sign, notarize and test on the target systems as required for the chosen channel. [Hydraulic pricing and licensing](https://www.hydraulic.dev/pricing.html) · [Conveyor signing](https://conveyor.hydraulic.dev/22.4/configs/keys-and-certificates/)

Native libraries stay in their original JARs by default. Enable `-PjmeReleaseExtractNatives=true` only after validating startup with the game's exact engine and dependency versions. This sets Conveyor's `<libpath>` for LWJGL and `java.library.path` and enables `natives.preferOsLibraries` for loaders using Native Bootstrap. Native Bootstrap's extraction directory overrides are for private temporary directories. Prefer its OS-library lookup for native binaries already packaged by Conveyor. jME's `com.jme3.system.NativeLibraryLoader` also needs `com.jme3.NativeLibraryExtractionFolder=<libpath>` and `com.jme3.ExtractNativeLibraries=false` to load existing files, including the ANGLE libraries. The task sets both. Other custom loaders may still require their original classpath resources. Verify actual loader paths and rendering on each selected target before publishing the pre-extracted variant. [Conveyor JVM native libraries](https://conveyor.hydraulic.dev/22.4/configs/jvm/#native-code) · [jME loader source](https://github.com/jMonkeyEngine/jmonkeyengine/blob/v3.10.0-beta2/jme3-desktop/src/main/java/com/jme3/system/NativeLibraryLoader.java)

Set `app.mac.info-plist.LSMinimumSystemVersion` in the Conveyor configuration when the packaged macOS libraries require a newer OS than the runtime does. For example, the starter's SaferAlloc binary for Apple Silicon requires `"15.0"`. Conveyor validates the Mach-O minimum versions when the libraries are pre-extracted. When signed macOS exports keep native libraries inside their JARs, Conveyor re-signs those libraries and LWJGL may log a checksum mismatch. Verify that the renderer and other native subsystems initialize on the target macOS version. [Conveyor macOS configuration](https://conveyor.hydraulic.dev/22.4/configs/mac/)
