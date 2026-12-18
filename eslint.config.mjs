import {defineConfig, globalIgnores} from 'eslint/config';
import js from '@eslint/js';
import globals from 'globals';

export default defineConfig(
    globalIgnores([
        'dist/',
        'locales/',
        'src/locale-data/'
    ]),

    {
        files: ['**/*.{js,mjs}'],
        extends: [js.configs.recommended],
        rules: {
            'no-unused-vars': ['error', {
                args: 'none',
                caughtErrors: 'none',
                varsIgnorePattern: '^_',
                ignoreRestSiblings: true
            }]
        }
    },

    {
        files: ['*.js'],
        languageOptions: {
            sourceType: 'commonjs',
            globals: globals.node
        }
    },
    {
        files: ['**/*.mjs'],
        languageOptions: {
            sourceType: 'module',
            globals: globals.nodeBuiltin
        }
    },

    {
        files: ['lib/**', 'scripts/**'],
        languageOptions: {
            sourceType: 'module',
            globals: globals.node
        }
    },

    {
        files: ['src/**'],
        languageOptions: {
            sourceType: 'module',
            globals: globals.browser
        }
    }
);
