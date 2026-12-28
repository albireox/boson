/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: colors.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { getContrastRatio } from '@mui/material/styles';
import { describe, expect, test } from 'vite-plus/test';
import { COLORS } from './colors';

// The log uses these colours for its text, on the background and on the cards. See
// https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum.html for the limits.
describe.each(Object.entries(COLORS))('%s colours', (_, colors) => {
  const backgrounds = [colors.background, colors.surface];

  test.each([
    'text',
    'textMuted',
    'error',
    'warning',
    'success',
    'info',
  ] as const)('%s is legible', (name) => {
    for (const background of backgrounds) {
      expect(getContrastRatio(colors[name], background)).toBeGreaterThan(4.5);
    }
  });

  test('the messages of the user are legible', () => {
    const { ownMessage, ownMessageText } = colors;
    expect(getContrastRatio(ownMessageText, ownMessage)).toBeGreaterThan(4.5);
  });

  test('faint text can be read', () => {
    for (const background of backgrounds) {
      expect(getContrastRatio(colors.textFaint, background)).toBeGreaterThan(3);
    }
  });
});
