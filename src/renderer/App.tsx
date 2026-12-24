import { createTheme, CssBaseline, useMediaQuery } from '@mui/material';
import { ThemeProvider } from '@mui/material/styles';
import { getCurrentWindow } from '@tauri-apps/api/window';
import React from 'react';
import './App.css';
import { useStore } from './hooks';
import Log from './Log';
import Main from './Main';
import { Preferences } from './Preferences';

export type ColorModeValues = 'light' | 'dark' | 'system';

/** The contents of the window, which depend on its label. */
function View() {
  const { label } = getCurrentWindow();

  // Log windows are log1, log2, etc.
  if (label.startsWith('log')) {
    return <Log logId={parseInt(label.slice(3), 10)} />;
  }

  switch (label) {
    case 'main':
      return <Main />;
    case 'preferences':
      return <Preferences />;
    default:
      return null;
  }
}

export default function App() {
  const [mode] = useStore<ColorModeValues>('interface.mode');
  const mediaMode = useMediaQuery('(prefers-color-scheme: dark)');

  const theme = React.useMemo(() => {
    let prefersDarkMode: boolean;
    if (mode === 'system') {
      prefersDarkMode = mediaMode;
    } else {
      prefersDarkMode = mode === 'dark';
    }

    return createTheme({
      palette: {
        mode: prefersDarkMode ? 'dark' : 'light',
        background: {
          default: prefersDarkMode ? '#37393E' : '#FFFFFF',
          paper: prefersDarkMode ? '#2F3136' : '#F2F3F5',
        },
        action: {
          boxBackground: prefersDarkMode ? '#40444B' : '#EBEDEF',
        },
        error: {
          dark: '#d32f2f',
          light: '#e57373',
          main: '#CC4B41',
        },
      },
      typography: {
        fontSize: 12,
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
        MuiTooltip: {
          defaultProps: {
            arrow: true,
          },
          styleOverrides: {
            tooltip: {
              fontSize: '12px',
              backgroundColor: prefersDarkMode ? '#18191C' : undefined,
            },
            arrow: {
              color: prefersDarkMode ? '#18191C' : undefined,
            },
          },
        },
        MuiTypography: {
          styleOverrides: {
            root: {
              WebkitUserSelect: 'none',
            },
          },
        },
        MuiIconButton: {
          defaultProps: {
            disableFocusRipple: true,
            disableRipple: true,
            disableTouchRipple: true,
          },
        },
        MuiRadio: {
          defaultProps: {
            disableFocusRipple: true,
            disableRipple: true,
            disableTouchRipple: true,
          },
        },
        MuiInput: { defaultProps: { spellCheck: false } },
        MuiButton: {
          styleOverrides: {
            root: {
              variants: [
                {
                  props: { variant: 'contained', color: 'primary' },
                  style: {
                    backgroundColor: prefersDarkMode ? '#5764EE' : '#5665F0',
                    color: '#ffffff',
                    '&:hover': {
                      backgroundColor: prefersDarkMode ? '#5764EE' : '#5665F0',
                    },
                  },
                },
              ],
            },
          },
        },
      },
    });
  }, [mode, mediaMode]);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <View />
    </ThemeProvider>
  );
}
