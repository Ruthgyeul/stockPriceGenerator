import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

const { version } = JSON.parse(readFileSync('./package.json', 'utf8')) as { version: string };

export default defineConfig({
    // Replaced at build time by tsup with the same value; see tsup.config.ts.
    define: { __PACKAGE_VERSION__: JSON.stringify(version) },
    test: {
        include: ['test/**/*.test.ts'],
        environment: 'node',
        coverage: {
            provider: 'v8',
            include: ['src/**/*.ts'],
            // The bin entry only wires process I/O to runCli; CI runs the built binary instead.
            exclude: ['src/cli/bin.ts'],
            reporter: ['text', 'lcov'],
            // Floors sit a little below current coverage so refactors cannot silently drop tests.
            thresholds: {
                statements: 95,
                branches: 90,
                functions: 95,
                lines: 95
            }
        }
    }
});
