import { Box, CssBaseline, useMediaQuery } from '@mui/material';
import { ThemeProvider } from '@mui/material/styles';
import { getCurrentWindow } from '@tauri-apps/api/window';
import React from 'react';
import { useStore } from './hooks';
import Log from './Log';
import Main from './Main';
import { Preferences } from './Preferences';
import { createBosonTheme } from './theme';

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

  const systemMode = mediaMode ? 'dark' : 'light';
  const themeMode = mode === 'system' ? systemMode : mode;
  const theme = React.useMemo(() => createBosonTheme(themeMode), [themeMode]);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline enableColorScheme />
      {/* Allows to move the window from its top, since there may not be a title bar. */}
      <Box
        data-tauri-drag-region
        sx={{ position: 'fixed', top: 0, width: '100%', height: 30, zIndex: 0 }}
      />
      <View />
    </ThemeProvider>
  );
}
