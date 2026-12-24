import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite-plus';

// JS9 is not a module. It is loaded from /js9 by src/renderer/Js9/loadJs9.ts, and these are
// the only files that boson needs.
const JS9_FILES: Record<string, string> = {
  'astroem.js': 'text/javascript',
  'images/js9logo.png': 'image/png',
  'js9.css': 'text/css',
  'js9.min.js': 'text/javascript',
  'js9support.css': 'text/css',
  'js9support.min.js': 'text/javascript',
  'js9worker.js': 'text/javascript',
  LICENSE: 'text/plain',
};

function js9(): Plugin {
  const read = (file: string) =>
    readFileSync(new URL(`./node_modules/js9/${file}`, import.meta.url));

  return {
    name: 'boson-js9',
    configureServer(server) {
      server.middlewares.use('/js9', (request, response, next) => {
        const file = (request.url ?? '').slice(1).split('?')[0];
        if (!Object.hasOwn(JS9_FILES, file)) return next();
        response.setHeader('Content-Type', JS9_FILES[file]);
        response.end(read(file));
      });
    },
    generateBundle() {
      for (const file of Object.keys(JS9_FILES)) {
        this.emitFile({
          type: 'asset',
          fileName: `js9/${file}`,
          source: read(file),
        });
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), js9()],
  resolve: {
    alias: [
      {
        find: /^renderer(?=\/|$)/,
        replacement: fileURLToPath(new URL('./src/renderer', import.meta.url)),
      },
      // The default build of pdf.js needs a very recent WebKit. The version must be the
      // one that react-pdf uses.
      {
        find: /^pdfjs-dist$/,
        replacement: 'pdfjs-dist/legacy/build/pdf.mjs',
      },
      {
        find: /^pdfjs-dist\/web\/pdf_viewer\.mjs$/,
        replacement: 'pdfjs-dist/legacy/web/pdf_viewer.mjs',
      },
    ],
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
    // The names of the files are described in AGENTS.md.
    overrides: [
      {
        files: ['src/**/*.{ts,tsx}'],
        rules: {
          'unicorn/filename-case': [
            'error',
            { cases: { camelCase: true, pascalCase: true } },
          ],
        },
      },
    ],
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
