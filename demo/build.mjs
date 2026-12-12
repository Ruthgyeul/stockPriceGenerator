// Builds the demo page into site/ for GitHub Pages; `--serve` serves it locally with
// rebuilds on reload. The demo imports the library from src/, so it always shows the
// code in this checkout.
import { copyFile, mkdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const root = fileURLToPath(new URL('..', import.meta.url));
const outdir = `${root}site`;
const serve = process.argv.includes('--serve');

await rm(outdir, { recursive: true, force: true });
await mkdir(outdir, { recursive: true });
await Promise.all(
    ['index.html', 'style.css'].map((file) => copyFile(`${root}demo/${file}`, `${outdir}/${file}`))
);

const options = {
    entryPoints: [`${root}demo/main.ts`],
    outfile: `${outdir}/main.js`,
    bundle: true,
    format: 'esm',
    platform: 'browser',
    target: 'es2022',
    minify: !serve,
    sourcemap: serve,
    logLevel: 'info'
};

if (serve) {
    const context = await esbuild.context(options);
    const { port } = await context.serve({ servedir: outdir, host: '127.0.0.1' });
    console.warn(`Demo at http://127.0.0.1:${port}`);
} else {
    await esbuild.build(options);
}
