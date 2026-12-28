/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: theme.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { alpha, createTheme, type CSSObject } from '@mui/material/styles';
import { Square, SquareCheck, SquareMinus } from 'lucide-react';
import { createElement } from 'react';
import type { Mode } from './colors';
import { getThemeId, THEMES } from './themes';

const SANS = "'Source Sans 3 Variable', system-ui, sans-serif";
const MONO = "'JetBrains Mono Variable', ui-monospace, monospace";

/** Small capitals, for the labels of fields and sections. */
const LABEL = {
  fontFamily: SANS,
  fontSize: 11,
  fontWeight: 400,
  lineHeight: 1.45,
  letterSpacing: '0.08em',
  textTransform: 'uppercase',
} as const;

/**
 * Creates the theme of the application. The style of the MUI components is defined
 * here, so that the windows do not need to override it. `id` is one of the themes of that
 * mode, which only have different colours.
 */
export default function createBosonTheme(mode: Mode, id?: string) {
  const { colors } = THEMES[mode][getThemeId(mode, id)];
  const border = `1px solid ${colors.border}`;

  // Elements over the rest of the window.
  const floating: CSSObject = {
    border,
    boxShadow: `0 8px 24px ${alpha('#000000', mode === 'dark' ? 0.45 : 0.12)}`,
  };
  const focusRing: CSSObject = {
    outline: `2px solid ${colors.textMuted}`,
    outlineOffset: 1,
  };
  const title = (fontSize: number) => ({
    fontFamily: SANS,
    fontSize,
    fontWeight: 600,
    lineHeight: 1.3,
    letterSpacing: '-0.01em',
  });

  return createTheme({
    palette: {
      mode,
      background: { default: colors.background, paper: colors.surface },
      text: {
        primary: colors.text,
        secondary: colors.textMuted,
        disabled: colors.textFaint,
      },
      primary: { main: colors.text, contrastText: colors.background },
      error: { main: colors.error },
      warning: { main: colors.warning },
      success: { main: colors.success },
      info: { main: colors.info },
      reading: { main: colors.reading },
      redCamera: { main: colors.redCamera },
      blueCamera: { main: colors.blueCamera },
      guideCameras: colors.guideCameras,
      ownMessage: {
        main: colors.ownMessage,
        contrastText: colors.ownMessageText,
      },
      divider: colors.border,
      action: {
        active: colors.textMuted,
        hover: colors.highlight,
        selected: colors.highlight,
      },
    },
    shape: { borderRadius: 8 },
    typography: {
      fontFamily: SANS,
      fontFamilyMono: MONO,
      h1: title(28),
      h2: title(22),
      // The title of a window.
      h3: title(20),
      h4: title(15),
      h5: title(14),
      // The title of a part of a window.
      h6: title(14),
      subtitle1: { fontSize: 15, lineHeight: 1.45, letterSpacing: 0 },
      subtitle2: { fontSize: 14, lineHeight: 1.45, letterSpacing: 0 },
      body1: { fontSize: 15, lineHeight: 1.45, letterSpacing: 0 },
      body2: { fontSize: 14, lineHeight: 1.45, letterSpacing: 0 },
      caption: { fontFamily: MONO, fontSize: 11.5, letterSpacing: 0 },
      value: { fontFamily: MONO, fontSize: 12.5, lineHeight: 1.45 },
      overline: LABEL,
      button: {
        fontFamily: MONO,
        fontSize: 12.5,
        fontWeight: 500,
        letterSpacing: 0,
        textTransform: 'none',
      },
    },
    transitions: {
      duration: {
        shortest: 75,
        shorter: 100,
        short: 125,
        standard: 150,
        complex: 175,
        enteringScreen: 125,
        leavingScreen: 125,
      },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          'html, body, #root': { height: '100%', overflow: 'hidden' },
          mark: {
            color: 'inherit',
            backgroundColor: alpha(colors.warning, 0.35),
            borderRadius: 2,
          },
        },
      },
      MuiButtonBase: {
        defaultProps: { disableRipple: true },
        styleOverrides: { root: { '&.Mui-focusVisible': focusRing } },
      },
      MuiButton: {
        defaultProps: { variant: 'outlined', disableElevation: true },
        styleOverrides: {
          root: {
            minWidth: 0,
            padding: '6px 14px',
            variants: [
              {
                props: { variant: 'outlined', color: 'primary' },
                style: {
                  borderColor: colors.border,
                  '&:hover': {
                    borderColor: colors.border,
                    backgroundColor: colors.highlight,
                  },
                },
              },
              {
                props: { variant: 'contained', color: 'primary' },
                style: {
                  '&:hover': { backgroundColor: alpha(colors.text, 0.85) },
                },
              },
              {
                props: { variant: 'text', color: 'primary' },
                style: {
                  color: colors.textMuted,
                  '&:hover': {
                    color: colors.text,
                    backgroundColor: colors.highlight,
                  },
                },
              },
              {
                props: { variant: 'outlined', color: 'error' },
                style: {
                  borderColor: 'transparent',
                  backgroundColor: alpha(colors.error, 0.12),
                  '&:hover': {
                    borderColor: 'transparent',
                    backgroundColor: alpha(colors.error, 0.2),
                  },
                },
              },
              {
                props: { size: 'small' },
                style: { padding: '3px 10px', fontSize: 12 },
              },
              // The border is part of the padding, so that all the variants have the same
              // size, which is also the height of the inputs.
              {
                props: { variant: 'outlined' },
                style: { padding: '5px 13px' },
              },
              {
                props: { variant: 'outlined', size: 'small' },
                style: { padding: '2px 9px' },
              },
            ],
          },
        },
      },
      MuiIconButton: {
        defaultProps: { size: 'small' },
        styleOverrides: {
          root: {
            borderRadius: 8,
            color: colors.textMuted,
            '&:hover': {
              color: colors.text,
              backgroundColor: colors.highlight,
            },
          },
        },
      },
      MuiPaper: {
        defaultProps: { elevation: 0 },
        // Without the lighter background that MUI uses for the elevation.
        styleOverrides: { root: { backgroundImage: 'none' } },
      },
      MuiCard: { defaultProps: { variant: 'outlined' } },
      MuiMenu: {
        styleOverrides: {
          paper: { ...floating, marginTop: 4 },
          list: { padding: 4 },
        },
      },
      MuiMenuItem: {
        styleOverrides: {
          root: {
            minHeight: 0,
            padding: '5px 10px',
            borderRadius: 4,
            fontFamily: MONO,
            fontSize: 12.5,
            '&:hover, &.Mui-focusVisible, &.Mui-selected, &.Mui-selected:hover, &.Mui-selected.Mui-focusVisible':
              { backgroundColor: colors.highlight, outline: 'none' },
          },
        },
      },
      MuiListItemButton: {
        styleOverrides: {
          root: {
            borderRadius: 8,
            '&.Mui-selected, &.Mui-selected:hover': {
              backgroundColor: colors.highlight,
            },
          },
        },
      },
      MuiDialog: {
        styleOverrides: { paper: { ...floating, borderRadius: 12 } },
      },
      MuiDialogTitle: { styleOverrides: { root: title(16) } },
      MuiDialogActions: {
        styleOverrides: { root: { padding: '8px 24px 20px' } },
      },
      MuiTooltip: {
        defaultProps: { enterDelay: 400 },
        styleOverrides: {
          tooltip: {
            ...floating,
            padding: '4px 8px',
            color: colors.text,
            backgroundColor: colors.surface,
            fontFamily: MONO,
            fontSize: 11.5,
            fontWeight: 400,
          },
        },
      },
      MuiAlert: {
        defaultProps: { variant: 'outlined' },
        styleOverrides: {
          root: {
            alignItems: 'center',
            color: colors.text,
            backgroundColor: colors.surface,
          },
        },
      },
      // The labels of the fields are always above them, not in the border.
      MuiFormLabel: { styleOverrides: { asterisk: { display: 'none' } } },
      MuiInputLabel: {
        defaultProps: { shrink: true },
        styleOverrides: {
          root: {
            ...LABEL,
            position: 'static',
            transform: 'none',
            maxWidth: '100%',
            marginBottom: 6,
            color: colors.textMuted,
            '&.Mui-focused': { color: colors.textMuted },
          },
        },
      },
      MuiTextField: { defaultProps: { size: 'small' } },
      MuiSelect: { defaultProps: { size: 'small' } },
      MuiInputBase: {
        defaultProps: { spellCheck: false },
        styleOverrides: { root: { fontFamily: MONO, fontSize: 13 } },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            backgroundColor: colors.background,
            '&:hover:not(.Mui-focused, .Mui-error, .Mui-disabled) .MuiOutlinedInput-notchedOutline':
              { borderColor: colors.textFaint },
            '&.Mui-focused:not(.Mui-error) .MuiOutlinedInput-notchedOutline': {
              borderColor: colors.textMuted,
            },
            '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
              borderWidth: 1,
            },
            // By default it stands out more than those that are enabled.
            '&.Mui-disabled .MuiOutlinedInput-notchedOutline': {
              borderColor: colors.border,
            },
          },
          input: { height: 20, padding: '7px 12px' },
          notchedOutline: {
            top: 0,
            borderColor: colors.border,
            '& legend': { display: 'none' },
          },
        },
      },
      MuiFormHelperText: {
        styleOverrides: {
          root: { margin: '4px 0 0', fontFamily: SANS, fontSize: 13 },
        },
      },
      MuiCheckbox: {
        defaultProps: {
          size: 'small',
          icon: createElement(Square, { size: 16 }),
          checkedIcon: createElement(SquareCheck, { size: 16 }),
          indeterminateIcon: createElement(SquareMinus, { size: 16 }),
        },
        styleOverrides: { root: { padding: 6 } },
      },
      MuiFormControlLabel: {
        styleOverrides: { label: { fontSize: 14 } },
      },
      MuiTable: { defaultProps: { size: 'small' } },
      MuiTableCell: {
        styleOverrides: {
          root: {
            padding: '5px 10px',
            borderColor: colors.border,
            fontFamily: MONO,
            fontSize: 12.5,
          },
          head: { ...LABEL, color: colors.textMuted },
        },
      },
      MuiTabs: {
        styleOverrides: {
          root: { minHeight: 36 },
          indicator: { height: 1 },
        },
      },
      MuiTab: {
        styleOverrides: {
          root: {
            minWidth: 0,
            minHeight: 36,
            padding: '6px 14px',
            fontSize: 12.5,
            '&.Mui-selected': { color: colors.text },
            // Outside it would be hidden by the borders of the tabs.
            '&.Mui-focusVisible': { ...focusRing, outlineOffset: -2 },
          },
        },
      },
      MuiChip: {
        defaultProps: { size: 'small', variant: 'outlined' },
        styleOverrides: {
          root: {
            borderRadius: 4,
            fontFamily: MONO,
            fontSize: 12,
            variants: (['success', 'warning', 'error', 'info'] as const).map(
              (color) => ({
                props: { color },
                style: {
                  borderColor: 'transparent',
                  color: colors[color],
                  backgroundColor: alpha(colors[color], 0.12),
                },
              })
            ),
          },
        },
      },
      MuiLinearProgress: {
        styleOverrides: {
          root: {
            height: 6,
            borderRadius: 3,
            backgroundColor: colors.highlight,
          },
        },
      },
      MuiSlider: {
        defaultProps: { size: 'small' },
        styleOverrides: { valueLabel: { fontFamily: MONO, fontSize: 11.5 } },
      },
      MuiStepLabel: { styleOverrides: { label: { fontSize: 13 } } },
      MuiToggleButton: {
        defaultProps: { size: 'small' },
        styleOverrides: {
          root: {
            padding: '3px 10px',
            borderColor: colors.border,
            color: colors.textMuted,
            '&.Mui-selected, &.Mui-selected:hover': {
              color: colors.text,
              backgroundColor: colors.highlight,
            },
          },
        },
      },
      MuiAccordion: {
        defaultProps: { variant: 'outlined', disableGutters: true },
      },
      MuiSwitch: {
        styleOverrides: {
          root: { width: 38, height: 22, padding: 0 },
          switchBase: {
            padding: 4,
            color: colors.textMuted,
            '&.Mui-checked': {
              transform: 'translateX(16px)',
              color: colors.background,
            },
            '&.Mui-checked + .MuiSwitch-track': {
              opacity: 1,
              borderColor: colors.text,
              backgroundColor: colors.text,
            },
            '&.Mui-focusVisible + .MuiSwitch-track': focusRing,
            '&.Mui-disabled + .MuiSwitch-track': { opacity: 0.4 },
          },
          thumb: { width: 14, height: 14, boxShadow: 'none' },
          track: {
            boxSizing: 'border-box',
            border,
            borderRadius: 11,
            opacity: 1,
            backgroundColor: colors.highlight,
          },
        },
      },
    },
  });
}
