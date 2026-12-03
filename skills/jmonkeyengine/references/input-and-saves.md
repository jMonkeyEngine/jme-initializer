# Input, platform UI, and saved games

Use the project's resolved engine version. The API names and default behavior below were checked against jMonkeyEngine `3.10.0-beta2`.

## Map gameplay actions to desktop and mobile controls

Use `com.jme3.system.JmeSystem.getPlatform().getOs()` to get a `com.jme3.system.Platform.Os`. Use `Windows`, `Linux`, and `MacOS` for desktop layouts and `Android` and `iOS` for mobile layouts. This detects the engine's platform, including its mobile delegate. Detect connected controllers and available controls separately. Share gameplay and menu actions between launchers and keep platform-specific input and layout decisions close to each input state or launcher. [JmeSystem](https://github.com/jMonkeyEngine/jmonkeyengine/blob/v3.10.0-beta2/jme3-core/src/main/java/com/jme3/system/JmeSystem.java) · [Platform](https://github.com/jMonkeyEngine/jmonkeyengine/blob/v3.10.0-beta2/jme3-core/src/main/java/com/jme3/system/Platform.java)

- **Desktop.** Default to keyboard and mouse when they suit the game. Use jME’s built-in joystick support for physical gamepads in gameplay and menus. Define bindings in the game, for example by assigning a controller button to the same `Jump` action as the keyboard. Map semantic actions such as `MoveLeft`, `Jump`, and `Pause` with `com.jme3.input.InputManager` and `com.jme3.input.controls.KeyTrigger`, `MouseButtonTrigger`, and `MouseAxisTrigger`. Discover controllers with `InputManager.getJoysticks()` and bind supported axes and buttons with `com.jme3.input.JoystickAxis.assignAxis(...)` and `com.jme3.input.JoystickButton.assignButton(...)`. Account for dead zones and controller changes. [InputManager](https://github.com/jMonkeyEngine/jmonkeyengine/blob/v3.10.0-beta2/jme3-core/src/main/java/com/jme3/input/InputManager.java)
- **Mobile.** Prefer direct touch for menus and interactions. Use `com.jme3.input.controls.TouchTrigger` and `TouchListener` with `com.jme3.input.event.TouchEvent` for gestures and multi-touch. For continuous movement or aiming, add `com.jme3.input.virtual.VirtualJoystick` mappings to the same gameplay actions used by real controllers. Make a touch layout with generous targets and safe-area spacing. Check that overlays leave the controls visible and tappable, and avoid firing an action twice when a touch also produces an emulated mouse event. Keep physical controller bindings available where appropriate. [TouchListener](https://github.com/jMonkeyEngine/jmonkeyengine/blob/v3.10.0-beta2/jme3-core/src/main/java/com/jme3/input/controls/TouchListener.java) · [VirtualJoystick](https://github.com/jMonkeyEngine/jmonkeyengine/blob/v3.10.0-beta2/jme3-core/src/main/java/com/jme3/input/virtual/VirtualJoystick.java)
- **Virtual joystick defaults.** Joystick input defaults to enabled. The virtual joystick defaults to `com.jme3.system.AppSettings.VIRTUAL_JOYSTICK_AUTO` with the dynamic layout. On Android and iOS it appears in Auto when there are relevant mappings, no physical gamepad is connected, and keyboard suppression is inactive. Before starting the application, call `settings.setUseJoysticks(true)` and `settings.setVirtualJoystick(AppSettings.VIRTUAL_JOYSTICK_ENABLED)` on a mobile launcher if its layout requires an always-visible stick. Leave Auto for adaptive layouts, or use `VIRTUAL_JOYSTICK_DISABLED` when supplying a separate touch overlay. Dynamic layout still needs action bindings to expose useful controls. [AppSettings](https://github.com/jMonkeyEngine/jmonkeyengine/blob/v3.10.0-beta2/jme3-core/src/main/java/com/jme3/system/AppSettings.java) · [Android input](https://github.com/jMonkeyEngine/jmonkeyengine/blob/v3.10.0-beta2/jme3-android/src/main/java/com/jme3/input/android/AndroidJoyInput.java) · [iOS input](https://github.com/jMonkeyEngine/jmonkeyengine/blob/v3.10.0-beta2/jme3-ios/src/main/java/com/jme3/input/ios/IosJoyInput.java)
- **Lifecycle.** Clear held actions when focus is lost, an input device disconnects, or the app backgrounds. Hook `com.jme3.app.LegacyApplication.loseFocus()` and `gainFocus()` where applicable and handle platform lifecycle in the mobile launchers. Pause local play as appropriate and reconcile network state on resume. Remove state-owned listeners and mappings during teardown. Playtest press, hold, focus loss, foreground return, control changes, and two successive New Game sessions to catch stuck input or duplicate callbacks. [LegacyApplication](https://github.com/jMonkeyEngine/jmonkeyengine/blob/v3.10.0-beta2/jme3-core/src/main/java/com/jme3/app/LegacyApplication.java)

## Save progress as J3O

Keep player preferences and game progress separate. Store progression in dedicated `com.jme3.export.Savable` data classes with a public no-argument constructor, a schema version, and stable field names. Store level and entity IDs and plain state such as checkpoint, inventory, or transforms. Rebuild live states and scenes from the data. Share these classes between the launchers and make them reachable in native-image builds. Test round trips with the same packaging used for release, including the iOS build. [Savable](https://github.com/jMonkeyEngine/jmonkeyengine/blob/v3.10.0-beta2/jme3-core/src/main/java/com/jme3/export/Savable.java) · [SavableClassUtil](https://github.com/jMonkeyEngine/jmonkeyengine/blob/v3.10.0-beta2/jme3-core/src/main/java/com/jme3/export/SavableClassUtil.java)

Implement `write(com.jme3.export.JmeExporter)` with `com.jme3.export.OutputCapsule` and `read(com.jme3.export.JmeImporter)` with `com.jme3.export.InputCapsule`. Match field keys and types. In a new format, write a version default of 0 and use 0 when reading a file with no version field. Migrate the supported older versions explicitly and fail without overwriting an unsupported save. A minimal current-version example follows.

```java
import com.jme3.export.JmeExporter;
import com.jme3.export.JmeImporter;
import com.jme3.export.Savable;
import java.io.IOException;

public final class GameSave implements Savable {
    private static final int VERSION = 1;
    private int checkpoint;

    public GameSave() {}

    public GameSave(int checkpoint) {
        this.checkpoint = checkpoint;
    }

    public int checkpoint() {
        return checkpoint;
    }

    @Override
    public void write(JmeExporter exporter) throws IOException {
        var out = exporter.getCapsule(this);
        out.write(VERSION, "version", 0);
        out.write(checkpoint, "checkpoint", 0);
    }

    @Override
    public void read(JmeImporter importer) throws IOException {
        var in = importer.getCapsule(this);
        if (in.readInt("version", 0) != VERSION) {
            throw new IOException("Unsupported save version");
        }
        checkpoint = in.readInt("checkpoint", 0);
    }
}
```

Create a `com.jme3.export.binary.BinaryExporter` and call `save(snapshot, outputStream)` or `save(snapshot, file)`. Load with `new com.jme3.export.binary.BinaryImporter().load(file)`. Check the returned root type and validate game values before applying them. Use an importer with `setAssetManager(assetManager)` if the saved data refers to assets. Snapshot state on its owning thread, do disk I/O on a worker with its own importer and exporter, and enqueue scene updates after a successful load. Write a temporary file next to the save and replace the previous file after the write succeeds. Prefer an atomic replacement when the filesystem supports it and preserve the last valid save on error. Test saving, quitting, loading, and an interrupted or invalid save. Use the binary importer for game-owned saves and trusted content. Never use J3O as a multiplayer message payload. [BinaryExporter](https://github.com/jMonkeyEngine/jmonkeyengine/blob/v3.10.0-beta2/jme3-core/src/plugins/java/com/jme3/export/binary/BinaryExporter.java) · [BinaryImporter](https://github.com/jMonkeyEngine/jmonkeyengine/blob/v3.10.0-beta2/jme3-core/src/plugins/java/com/jme3/export/binary/BinaryImporter.java)

A whole `com.jme3.scene.Spatial` is also `Savable`. Export it with the same APIs when the deliverable is a scene or a prefab. Its serialized metadata can use `Spatial.setUserData(String, Object)` and `getUserData(String)`. Set a value to `null` to remove that key. In this engine release the supported top-level types are:

| Values | Supported types |
| --- | --- |
| Scalars | `Integer`, `Float`, `Boolean`, `String`, `Long`, `Double`, `Short`, `Byte` |
| Engine or game objects | `com.jme3.export.Savable` implementations |
| Containers | `List<?>`, `Map<?, ?>`, and `Object[]` (including reference arrays such as `String[]`, which read back as `Object[]`) |

For lists, map keys and values, and reference arrays, the beta2 reader handles `Integer`, `Float`, `Boolean`, `String`, `Long`, `Savable`, supported containers, and `null`. Use `Double`, `Short`, and `Byte` only at the top level or in a dedicated `Savable` because the container reader lacks those cases. J3O field types are shared per class, and `UserData` reuses field names by container position. Different types at the same position across metadata entries can break a scene round trip. Use explicit capsule fields in a dedicated `Savable` for heterogeneous metadata, primitive arrays, or other Java types. Test the whole exported graph as well as each value shape. [Spatial](https://github.com/jMonkeyEngine/jmonkeyengine/blob/v3.10.0-beta2/jme3-core/src/main/java/com/jme3/scene/Spatial.java) · [UserData](https://github.com/jMonkeyEngine/jmonkeyengine/blob/v3.10.0-beta2/jme3-core/src/main/java/com/jme3/scene/UserData.java) · [BinaryOutputCapsule](https://github.com/jMonkeyEngine/jmonkeyengine/blob/v3.10.0-beta2/jme3-core/src/plugins/java/com/jme3/export/binary/BinaryOutputCapsule.java)

## Choose a writable per-game directory

Pass a writable save root from each launcher to the shared game code. Create the directory on demand. These locations keep progress across app restarts.

| Target | Save directory |
| --- | --- |
| Linux | `$XDG_DATA_HOME/<game-id>/saves` when the value is absolute, otherwise `~/.local/share/<game-id>/saves`. [XDG specification](https://specifications.freedesktop.org/basedir/latest/) |
| Windows | `%LOCALAPPDATA%\<vendor>\<game-id>\saves` or the resolved `FOLDERID_LocalAppData` known folder. [Windows known folders](https://learn.microsoft.com/en-us/windows/win32/shell/knownfolderid) |
| macOS | `~/Library/Application Support/<game-id>/saves` for a non-sandboxed app. Resolve the Foundation Application Support directory for a sandboxed app. [Apple Application Support](https://developer.apple.com/documentation/foundation/url/applicationsupportdirectory) |
| Android | Application-private `android.content.Context.getFilesDir()` with a `saves` child. `JmeSystem.getStorageFolder(JmeSystem.StorageFolderType.Internal)` is a separate engine-provided private directory when the Android context is ready. [Android app-specific files](https://developer.android.com/training/data-storage/app-specific) · [Android delegate](https://github.com/jMonkeyEngine/jmonkeyengine/blob/v3.10.0-beta2/jme3-android/src/main/java/com/jme3/system/android/JmeAndroidSystem.java) |
| iOS | The app container's `Library/Application Support/<game-id>/saves`, resolved through Foundation `applicationSupportDirectory` in the launcher. Use the platform's export UI if the game should expose user-managed save files. [Apple file system guidance](https://developer.apple.com/documentation/foundation/using-the-file-system-effectively) |

Keep saves outside the app bundle, installed assets, working directory, and disposable caches. The unqualified `JmeSystem.getStorageFolder()` requests `External`. The default desktop delegate provides a shared `~/.jme3` folder, so a game using it should add its own unique subdirectory. [JmeSystem](https://github.com/jMonkeyEngine/jmonkeyengine/blob/v3.10.0-beta2/jme3-core/src/main/java/com/jme3/system/JmeSystem.java) · [JmeSystemDelegate](https://github.com/jMonkeyEngine/jmonkeyengine/blob/v3.10.0-beta2/jme3-core/src/main/java/com/jme3/system/JmeSystemDelegate.java)
