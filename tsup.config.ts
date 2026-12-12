import { defineConfig } from 'tsup';

export default defineConfig({
    // One entry per public subpath; see "exports" in package.json.
    entry: {
        index: 'src/index.ts',
        adapters: 'src/adapters/index.ts',
        server: 'src/server/index.ts'
    },
    // Shared code goes into common chunks so subpaths reuse the same classes (for
    // example StockPriceOptionsError) instead of bundling their own copies.
    splitting: true,
    sourcemap: true,
    clean: true,
    dts: true,
    format: ['cjs', 'esm'],
    outDir: 'dist'
});
