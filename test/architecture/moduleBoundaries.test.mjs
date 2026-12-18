import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname, join, normalize} from 'node:path';
import {test} from 'node:test';
import ts from 'typescript';

const projectFiles = ts.sys.readDirectory('src', ['.ts']);
const sourcePaths = new Set(projectFiles);
const imports = new Map(projectFiles.map((path) => [path, readDependencies(path)]));

test('Coach and Telegram have no direct or transitive dependencies on each other', () => {
    assertIsolated('src/modules/coach/', 'src/modules/telegram/');
    assertIsolated('src/modules/telegram/', 'src/modules/coach/');
});

test('shared domain contracts depend on neither product module', () => {
    assertIsolated('src/shared/domain/', 'src/modules/');
});

function readDependencies(path) {
    const {importedFiles} = ts.preProcessFile(readFileSync(path, 'utf8'), true, true);

    return importedFiles
        .map(({fileName}) => resolveSource(path, fileName))
        .filter((dependency) => sourcePaths.has(dependency));
}

function resolveSource(importer, specifier) {
    const path = specifier.startsWith('#app/') ? join('src', specifier.slice('#app/'.length))
        : specifier.startsWith('.') ? join(dirname(importer), specifier)
        : '';

    return normalize(path).replace(/\.js$/, '.ts');
}

function assertIsolated(from, forbidden) {
    const seen = new Set();
    const roots = projectFiles.filter((path) => path.startsWith(from));

    assert.ok(roots.length > 0, `No module files found under ${from}`);

    for (const root of roots) {
        const chain = findDepChain(root, forbidden, seen);
        assert.equal(chain, null, chain?.join(' -> '));
    }
}

function findDepChain(path, forbidden, seen) {
    if (path.startsWith(forbidden)) {
        return [path];
    }

    if (seen.has(path)) {
        return null;
    }

    seen.add(path);

    for (const dependency of imports.get(path) ?? []) {
        const chain = findDepChain(dependency, forbidden, seen);

        if (chain) {
            return [path, ...chain];
        }
    }

    return null;
}
