import assert from 'node:assert/strict';
import {promises as filesystem} from 'node:fs';
import path from 'node:path';
import JSZip from 'jszip';
import {InitializerConfig} from '../src/config.ts';

const root: string = path.resolve(import.meta.dirname, '..');
const publicDirectory: string = path.join(root, 'public');
const {versions} = InitializerConfig.parse(JSON.parse(await filesystem.readFile(path.join(publicDirectory, 'config.json'), 'utf8')),
    new URL('https://localhost/config.json'));
const fixedDate: Date = new Date('1980-01-01T00:00:00.000Z');
const verify: boolean = process.argv.includes('--verify');

async function listFiles(directory: string, relative: string = ''): Promise<string[]> {
    const entries = await filesystem.readdir(directory, {withFileTypes: true});
    const files: string[] = [];
    for (const entry of entries.sort((left, right) => left.name.localeCompare(right.name))) {
        const childRelative: string = relative.length === 0 ? entry.name : `${relative}/${entry.name}`;
        const child: string = path.join(directory, entry.name);
        if (entry.isDirectory()) files.push(...await listFiles(child, childRelative));
        else if (entry.isFile()) files.push(childRelative);
    }
    return files;
}

const templates = new Map([...versions.values()].map(config => [config.templateId, config.templateArchivePath]));
for (const [id, archive] of templates) {
    const source = id === 'default' ? path.join(root, 'template-src') : path.join(root, 'template-versions', id);
    const zip = new JSZip();
    for (const file of await listFiles(source)) {
        const bytes: Buffer = await filesystem.readFile(path.join(source, file));
        zip.file(file, bytes, {
            binary: true,
            date: fixedDate,
            unixPermissions: file === 'gradlew' ? 0o100755 : 0o100644,
            createFolders: false
        });
    }
    const destination = path.join(publicDirectory, archive);
    const bytes = await zip.generateAsync({
        type: 'nodebuffer', platform: 'UNIX', compression: 'DEFLATE', compressionOptions: {level: 9}
    });
    if (verify) {
        assert.ok(bytes.equals(await filesystem.readFile(destination)), `Template archive changed on rebuild: ${archive}`);
    } else {
        await filesystem.mkdir(path.dirname(destination), {recursive: true});
        await filesystem.writeFile(destination, bytes);
    }
}
