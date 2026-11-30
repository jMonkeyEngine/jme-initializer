# jMonkeyEngine Project Initializer

A client-side TypeScript initializer that generates downloadable jMonkeyEngine projects in the browser.

`template-src/` contains the project templates. Runtime options are defined in
`public/config.json`; the checked-in JSON is the single source of truth for engine
and plugin versions, platform compatibility, Java versions, renderers, core modules,
native allocators and defaults.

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
npm run build
```

The static site is generated in `dist/`.

## Agent skill and starter

The site publishes these files with the initializer on each successful push to `master`.
Pull requests and tagged releases also build and validate the files.

| Path | Contents |
| --- | --- |
| `/ai/jmonkeyengine/SKILL.md` | Agent Skills entry point, directly readable over HTTP |
| `/ai/jmonkeyengine-skill.zip` | Installable skill directory with research references |
| `/ai/jmonkeyengine-starter.zip` | Rendered Gradle project with desktop, Android and iOS launchers |
| `/ai/create-project.cjs` | Standalone Node.js 24 generator for custom targets and Library modules |
| `/ai/manifest.json` | Relative download paths and SHA-256 checksums |

On the site, open **Start with an AI agent** to copy a prompt with the skill
URL. Agents that support [Agent Skills](https://agentskills.io/specification)
can install the extracted `jmonkeyengine` directory using their own skill
discovery mechanism. Other agents can follow the same Markdown via the prompt.
Provide the initializer's manifest URL when installing from a preview host.

The starter can be extracted without Node.js. Its iOS launcher uses ANGLE by
default. The generated README explains how to select the legacy bindings.
The headless generator uses the same configuration and template as the web form.
Windows-enabled projects include `:platform-desktop:runWithProton` for Windows
playtests on x86-64 Linux. The skill's
[build and playtest reference](skills/jmonkeyengine/references/build-and-test.md)
covers host requirements and verified bootstrap JDK downloads.

```sh
node create-project.cjs --output MyGame.zip --name "My Game" --platforms windows,linux
```

## Embed

```html
<script src="https://jmestart.rblb.it/embed.js"></script>
```
