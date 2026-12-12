import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig(
    {
        ignores: ['dist/', 'coverage/', 'node_modules/', 'site/']
    },

    js.configs.recommended,

    // Library sources: strict, type-aware rules.
    {
        files: ['src/**/*.ts'],
        extends: [tseslint.configs.strictTypeChecked],
        languageOptions: {
            parserOptions: {
                projectService: true,
                tsconfigRootDir: import.meta.dirname
            }
        },
        rules: {
            '@typescript-eslint/no-explicit-any': 'error',
            '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
            'no-console': ['error', { allow: ['warn', 'error'] }]
        }
    },

    // Tests: strict rules without type information; index reads guarded by loop bounds are fine.
    {
        files: ['test/**/*.ts'],
        extends: [tseslint.configs.strict],
        rules: {
            '@typescript-eslint/no-non-null-assertion': 'off'
        }
    },

    // Demo page: browser code, checked like tests (types are checked by tsc -p demo).
    {
        files: ['demo/**/*.ts'],
        extends: [tseslint.configs.strict],
        languageOptions: {
            globals: globals.browser
        }
    },

    // CommonJS tool configuration files and examples.
    {
        files: ['**/*.js', '**/*.cjs'],
        languageOptions: {
            sourceType: 'commonjs',
            globals: globals.node
        }
    },

    // ES module tool configuration files and examples.
    {
        files: ['**/*.mjs'],
        languageOptions: {
            globals: globals.node
        }
    }
);
