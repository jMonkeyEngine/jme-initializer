# Build and playtest jMonkeyEngine projects

Check the host and architecture from the shell where Gradle will run. Use `uname -s -m` on macOS/Linux or `[System.Runtime.InteropServices.RuntimeInformation]::OSArchitecture` in native PowerShell. Check which launchers are enabled in `settings.gradle.kts` and read the generated README for SDK levels. When a mobile SDK is missing, temporarily exclude that launcher from a local build or use a scratch copy so Gradle can configure the other launchers.

## Bootstrap Gradle

Try the project's `./gradlew --version` on macOS/Linux or `.\gradlew.bat --version` in PowerShell. Reuse the installed JDK if it can run the pinned wrapper and enabled plugins. JDK 21 is a compatible baseline for the generated project. Check the wrapper release in `gradle/wrapper/gradle-wrapper.properties` and the [Gradle compatibility table](https://docs.gradle.org/current/userguide/compatibility.html) for other Java versions.

The wrapper downloads its pinned Gradle distribution and verifies `distributionSha256Sum`. The wrapper itself starts with the host's Java. Once Gradle starts, its configured [Foojay resolver](https://docs.gradle.org/current/userguide/toolchains.html#sub:download_repositories) provisions missing compilation and runtime toolchains for the project. For iOS, libJGLIOS also provisions its specialized GraalVM toolchain.

