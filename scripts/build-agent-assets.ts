import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {cp, mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {build} from 'esbuild';
import JSZip from 'jszip';
import {InitializerConfig} from '../src/config.ts';

const root = path.resolve(import.meta.dirname, '..');
const source = path.join(root, 'skills', 'jmonkeyengine');
const output = path.join(root, 'public', 'ai');
const generator = 'create-project.cjs';
const project = 'jmonkeyengine-starter.zip';
const skill = 'jmonkeyengine-skill.zip';
const instructions = 'jmonkeyengine/SKILL.md';
const configDocument: unknown = JSON.parse(await readFile(path.join(root, 'public', 'config.json'), 'utf8'));
const {siteUrl, defaultVersion, versions} = InitializerConfig.parse(configDocument, new URL('https://localhost/config.json'),
    process.env.AGENT_SITE_URL);
const webOutput = new URL('ai/', siteUrl);
const templates = [...new Map([...versions.values()].map(config => [config.templateId, config.templateArchivePath]))];
const templateImports = templates.map(([, archive], index) =>
    `import template${index} from ${JSON.stringify(`./public/${archive}`)};`).join('\n');
const templateEntries = templates.map(([id], index) => `[${JSON.stringify(id)}]: template${index}`).join(', ');

await mkdir(output, {recursive: true});
await build({
    stdin: {
        contents: `
            import config from './public/config.json';
            ${templateImports}
            import {createProject} from './scripts/create-project.ts';
            createProject(config, {${templateEntries}}).catch(error => {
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
    for (const [version, config] of versions) {
        const starter = path.join(temporary, config.starterArchivePath);
        execFileSync(process.execPath, [path.join(output, generator), '--jme-version', version, '--output', starter], {stdio: 'inherit'});
        await rename(starter, path.join(output, config.starterArchivePath));
    }
    await cp(path.join(output, versions.get(defaultVersion)!.starterArchivePath), path.join(output, project));
} finally {
    await rm(temporary, {recursive: true, force: true});
}

await cp(source, path.join(output, 'jmonkeyengine'), {recursive: true});
const skillZip = new JSZip();
const entries = await readdir(source, {recursive: true, withFileTypes: true});
const filenames = entries.filter(entry => entry.isFile())
    .map(entry => path.relative(source, path.join(entry.parentPath, entry.name))).sort();
for (const filename of filenames) {
    const bytes = await readFile(path.join(source, filename));
    const webPath = `jmonkeyengine/${filename.split(path.sep).join('/')}`;
    skillZip.file(webPath, bytes, {
        date: new Date('1980-01-01T00:00:00Z'), createFolders: false
    });
    if (path.extname(filename) === '.md') {
        const documentUrl = new URL(webPath, webOutput);
        const markdown = bytes.toString('utf8').replace(/\]\(([^\s()]+)(?=\))/g, (link, target: string) => {
            if (target.startsWith('#') || URL.canParse(target)) return link;
            return `](${new URL(target, documentUrl).href}`;
        });
        await writeFile(path.join(output, webPath), markdown);
    }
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
async function describeArtifact(url: string): Promise<{url: string; sha256: string}> {
    return {url, sha256: createHash('sha256').update(await readFile(path.join(output, url))).digest('hex')};
}

const artifacts = Object.fromEntries(await Promise.all(Object.entries(files).map(async ([name, url]) => [
    name, await describeArtifact(url)
])));
const starters = Object.fromEntries(await Promise.all([...versions].map(async ([version, config]) => [
    version, await describeArtifact(config.starterArchivePath)
])));
await writeFile(path.join(output, 'manifest.json'), JSON.stringify({
    schemaVersion: 1, ...(process.env.GITHUB_SHA ? {commit: process.env.GITHUB_SHA} : {}), defaultVersion, starters, artifacts
}, null, 2) + '\n');
