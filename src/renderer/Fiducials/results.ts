/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: results.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Theme } from '@mui/material';
import type { Result } from './crossings';

export const RESULTS: Record<
  Result,
  { text: string; getColor: (theme: Theme) => string }
> = {
  corrected: {
    text: 'Corrected',
    getColor: ({ palette }) => palette.text.primary,
  },
  notCorrected: {
    text: 'Not corrected',
    getColor: ({ palette }) => palette.text.disabled,
  },
  tooLarge: {
    text: 'Too large',
    getColor: ({ palette }) => palette.error.main,
  },
  bad: {
    text: 'Not identified',
    getColor: ({ palette }) => palette.error.main,
  },
  unknown: {
    text: 'Unknown',
    getColor: ({ palette }) => palette.text.disabled,
  },
};
