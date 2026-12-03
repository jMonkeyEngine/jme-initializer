# jMonkeyEngine research sources

Use any HTTPS client with a JSON or XML parser. The examples use `curl` with URL encoding for search terms. On Windows PowerShell, use `curl.exe` with the same arguments or use `Invoke-RestMethod` and `[Uri]::EscapeDataString($query)`. All requests shown are anonymous reads.

When using Python's `urllib.request.Request`, send an honest, descriptive `User-Agent` identifying your client. For example, `jMonkeyEngine-Initializer/1.0 (public documentation lookup)` identifies a lookup made for this skill. Some API paths reject the default `Python-urllib` header with Cloudflare error 1010.

## Library modules

Read the Library through its public JSON endpoints at `https://bknd01.jmonkeyengine.org`. Open `/api/extensions/{githubRepositoryId}` for a module's detail record. When sharing a module reference, include this JSON link so the next agent can read it without running JavaScript. The Library web link is available for interactive browsing. [Library catalog JSON](https://bknd01.jmonkeyengine.org/api/extensions?states=LISTED&page=0&size=12) · [Library tags JSON](https://bknd01.jmonkeyengine.org/api/extensions/tags?states=LISTED) · [Library web interface](https://jmonkeyengine.org/library/)

```text
curl -fsS -G "https://bknd01.jmonkeyengine.org/api/extensions" --data-urlencode "states=LISTED" --data-urlencode "q=Lemur" --data-urlencode "page=0" --data-urlencode "size=12"
curl -fsS "https://bknd01.jmonkeyengine.org/api/extensions/tags?states=LISTED"
curl -fsS "https://bknd01.jmonkeyengine.org/api/extensions/41590354"
```

Search by needed capability and module name, or add an exact `tag` from the tag endpoint. Start each search at `page=0`. The response's `items` array contains the modules on that page, and `totalPages` counts all pages matching the search. If you still need a match and `page + 1 < totalPages`, repeat the request with `page` increased by one. Keep `size`, the query and all filters unchanged. For example, with `size=12` and `totalPages=3`, read up to 12 modules on each of pages `0`, `1` and `2`. [First catalog page](https://bknd01.jmonkeyengine.org/api/extensions?states=LISTED&page=0&size=12) · [Next catalog page](https://bknd01.jmonkeyengine.org/api/extensions?states=LISTED&page=1&size=12)

Re-fetch candidates by `githubRepositoryId` and include only listed entries whose reported `platforms[].operatingSystem` covers the targets where the module will run. Check its current README, license, engine and Java compatibility, and any native or mobile limitations before introducing it. Some capabilities already ship as core modules, such as terrain and networking.

Use the structured detail response to patch the project's Gradle files.

- Add the published `artifacts` (or `rootArtifact` when needed) to `dependencies` in `app/build.gradle.kts` for shared features or the relevant platform launcher for platform-specific ones. Use the published `groupId:artifactId:version` and include `classifier` when supplied. Add applicable `recommendedRuntimeDependencies` as `runtimeOnly`.
- Use registry metadata to add required repositories under `dependencyResolutionManagement.repositories` in `settings.gradle.kts`. Reuse Maven Central if already configured. Scope additional repositories to the modules or groups they serve. If GitHub Packages credentials are required, read `GITHUB_PACKAGES_USERNAME` and `GITHUB_PACKAGES_TOKEN` from the local environment.
- Review `engineDependencies` and the project's existing engine modules. Preserve the project's pinned jMonkeyEngine version and platform launchers. Exclude overlapping transitive engine dependencies when the project already supplies them, and add any required engine modules at the project's pinned version. Review published Gradle snippets as plain text. Resolve the updated dependencies and verify the feature on the affected targets.

## Updating listed modules

1. Identify the module artifacts the game uses from its Gradle declarations, version catalog and resolved dependencies. Search the Library with `states=LISTED`, then open the detail record by `githubRepositoryId`. Confirm that the record matches the module, `visibilityDecision` is `LISTED`, and `moderationState` is neither `HIDDEN` nor `BANNED`. If the module has no current listing or no published artifact, skip it.
2. Compare the resolved coordinates with the record's `artifacts` (or `rootArtifact` if the list is empty), including any classifier. Before editing the project, verify that the newer version is published in the indicated registry and supports the game's pinned engine, Java version and target platforms. Check release notes for API changes and native requirements. For Minie, for example, confirm that natives exist for each required architecture.
3. Update the applicable artifact declarations and locks where the project manages them. Follow the module's migration notes to adapt affected imports, API calls and initialization while preserving gameplay. If the release requires dropping a supported target or changing the project's engine baseline, keep the current version and explain the constraint.
4. Resolve the affected Gradle configurations and confirm the selected artifact versions. Compile, run the relevant tests and exercise the feature on the affected targets. Report the module's Library entry, the version change, any code migration and what was verified.

