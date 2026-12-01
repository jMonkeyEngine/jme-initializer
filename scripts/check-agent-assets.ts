import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdtemp, readFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import JSZip from 'jszip';
import {InitializerConfig} from '../src/config.ts';

const root = path.resolve(import.meta.dirname, '..');
const directory = path.join(root, 'dist', 'ai');
const manifest = JSON.parse(await readFile(path.join(directory, 'manifest.json'), 'utf8'));
const artifacts = manifest.artifacts as Record<string, {url: string; sha256: string}>;
const starters = manifest.starters as Record<string, {url: string; sha256: string}>;
const {siteUrl, defaultVersion, versions} = InitializerConfig.parse(
    JSON.parse(await readFile(path.resolve(directory, artifacts.config!.url), 'utf8')), new URL('https://localhost/config.json'),
    process.env.AGENT_SITE_URL);
assert.equal(manifest.defaultVersion, defaultVersion);
assert.deepEqual(Object.keys(starters), [...versions.keys()]);
for (const artifact of [...Object.values(artifacts), ...Object.values(starters)]) {
    const bytes = await readFile(path.resolve(directory, artifact.url));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), artifact.sha256, artifact.url);
}

const starterArchive = await readFile(path.join(directory, artifacts.project!.url));
assert.equal(artifacts.project!.sha256, starters[defaultVersion]?.sha256);
const starter = await JSZip.loadAsync(starterArchive, {checkCRC32: true});
for (const file of ['gradlew', 'gradlew.bat', 'gradle/wrapper/gradle-wrapper.jar', 'app/build.gradle.kts',
    'platform-desktop/build.gradle.kts', 'platform-android/build.gradle.kts', 'platform-ios/build.gradle.kts',
    'gradle/libs/windows-proton.gradle', 'gradle/libs/desktop-release.gradle', 'gradle/libs/desktop-assets.gradle',
    'gradle/libs/desktop-release-jdks.json', 'gradle/libs/verified-download.gradle', 'gradle/libs/umu-cli.py', 'game-assets/build.gradle.kts',
    'game-assets/src/main/assets/assets-readme.txt']) {
    assert.ok(starter.file(file), file);
}
assert.match(await starter.file('platform-desktop/build.gradle.kts')!.async('string'), /apply.*windows-proton\.gradle/);
assert.equal(starter.file('gradlew')?.unixPermissions, 0o100755);
assert.match(await starter.file('platform-ios/build.gradle.kts')!.async('string'), /getOrElse\(false\)/);

const skill = await JSZip.loadAsync(await readFile(path.join(directory, artifacts.skill!.url)), {checkCRC32: true});
const webOutput = new URL('ai/', siteUrl);
for (const artifact of [artifacts.instructions!, artifacts.research!, artifacts.gameDevelopment!, artifacts.inputAndSaves!,
    artifacts.engineSystems!, artifacts.multiplayer!, artifacts.buildAndTest!, artifacts.release!]) {
    const source = await readFile(path.join(root, 'skills', artifact.url));
    assert.deepEqual(await skill.file(artifact.url)!.async('nodebuffer'), source);
    const published = await readFile(path.join(directory, artifact.url), 'utf8');
    const localLinks = Array.from(source.toString('utf8').matchAll(/\]\(([^\s()]+)\)/g), match => match[1]!);
    const publishedLinks = Array.from(published.matchAll(/\]\(([^\s()]+)\)/g), match => match[1]!);
    const documentUrl = new URL(artifact.url, webOutput);
    assert.deepEqual(publishedLinks, localLinks.map(target => target.startsWith('#') || URL.canParse(target)
        ? target
        : new URL(target, documentUrl).href), artifact.url);
}
const webInstructions = await readFile(path.join(directory, artifacts.instructions!.url), 'utf8');
assert.ok(webInstructions.includes(`[release manifest](${new URL('manifest.json', webOutput).href})`));

