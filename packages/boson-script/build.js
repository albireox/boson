/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: build.js
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { copyFileSync } from 'node:fs';
import { join } from 'node:path';

// boson defines `bosonHost`, and reads `bosonScript`. See
// `src/renderer/ExternalScript/loadScript.ts`.
const GLOBALS = {
  react: 'bosonHost.react',
  'react/jsx-runtime': 'bosonHost.jsxRuntime',
  'boson-script': 'bosonHost.api',
};

export function getScriptConfig(root) {
  const outDir = join(root, 'dist');
  return {
    root,
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
    plugins: [
      {
        name: 'boson-manifest',
        writeBundle() {
          copyFileSync(
            join(root, 'manifest.json'),
            join(outDir, 'manifest.json')
          );
        },
      },
    ],
    build: {
      outDir,
      emptyOutDir: true,
      target: 'safari16',
      lib: {
        entry: join(root, 'src/index.tsx'),
        formats: ['iife'],
        name: 'bosonScript',
        fileName: () => 'index.js',
      },
      rolldownOptions: {
        external: Object.keys(GLOBALS),
        output: { globals: GLOBALS, exports: 'named' },
      },
    },
  };
}
