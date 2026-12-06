// @ts-check
// Harness ESLint config for Angular (flat config, angular-eslint + typescript-eslint + prettier).
// Merge into an existing config rather than replacing it; keep project rules that do not contradict AGENTS.md.
import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';
import angularEslint from 'angular-eslint';
import prettierConfig from 'eslint-config-prettier';
import { readFileSync } from 'node:fs';

// Copied harness tools stay byte-identical to the template, so they are not linted here; project tools are.
const COPIED = Object.keys(JSON.parse(readFileSync('.harness.json', 'utf8')).copied);

// The framework-free folder (conventions.pureDirs in .harness.json, read by tools/check-conventions.mjs).
const PURE_GLOBS = ['src/app/core/**/*.ts'];

export default tseslint.config(
  {
    ignores: [
      'dist/**',
      'node_modules/**',
      '.angular/**',
      // where CI checks the harness template out
      '.harness/**',
      'playwright-report/**',
      'test-results/**',
      'coverage/**',
      ...COPIED,
    ],
  },
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  ...angularEslint.configs.tsRecommended,
  {
    files: ['**/*.ts'],
    rules: {
      // OnPush and standalone are the defaults in Angular v22: do not require them explicitly (AGENTS.md).
      '@angular-eslint/prefer-signals': 'error',
      '@angular-eslint/no-input-rename': 'error',
      '@angular-eslint/prefer-inject': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
  ...(PURE_GLOBS.length
    ? [
        {
          // The framework-free layer stays plain TypeScript, so it is testable without Angular.
          files: PURE_GLOBS,
          rules: {
            'no-restricted-imports': [
              'error',
              {
                patterns: [
                  { group: ['@angular/*'], message: 'This layer must stay framework-free.' },
                ],
              },
            ],
          },
        },
      ]
    : []),
  {
    // F-010-T01: Bricks-ready shared UI contract: inputs/outputs only, tokens only, no app services or storage.
    files: ['src/app/shared/**/*.ts'],
    ignores: ['src/app/shared/**/*.spec.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '**/pages/**',
                '../pages/*',
                '../../pages/*',
                '**/core/**',
                '../core/*',
                '../../core/*',
                '**/data/**',
                '../data/*',
                '../../data/*',
                '**/maps/**',
                '../maps/*',
                '../../maps/*',
                '**/server/**',
                '../app.*',
                '../../app.*',
                '@angular/common/http',
                '@angular/router',
              ],
              message:
                'src/app/shared/ must stay Bricks-ready: inputs/outputs only, no imports from pages, core, data/storage, maps, server, router or HTTP.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['**/*.html'],
    extends: [
      ...angularEslint.configs.templateRecommended,
      ...angularEslint.configs.templateAccessibility,
    ],
    rules: {},
  },
  prettierConfig,
);
