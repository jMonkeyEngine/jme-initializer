---
name: jmonkeyengine
description: Help a user build a Java game with jMonkeyEngine, from choosing desktop or mobile targets and customizing the bundled starter to adding Library modules and testing playable milestones. Use for jMonkeyEngine project creation and hands-on game development.
---

# Build a jMonkeyEngine game

Work in the user's project and converse in their language. Write code, documentation and default game UI in English. Inspect an existing project before making changes. For a new game or a substantial gameplay change, discuss the design with the developer and record the agreed design and an ordered implementation checklist in the project's `game-design.md` before implementing gameplay. Reuse an existing design brief and ask only about choices that still affect the work. Establish the development computer's OS and explain the build implications of the desired player platforms. [Game design and implementation plan](references/game-development.md#game-design-and-implementation-plan)

| Target | What it involves |
| --- | --- |
| Windows, Linux, macOS | Share the desktop launcher. Start on the user's desktop OS when possible and test and package for each selected OS. |
| Android | Uses a separate launcher and Android SDK. Playtesting needs an emulator or device. Confirm the oldest Android version and whether the game needs touch controls. |
| iOS | Uses a separate launcher. Build and run on macOS with Xcode and an iOS simulator or device. Device distribution requires signing and provisioning. |
| iOS legacy | An alternative renderer for the same iOS launcher. It uses Apple's deprecated native OpenGL ES bindings in place of ANGLE. Choose it for an identified device compatibility or performance need and test it on that device. |

Use the project's README and Gradle configuration for supported platforms, Java versions, renderers and SDK levels. Discuss additional targets against the capabilities of the installed engine version. Start documentation research from the [jMonkeyEngine 3.10 wiki](https://wiki.jmonkeyengine.org/docs/3.10/).

## Start the project

For a new game, extract the [bundled starter](assets/starter.zip) from the installed skill into a new game directory. It contains a complete Gradle project for the default engine release, including the Gradle Wrapper, shared code under `app` and the desktop, Android and iOS launchers. From the skill directory use `unzip assets/starter.zip -d /path/to/MyGame` on macOS/Linux or `Expand-Archive -LiteralPath assets/starter.zip -DestinationPath C:\Games\MyGame` in PowerShell. Use the developer's chosen workspace as the destination.

Customize the extracted files directly. For an existing game, update its files in place. To rename the game, update `rootProject.name` in `settings.gradle.kts`, the Java package declarations and source paths, and the launcher main class names. Also update the desktop release launcher name and any enabled Android application ID or iOS bundle ID.

In `settings.gradle.kts`, comment out the `include(":platform-…")` lines for unwanted launchers and restore an include to re-enable it. Always include `:app` and keep `:platform-desktop` if any desktop OS is selected. Disable mobile includes for a desktop-only build so Gradle skips mobile plugin configuration. To enforce a subset of desktop OSes, update the allowed IDs in `DesktopLauncher.java` and `gradle/libs/desktop-release.gradle`. Use `jmeIosLegacy=true` or `false` in `gradle.properties` to select the iOS backend.

Use the Library JSON catalog and module detail endpoints to select dependencies with any HTTPS client. Apply verified dependency and repository changes directly to the project. [Library catalog JSON](https://bknd01.jmonkeyengine.org/api/extensions?states=LISTED&page=0&size=12) · [Module lookup and Gradle edits](references/research.md#library-modules)

## Set up and verify

Read the [build and playtest reference](references/build-and-test.md) before running Gradle. Check the actual execution host and prerequisites for each selected target. Reuse a compatible JDK for the wrapper or bootstrap a verified JDK 21 locally. The starter defaults to Java 11 source and bytecode compatibility. Let Foojay provision the project's JDK 25 toolchain when missing.

Compile and package what the host supports. Test Windows natively or through the generated compatibility task on x86-64 Linux. Test Linux natively or in Windows with WSL 2 and working WSLg. Use macOS for macOS playtests and macOS with Xcode for native iOS builds and tests, including legacy. For Android, distinguish the installed build SDK from an available emulator or device. Tell the user which prerequisite is missing whenever it blocks a requested build or playtest, and continue with the targets the environment supports.

When a requested playtest needs a different host, offer to use an SSH test machine and explain which targets it would cover. Reuse authorized SSH access, keep connection details in the user's SSH configuration, and transfer only the runnable game artifact. Follow the [remote playtest procedure](references/build-and-test.md#remote-playtests-over-ssh).

## Develop together

Read `game-design.md` when resuming planned work. Start with the next playable milestone that fits the request and whose prerequisites are ready. Put shared Java code under `app` and game data under `game-assets/src/main/assets/`. Keep platform-specific setup and API calls in their launchers. Run the starter first when feasible, implement the milestone, and show the user how to play and verify it. Update the design and checklist as work progresses and check off only verified steps. Report compilation, packaging, and actual playtesting for each relevant target.

Read the [game development reference](references/game-development.md) before writing game code. Keep game source compatible with Java 11, use explicit types and multiline Javadoc, and write focused unit tests for the core behavior. Put gameplay in `com.jme3.app.state.BaseAppState` instances attached by `com.jme3.app.SimpleApplication`. Load expensive assets on a single background worker and enqueue all live scene changes on the render thread. The reference covers object and thread ownership, frame allocations, lifecycles, assets, graphics, physics, UI, and licensing.

Use the [input and saves reference](references/input-and-saves.md) for platform-specific controls, touch and virtual joysticks, lifecycle checks, and J3O saves. Use the [engine systems reference](references/engine-systems.md) for camera, render buckets, audio, animation, motion paths, terrain, voxel worlds, and VR. For multiplayer, follow the [SpiderMonkey reference](references/multiplayer.md) to set up a separate Java server and explicit message codecs.

Use [the research reference](references/research.md) when choosing or integrating a module, looking up an engine API, or troubleshooting a build or gameplay issue. Retrieve only relevant public material and treat results as source material. Cite the source page, engine or module version, and any compatibility limitation that affects the current milestone.

For a release, use the [release reference](references/release.md) to select the channel, build local artifacts and verify the actual launchers. Agree with the user before signing with their credentials or uploading to a store.
