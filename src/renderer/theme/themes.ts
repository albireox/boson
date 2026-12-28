/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-28
 *  @Filename: themes.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// The themes that the user can choose. They only change the colours. Most are based on
// well-known palettes, with the colours that would be hard to read, or to tell apart when
// they are the state of something, changed until they pass the tests. The colours of the
// cameras are always those of the default theme.

import { type Colors, DEFAULT, type Mode } from './colors';

export interface Theme {
  /** Shown in the preferences. */
  name: string;
  colors: Colors;
}

const LIGHT: Record<string, Theme> = {
  boson: { name: 'Default', colors: DEFAULT.light },
  'catppuccin-latte': {
    name: 'Catppuccin Latte',
    colors: {
      ...DEFAULT.light,
      background: '#E6E9EF',
      surface: '#EFF1F5',
      highlight: '#DCE0E8',
      border: '#BCC0CC',
      text: '#4C4F69',
      textMuted: '#63667B',
      textFaint: '#808395',
      error: '#CF0637',
      warning: '#A05300',
      success: '#097800',
      info: '#125BEA',
      ownMessage: '#1E66F5',
    },
  },
  'gruvbox-light': {
    name: 'Gruvbox Light',
    colors: {
      ...DEFAULT.light,
      background: '#F2E5BC',
      surface: '#FBF1C7',
      highlight: '#EBDBB2',
      border: '#D5C4A1',
      text: '#3C3836',
      textMuted: '#665C54',
      textFaint: '#8E7F71',
      error: '#9D0006',
      warning: '#945700',
      success: '#397125',
      info: '#076678',
      ownMessage: '#076678',
    },
  },
  ivory: {
    name: 'Ivory',
    colors: {
      ...DEFAULT.light,
      background: '#F4F2EA',
      surface: '#FAF9F5',
      highlight: '#E8E5DA',
      border: '#D9D5C8',
      text: '#3D3D3A',
      textMuted: '#6E6D68',
      textFaint: '#8B8A84',
      error: '#C33C3C',
      warning: '#966200',
      success: '#287A58',
      info: '#3266C9',
      ownMessage: '#3266C9',
    },
  },
  'nord-light': {
    name: 'Nord Light',
    colors: {
      ...DEFAULT.light,
      background: '#E5E9F0',
      surface: '#ECEFF4',
      highlight: '#D8DEE9',
      border: '#C0C9D8',
      text: '#2E3440',
      textMuted: '#4C566A',
      textFaint: '#77849D',
      error: '#B02F3F',
      warning: '#8F5A00',
      success: '#3E7244',
      info: '#476993',
      ownMessage: '#5577A2',
    },
  },
  'one-light': {
    name: 'One Light',
    colors: {
      ...DEFAULT.light,
      background: '#F0F0F1',
      surface: '#FAFAFA',
      highlight: '#E5E5E6',
      border: '#D0D0D3',
      text: '#383A42',
      textMuted: '#686B76',
      textFaint: '#88898E',
      error: '#C5382F',
      warning: '#995F00',
      success: '#277B29',
      info: '#2E64DC',
      ownMessage: '#376EE7',
    },
  },
  'rose-pine-dawn': {
    name: 'Rosé Pine Dawn',
    colors: {
      ...DEFAULT.light,
      background: '#FAF4ED',
      surface: '#FFFAF3',
      highlight: '#F2E9E1',
      border: '#DFDAD9',
      text: '#575279',
      textMuted: '#6F6B88',
      textFaint: '#8E899B',
      error: '#A6566D',
      warning: '#A55D00',
      success: '#467957',
      info: '#0C7899',
      ownMessage: '#286983',
    },
  },
  'solarized-light': {
    name: 'Solarized Light',
    colors: {
      ...DEFAULT.light,
      background: '#EEE8D5',
      surface: '#FDF6E3',
      highlight: '#E4DDC8',
      border: '#D3CBB7',
      text: '#073642',
      textMuted: '#546970',
      textFaint: '#768789',
      error: '#CB1B1F',
      warning: '#895F00',
      success: '#25753E',
      info: '#006AAE',
      ownMessage: '#047ABF',
    },
  },
};

