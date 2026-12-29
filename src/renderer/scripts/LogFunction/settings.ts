/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-28
 *  @Filename: settings.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Settings } from 'renderer/scripts/settings';

const SETTINGS = {
  highlightEvents: {
    type: 'boolean',
    label: 'Highlight events',
    description:
      'The exposures, the FVC loops, the Hartmanns, and the moves of the collimator. The warnings and errors always are.',
    default: true,
  },
  highlightBackground: {
    type: 'boolean',
    label: 'Highlight the background',
    description:
      'Of all the row, instead of the text. Also for the warnings and errors.',
    default: false,
  },
} as const satisfies Settings;

export default SETTINGS;
