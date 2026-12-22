// @ts-check
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';

/** Files that run in Node: build / deploy scripts, tests and tool configs. */
const NODE_FILES = [
  '**/scripts/**/*.{ts,mjs,js}',
  '**/test/**/*.ts',
  '**/*.test.{ts,tsx,mjs}',
  '**/*.config.{ts,js,mjs}',
];

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/build/**',
      '**/.output/**',
      '**/.turbo/**',
      '**/coverage/**',
      '**/node_modules/**',
      '**/*.min.js',
      '**/*.min.css',
      'apps/demo/public/accessibility-widget/**',
      // local git worktrees: each is a full checkout with its own
      // eslint.config.js and tsconfig files.
      '.claude/worktrees/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  // Type-aware rules for the shipped widget source (ARCH-14): floating
  // promises, unsafe `any` flows, misused promises and the like. Before the
  // project's own rule settings below, which keep their severity.
  {
    files: ['packages/widget/src/**/*.ts'],
    extends: [tseslint.configs.recommendedTypeChecked],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    // Browser code by default: Node globals (process, Buffer, __dirname)
    // only where Node runs the file (ARCH-14).
    languageOptions: {
      globals: globals.browser,
    },
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'warn',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/no-explicit-any': 'warn',
      'no-console': ['warn', { allow: ['warn', 'error'] }],
    },
  },
  {
    files: NODE_FILES,
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
    },
  },
  {
    files: ['**/test/**/*.ts', '**/*.test.ts', '**/*.test.tsx'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      'no-console': 'off',
    },
  },
  {
    files: ['**/scripts/**/*.{ts,mjs,js}', '**/vite.config.ts', '**/vitest.config.ts'],
    rules: {
      'no-console': 'off',
    },
  },
);
