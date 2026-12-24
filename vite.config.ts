import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite-plus';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      renderer: fileURLToPath(new URL('./src/renderer', import.meta.url)),
    },
  },
  // Do not hide the output of the Rust compiler.
  clearScreen: false,
  server: {
    // Must match devUrl in src-tauri/tauri.conf.json.
    port: 1420,
    strictPort: true,
    watch: { ignored: ['**/src-tauri/**'] },
  },
  build: {
    outDir: 'dist',
    target: 'safari16',
    chunkSizeWarningLimit: 1000,
  },
  test: {
    include: ['src/**/*.test.ts'],
  },
  staged: {
    '*': 'vp check --fix',
  },
  lint: {
    jsPlugins: [{ name: 'vite-plus', specifier: 'vite-plus/oxlint-plugin' }],
    rules: { 'vite-plus/prefer-vite-plus-imports': 'error' },
    options: { typeAware: true, typeCheck: true },
    ignorePatterns: ['src-tauri/**', 'dist/**'],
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
    ignorePatterns: ['src-tauri/**', 'dist/**'],
  },
});
