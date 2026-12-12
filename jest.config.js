module.exports = {
    testEnvironment: 'node',
    testMatch: ['**/test/**/*.test.ts'],
    transform: {
        // TypeScript 6 requires an explicit rootDir when ts-jest emits test files.
        '^.+\\.ts$': ['ts-jest', { tsconfig: { rootDir: '.' } }]
    },
    collectCoverage: true,
    coverageDirectory: 'coverage',
    coverageReporters: ['text', 'lcov'],
    verbose: true
};
