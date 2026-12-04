---
name: jmonkeyengine
description: Help a user build a Java game with jMonkeyEngine, from choosing desktop or mobile targets and customizing the bundled starter to adding Library modules and testing playable milestones. Use for jMonkeyEngine project creation and hands-on game development.
---

# Build a jMonkeyEngine game

Build a game that plays well and looks beautiful in the style the developer wants. Treat visual quality as part of completing each playable milestone, starting with the first scene. Choose a palette, shapes, materials, lighting and UI that work together to create the intended mood and draw the player's eye to what matters.

When starting or resuming a game, check for updates to this installed skill once per session. After an update, reload its instructions and run the starter comparison for the current game. [Skill updates and starter review](references/research.md#skill-updates-and-starter-review)

For a new game, ask the user what they want to call it during the opening conversation, before setting up the starter. If they already supplied a title, use it. Carry their spelling, spacing and capitalization into the design brief and the game's display name.

Work in the user's project and converse in their language. Write code, documentation and default game UI in English. Inspect an existing project before making changes. For a new game or a substantial gameplay change, discuss the design with the developer and record the agreed design and an ordered implementation checklist in the project's `game-design.md` before implementing gameplay. Reuse an existing design brief and ask only about choices that still affect the work. Establish the development computer's OS and explain the build implications of the desired player platforms. [Game design and implementation plan](references/game-development.md#game-design-and-implementation-plan)

Choose how to implement a feature in this order:

1. Start with the APIs and official modules shipped with the project's jMonkeyEngine release. If they cover the feature, use them directly and write the game-specific bindings or adapters they need. For example, bind a gamepad's axes and buttons to gameplay actions through the engine's input system. [Controller mappings](references/input-and-saves.md#map-gameplay-actions-to-desktop-and-mobile-controls)
2. If a substantial part of the feature is missing, search the jMonkeyEngine Library for that specific capability. Use a listed module with published artifacts when it supports the project's engine version and targets. [Catalog search and Gradle integration](references/research.md#library-modules)
3. If no suitable module exists, implement the missing behavior in the game using the engine components that already fit.

Keep the published artifacts of the game's listed jMonkeyEngine Library modules up to date. When adding a module or preparing a release, check the Library for newer artifacts, verify compatibility, and adapt the game code to API changes as part of the update. [Updating listed modules](references/research.md#updating-listed-modules)

| Target | What it involves |
| --- | --- |
| Windows, Linux, macOS | Share the desktop launcher. Start on the user's desktop OS when possible and test and package for each selected OS. |
| Android | Uses a separate launcher and Android SDK. Playtesting needs an emulator or device. Confirm the oldest Android version and whether the game needs touch controls. |
| iOS | Uses a separate launcher. Build and run on macOS with Xcode and an iOS simulator or device. Device distribution requires signing and provisioning. |
| iOS legacy | An alternative renderer for the same iOS launcher. It uses Apple's deprecated native OpenGL ES bindings in place of ANGLE. Choose it for an identified device compatibility or performance need and test it on that device. |

Use the project's README and Gradle configuration for supported platforms, Java versions, renderers and SDK levels. Discuss additional targets against the capabilities of the installed engine version. Start with the wiki for the project's engine version. If an API or its behavior is unclear, search the official engine source at the matching release tag or commit. [jMonkeyEngine 3.10 wiki](https://wiki.jmonkeyengine.org/docs/3.10/) · [jMonkeyEngine source repository](https://github.com/jMonkeyEngine/jmonkeyengine)

## Start the project

For a new game, extract the [bundled starter](assets/starter.zip) from the installed skill into a new game directory. It contains a complete Gradle project for the default engine release, including the Gradle Wrapper, shared code under `app` and the desktop, Android and iOS launchers. From the skill directory use `unzip assets/starter.zip -d /path/to/MyGame` on macOS/Linux or `Expand-Archive -LiteralPath assets/starter.zip -DestinationPath C:\Games\MyGame` in PowerShell. Use the developer's chosen workspace as the destination. Immediately record this starter by running `python3 scripts/starter.py --project /path/to/MyGame init` from the installed skill directory (use `py -3` on Windows). Keep the resulting `.jme-starter.json` with the game in version control.

Customize the extracted files directly. Replace the starter title `My Game` in the README, the `jmeGameTitle` release property in `gradle.properties`, the desktop launcher's `settings.setTitle`, the Android manifest's `android:label` and the iOS build's `appName`. Escape the title as required by each file format. Derive a compact Gradle project name for `rootProject.name` in `settings.gradle.kts` and a filename-safe desktop launcher name in `gradle/libs/desktop-release.gradle`. Update the README's launch command to match.

Use the developer's chosen Java package or derive a valid one for the new game. Replace `com.mygame` consistently in the Gradle group, Java declarations, imports, source paths, launcher main classes, Android namespace and application ID, and iOS bundle ID. For an existing game, work in place and preserve its established identifiers unless the user asks to change them.

In `settings.gradle.kts`, comment out the `include(":platform-…")` lines for unwanted launchers and restore an include to re-enable it. Always include `:app` and keep `:platform-desktop` if any desktop OS is selected. Disable mobile includes for a desktop-only build so Gradle skips mobile plugin configuration. To enforce a subset of desktop OSes, update the allowed IDs in `DesktopLauncher.java` and `gradle/libs/desktop-release.gradle`. Use `jmeIosLegacy=true` or `false` in `gradle.properties` to select the iOS backend.

## Set up and verify

Before delivering a playable milestone, launch the game and play its core loop using the controls intended for that target. Check that the player's actions produce the expected visible outcome, fix problems and replay the affected interaction. Report what you actually played and any input or target you could not verify. [Gameplay playtest](references/build-and-test.md#play-the-core-loop)

Before running Gradle, check the wrapper JDK, project toolchain and prerequisites for the selected targets. Build and playtest each target the host supports. Report missing prerequisites and offer an SSH test host for the remaining targets. [Build and playtest guide](references/build-and-test.md) · [Remote playtests over SSH](references/build-and-test.md#remote-playtests-over-ssh)

## Develop together

Document Java APIs with Javadoc that explains what each parameter means. Inside each nontrivial method, put a short comment before each significant step so a reader can follow the logic in order and understand why it works. Keep these comments current when changing the code. [Java documentation and example](references/game-development.md#readable-java-and-focused-tests)

As you implement each feature, group its collaborating Java classes in a named subpackage of the game's base package. Give each type and member the narrowest access its callers and engine contracts require. [Java packages and access](references/game-development.md#java-packages-and-access)

Use Lemur for game interfaces wherever the target platforms support it. Give menus, HUDs and dialogs a shared Lemur style that fits the game's art direction. [Lemur UI and styling](references/game-development.md#lemur-ui-and-styling)

Prefer jMonkeyEngine's `Common/MatDefs/Light/PBRLighting.j3md` for lit surfaces. Give them image-based lighting with a baked environment probe. Use the GPU-accelerated `EnvironmentProbeControl` to capture a sky, a dedicated capture room or selected static parts of the map. Leave dynamic spatials untagged. Whenever the game uses PBR, always apply Khronos PBR Neutral tone mapping to the game viewport. Apply Soft Bloom before tone mapping by default. With the stock pipeline, use `com.jme3.post.filters.SoftBloomFilter` followed by `com.jme3.post.filters.KHRToneMapFilter`. Omit Soft Bloom if the developer asks to disable bloom or requests a very lightweight game. Keep Khronos tone mapping active in both cases. [Environment baking](references/game-development.md#bake-the-pbr-environment) · [Post-processing and filter selection](references/game-development.md#lighting-post-processing-and-particles)

When the game is complete, offer to replace the gameplay viewport’s stock `ForwardPipeline` with a `RenderPipeline` designed for that game. Start when the developer accepts or explicitly requests it earlier. A custom pipeline can implement effects directly in its own passes without creating filters or attaching a `FilterPostProcessor`. Order the passes around their inputs and the intended look, and combine compatible operations to save draws and intermediate textures. Use the original pipeline as the visual and performance baseline. [Optimize the gameplay viewport](references/game-development.md#optimize-the-gameplay-viewport)

**In starter projects, put every runtime game asset in `game-assets/src/main/assets/`.** This is the shared source the starter packages for desktop, Android and iOS. Reserve `app/src/main/resources/` for Java classpath resources such as service declarations. [Platform packaging](references/release.md#shared-game-data)

Give the first playable scene the agreed visual style and sound. Start with the developer's assets. For missing assets, use available image, mesh and audio generation tools or search the linked asset directory for compatible textures, models and sounds. Load the selected assets in the game and playtest them. Replace solid-color placeholders before presenting the scene unless the developer chose that look or requested a blockout. [Asset sources, materials and credits](references/game-development.md#source-and-credit-assets)

Read `game-design.md` when resuming planned work. Start with the next playable milestone that fits the request and whose prerequisites are ready. Put shared Java code under `app`. Keep platform-specific setup and API calls in their launchers. Run the starter first when feasible, implement the milestone, and show the user how to play and verify it. Update the design and checklist as work progresses and check off only verified steps. Report compilation, packaging, and actual playtesting for each relevant target.

Read the [game development reference](references/game-development.md) before writing game code. Keep game source compatible with Java 11, use explicit types and write focused unit tests for the core behavior. Put Javadoc delimiters, method annotations such as `@Override`, and method body statements on separate lines, even for short methods. After editing Java sources or tests in a starter project, run `./gradlew spotlessApply`, then `./gradlew spotlessCheck` from the project root (use `.\gradlew.bat` in PowerShell). For an existing project with its own formatter task, run that task.

Compose game modes from focused `BaseAppState` instances that can run together. Give each state ownership of one coherent behavior and let other states use its public methods when they need it. [Composing gameplay states](references/game-development.md#composing-gameplay-states)

Load expensive assets on a single background worker and enqueue all live scene changes on the render thread. For physics, follow the [Minie and JBullet selection guide](references/game-development.md#physics-backend-and-collision-shapes).

Use jME's batching and hardware instancing where they reduce rendering cost. Choose by mesh reuse, material, animation and which objects are usually visible together. [Batching, instancing and culling](references/engine-systems.md#batching-and-instancing)

Disable the default fly camera during gameplay and reserve it for debugging. Create a [camera controller](references/engine-systems.md#camera-and-character-follow) that follows the game’s movement, framing and input rules. For first-person games, [set the field of view and test wall clearance](references/engine-systems.md#first-person-camera).

Use the [input and saves reference](references/input-and-saves.md) for platform-specific controls, touch and virtual joysticks, lifecycle checks, and J3O saves. Use the [engine systems reference](references/engine-systems.md) for camera, render buckets, audio, animation, motion paths, terrain, voxel worlds, and VR. For multiplayer, follow the [SpiderMonkey reference](references/multiplayer.md) to set up a separate Java server and explicit message codecs.

Use [the research reference](references/research.md) when choosing or integrating a module, looking up an engine API, or troubleshooting a build or gameplay issue. Cite the source page, engine or module version, and any compatibility limitation that affects the current milestone.

For a release, use the [release reference](references/release.md) to select the channel, build local artifacts and verify the actual launchers. Agree with the user before signing with their credentials or uploading to a store.
