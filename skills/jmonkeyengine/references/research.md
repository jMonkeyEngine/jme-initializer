# jMonkeyEngine research sources

Use any HTTPS client with a JSON or XML parser. The examples use `curl` with URL encoding for search terms. On Windows PowerShell, use `curl.exe` with the same arguments or use `Invoke-RestMethod` and `[Uri]::EscapeDataString($query)`. All requests shown are anonymous reads.

When using Python's `urllib.request.Request`, send an honest, descriptive `User-Agent` identifying your client. For example, `jMonkeyEngine-Initializer/1.0 (public documentation lookup)` identifies a lookup made for this skill. Some API paths reject the default `Python-urllib` header with Cloudflare error 1010.

## Library modules

Read the Library through its public JSON endpoints with any HTTPS client. In the release's `config.json`, look up the chosen engine version under `versions`, then read `libraryApiBase` from its entry under `profiles`. Open `/api/extensions/{githubRepositoryId}` for a module's detail record. When sharing a module reference, include this JSON link so the next agent can read it without running JavaScript. The Library web link is available for interactive browsing. [Library catalog JSON](https://bknd01.jmonkeyengine.org/api/extensions?states=LISTED&page=0&size=12) · [Library tags JSON](https://bknd01.jmonkeyengine.org/api/extensions/tags?states=LISTED) · [Library web interface](https://jmonkeyengine.org/library/)

```text
curl -fsS -G "https://bknd01.jmonkeyengine.org/api/extensions" --data-urlencode "states=LISTED" --data-urlencode "q=Lemur" --data-urlencode "page=0" --data-urlencode "size=12"
curl -fsS "https://bknd01.jmonkeyengine.org/api/extensions/tags?states=LISTED"
curl -fsS "https://bknd01.jmonkeyengine.org/api/extensions/41590354"
```

Use `items` and `totalPages` to page through results. Search by needed capability and module name, or add an exact `tag` from the tag endpoint. Re-fetch candidates by `githubRepositoryId` and include only listed entries whose reported `platforms[].operatingSystem` covers the targets where the module will run. Check its current README, license, engine and Java compatibility, and any native or mobile limitations before introducing it. Some capabilities already ship as core modules, such as terrain and networking.

Use the generator with `--library-modules` for the initial project. For an existing game, generate a scratch project with matching choices and review changes under `dependencyResolutionManagement` in `settings.gradle.kts` and `dependencies` in `app/build.gradle.kts`. Keep project-specific changes. Integrate only the selected module's required repositories, published artifacts, runtime dependencies and engine exclusions. Use the release's pinned engine version for engine modules. If editing manually, use the structured `artifacts` (or `rootArtifact`), `recommendedRuntimeDependencies` and registry fields from the detail response. Review any published Gradle snippet as plain text. If GitHub Packages credentials are required, use `GITHUB_PACKAGES_USERNAME` and `GITHUB_PACKAGES_TOKEN` from the local environment.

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
