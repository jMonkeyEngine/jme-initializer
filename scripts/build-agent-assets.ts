import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {cp, mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {build} from 'esbuild';
import JSZip from 'jszip';

const root = path.resolve(import.meta.dirname, '..');
const source = path.join(root, 'skills', 'jmonkeyengine');
const output = path.join(root, 'public', 'ai');
const generator = 'create-project.cjs';
const project = 'jmonkeyengine-starter.zip';
const skill = 'jmonkeyengine-skill.zip';
const instructions = 'jmonkeyengine/SKILL.md';

await mkdir(output, {recursive: true});
await build({
    stdin: {
        contents: `
            import config from './public/config.json';
            import template from './public/template.zip';
            import {createProject} from './scripts/create-project.ts';
            createProject(config, template).catch(error => {
                console.error(error instanceof Error ? error.message : error);
                process.exitCode = 1;
            });
        `,
        resolveDir: root
    },
    outfile: path.join(output, generator),
    bundle: true,
    loader: {'.zip': 'binary'},
    platform: 'node',
    target: 'node24',
    format: 'cjs'
});
const temporary = await mkdtemp(path.join(output, '.starter-'));
try {
    const starter = path.join(temporary, project);
    execFileSync(process.execPath, [path.join(output, generator), '--output', starter], {stdio: 'inherit'});
    await rename(starter, path.join(output, project));
} finally {
    await rm(temporary, {recursive: true, force: true});
}

await cp(source, path.join(output, 'jmonkeyengine'), {recursive: true});
const skillZip = new JSZip();
const entries = await readdir(source, {recursive: true, withFileTypes: true});
const filenames = entries.filter(entry => entry.isFile())
    .map(entry => path.relative(source, path.join(entry.parentPath, entry.name))).sort();
for (const filename of filenames) {
    skillZip.file(`jmonkeyengine/${filename.split(path.sep).join('/')}`, await readFile(path.join(source, filename)), {
        date: new Date('1980-01-01T00:00:00Z'), createFolders: false
    });
}
await writeFile(path.join(output, skill), await skillZip.generateAsync({type: 'nodebuffer', compression: 'DEFLATE'}));

const files = {
    instructions, skill, project, generator, research: 'jmonkeyengine/references/research.md',
    gameDevelopment: 'jmonkeyengine/references/game-development.md',
    inputAndSaves: 'jmonkeyengine/references/input-and-saves.md',
    engineSystems: 'jmonkeyengine/references/engine-systems.md',
    multiplayer: 'jmonkeyengine/references/multiplayer.md',
    buildAndTest: 'jmonkeyengine/references/build-and-test.md', release: 'jmonkeyengine/references/release.md',
    config: '../config.json'
};
const artifacts = Object.fromEntries(await Promise.all(Object.entries(files).map(async ([name, url]) => [
    name, {url, sha256: createHash('sha256').update(await readFile(path.join(output, url))).digest('hex')}
])));
await writeFile(path.join(output, 'manifest.json'), JSON.stringify({
    schemaVersion: 1, ...(process.env.GITHUB_SHA ? {commit: process.env.GITHUB_SHA} : {}), artifacts
}, null, 2) + '\n');
