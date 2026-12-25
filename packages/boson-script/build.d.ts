/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: build.d.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { UserConfig } from 'vite';

/**
 * The configuration of Vite to build the script in a directory, from `src/index.tsx`. By
 * default in `dist`, inside it.
 */
export function getScriptConfig(root: string, outDir?: string): UserConfig;
