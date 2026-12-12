import { readFileSync } from 'node:fs';
import { defineConfig } from 'tsup';

const { version } = JSON.parse(readFileSync('./package.json', 'utf8')) as { version: string };

// One entry per public subpath; see "exports" in package.json.
const libraryEntries = {
    index: 'src/index.ts',
    adapters: 'src/adapters/index.ts',
    server: 'src/server/index.ts'
};

export default defineConfig({
    // The CLI is a binary for the "bin" field, not an import target, so it gets no
    // declarations.
    entry: { ...libraryEntries, cli: 'src/cli/bin.ts' },
    dts: { entry: libraryEntries },
    // Shared code goes into common chunks so subpaths reuse the same classes (for
    // example StockPriceOptionsError) instead of bundling their own copies.
    splitting: true,
    sourcemap: true,
    clean: true,
    define: { __PACKAGE_VERSION__: JSON.stringify(version) },
    format: ['cjs', 'esm'],
    outDir: 'dist'
});
