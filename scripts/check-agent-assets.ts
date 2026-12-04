import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtemp, readdir, readFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import JSZip from 'jszip';
import {InitializerConfig} from '../src/config.ts';

const root = path.resolve(import.meta.dirname, '..');
const directory = path.join(root, 'dist', 'skills');
const buildDirectory = path.join(root, 'build', 'agent-assets');
const skillDirectory = path.join(root, 'skills', 'jmonkeyengine');
const {defaultVersion, versions} = InitializerConfig.parse(
    JSON.parse(await readFile(path.join(root, 'public', 'config.json'), 'utf8')), new URL('https://localhost/config.json'));
const skillName = 'jmonkeyengine-skill.zip';
assert.deepEqual(await readdir(directory), [skillName], 'Only the installable skill ZIP belongs under /skills/');
const starterArchive = await readFile(path.join(skillDirectory, 'assets', 'starter.zip'));
const starter = await JSZip.loadAsync(starterArchive, {checkCRC32: true});
for (const file of ['gradlew', 'gradlew.bat', 'gradle/wrapper/gradle-wrapper.jar', 'app/build.gradle.kts',
    'platform-desktop/build.gradle.kts', 'platform-android/build.gradle.kts', 'platform-ios/build.gradle.kts',
    'gradle/libs/windows-proton.gradle', 'gradle/libs/desktop-release.gradle', 'gradle/libs/desktop-assets.gradle',
    'gradle/libs/desktop-release-jdks.json', 'gradle/libs/verified-download.gradle', 'gradle/libs/umu-cli.py', 'game-assets/build.gradle.kts', 'game-assets/play.gradle.kts',
    'game-assets/src/main/assets/assets-readme.txt']) {
    assert.ok(starter.file(file), file);
}
const workflowPath = '.github/workflows/game-build.yml';
const workflow = await starter.file(workflowPath)!.async('string');
for (const [, helper] of workflow.matchAll(/(\.github\/release\/[a-z-]+\.(?:sh|gradle))/g)) {
    assert.ok(starter.file(helper!), `Missing release workflow helper: ${helper}`);
}
assert.match(await starter.file('platform-desktop/build.gradle.kts')!.async('string'), /apply.*windows-proton\.gradle/);
assert.equal(starter.file('gradlew')?.unixPermissions, 0o100755);
assert.match(await starter.file('platform-ios/build.gradle.kts')!.async('string'), /getOrElse\(false\)/);

const skill = await JSZip.loadAsync(await readFile(path.join(directory, skillName)), {checkCRC32: true});
const sources = await readdir(skillDirectory, {recursive: true, withFileTypes: true});
const localFiles = sources.filter(entry => entry.isFile())
    .map(entry => path.relative(skillDirectory, path.join(entry.parentPath, entry.name)).split(path.sep).join('/'));
assert.deepEqual(Object.keys(skill.files).sort(), localFiles.map(file => `jmonkeyengine/${file}`).sort());
assert.ok(skill.file('jmonkeyengine/SKILL.md'));
for (const filename of localFiles) {
    const source = await readFile(path.join(skillDirectory, filename));
    const archivePath = `jmonkeyengine/${filename}`;
    assert.deepEqual(await skill.file(archivePath)!.async('nodebuffer'), source, archivePath);
    if (!filename.endsWith('.md')) continue;
    for (const [, target] of source.toString('utf8').matchAll(/\]\(([^\s()]+)\)/g)) {
        if (!target || target.startsWith('#') || URL.canParse(target)) continue;
        const linkedFile = path.posix.join(path.posix.dirname(archivePath), target.split(/[?#]/, 1)[0]!);
        assert.ok(skill.file(linkedFile), `Missing skill link target: ${linkedFile}`);
    }
}

const temporary = await mkdtemp(path.join(tmpdir(), 'jme-assets-'));
try {
    const generator = path.join(buildDirectory, 'create-project.cjs');
    const rebuilt = path.join(temporary, 'all.zip');
    const custom = path.join(temporary, 'custom.zip');
    const linux = path.join(temporary, 'linux.zip');
    execFileSync(process.execPath, [generator, '--output', rebuilt]);
    assert.deepEqual(await readFile(rebuilt), starterArchive);
    for (const [version, config] of versions) {
        const output = path.join(temporary, config.starterArchivePath);
        execFileSync(process.execPath, [generator, '--jme-version', version, '--output', output]);
        const archive = await readFile(output);
        assert.deepEqual(archive, await readFile(path.join(buildDirectory, config.starterArchivePath)));
        if (version === defaultVersion) assert.deepEqual(archive, starterArchive);
        const files = await JSZip.loadAsync(archive);
        assert.ok((await files.file('app/build.gradle.kts')!.async('string')).includes(`jme3-core:${version}`));
        if (files.file('platform-ios/build.gradle.kts')) {
            const plugin = config.nativeImagePluginVersion;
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
    assert.match(await selected.file('gradle.properties')!.async('string'), /^jmeGameTitle=Example Game$/m);
    assert.ok(selected.file('app/src/main/java/org/example/game/Main.java'));
    assert.ok(selected.file('platform-desktop/build.gradle.kts'));
    assert.equal(selected.file('platform-android/build.gradle.kts'), null);
    assert.equal(selected.file('game-assets/play.gradle.kts'), null);
    assert.ok(selected.file('game-assets/src/main/assets/assets-readme.txt'));
    assert.match(await selected.file('platform-ios/build.gradle.kts')!.async('string'), /getOrElse\(true\)/);
    for (const module of ['app', 'game-assets', 'platform-desktop', 'platform-ios']) {
        const build = await selected.file(`${module}/build.gradle.kts`)!.async('string');
        assert.match(build, /JavaLanguageVersion\.of\(25\)/);
        assert.match(build, /options\.release\.set\(21\)/);
    }
    execFileSync(process.execPath, [generator, '--output', linux, '--platforms', 'linux']);
    const linuxOnly = await JSZip.loadAsync(await readFile(linux), {checkCRC32: true});
    assert.equal(await linuxOnly.file(workflowPath)!.async('string'), workflow);
    assert.ok(linuxOnly.file('.github/release/discover.gradle'));
    assert.equal(linuxOnly.file('gradle/libs/windows-proton.gradle'), null);
    assert.doesNotMatch(await linuxOnly.file('platform-desktop/build.gradle.kts')!.async('string'), /windows-proton/);
    const linuxBuild = await linuxOnly.file('platform-desktop/build.gradle.kts')!.async('string');
    assert.match(linuxBuild, /JavaLanguageVersion\.of\(25\)/);
    assert.match(linuxBuild, /options\.release\.set\(11\)/);
    assert.match(linuxBuild, /if \(25 >= 25\) add\("-XX:\+UseCompactObjectHeaders"\)/);
    for (const module of ['app', 'game-assets', 'platform-desktop', 'platform-ios']) {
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

execFileSync(process.platform === 'win32' ? 'python' : 'python3', [path.join(root, 'scripts', 'test-starter-review.py')], {stdio: 'inherit'});

console.log('Agent artifacts, reproducible starter and headless project generation verified.');