## Official wiki and engine API

- Start with the [jMonkeyEngine 3.10 wiki](https://wiki.jmonkeyengine.org/docs/3.10/) for this starter. For an existing project outside the 3.10 series, choose the documentation for its engine version and verify APIs against that release.
- If the developer supplies a reachable versioned wiki preview, use its navigation to find matching pages. Share public links when available so references are usable outside the developer's network.
- Fetch the versioned index and follow its navigation links. For a shell-friendly list of 3.10 pages, filter the versioned sitemap by topic. The 3.10 pages use directory URLs under `/docs/3.10/`. Fetch the chosen HTML page and extract its article text with a reader or HTML parser. A web search restricted to `site:wiki.jmonkeyengine.org/docs/3.10/` can find wording that does not appear in page URLs. [3.10 sitemap](https://wiki.jmonkeyengine.org/docs/3.10/sitemap.xml)
- For exact method signatures or differences between versions, inspect the released engine's sources or Javadoc for the dependency on the project's classpath. Prefer the versioned sources for behavior that changed after a wiki tutorial.

## Community forum

```text
curl -fsS -G "https://hub.jmonkeyengine.org/search.json" --data-urlencode "q=SimpleApplication"
curl -fsS "https://hub.jmonkeyengine.org/t/47189.json"
```

Discourse search returns `topics` (titles, IDs and slugs) and `posts` (snippets and topic IDs). Match them by topic ID. Read `post_stream.posts[].cooked` as HTML text for public posts and cite the human-readable link `https://hub.jmonkeyengine.org/t/<topic-id>`. Check dates, versions and later replies before following a workaround. Respect rate limits and the forum's published content policy. If an endpoint denies access, use publicly available links through a permitted search tool or continue with the wiki and engine source.

## Skill updates and starter review

Use the installation's existing source, scope and update preferences. For an unpinned installation that follows upstream, check once when loading the skill, update this skill if a newer revision is available, then re-read the installed `SKILL.md` before continuing. Tell the developer when an update was picked up. A pinned installation uses its selected revision. If offline, use the installed copy and continue the project.

- For GitHub CLI installations, use `gh skill update jmonkeyengine --dry-run` and then `gh skill update jmonkeyengine` when an update is available. Use `--dir` to target the intended installation directory when necessary. [GitHub CLI update](https://cli.github.com/manual/gh_skill_update)
- For Skills CLI installations, run `npx skills check` in the installation scope and update this skill with `npx skills update jmonkeyengine`, using the installer's global scope option for a global install. [Skills CLI](https://github.com/vercel-labs/skills#other-commands)
- For a manual installation from the official ZIP, download the [published skill ZIP](https://start.jmonkeyengine.org/skills/jmonkeyengine-skill.zip) into a temporary directory. Compare the enclosed skill files with the installation, including scripts, references and the starter. Refresh the installed bundle as a unit when it changed, preserving local edits for review. For a development checkout, use its working tree as the skill source.

From the installed skill directory, run the [starter helper](../scripts/starter.py) with Python 3.8+ (`py -3` on Windows). It reads the bundled ZIP and tracks its SHA-256 and Git blob ID in the game's `.jme-starter.json`. The blob identifies the exact ZIP in initializer history even when several commits share it.

1. When resuming a tracked project, run `python3 scripts/starter.py --project /path/to/MyGame status`, even if the installer found no update this session. A matching starter needs no migration. Read any deferred work in the review notes when it becomes relevant.
2. If the hashes differ, run `python3 scripts/starter.py --project /path/to/MyGame diff`. This retrieves the last reviewed ZIP from the public initializer repository, verifies its identity and prints the changes in the new ZIP. For offline work or a fork, pass `diff --base /path/to/previous-starter.zip`. If the base is unavailable, keep the review pending.
3. Compare each upstream change against the corresponding game code, including renamed packages and launchers. Port relevant edits into the game's files. Preserve its identifiers, enabled targets, pinned versions, signing configuration and gameplay changes. For example, adapt a Windows launcher fix around the game's custom title and skip an iOS-only change for a desktop game. Check for changes the game already includes. Inspect binary or permission changes separately. Keep the starter archives outside the game tree.
4. Build or test the affected targets. Record the outcome with `python3 scripts/starter.py --project /path/to/MyGame record --from-sha OLD_SHA256 --to-sha NEW_SHA256 --note "…"`, using both hashes from `status`. Identify what was applied and verified, already present, skipped or deliberately deferred, with the reason. If interrupted or a required verification is pending, leave the review open and record progress in the game's implementation checklist. A retry compares against the same base.

For an untracked game, use project history, the original skill installation or an archived starter to identify the ZIP actually used. Register that known baseline with `init --base /path/to/original-starter.zip`, then run the comparison. If its origin is uncertain, review recognizable changes individually and report what can be established. Reserve plain `init` for games just extracted from the installed bundle.