const temporary = await mkdtemp(path.join(tmpdir(), 'jme-assets-'));
try {
    const generator = path.join(directory, artifacts.generator!.url);
    const rebuilt = path.join(temporary, 'all.zip');
    const custom = path.join(temporary, 'custom.zip');
    const linux = path.join(temporary, 'linux.zip');
    execFileSync(process.execPath, [generator, '--output', rebuilt]);
    assert.deepEqual(await readFile(rebuilt), starterArchive);
    for (const [version, artifact] of Object.entries(starters)) {
        const output = path.join(temporary, artifact.url);
        execFileSync(process.execPath, [generator, '--jme-version', version, '--output', output]);
        const archive = await readFile(output);
        assert.deepEqual(archive, await readFile(path.join(directory, artifact.url)));
        const files = await JSZip.loadAsync(archive);
        assert.ok((await files.file('app/build.gradle.kts')!.async('string')).includes(`jme3-core:${version}`));
        if (files.file('platform-ios/build.gradle.kts')) {
            const plugin = versions.get(version)!.nativeImagePluginVersion;
            assert.ok((await files.file('platform-ios/build.gradle.kts')!.async('string'))
                .includes(`id("org.jmonkeyengine.nativeimage") version "${plugin}"`));
        }
    }
    const beta3 = path.join(temporary, 'beta3-testdata.zip');
    execFileSync(process.execPath, [generator, '--jme-version', '3.10.0-beta3', '--platforms', 'linux',
        '--core-modules', 'jme3-testdata', '--output', beta3]);
    const withTestData = await JSZip.loadAsync(await readFile(beta3));
    assert.match(await withTestData.file('app/build.gradle.kts')!.async('string'), /jme3-testdata:2026-10-31-3/);
    assert.match(await withTestData.file('build.gradle.kts')!.async('string'), /"jme3-testdata" -> "2026-10-31-3"/);
    execFileSync(process.execPath, [generator, '--output', custom, '--name', 'Example Game', '--package', 'org.example.game',
        '--platforms', 'windows,ios', '--java', '21', '--ios-legacy']);
    const selected = await JSZip.loadAsync(await readFile(custom), {checkCRC32: true});
    assert.ok(selected.file('app/src/main/java/org/example/game/Main.java'));
    assert.ok(selected.file('platform-desktop/build.gradle.kts'));
    assert.equal(selected.file('platform-android/build.gradle.kts'), null);
    assert.equal(selected.file('game-assets/build.gradle.kts'), null);
    assert.ok(selected.file('game-assets/src/main/assets/assets-readme.txt'));
    assert.match(await selected.file('platform-ios/build.gradle.kts')!.async('string'), /getOrElse\(true\)/);
    for (const module of ['app', 'platform-desktop', 'platform-ios']) {
        const build = await selected.file(`${module}/build.gradle.kts`)!.async('string');
        assert.match(build, /JavaLanguageVersion\.of\(25\)/);
        assert.match(build, /options\.release\.set\(21\)/);
    }
    execFileSync(process.execPath, [generator, '--output', linux, '--platforms', 'linux']);
    const linuxOnly = await JSZip.loadAsync(await readFile(linux), {checkCRC32: true});
    assert.equal(linuxOnly.file('gradle/libs/windows-proton.gradle'), null);
    assert.doesNotMatch(await linuxOnly.file('platform-desktop/build.gradle.kts')!.async('string'), /windows-proton/);
    const linuxBuild = await linuxOnly.file('platform-desktop/build.gradle.kts')!.async('string');
    assert.match(linuxBuild, /JavaLanguageVersion\.of\(25\)/);
    assert.match(linuxBuild, /options\.release\.set\(11\)/);
    assert.match(linuxBuild, /if \(25 >= 25\) add\("-XX:\+UseCompactObjectHeaders"\)/);
    for (const module of ['app', 'platform-desktop', 'platform-ios']) {
        const build = await starter.file(`${module}/build.gradle.kts`)!.async('string');
        assert.match(build, /JavaLanguageVersion\.of\(25\)/);
        assert.match(build, /options\.release\.set\(11\)/);
    }
    const android = await starter.file('platform-android/build.gradle.kts')!.async('string');
    assert.match(android, /JavaLanguageVersion\.of\(25\)/);
    assert.match(android, /sourceCompatibility = JavaVersion\.toVersion\(11\)/);
    assert.match(android, /targetCompatibility = JavaVersion\.toVersion\(11\)/);
} finally {
    await rm(temporary, {recursive: true, force: true});
}

console.log('Agent artifacts, reproducible starter and headless project generation verified.');
