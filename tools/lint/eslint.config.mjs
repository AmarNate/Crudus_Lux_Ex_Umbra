// The code table (statute, reference/code.md), as ESLint rules. Long copy (guide text) and embedded data are set aside and counted.
export default [
  {
    files: ['**/*.js'],
    languageOptions: { ecmaVersion: 2022, sourceType: 'module', globals: { window: 'readonly', document: 'readonly', performance: 'readonly', navigator: 'readonly', localStorage: 'readonly', indexedDB: 'readonly', requestAnimationFrame: 'readonly', setTimeout: 'readonly', clearTimeout: 'readonly', getComputedStyle: 'readonly', PointerEvent: 'readonly', ImageData: 'readonly', File: 'readonly', atob: 'readonly', Image: 'readonly', Blob: 'readonly', location: 'readonly', cancelAnimationFrame: 'readonly', setInterval: 'readonly', clearInterval: 'readonly', queueMicrotask: 'readonly', URL: 'readonly', URLSearchParams: 'readonly', matchMedia: 'readonly', history: 'readonly', TextEncoder: 'readonly', crypto: 'readonly', structuredClone: 'readonly', Uint32Array: 'readonly' } },
    rules: {
      'max-len': ['error', { code: 140, ignoreStrings: true, ignoreTemplateLiterals: true, ignoreComments: false }],
      'max-statements-per-line': ['error', { max: 1 }],
      'max-lines-per-function': ['error', { max: 80, skipBlankLines: true, skipComments: true }],
      'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }],
      'no-undef': 'error',
      'eqeqeq': ['error', 'smart']
    }
  }
];
