import { defineConfig } from 'vite-plus';

export default defineConfig({
  staged: {
    '*': 'vp check --fix',
  },
  lint: {
    jsPlugins: [{ name: 'vite-plus', specifier: 'vite-plus/oxlint-plugin' }],
    rules: { 'vite-plus/prefer-vite-plus-imports': 'error' },
    options: { typeAware: true, typeCheck: true },
    ignorePatterns: ['public/js9/**'],
  },
  fmt: {
    tabWidth: 2,
    semi: true,
    printWidth: 80,
    useTabs: false,
    singleQuote: true,
    jsxSingleQuote: true,
    trailingComma: 'es5',
    sortPackageJson: false,
    ignorePatterns: ['public/js9/**'],
  },
});