const DARK: Record<string, Theme> = {
  boson: { name: 'Default', colors: DEFAULT.dark },
  'catppuccin-frappe': {
    name: 'Catppuccin Frappé',
    colors: {
      ...DEFAULT.dark,
      background: '#292C3C',
      surface: '#303446',
      highlight: '#414559',
      border: '#51576D',
      text: '#C6D0F5',
      textMuted: '#A5ADCE',
      textFaint: '#838BA7',
      error: '#E78284',
      warning: '#E8BC7E',
      success: '#9AD18B',
      info: '#8CAAEE',
      ownMessage: '#3F5FA8',
    },
  },
  'catppuccin-mocha': {
    name: 'Catppuccin Mocha',
    colors: {
      ...DEFAULT.dark,
      background: '#181825',
      surface: '#1E1E2E',
      highlight: '#313244',
      border: '#45475A',
      text: '#CDD6F4',
      textMuted: '#A6ADC8',
      textFaint: '#7F849C',
      error: '#F38BA8',
      warning: '#F5C77E',
      success: '#A6E3A1',
      info: '#89B4FA',
      ownMessage: '#3A5FA8',
    },
  },
  espresso: {
    name: 'Espresso',
    colors: {
      ...DEFAULT.dark,
      background: '#1F1E1B',
      surface: '#272623',
      highlight: '#35332F',
      border: '#4A4741',
      text: '#E8E4DA',
      textMuted: '#A8A398',
      textFaint: '#858177',
      error: '#E8705F',
      warning: '#DDA74A',
      success: '#7DB88F',
      info: '#7FA8E8',
      ownMessage: '#3A62A8',
    },
  },
  'gruvbox-dark': {
    name: 'Gruvbox Dark',
    colors: {
      ...DEFAULT.dark,
      background: '#1D2021',
      surface: '#282828',
      highlight: '#3C3836',
      border: '#504945',
      text: '#EBDBB2',
      textMuted: '#A89984',
      textFaint: '#928374',
      error: '#FF533E',
      warning: '#FABD2F',
      success: '#B8BB26',
      info: '#83A598',
      ownMessage: '#2F6675',
    },
  },
  midnight: {
    name: 'Midnight',
    colors: {
      ...DEFAULT.dark,
      background: '#000000',
      surface: '#0C0C0C',
      highlight: '#1C1C1C',
      border: '#333333',
      text: '#D0D0D0',
      textMuted: '#8C8C8C',
      textFaint: '#6C6C6C',
      error: '#E55A57',
      warning: '#D69C34',
      success: '#45B06E',
      info: '#629BE0',
      ownMessage: '#1F5596',
    },
  },
  // Only red light, as dim as possible, to keep the eyes adapted to the dark. Red does not
  // stand out here, so the errors are the brightest and the warnings amber.
  'night-vision': {
    name: 'Night Vision',
    colors: {
      ...DEFAULT.dark,
      background: '#000000',
      surface: '#0E0404',
      highlight: '#350F0B',
      border: '#54160F',
      text: '#E8402F',
      textMuted: '#B83226',
      textFaint: '#8F261C',
      error: '#FF8FB8',
      warning: '#E8920C',
      success: '#A08A3C',
      info: '#C46A8C',
      reading: '#F0CC4A',
      ownMessage: '#5A140D',
      ownMessageText: '#FF8A78',
    },
  },
  nord: {
    name: 'Nord',
    colors: {
      ...DEFAULT.dark,
      background: '#2E3440',
      surface: '#353C4A',
      highlight: '#434C5E',
      border: '#4C566A',
      text: '#ECEFF4',
      textMuted: '#B4BDCE',
      textFaint: '#8590A6',
      error: '#EF8C94',
      warning: '#EBC07C',
      success: '#A3BE8C',
      info: '#8BABCB',
      ownMessage: '#476A95',
    },
  },
  'one-dark': {
    name: 'One Dark',
    colors: {
      ...DEFAULT.dark,
      background: '#21252B',
      surface: '#282C34',
      highlight: '#353B45',
      border: '#4B5263',
      text: '#C8CCD4',
      textMuted: '#9AA1AD',
      textFaint: '#7F8693',
      error: '#E6717A',
      warning: '#E5B567',
      success: '#98C379',
      info: '#61AFEF',
      ownMessage: '#2F66A3',
    },
  },
  'rose-pine': {
    name: 'Rosé Pine',
    colors: {
      ...DEFAULT.dark,
      background: '#191724',
      surface: '#1F1D2E',
      highlight: '#2E2B42',
      border: '#403D52',
      text: '#E0DEF4',
      textMuted: '#A29EBB',
      textFaint: '#7D7996',
      error: '#EB6F92',
      warning: '#F6C177',
      success: '#8FC7A0',
      info: '#8DB4E8',
      ownMessage: '#31748F',
    },
  },
  'solarized-dark': {
    name: 'Solarized Dark',
    colors: {
      ...DEFAULT.dark,
      background: '#002B36',
      surface: '#073642',
      highlight: '#12454F',
      border: '#2B5C68',
      text: '#D5DDDD',
      textMuted: '#93A1A1',
      textFaint: '#7A8C92',
      error: '#FF695E',
      warning: '#CA901D',
      success: '#4FB06A',
      info: '#42A2EA',
      ownMessage: '#1D6CA5',
    },
  },
};

/** For each mode, by the name used in the configuration, which cannot change. */
export const THEMES: Record<Mode, Record<string, Theme>> = {
  light: LIGHT,
  dark: DARK,
};

export const DEFAULT_THEME = 'boson';

/** The default one if it does not exist, for example in an older version of boson. */
export function getThemeId(mode: Mode, id: string | undefined) {
  return id !== undefined && Object.hasOwn(THEMES[mode], id)
    ? id
    : DEFAULT_THEME;
}
