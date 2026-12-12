import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        include: ['test/**/*.test.ts'],
        environment: 'node',
        coverage: {
            provider: 'v8',
            include: ['src/**/*.ts'],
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
