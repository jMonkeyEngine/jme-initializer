# Release a jMonkeyEngine game

Build and playtest the game's release artifacts for the channels and architectures the user wants. Confirm the game identity, version, and publishing channel. Keep local test exports available for smoke tests.

The starter includes `.github/workflows/game-build.yml`. It discovers enabled Gradle targets, builds downloadable packages on push, pull request or manual dispatch, and attaches the packages to a published GitHub Release. Set `jmeGameTitle` in `gradle.properties` to the game's public title. The workflow uses it for archive names across all targets. Use a manual run to check packaging before publishing. See the generated game's README for release signing and notarization settings.

## Shared game data

Place models, textures, and sounds under `game-assets/src/main/assets/`. Preserve the case and paths used by the game's AssetManager calls. If migrating an older starter, move game data from `app/src/main/resources/` and keep classpath configuration, service declarations and other Java metadata there.

- Open the Gradle root and debug `DesktopLauncher` in the IDE. Its development runtime classpath includes the editable asset directory directly. Desktop distributions package those files as resource-only JARs. The parent directory assigns each asset to a stable bucket. Updating a file changes its bucket's archive without rewriting the other packs. Files are sorted and stored with fixed timestamps and no compression. Keep the bucket count, default 16, stable between updates. Set `jmeAssetBuckets` before release if the game needs more buckets. For large collections, use asset subdirectories to control grouping. Compare archive hashes and measure actual updates in SteamPipe for the published game.
- Android sideload APKs put game data in Android `assets/`. To ship it separately from the base module on Google Play, use `:platform-android:bundleRelease -PjmePlayAssets=true`. The generated install-time `game_assets` pack is delivered with the app and is available through the Android AssetManager. Test the AAB with the intended Play test track or bundletool. Use the usual Android signing configuration for production. [Play Asset Delivery](https://developer.android.com/guide/playcore/asset-delivery)
- iOS copies the data into the app bundle as resource files. Build and sign as described in the generated README. Test the selected renderer and actual asset loading.

## Desktop profiles

```sh
./gradlew :platform-desktop:stageDesktopRelease
./gradlew :platform-desktop:releaseDesktop -PjmeReleaseProfile=standalone -PjmeReleaseTarget=linux-x64
./gradlew :platform-desktop:releaseDesktop -PjmeReleaseProfile=steam -PjmeReleaseTarget=windows-x64
```

In PowerShell use `.\gradlew.bat`. Run the release task once per target. The output under `platform-desktop/build/releases/<profile>/<target>/` contains the target launcher and bundled Java runtime. Read the generated README and release configuration for the project's supported targets, runtime and host prerequisites. Mixed desktop/mobile projects may compile their shared code for a different Java version than the one bundled with the desktop release.

| Target | Standalone | Steam |
| --- | --- | --- |
| `windows-x64` | Run the Windows executable | Upload the Windows directory to its depot. Use this depot for Steam's Windows compatibility mode. |
| `linux-x64`, `linux-arm64` | Run the game-named launcher | Upload the directory for the target architecture. Set the runtime and executable in Steamworks. |
| `macos-x64`, `macos-arm64` | Run the generated app bundle | Upload the bundle to its macOS depot. |
| `linux-proton-x64` | Run the Windows build through its included Linux compatibility launcher. Keep the Windows desktop target enabled in the project. | Use `windows-x64` and let Steam launch it. |

CI builds the Proton x64 AppImage and tarball whenever Windows is enabled, including in Windows-only projects. Both run the Windows JVM through the bundled GE-Proton on Linux. Enabling native Linux also produces a tarball and an AppImage for each Linux architecture. The native AppImage runs the Linux JVM on the host's graphics stack. Each package includes the split asset JARs. Test the chosen launcher on its target architecture. Use the extracted tarball or Steam depot for updates that replace individual JARs.

To reproduce an AppImage locally, build the matching standalone target first. On Linux, install `squashfs-tools` and run the same helper as CI from the project root. For example, after building `linux-proton-x64`, run `bash .github/release/package-appimage.sh linux-proton-x64 'My Game' My-Game-linux-proton-x64.AppImage`.

For a game named `My Game`, run `./my-game` from its Linux standalone directory. Check the README for host prerequisites. Test offline startup with an empty user cache and graphics enabled. Preserve executable bits when archiving Linux outputs and bundle symlinks when archiving macOS outputs. Review the bundled components' redistribution notices and requirements. Give SteamPipe the uncompressed directory tree so it can patch the underlying files. Use the app and depot IDs assigned by Steamworks. [SteamPipe upload](https://partner.steamgames.com/doc/sdk/upload) · [Developing for SteamOS and Linux](https://partner.steamgames.com/doc/store/application/platforms/linux)

## Desktop JVM tuning

Start with the bundled JVM's automatic heap sizing. Measure frame times, memory and GC pauses before tuning the heap or collector. Native libraries, graphics resources and direct buffers also use memory outside the Java heap. [HotSpot ergonomics](https://docs.oracle.com/en/java/javase/25/gctuning/ergonomics.html)

- Set a measured heap at export with `-PjmeReleaseXms=256m -PjmeReleaseXmx=2g`. Each setting is optional.
- Use `-PjmeReleaseMaxRamPercentage=20` to fit the maximum heap to a specific share of memory available to the JVM at startup. Choose either this setting or `jmeReleaseXmx`.
- For a local test or an individual player setup, set `PACKAGER_JVM_OPTIONS="-Xmx2g"` in the environment that launches the game. PowerShell uses `$env:PACKAGER_JVM_OPTIONS = '-Xmx2g'`. Keep the files shipped alongside the launcher so runtime overrides work.

To investigate frame-time spikes, write JVM logs outside the application bundle. On macOS or Linux, for example, set `PACKAGER_JVM_OPTIONS="-Xlog:gc,safepoint:file=/tmp/game-jvm.log"`. Compare the log timestamps with the slow frames. If G1 pauses line up with the spikes, try a lower `-XX:MaxGCPauseMillis` and measure frame times and CPU use again. G1 treats this value as a goal. [G1 tuning](https://docs.oracle.com/en/java/javase/25/gctuning/garbage-first-garbage-collector-tuning.html)

## Native libraries and signing

Native libraries stay in their original JARs by default. To pre-extract the target libraries, pass `-PjmeReleaseExtractNatives=true` when the generated project supports it. Verify the minimum OS, native library loading and rendering with the exact binaries you plan to ship. On macOS, launch the packaged app and verify graphics initialization with `-XstartOnFirstThread`.

For macOS distribution outside the Mac App Store, sign the finished `.app` with Developer ID Application, Hardened Runtime and a secure timestamp. Sign the bundled JVM, helpers and shipped native code from the inside out, then sign the outer app. Check JVM entitlements and native library compatibility on the actual Java process. A local ad-hoc signature is suitable for smoke tests. Keep writable data outside the signed app bundle. [Apple distribution signing](https://developer.apple.com/documentation/xcode/creating-distribution-signed-code-for-the-mac/)

With the user's approval, submit an archive of the signed app to Apple's notary service. After acceptance, staple the ticket to the app and validate it. If distributing a ZIP, create it from the stapled app. Gatekeeper-assess the finished artifact and test from a clean macOS account or machine before distribution. For Windows, verify the release signature and exercise the signed executable on the target OS. [Apple notarization workflow](https://developer.apple.com/documentation/security/customizing-the-notarization-workflow)
