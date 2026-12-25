/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: vite.config.js
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { fileURLToPath } from 'node:url';
import { getScriptConfig } from 'boson-script/build';

export default getScriptConfig(fileURLToPath(new URL('.', import.meta.url)));
