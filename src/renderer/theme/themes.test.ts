/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: themes.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { decomposeColor, getContrastRatio } from '@mui/material/styles';
import { describe, expect, it, test } from 'vite-plus/test';
import defaults from '../../../src-tauri/src/defaults.json';
import { DEFAULT } from './colors';
import createBosonTheme from './theme';
import { getThemeId, THEMES } from './themes';

/** In OKLab, where the distances are how different two colours look. */
function toOklab(color: string) {
  const [r, g, b] = decomposeColor(color).values.map((value) => {
    const c = Number(value) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function getDistance(first: string, second: string) {
  const [a, b] = [toOklab(first), toOklab(second)];
  return Math.hypot(...a.map((value, index) => value - b[index]));
}

const ALL = Object.entries(THEMES).flatMap(([mode, themes]) =>
  Object.entries(themes).map(
    ([id, { colors }]) => [`${mode} ${id}`, colors] as const
  )
);

// The log uses these colours for its text, on the background and on the cards. See
// https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum.html for the limits.
// The one for night vision is dim on purpose, so its secondary text has less contrast.
describe.each(ALL)('%s', (name, colors) => {
  const isNightVision = name === 'dark night-vision';
  const limits = isNightVision
    ? { textMuted: 3, textFaint: 2, text: 4.5 }
    : { textMuted: 4.5, textFaint: 3, text: 4.5 };
  const backgrounds = [colors.background, colors.surface];

  test.each([
    'text',
    'textMuted',
    'error',
    'warning',
    'success',
    'info',
  ] as const)('%s is legible', (name) => {
    const limit = name === 'textMuted' ? limits.textMuted : 4.5;
    for (const background of backgrounds) {
      expect(getContrastRatio(colors[name], background)).toBeGreaterThan(limit);
    }
  });

  test('the messages of the user are legible', () => {
    const { ownMessage, ownMessageText } = colors;
    expect(getContrastRatio(ownMessageText, ownMessage)).toBeGreaterThan(4.5);
  });

  test('faint text can be read', () => {
    for (const background of backgrounds) {
      expect(getContrastRatio(colors.textFaint, background)).toBeGreaterThan(
        limits.textFaint
      );
    }
  });

  test('the text of what is selected is legible', () => {
    expect(getContrastRatio(colors.text, colors.highlight)).toBeGreaterThan(
      isNightVision ? 4 : 4.5
    );
  });

  test('the borders and what is selected can be seen', () => {
    const { surface, highlight, border } = colors;
    expect(getContrastRatio(highlight, surface)).toBeGreaterThan(1.14);
    expect(getContrastRatio(border, surface)).toBeGreaterThan(1.3);
  });

  test('the states do not look like normal text', () => {
    for (const name of ['error', 'warning', 'success', 'info'] as const) {
      expect(getDistance(colors[name], colors.text)).toBeGreaterThan(0.11);
    }
  });

  test('the states look different', () => {
    const { error, warning, success, info, reading } = colors;
    const states = [error, warning, success, info, reading];
    states.forEach((state, index) => {
      for (const other of states.slice(index + 1)) {
        expect(getDistance(state, other)).toBeGreaterThan(0.1);
      }
    });
  });
});

describe('night vision', () => {
  const { colors } = THEMES.dark['night-vision'];

  it('only has red light', () => {
    for (const name of [
      'background',
      'surface',
      'highlight',
      'border',
      'text',
      'textMuted',
      'textFaint',
      'ownMessage',
      'ownMessageText',
    ] as const) {
      const [r, g, b] = decomposeColor(colors[name]).values.map(Number);
      expect(Math.max(g, b)).toBeLessThanOrEqual(r * 0.55);
    }
  });

  it('has the errors as the brightest state, since red does not stand out', () => {
    const { error, warning, success, info, text } = colors;
    for (const other of [warning, success, info, text]) {
      expect(getContrastRatio(error, '#000000')).toBeGreaterThan(
        getContrastRatio(other, '#000000')
      );
    }
  });
});

describe('getThemeId', () => {
  it('uses the default theme if it does not exist', () => {
    expect(getThemeId('dark', 'nord')).toBe('nord');
    // It is one of the other mode.
    expect(getThemeId('light', 'nord')).toBe('boson');
    expect(getThemeId('dark', undefined)).toBe('boson');
    expect(getThemeId('dark', 'toString')).toBe('boson');
  });

  it('has the default values of the configuration', () => {
    const { light, dark } = defaults.interface.themes;
    expect(THEMES.light[light].colors).toBe(DEFAULT.light);
    expect(THEMES.dark[dark].colors).toBe(DEFAULT.dark);
  });
});

describe('createBosonTheme', () => {
  it('has the colours of the theme and its mode', () => {
    const { palette } = createBosonTheme('dark', 'nord');
    expect(palette.mode).toBe('dark');
    expect(palette.background.default).toBe(THEMES.dark.nord.colors.background);
    expect(createBosonTheme('light').palette.background.default).toBe(
      DEFAULT.light.background
    );
  });
});
