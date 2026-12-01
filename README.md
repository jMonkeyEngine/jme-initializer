# jMonkeyEngine Project Initializer

A client-side TypeScript initializer that generates downloadable jMonkeyEngine projects in the browser.

`public/config.json` lists the available jMonkeyEngine releases under `versions`
and selects the initial release with `defaultVersion`. Each release points to a
profile containing its platform, Java, renderer, module, allocator, catalog and
plugin settings. The browser reloads these settings when you select a release.
The Java selector controls source and bytecode compatibility and defaults to Java 11.
Foojay provisions the profile's JDK 25 toolchain when it is missing.
The Native Image plugin follows the engine release unless the profile pins it.
Use a release's `moduleVersions` for engine modules published on their own version.

The `default` template builds from `template-src/` into `public/template.zip`.
To give a profile or an individual release its own template, set its `template`
to an ID and put the complete template in `template-versions/<id>/`. The build
packs it as `public/templates/<id>.zip` and embeds it in the headless generator.

Selectable core modules are data-driven. Add an entry with `id`, `name` and
`description`; `platforms` is optional and defaults to every platform. Required
modules are added silently from `requiredModules` and are not shown in the UI.

The generated project keeps its normalized source icon at `icon.png`. The iOS
plugin consumes that file directly, while the included
`gradle/libs/android-icon-gen.gradle` task regenerates Android launcher densities
whenever the project is built.

## Build

```sh
npm ci
AGENT_SITE_URL=https://start.jmonkeyengine.org npm run build
```

The static site is generated in `dist/`. The public URL defaults to `siteUrl`
in `public/config.json`. Set `AGENT_SITE_URL` to an HTTPS base URL, including
any deployment path, to override it for one build.

## Agent skill and starter

The site publishes these files with the initializer on each successful push to `master`.
Pull requests and tagged releases also build and validate the files.

| Path | Contents |
| --- | --- |
| `/ai/jmonkeyengine/SKILL.md` | Agent Skills entry point with absolute HTTPS links to the web references and release manifest |
| `/ai/jmonkeyengine-skill.zip` | Installable skill directory with research references |
| `/ai/jmonkeyengine-starter.zip` | Rendered starter for the default engine release |
| `/ai/jmonkeyengine-starter-<version>.zip` | Rendered starter for a specific engine release with its supported launchers |
| `/ai/create-project.cjs` | Standalone Node.js 24 generator for custom targets and Library modules |
| `/ai/manifest.json` | Engine releases, default release, relative download paths and SHA-256 checksums |

Agents that support [Agent Skills](https://agentskills.io/specification) can
install the extracted `jmonkeyengine` directory using their own skill discovery
mechanism. The ZIP keeps relative links between its bundled references. Agents
can also read the published Markdown directly. Its absolute links use the
configured public site URL or the build override. Provide the preview
initializer's manifest URL when installing its ZIP.

The starter can be extracted without Node.js. Its iOS launcher uses ANGLE by
default. The generated README explains how to select the legacy bindings.
The headless generator uses the same configuration and template as the web form.
Windows-enabled projects include `:platform-desktop:runWithProton` for Windows
playtests on x86-64 Linux. The skill's
[build and playtest reference](skills/jmonkeyengine/references/build-and-test.md)
covers host requirements and verified bootstrap JDK downloads.

```sh
node create-project.cjs --output MyGame.zip --name "My Game" --jme-version 3.10.0-beta3 --platforms windows,linux
```

## Embed

```html
<script src="https://start.jmonkeyengine.org/embed.js"></script>
```
