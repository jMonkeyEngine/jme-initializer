import {writeFile} from 'node:fs/promises';
import {parseArgs} from 'node:util';
import {InitializerConfig} from '../src/config';
import {CatalogClient} from '../src/core/CatalogClient';
import {InitializerZipService} from '../src/core/InitializerZipService';
import {ProjectOptions} from '../src/core/ProjectOptions';
import {defaultCoreModules} from '../src/selection';

const help = `Usage: node create-project.cjs --output project.zip [options]
  --name NAME                  Project name (default: My Game)
  --package PACKAGE             Java package (default: derived from name)
  --jme-version VERSION         jMonkeyEngine version (default: configured release)
  --platforms IDS               Comma-separated IDs (default: all configured platforms)
  --ios-legacy                  Use the legacy native OpenGL ES bindings for iOS
  --java VERSION                Java source compatibility (default: recommended)
  --renderer ID                 Renderer ID (default: recommended)
  --allocator ID                Allocator ID (default: recommended)
  --core-modules IDS            Comma-separated IDs (default: recommended modules)
  --library-modules IDS         Comma-separated Library GitHub repository IDs
  --help                        Show this help
`;

function list(value: string | undefined): string[] {
    return value === undefined || value === '' ? [] : value.split(',').map(item => item.trim());
}

export async function createProject(document: unknown, templates: Readonly<Record<string, Uint8Array>>): Promise<void> {
    const {values} = parseArgs({
        options: {
            output: {type: 'string'}, name: {type: 'string'}, package: {type: 'string'},
            'jme-version': {type: 'string'}, platforms: {type: 'string'}, 'ios-legacy': {type: 'boolean'}, java: {type: 'string'},
            renderer: {type: 'string'}, allocator: {type: 'string'}, 'core-modules': {type: 'string'},
            'library-modules': {type: 'string'}, help: {type: 'boolean'}
        }
    });
    if (values.help) {
        process.stdout.write(help);
        return;
    }
    if (!values.output) throw new Error(help);

    const {defaultVersion, versions} = InitializerConfig.parse(document, new URL('https://localhost/config.json'));
    const version = values['jme-version'] ?? defaultVersion;
    const config = versions.get(version);
    if (config === undefined) throw new Error(`Unknown jMonkeyEngine version ${version}. Available: ${[...versions.keys()].join(', ')}.`);
    const archive = templates[config.templateId];
    if (archive === undefined) throw new Error(`Missing template ${config.templateId} for jMonkeyEngine ${version}.`);
    const allPlatforms = config.platforms.map(platform => platform.id);
    const platforms = values.platforms === undefined ? allPlatforms : list(values.platforms);
    const expandedPlatforms = ProjectOptions.expandPlatforms(config, platforms);
    const modules = list(values['library-modules']).map(id => /^\d+$/.test(id) ? Number(id) : NaN);
    const coreModules = values['core-modules'] === undefined
        ? defaultCoreModules(config.coreModules, expandedPlatforms) : list(values['core-modules']);
    const java = values.java === undefined ? config.recommendedJavaVersion(expandedPlatforms)?.version : Number(values.java);
    if (java === undefined) throw new Error('No Java source level supports all requested platforms.');
    const options = new ProjectOptions(config, values.name ?? 'My Game', values.package ?? '', expandedPlatforms, java,
        values.renderer ?? config.recommendedRenderer().id, modules, coreModules,
        values.allocator ?? config.recommendedAllocator().id, values['ios-legacy'] ?? false);
    const selected = await new CatalogClient(config.libraryApiBase).selected(options, AbortSignal.timeout(30000));
    const project = await new InitializerZipService(archive).generate(options, selected);
    await writeFile(values.output, Buffer.from(await project.blob.arrayBuffer()), {flag: 'wx'});
}
