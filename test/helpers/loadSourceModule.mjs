import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';

export async function loadSourceModule(entry, plugins = []) {
    const directory = await mkdtemp(path.join(tmpdir(), 'ka4-schema-'));
    const outfile = path.join(directory, 'module.mjs');

    try {
        await build({entryPoints: [entry], bundle: true, outfile, format: 'esm', platform: 'node', plugins});

        return await import(pathToFileURL(outfile).href);
    } finally {
        await rm(directory, {recursive: true, force: true});
    }
}
