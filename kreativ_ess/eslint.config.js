const globals = require('globals');
const js = require('@eslint/js');

module.exports = [
  { ignores: ['public/dist/**', 'public/js/kreativ_ess.bundle.js', 'node_modules/**', '*.config.js', 'build.js'] },
  {
    files: ['public/js/screens/**/*.js'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: { ...globals.browser, ...globals.es2022 },
    },
    rules: {
      ...js.configs.recommended.rules,
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
      'no-undef': 'warn',
      'no-console': 'warn',
      'eqeqeq': ['error', 'always'],
      'curly': ['error', 'all'],
      'no-var': 'error',
      'prefer-const': 'error',
      'no-constant-condition': 'warn',
    },
  },
];