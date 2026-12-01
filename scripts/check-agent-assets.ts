import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdtemp, readFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import JSZip from 'jszip';

const directory = path.resolve(import.meta.dirname, '..', 'dist', 'ai');
const manifest = JSON.parse(await readFile(path.join(directory, 'manifest.json'), 'utf8'));
const artifacts = manifest.artifacts as Record<string, {url: string; sha256: string}>;
for (const artifact of Object.values(artifacts)) {
    const bytes = await readFile(path.resolve(directory, artifact.url));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), artifact.sha256, artifact.url);
}

const starterArchive = await readFile(path.join(directory, artifacts.project!.url));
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
for (const artifact of [artifacts.instructions!, artifacts.research!, artifacts.gameDevelopment!, artifacts.inputAndSaves!,
    artifacts.engineSystems!, artifacts.multiplayer!, artifacts.buildAndTest!, artifacts.release!]) {
    assert.deepEqual(await skill.file(artifact.url)!.async('nodebuffer'), await readFile(path.join(directory, artifact.url)));
}

const temporary = await mkdtemp(path.join(tmpdir(), 'jme-assets-'));
try {
    const generator = path.join(directory, artifacts.generator!.url);
    const rebuilt = path.join(temporary, 'all.zip');
    const custom = path.join(temporary, 'custom.zip');
    const linux = path.join(temporary, 'linux.zip');
    execFileSync(process.execPath, [generator, '--output', rebuilt]);
    assert.deepEqual(await readFile(rebuilt), starterArchive);
    execFileSync(process.execPath, [generator, '--output', custom, '--name', 'Example Game', '--package', 'org.example.game',
        '--platforms', 'windows,ios', '--ios-legacy']);
    const selected = await JSZip.loadAsync(await readFile(custom), {checkCRC32: true});
    assert.ok(selected.file('app/src/main/java/org/example/game/Main.java'));
    assert.ok(selected.file('platform-desktop/build.gradle.kts'));
    assert.equal(selected.file('platform-android/build.gradle.kts'), null);
    assert.equal(selected.file('game-assets/build.gradle.kts'), null);
    assert.ok(selected.file('game-assets/src/main/assets/assets-readme.txt'));
    assert.match(await selected.file('platform-ios/build.gradle.kts')!.async('string'), /getOrElse\(true\)/);
    execFileSync(process.execPath, [generator, '--output', linux, '--platforms', 'linux']);
    const linuxOnly = await JSZip.loadAsync(await readFile(linux), {checkCRC32: true});
    assert.equal(linuxOnly.file('gradle/libs/windows-proton.gradle'), null);
    assert.doesNotMatch(await linuxOnly.file('platform-desktop/build.gradle.kts')!.async('string'), /windows-proton/);
    assert.match(await linuxOnly.file('platform-desktop/build.gradle.kts')!.async('string'), /JavaLanguageVersion\.of\(25\)/);
    assert.match(await starter.file('platform-desktop/build.gradle.kts')!.async('string'), /JavaLanguageVersion\.of\(11\)/);
} finally {
    await rm(temporary, {recursive: true, force: true});
}

console.log('Agent artifacts, reproducible starter and headless project generation verified.');