If a bootstrap JDK is needed, download a verified Temurin 21 archive for the execution host. The following archives are from the [Adoptium release](https://github.com/adoptium/temurin21-binaries/releases/tag/jdk-21.0.13.1%2B2).

| Host | Archive | SHA-256 |
| --- | --- | --- |
| Linux x86-64 | [tar.gz](https://github.com/adoptium/temurin21-binaries/releases/download/jdk-21.0.13.1%2B2/OpenJDK21U-jdk_x64_linux_hotspot_21.0.13.1_2.tar.gz) | `bb8a93f9ae6e7a693b2b721e85dbeff26ae1a77447985a8d7afcdd9c7cf6222e` |
| Linux ARM64 | [tar.gz](https://github.com/adoptium/temurin21-binaries/releases/download/jdk-21.0.13.1%2B2/OpenJDK21U-jdk_aarch64_linux_hotspot_21.0.13.1_2.tar.gz) | `8c72816a6b308842d5ed1f13e5826b69c567da4784f7238d7e800efa71fe54b1` |
| macOS Intel | [tar.gz](https://github.com/adoptium/temurin21-binaries/releases/download/jdk-21.0.13.1%2B2/OpenJDK21U-jdk_x64_mac_hotspot_21.0.13.1_2.tar.gz) | `1b5eff1741bb83d32e2e19aade71452bb42e40f047c01d3e178d438304c9a26d` |
| macOS Apple Silicon | [tar.gz](https://github.com/adoptium/temurin21-binaries/releases/download/jdk-21.0.13.1%2B2/OpenJDK21U-jdk_aarch64_mac_hotspot_21.0.13.1_2.tar.gz) | `48067f2b7c958ed104a9d8a5749be7d25220b0a356b4d2d1bcfaab3e16ad0b14` |
| Windows x86-64 | [ZIP](https://github.com/adoptium/temurin21-binaries/releases/download/jdk-21.0.13.1%2B2/OpenJDK21U-jdk_x64_windows_hotspot_21.0.13.1_2.zip) | `bbebea1469996b276683c9299c227b294f85c847039c82633218186a4ad4fbf2` |

For Windows ARM64, use the OpenJDK 21 ARM64 ZIP and its adjacent SHA-256 link from [Microsoft's downloads](https://learn.microsoft.com/en-us/java/openjdk/download#openjdk-21). Use the vendor's checksum for the exact archive if choosing a newer patch or a different distribution. Verify with `sha256sum FILE` on Linux, `shasum -a 256 FILE` on macOS or `Get-FileHash FILE -Algorithm SHA256` in PowerShell. Extract into a user-owned directory. Set `JAVA_HOME` in the current shell to the extracted JDK root (the `Contents/Home` directory inside the macOS bundle).

```sh
export JAVA_HOME="/path/to/jdk"
export PATH="$JAVA_HOME/bin:$PATH"
./gradlew --version
```

```powershell
$env:JAVA_HOME = 'C:\path\to\jdk'
$env:Path = "$env:JAVA_HOME\bin;$env:Path"
.\gradlew.bat --version
```

If toolchain selection fails after the wrapper starts, inspect `javaToolchains` and the actual project Java version. In WSL, provision a Linux JDK inside the distribution.

## Desktop

Run `:app:jar :platform-desktop:jar` from Windows, Linux or macOS for JVM artifacts. The JAR tasks produce bytecode artifacts. The application distribution adds runtime dependencies and launcher scripts. Build and verify the distribution for its target OS with `:platform-desktop:distZip`. The generated macOS launcher adds `-XstartOnFirstThread` when built on macOS.

| Playtest target | Check and run |
| --- | --- |
| Windows | Run `.\gradlew.bat :platform-desktop:run` from a Windows graphical session. On x86-64 Linux use `./gradlew :platform-desktop:runWithProton`. |
| Linux | Run `./gradlew :platform-desktop:run` in a Linux graphical session. On Windows, use `wsl --list --verbose` to verify an installed WSL 2 distribution. Inside it, check that WSLg exposes `DISPLAY` and can open an OpenGL window, then run the Linux wrapper there. If WSL 2 or WSLg is missing, tell the user what to enable or request a Linux test host. [WSLg setup](https://learn.microsoft.com/en-us/windows/wsl/tutorials/gui-apps) |
| macOS | Run `./gradlew :platform-desktop:run` in a macOS graphical session. If the current host is Windows or Linux, ask for a macOS host to perform the playtest. |

The Proton task is generated when Windows is selected. It compiles the game, downloads and verifies UMU Launcher and the Windows Temurin runtime matching the selected Java version, and launches the project's Windows code under Proton in a project-local prefix. UMU provisions Proton and the Steam runtime as needed. The Linux host needs Python 3, the system dependencies for [UMU Launcher](https://github.com/Open-Wine-Components/umu-launcher#requirements), graphics libraries, a working display and sufficient disk space. Set `PROTONPATH` to the absolute directory of an installed Proton build to select it explicitly. Confirm that the game window opens and renders, and check the launcher output for graphics or startup errors. Record a Proton or WSLg run as a compatibility playtest and use the target OS for OS-specific performance and release acceptance.

If DXVK fails to open a virtual X11 display used for a software-rendering smoke test, try `PROTON_USE_WINED3D=1 ./gradlew :platform-desktop:runWithProton` and record the renderer used. Test audio separately when the environment provides an audio device. [Proton runtime options](https://github.com/ValveSoftware/Proton#runtime-config-options)

## Remote playtests over SSH

Check what the local machine can already test. Offer to use an SSH host for the remaining requested targets and let the user choose whether to provide access.

| Local host | SSH host to ask for |
| --- | --- |
| macOS | An x86-64 Linux host for Linux playtests and Windows playtests through UMU and Proton. For Linux alone, match the game's target architecture. |
| Linux | A Mac for macOS or iOS playtests. Test Linux locally. For Windows, use Proton locally or ask for an x86-64 Linux host with Proton support if the local machine cannot run it. |
| Windows | A Mac for macOS or iOS playtests. For Linux, use working WSL 2 with WSLg or ask for a Linux host if WSLg is unavailable. Test Windows locally. |

1. Ask for an existing SSH alias or hostname, username and port, plus the authorized test targets and graphical session. Reuse existing access for that scope. If the user wants to reuse the connection later, save the alias and connection settings in their local SSH config, such as `~/.ssh/config`. Use their existing SSH identity through `ssh-agent` or an `IdentityFile` path. Keep passwords, tokens and private keys out of the chat, project files, logs and notes. Verify the host fingerprint with the user or an established trusted record on first connection. [OpenSSH client configuration](https://man.openbsd.org/ssh_config)
2. Check the remote OS, architecture, needed runtime and graphical session with SSH. A desktop playtest needs a usable remote display or a virtual display with graphics support. Mobile playtests need an available simulator, emulator or authorized device, as applicable. Tell the user which prerequisite is missing if the host cannot run the requested target.
3. Build locally and upload **one runnable game artifact per test build** using `scp` or SFTP. For a Java desktop development build, use `:platform-desktop:distZip`, which packages `bin/` launchers and the needed JARs in `lib/`. To test a [desktop release](release.md), archive the entire target directory, including the bundled Java runtime, and preserve Unix permissions and symlinks where applicable. For mobile, transfer the built APK or a packaged iOS build that matches the simulator or device. Keep source files, the Git checkout, build scripts, credentials and caches on the build machine. If a native build needs a toolchain unavailable locally and no compatible artifact exists, report the build as blocked by the artifact-only transfer requirement. [Gradle Application plugin](https://docs.gradle.org/current/userguide/application_plugin.html)
4. Upload into a fresh user-owned directory on the test host, compare the artifact's SHA-256 on both machines, then extract and launch it over SSH. Use the included launcher with a compatible Java runtime. For a desktop ZIP built off macOS, add `-XstartOnFirstThread` through the launcher's `JAVA_OPTS` for the macOS playtest. For Linux playtests of a ZIP built on macOS, run `java -cp 'lib/*' <main-class>` from the extracted distribution with the JVM options applicable to Linux. The launcher generated on macOS carries the Mac-only first-thread option. For Android or iOS use the remote device tools to install and launch the artifact.
5. For Windows through a remote Linux host, run the transferred desktop distribution using the remote host's UMU Launcher and a verified Windows Java runtime matching the game. Use an isolated Wine prefix under the test directory. Read the main class and JVM options applicable to Windows from the local build. Run the Windows `java.exe` inside Proton with the extracted `lib\*` as the Windows classpath. The generated Gradle Proton task expects local project sources. A remote launch uses the packaged game directly:

   ```sh
   mkdir -p "$PWD/wine-prefix"
   WINEPREFIX="$PWD/wine-prefix" GAMEID=umu-default STORE=none PROTONPATH=UMU-Proton \
     PROTON_VERB=waitforexitandrun umu-run \
     'Z:\path\to\windows-java\bin\java.exe' -cp 'Z:\path\to\game\lib\*' \
     com.example.game.desktop.DesktopLauncher
   ```

6. Verify that the game opens and renders on the remote display. Exercise the requested behavior and report the artifact, target OS, runtime and observed result. Stop the test process and remove only the temporary files created for the test when they are no longer needed.

## Android

On Windows, Linux or macOS, check `ANDROID_HOME` or `sdk.dir` in local `local.properties` and confirm the SDK platform and Build Tools requested in the generated README. Run `:platform-android:assembleDebug` to build the APK. The SDK is required for the build, and an APK can be produced before a device is available.

Check `adb devices -l` for an authorized device and `emulator -list-avds` for installed virtual devices. Use the SDK's `platform-tools` and `emulator` directories if their tools are outside `PATH`. For an emulator, check acceleration with `emulator -accel-check`, start a compatible AVD, and wait for Android to finish booting before installing. Install the APK on the chosen target through ADB or Gradle and launch and exercise the game. If both an emulator and an authorized device are unavailable, report that the playtest is blocked and identify whether the emulator package, AVD or device connection is missing. [Android Emulator](https://developer.android.com/studio/run/emulator-commandline) · [ADB](https://developer.android.com/tools/adb)

## iOS and iOS legacy

Use macOS with full Xcode for application builds and playtests. Check `xcodebuild -version`, `xcode-select -p` and `xcodebuild -showsdks`. Build a simulator app with `:platform-ios:buildIosSimulatorApp`. For simulator tests, verify an installed runtime and available device with `xcrun simctl list devices available`, then run `./gradlew :platform-ios:runIosDebugApp -PiosAppTarget=simulator`. Use `-PjmeIosLegacy=true` to exercise the legacy OpenGL ES backend, or `false` for ANGLE. Check performance or compatibility claims about older iPhones on the intended hardware. Device builds need the signing and provisioning described in the generated README.

If macOS or Xcode is missing, report the native iOS build as blocked and continue with shared Java tasks where possible. If Xcode is available but the simulator runtime and device are missing, report the playtest as blocked. A Java compilation check covers launcher bytecode. An iOS application build and launch require the native toolchain and target environment. [Xcode Simulator runtimes](https://developer.apple.com/documentation/xcode/downloading-and-installing-additional-xcode-components)
