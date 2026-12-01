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

In PowerShell use `.\gradlew.bat`. Run the release task once per target. It writes an application directory under `platform-desktop/build/releases/<profile>/<target>/`. JavaPackager 2.0 bundles Temurin 25 for Windows, Linux, macOS and the Proton target. Desktop-only projects default to the Java 25 toolchain. Projects that also target mobile use a compatible compiler target, and their desktop releases still bundle Java 25.

| Target | Standalone | Steam |
| --- | --- | --- |
| `windows-x64` | Run the Windows executable | Upload the Windows directory to its depot. Use the Windows depot for Steam Proton. |
| `linux-x64`, `linux-arm64` | Run the game-named launcher. Bundled UMU Launcher 1.4.4 uses Steam Linux Runtime 4 for the target architecture. | Upload the native directory for the architecture Steam serves to your users. Set the runtime and executable in Steamworks. |
| `macos-x64`, `macos-arm64` | Run the generated app bundle | Upload the bundle to its macOS depot. |
| `linux-proton-x64` | Run the game-named launcher on Linux x86-64. UMU starts the bundled Windows Java runtime with GE-Proton11-15 and Steam Linux Runtime 4. Select Windows when generating the project to enable this target. | Use `windows-x64` and let Steam launch it. |

For a game named `My Game`, run `./my-game`. The task uses a lowercase filename with hyphens and adds `-game` if that name is already in use by the package. The Linux standalone release task downloads the pinned archives, verifies their SHA-256 values, and includes them in `launcher-tools/`. On first launch, the launcher verifies and unpacks the local archives into the user's cache. The player can start the game offline with Python 3.10 or later, `tar` with XZ and gzip support, and the [UMU host dependencies](https://github.com/Open-Wine-Components/umu-launcher#requirements) installed. Subsequent launches reuse the unpacked files. Upgrade UMU, Steam Linux Runtime, and GE-Proton by updating the release pins and shipping a new game package. Before distribution, review the bundled components' license notices and source redistribution requirements. Preserve executable bits when archiving Linux outputs and bundle symlinks when archiving macOS outputs. Use the full uncompressed directory tree as SteamPipe input, so it can deduplicate and patch the underlying files. Use the app and depot IDs assigned by Steamworks. [SteamPipe upload](https://partner.steamgames.com/doc/sdk/upload) · [Developing for SteamOS and Linux](https://partner.steamgames.com/doc/store/application/platforms/linux)

## Desktop JVM tuning

The launcher enables compact object headers with `-XX:+UseCompactObjectHeaders`. HotSpot selects the garbage collector and sizes the heap automatically. It can grow the heap up to the JVM's ergonomic limit as allocation demand changes. Measure frame times and memory alongside GC pauses before overriding the default. Native libraries, graphics resources and direct buffers also use memory outside the Java heap. [HotSpot ergonomics](https://docs.oracle.com/en/java/javase/25/gctuning/ergonomics.html) · [Compact object headers](https://docs.oracle.com/en/java/javase/25/gctuning/other-considerations.html)

- Set a measured heap at export with `-PjmeReleaseXms=256m -PjmeReleaseXmx=2g`. Each setting is optional.
- Use `-PjmeReleaseMaxRamPercentage=20` to fit the maximum heap to a specific share of memory available to the JVM at startup. Choose either this setting or `jmeReleaseXmx`.
- For a local test or an individual player setup, set `PACKAGER_JVM_OPTIONS="-Xmx2g"` in the environment that launches the game. PowerShell uses `$env:PACKAGER_JVM_OPTIONS = '-Xmx2g'`. These options take precedence over packaged heap flags. Windows needs the generated `.l4j.ini` next to the executable for environment overrides.

To investigate frame-time spikes, temporarily set `PACKAGER_JVM_OPTIONS="-Xlog:gc,safepoint:file=jvm.log"` and compare the log timestamps with the slow frames. If G1 pauses line up with the spikes, try a lower `-XX:MaxGCPauseMillis` and measure frame times and CPU use again. G1 treats this value as a goal. [G1 tuning](https://docs.oracle.com/en/java/javase/25/gctuning/garbage-first-garbage-collector-tuning.html)

The Windows GUI launcher starts `javaw.exe` without a console window. The Linux Proton launcher starts `java.exe` so UMU and the terminal can capture JVM diagnostics. Both programs run the same Windows JVM. [Java launcher](https://docs.oracle.com/en/java/javase/25/docs/specs/man/java.html) · [Launch4j headers](https://launch4j.sourceforge.net/docs.html#Configuration_file)

## JavaPackager setup and native libraries

Gradle resolves JavaPackager 2.0 through the Gradle Plugin Portal. The task verifies the native Launch4j tools and the host and target Temurin JDK and JMOD archives by SHA-256. It includes the target Java runtime’s redistribution notices. A supported host can build portable app directories for other desktop targets. The macOS launcher starts the bundled JVM with `-XstartOnFirstThread`, and the release task ad-hoc signs local macOS exports on a Mac. For distribution, sign the completed macOS bundle or Windows executable, notarize on macOS as required, and test the signed outputs on the target systems. [JavaPackager cross-platform builds](https://javapackager.github.io/JavaPackager/configuration/macos#building-on-other-platforms) · [Code signing](https://javapackager.github.io/JavaPackager/guides/code-signing)

Native libraries stay in their original JARs by default. To pre-extract target libraries with recognized OS and CPU directories, pass `-PjmeReleaseExtractNatives=true`. The launcher sets the packaged `natives/` directory for LWJGL and jME's native loader and enables `natives.preferOsLibraries` for Native Bootstrap. Keep the original JARs for loaders that read resources by classpath. Verify actual native loading and rendering on each target before distributing a pre-extracted export. Check the OS requirements of the exact native binaries you ship, including SaferAlloc on Apple Silicon. [jME loader source](https://github.com/jMonkeyEngine/jmonkeyengine/blob/v3.10.0-beta2/jme3-desktop/src/main/java/com/jme3/system/NativeLibraryLoader.java)
