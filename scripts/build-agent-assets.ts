import {execFileSync} from 'node:child_process';
import {cp, mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {build} from 'esbuild';
import JSZip from 'jszip';
import {InitializerConfig} from '../src/config.ts';

const root = path.resolve(import.meta.dirname, '..');
const source = path.join(root, 'skills', 'jmonkeyengine');
const output = path.join(root, 'public', 'skills');
const buildDirectory = path.join(root, 'build', 'agent-assets');
const generator = path.join(buildDirectory, 'create-project.cjs');
const skill = 'jmonkeyengine-skill.zip';
const starter = path.join(source, 'assets', 'starter.zip');
const archiveDate = new Date('1980-01-01T00:00:00Z');
const configDocument: unknown = JSON.parse(await readFile(path.join(root, 'public', 'config.json'), 'utf8'));
const {siteUrl, defaultVersion, versions} = InitializerConfig.parse(configDocument, new URL('https://localhost/config.json'),
    process.env.AGENT_SITE_URL);
const templates = [...new Map([...versions.values()].map(config => [config.templateId, config.templateArchivePath]))];
const templateImports = templates.map(([, archive], index) =>
    `import template${index} from ${JSON.stringify(`./public/${archive}`)};`).join('\n');
const templateEntries = templates.map(([id], index) => `[${JSON.stringify(id)}]: template${index}`).join(', ');

await mkdir(buildDirectory, {recursive: true});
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
    outfile: generator,
    bundle: true,
    loader: {'.zip': 'binary'},
    platform: 'node',
    target: 'node24',
    format: 'cjs'
});
const temporary = await mkdtemp(path.join(buildDirectory, '.starter-'));
try {
    for (const [version, config] of versions) {
        const archive = path.join(temporary, config.starterArchivePath);
        execFileSync(process.execPath, [generator, '--jme-version', version, '--output', archive], {stdio: 'inherit'});
        await rename(archive, path.join(buildDirectory, config.starterArchivePath));
    }
    await mkdir(path.dirname(starter), {recursive: true});
    await cp(path.join(buildDirectory, versions.get(defaultVersion)!.starterArchivePath), starter);
} finally {
    await rm(temporary, {recursive: true, force: true});
}

const skillZip = new JSZip();
const entries = await readdir(source, {recursive: true, withFileTypes: true});
const filenames = entries.filter(entry => entry.isFile())
    .map(entry => path.relative(source, path.join(entry.parentPath, entry.name))).sort();
for (const filename of filenames) {
    const bytes = await readFile(path.join(source, filename));
    const archivePath = `jmonkeyengine/${filename.split(path.sep).join('/')}`;
    skillZip.file(archivePath, bytes, {
        date: archiveDate, createFolders: false, compression: filename.endsWith('.zip') ? 'STORE' : 'DEFLATE'
    });
}
const archive = await skillZip.generateAsync({type: 'nodebuffer'});
// Clear legacy generated downloads when rebuilding an existing checkout.
await rm(path.join(root, 'public', 'ai'), {recursive: true, force: true});
await mkdir(output, {recursive: true});
await writeFile(path.join(output, skill), archive);
console.log(`Installable skill: ${new URL(`skills/${skill}`, siteUrl).href}`);
