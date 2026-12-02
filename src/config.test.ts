import {readFile} from 'node:fs/promises';
import {beforeAll, describe, expect, test} from 'vitest';
import {InitializerConfig} from './config';

describe('InitializerConfig', () => {
    const url = new URL('https://initializer.example/project/config.json');
    let document: {siteUrl: string; defaultVersion: string; versions: Record<string, Record<string, unknown>>;
        profiles: Record<string, Record<string, unknown>>};

    beforeAll(async () => {
        document = JSON.parse(await readFile(new URL('../public/config.json', import.meta.url), 'utf8'));
    });

    test('loads the committed JSON as the complete client-side configuration', () => {
        const {siteUrl, defaultVersion, versions} = InitializerConfig.parse(document, url);
        const config = versions.get(defaultVersion)!;

        expect(siteUrl.href).toBe('https://start.jmonkeyengine.org/');
        expect(config.libraryApiBase).toBe('https://bknd01.jmonkeyengine.org/');
        expect(config.templateArchiveUrl.href).toBe('https://initializer.example/project/template.zip');
        expect(defaultVersion).toBe('3.10.0-stable');
        expect(config.jmeVersion).toBe(defaultVersion);
        expect(config.libJgliosPluginVersion).toBe('0.11');
        expect(config.nativeImagePluginVersion).toBe(defaultVersion);
        expect(config.engineModuleVersion('jme3-testdata')).toBe('2026-10-31-3');
        expect(config.javaToolchainVersion).toBe(25);
        expect(config.recommendedJavaVersion(['windows', 'linux', 'macos'])?.version).toBe(11);
        expect(config.recommendedJavaVersion(['windows', 'android', 'ios'])?.version).toBe(11);
        expect(config.recommendedRenderer().id).toBe('GLES3');
        expect(config.recommendedAllocator().id).toBe('safer');
        expect(config.coreModule('jme3-effects').selectedByDefault).toBe(true);
        expect(config.coreModule('jme3-testdata').selectedByDefault).toBe(false);
        expect(config.coreModule('jme3-awt-dialogs').platforms).toEqual(['windows', 'linux']);
    });

    test('accepts a new selectable module using JSON metadata only', () => {
        const changed = structuredClone(document);
        (changed.profiles['3.10']!.coreModules as unknown[]).push({id: 'jme3-future', name: 'Future module', description: 'Added without a code change.'});
        const {defaultVersion, versions} = InitializerConfig.parse(changed, url);
        const config = versions.get(defaultVersion)!;

        expect(config.coreModule('jme3-future').description).toBe('Added without a code change.');
        expect(config.coreModule('jme3-future').platforms).toBeUndefined();
        expect(config.coreModule('jme3-future').selectedByDefault).toBe(false);
    });

    test('resolves shared settings, module versions and independent templates by engine version', () => {
        const changed = structuredClone(document);
        changed.versions['3.10.0-beta3']!.template = 'beta3';
        const {versions} = InitializerConfig.parse(changed, url);
        const beta2 = versions.get('3.10.0-beta2')!;
        const beta3 = versions.get('3.10.0-beta3')!;
        expect(beta3.platforms).toEqual(beta2.platforms);
        expect(beta3.libJgliosPluginVersion).toBe('0.10');
        expect(beta3.nativeImagePluginVersion).toBe('3.10.0-beta3');
        expect(beta3.engineModuleVersion('jme3-testdata')).toBe('2026-10-31-3');
        expect(beta2.engineModuleVersion('jme3-testdata')).toBe('3.10.0-beta2');
        expect(beta3.templateArchiveUrl.href).toBe('https://initializer.example/project/templates/beta3.zip');
        expect(beta2.templateArchiveUrl.href).toBe('https://initializer.example/project/template.zip');
    });

    test('rejects unknown profiles, invalid default releases and unsafe template IDs', () => {
        expect(() => InitializerConfig.parse({...document, defaultVersion: 'unknown'}, url)).toThrow('defaultVersion');
        const changed = structuredClone(document);
        changed.versions['3.10.0-beta3']!.profile = 'unknown';
        expect(() => InitializerConfig.parse(changed, url)).toThrow('profiles.unknown');
        changed.versions['3.10.0-beta3']!.profile = '3.10';
        changed.versions['3.10.0-beta3']!.template = '../unsafe';
        expect(() => InitializerConfig.parse(changed, url)).toThrow('template');
    });

    test('uses the build-specific HTTPS origin and path for preview links', () => {
        expect(InitializerConfig.parse(document, url, 'https://preview.example/review').siteUrl.href)
            .toBe('https://preview.example/review/');
        expect(() => InitializerConfig.parse(document, url, 'http://preview.example')).toThrow('HTTPS');
    });

    test('rejects unsafe URLs, unknown platforms and duplicate IDs', () => {
        const unsafe = structuredClone(document);
        unsafe.profiles['3.10']!.libraryApiBase = 'javascript:alert(1)';
        expect(() => InitializerConfig.parse(unsafe, url)).toThrow('Library API');

        const unknownPlatform = structuredClone(document);
        (unknownPlatform.profiles['3.10']!.coreModules as Record<string, unknown>[])[0]!.platforms = ['dreamcast'];
        expect(() => InitializerConfig.parse(unknownPlatform, url)).toThrow('unknown platform');

        const duplicate = structuredClone(document);
        const coreModules = duplicate.profiles['3.10']!.coreModules as unknown[];
        coreModules.push(structuredClone(coreModules[0]));
        expect(() => InitializerConfig.parse(duplicate, url)).toThrow('engine module IDs');
    });
});
