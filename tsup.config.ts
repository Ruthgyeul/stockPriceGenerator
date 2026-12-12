import { readFileSync } from 'node:fs';
import { defineConfig } from 'tsup';

const { version } = JSON.parse(readFileSync('./package.json', 'utf8')) as { version: string };
const define = { __PACKAGE_VERSION__: JSON.stringify(version) };

// One entry per public subpath; see "exports" in package.json.
const libraryEntries = {
    index: 'src/index.ts',
    adapters: 'src/adapters/index.ts',
    server: 'src/server/index.ts',
    react: 'src/react/index.ts'
};

// The output folder is emptied by the "build" script, not here: the two builds run in
// parallel and a clean in one could delete the other's files.
export default defineConfig([
    {
        entry: libraryEntries,
        dts: true,
        // Shared code goes into common chunks so subpaths reuse the same classes (for
        // example StockPriceOptionsError) instead of bundling their own copies.
        splitting: true,
        sourcemap: true,
        define,
        format: ['cjs', 'esm'],
        outDir: 'dist'
    },
    {
        // The "bin" executable: one self-contained CommonJS file, never imported.
        entry: { cli: 'src/cli/bin.ts' },
        define,
        format: ['cjs'],
        outDir: 'dist'
    }
]);
