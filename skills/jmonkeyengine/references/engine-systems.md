# Camera, rendering, audio, animation, and world systems

Start with the systems needed for the next playable milestone. Read the relevant version of the jMonkeyEngine wiki. The public tutorials below are from the 3.9 wiki. API names and behavior were checked against `3.10.0-beta2` source and the 3.10 wiki preview.

## Camera and character follow

Use `com.jme3.renderer.Camera` for the view, projection and frustum. Use perspective for conventional 3D and parallel projection for orthographic games. In `SimpleApplication.simpleInitApp()`, call `flyCam.setEnabled(false)` when `flyCam` is present. If the project exposes a free-flight debug mode, give it exclusive control while active and restore the gameplay controller on exit.

Give the gameplay camera one controller that owns its position, orientation and camera input. Choose its behavior from the mechanics. For third-person orbit and follow, create `new com.jme3.input.ChaseCamera(cam, characterSpatial, inputManager)`. Set the look-at offset, distance limits, zoom and smoothing for the game. For a collision-aware camera, test scenery between the follow pivot and the desired camera position and pull the camera in to avoid clipping. For fixed-angle or side-scrolling follow, update one camera rig from an app state after the target moves. Let the camera owner remove its input bindings and relinquish the camera on exit. [Camera tutorial](https://wiki.jmonkeyengine.org/docs/3.10/reference/core/renderer/camera/) · [Character follow tutorial](https://wiki.jmonkeyengine.org/docs/3.10/reference/core/renderer/making_the_camera_follow_a_character/) · [ChaseCamera source](https://github.com/jMonkeyEngine/jmonkeyengine/blob/v3.10.0-beta2/jme3-core/src/main/java/com/jme3/input/ChaseCamera.java)

### First-person camera

For a first-person shooter, start around 90° horizontal FOV. Choose a different angle when the game's pace or intended view calls for it. jME's `Camera.setFrustumPerspective` takes a **vertical** angle in degrees. At 16:9, 90° horizontal is about 59° vertical. Use the actual viewport aspect ratio when converting between the two. [Camera projection source](https://github.com/jMonkeyEngine/jmonkeyengine/blob/v3.10.0-stable/jme3-core/src/main/java/com/jme3/renderer/Camera.java)

Drive movement through the physics controller and place the eye relative to the collision-resolved player position. Size the player capsule and choose the eye height and offsets so the eye and all four corners of the near clipping plane stay inside the collider with clearance, including during head bob, crouching and pitch changes. Check this at the widest supported FOV and aspect ratio. [Collision shape sizing and margins](game-development.md#physics-backend-and-collision-shapes)

In a playtest, walk and sprint straight into a wall, slide along it and turn into an inside corner while looking up and down. Check that the wall stops the player, stays visible across the whole viewport and never reveals the space behind it. Pass through the narrowest intended doorway to confirm the capsule still fits.

## Render buckets and transparency

Use `com.jme3.scene.Spatial.setQueueBucket(com.jme3.renderer.queue.RenderQueue.Bucket)` to control the draw stage. Match the material's blend, alpha-discard and depth state to the intended result. For example, use alpha-discard and depth writes on cutout foliage in the opaque bucket. Use blending and generally disable depth writes for ordinary alpha-blended geometry.

| Bucket | Use |
| --- | --- |
| `Opaque` | Most world geometry. Depth writes let nearer objects hide farther geometry. |
| `Transparent` | Ordinary alpha-blended world geometry such as glass. Drawn back to front. Sorting is by geometry, so intersecting transparent surfaces may require separate geometry or another rendering approach. |
| `Sky` | Background skies drawn at far depth. `com.jme3.util.SkyFactory` configures its sky spatial for this. |
| `Translucent` | A special queue normally drawn after scene processors. A `com.jme3.post.filters.TranslucentBucketFilter` can bring it into a filter chain for effects such as depth-aware soft particles. Verify its position relative to bloom and other filters. |
| `Gui` | Screen-space HUD and overlays, usually under the application's GUI node and viewport. Verify draw order and interaction where UI layers overlap. |
| `Inherit` | Use the parent spatial's bucket. Inspect the ancestor when results differ from the local setting. |

[Render bucket guide](https://wiki.jmonkeyengine.org/docs/3.10/reference/core/renderer/jme3_renderbuckets/) · [RenderQueue source](https://github.com/jMonkeyEngine/jmonkeyengine/blob/v3.10.0-beta2/jme3-core/src/main/java/com/jme3/renderer/queue/RenderQueue.java)

## Audio playback and ownership

- Use `com.jme3.audio.AudioNode` with the application's asset manager. Choose `com.jme3.audio.AudioData.DataType.Buffer` for short reusable sounds and `AudioData.DataType.Stream` for long music, narration or ambience. Use `setPositional(false)` for UI and music. For a spatialized sound choose a mono asset, make the node positional, attach it at the sound's world position, and test attenuation and listener movement.
- Call `play()` for audio the game must control after starting. Use `pause()`, `stop()`, `setLooping(...)` and live source changes as appropriate. For long looping audio, verify the decoder and renderer's looping behavior on the target.
- Call `playInstance()` for short buffered one-shots that may overlap, such as successive hits. Already playing instances keep their playback parameters, and the node's `pause()` and `stop()` act on playback started with `play()`. Use independent managed audio nodes or a small pool when each voice needs control or must follow a moving source. Cap busy effects and avoid creating a node per frame.
- Make playback calls on the application's render thread. Enqueue requests from workers, and stop managed audio when its owning state exits. Expose game-appropriate volume options and verify output on the real device.

[Audio guide](https://wiki.jmonkeyengine.org/docs/3.10/reference/core/audio/audio/) · [AudioNode source](https://github.com/jMonkeyEngine/jmonkeyengine/blob/v3.10.0-beta2/jme3-core/src/main/java/com/jme3/audio/AudioNode.java)

## AnimComposer and motion paths

- Use `com.jme3.anim.AnimComposer` for new character animation. Find it on the imported spatial or a child and inspect `getAnimClipsNames()`. Use `setCurrentAction(...)` for named clips or actions, switching when gameplay state changes so the animation does not restart every frame. For a one-shot, use the overload with the layer name and `loop=false`, then transition back through the owning game state. Use `com.jme3.anim.AnimComposer.DEFAULT_LAYER` for the base layer.
- Use `AnimComposer.actionSequence(name, Tween...)` to sequence clips and gameplay-driven transitions. Compose `com.jme3.anim.tween.Tween` stages with `com.jme3.anim.tween.Tweens.sequence(...)`, `parallel(...)` and `delay(...)`. Prefer masked layers for simultaneous full-body locomotion and upper-body actions. Create those layers with `AnimComposer.makeLayer(...)` and `com.jme3.anim.ArmatureMask` from `com.jme3.anim.SkinningControl`. For continuous walk/run transitions, use `actionBlended(...)` with a compatible `com.jme3.anim.tween.action.LinearBlendSpace`. Check pose transitions and event timing across gameplay states.
- For authored routes and cutscenes, build a `com.jme3.cinematic.MotionPath` with `addWayPoint(com.jme3.math.Vector3f)`. Use `com.jme3.cinematic.events.MotionEvent` to drive a spatial along it. Choose spline, duration, `com.jme3.animation.LoopMode`, and `MotionEvent.Direction` to control movement and facing. Register a `com.jme3.cinematic.MotionPathListener` for waypoint events. A camera can follow a rig spatial driven by the path. Stop the event and remove its listeners and controls when leaving the scene. Coordinate scripted motion with physics and keep one owner of each object's transform.

For example, register a two-clip action once, then play it without looping when the character enters the combo state. Substitute the actual clip names from the imported model.

```java
composer.actionSequence("Combo", composer.action("Windup"), composer.action("Strike"));
composer.setCurrentAction("Combo", com.jme3.anim.AnimComposer.DEFAULT_LAYER, false);
```

[AnimComposer tutorial](https://wiki.jmonkeyengine.org/docs/3.10/reference/core/animation/animation_new/) · [AnimComposer source](https://github.com/jMonkeyEngine/jmonkeyengine/blob/v3.10.0-beta2/jme3-core/src/main/java/com/jme3/anim/AnimComposer.java) · [Tweens source](https://github.com/jMonkeyEngine/jmonkeyengine/blob/v3.10.0-beta2/jme3-core/src/main/java/com/jme3/anim/tween/Tweens.java) · [Motion path guide](https://wiki.jmonkeyengine.org/docs/3.10/reference/core/cinematic/motionpath/) · [MotionEvent source](https://github.com/jMonkeyEngine/jmonkeyengine/blob/v3.10.0-beta2/jme3-core/src/main/java/com/jme3/cinematic/events/MotionEvent.java)

## Heightmaps, voxel worlds, and VR

- **Heightmap terrain.** Use the engine's `jme3-terrain` module. Build a `com.jme3.terrain.heightmap.ImageBasedHeightMap` from the height image, call `load()`, and pass `getHeightMap()` to `com.jme3.terrain.geomipmap.TerrainQuad`. Use patch and terrain dimensions of the form `2^n + 1`, with the total size matching the height sample grid. Configure surface material, height and horizontal scale. Add `com.jme3.terrain.geomipmap.TerrainLodControl` with the gameplay camera and test appearance, seams, and collision at the intended scales. [Terrain tutorial](https://wiki.jmonkeyengine.org/docs/3.10/reference/tutorials/beginner/hello_terrain/) · [TerrainQuad source](https://github.com/jMonkeyEngine/jmonkeyengine/blob/v3.10.0-beta2/jme3-terrain/src/main/java/com/jme3/terrain/geomipmap/TerrainQuad.java)
- **Block worlds.** Prefer the community **Blocks** module for editable voxel terrain. Read its Library JSON entry and check target-native dependencies, including the compatible Minie version where used. Start with the module's chunk and block examples. Keep chunk data separate from its render meshes, rebuild only changed chunks and affected borders, and measure chunk load and update cost. [Blocks JSON](https://bknd01.jmonkeyengine.org/api/extensions/216200609) · [Blocks in the Library](https://jmonkeyengine.org/library/?module=216200609) · [Blocks source and examples](https://github.com/rvandoosselaer/Blocks) · [Minie JSON](https://bknd01.jmonkeyengine.org/api/extensions/159544942)
- **VR.** Prefer the community **Tamarin** OpenXR library. Read its Library JSON entry, select the upstream desktop or Android integration for the headset and runtime, and use Tamarin's testbed as the first run. Verify platform support in upstream docs even when the catalog lists a platform. Use the headset's tracked camera and input actions, keep ordinary camera and desktop input code out of the XR rig, and test controls, scale, comfort, and frame timing on the actual headset. [Tamarin JSON](https://bknd01.jmonkeyengine.org/api/extensions/450552451) · [Tamarin in the Library](https://jmonkeyengine.org/library/?module=450552451) · [VR guide](https://wiki.jmonkeyengine.org/docs/3.10/reference/core/vr/virtualreality/) · [Tamarin documentation](https://github.com/oneMillionWorlds/Tamarin/wiki) · [Tamarin testbed](https://github.com/oneMillionWorlds/TamarinTestBed)
