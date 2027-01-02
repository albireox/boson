import { Box, CssBaseline, useMediaQuery } from '@mui/material';
import { ThemeProvider } from '@mui/material/styles';
import { getCurrentWindow } from '@tauri-apps/api/window';
import React from 'react';
import Chat from './Chat';
import { ErrorBoundary, FeedbackProvider } from './components';
import { useStore } from './hooks';
import Log from './Log';
import Main from './Main';
import { Preferences } from './Preferences';
import { createBosonTheme } from './theme';

export type ColorMode = 'light' | 'dark' | 'system';

// Loaded only in the windows that need them. The names are those of the windows in
// src-tauri/src/windows.rs.
const WINDOWS: Record<string, React.ComponentType> = {
  FPS: React.lazy(() => import('./Fps')),
  HAL: React.lazy(() => import('./Hal')),
  alerts: React.lazy(() => import('./Alerts')),
  altitude_calculator: React.lazy(() => import('./scripts/AltitudeCalculator')),
  angle_converter: React.lazy(() => import('./scripts/AngleConverter')),
  apogee: React.lazy(() => import('./Apogee')),
  apogee_dark: React.lazy(() => import('./scripts/ApogeeDark')),
  axis_error: React.lazy(() => import('./AxisError')),
  boss: React.lazy(() => import('./Boss')),
  boss_calibrations: React.lazy(() => import('./scripts/BossCalibrations')),
  bossmonitor: React.lazy(() => import('./BossMonitor')),
  chat: Chat,
  collimate: React.lazy(() => import('./Collimate')),
  configuration: React.lazy(() => import('./Configuration')),
  ephemeris: React.lazy(() => import('./Ephemeris')),
  fiducials: React.lazy(() => import('./Fiducials')),
  focus_plot: React.lazy(() => import('./FocusPlot')),
  function_log: React.lazy(() => import('./scripts/LogFunction')),
  fvc: React.lazy(() => import('./Fvc')),
  gfa_focus_sweep: React.lazy(() => import('./scripts/GfaFocusSweep')),
  guide_monitor: React.lazy(() => import('./GuideMonitor')),
  guider: React.lazy(() => import('./Guider')),
  interlocks: React.lazy(() => import('./Interlocks')),
  keywords: React.lazy(() => import('./KeywordViewer')),
  lamps: React.lazy(() => import('./Lamps')),
  loop_commands: React.lazy(() => import('./scripts/LoopCommands')),
  main: Main,
  mcp: React.lazy(() => import('./Mcp')),
  mirrorstatus: React.lazy(() => import('./MirrorStatus')),
  preferences: Preferences,
  signals: React.lazy(() => import('./Signals')),
  slew: React.lazy(() => import('./Slew')),
  snapshots: React.lazy(() => import('./Snapshots')),
  startup_status: React.lazy(() => import('./scripts/StartupStatus')),
  status: React.lazy(() => import('./Status')),
  telescope_controls: React.lazy(() => import('./TelescopeControls')),
  test_actors: React.lazy(() => import('./scripts/TestActors')),
  versions: React.lazy(() => import('./scripts/Versions')),
  weather: React.lazy(() => import('./Weather')),
};

const ExternalScript = React.lazy(() => import('./scripts/ExternalScript'));

/** The contents of the window, which depend on its label. */
function View() {
  const { label } = getCurrentWindow();

  // Log windows are log1, log2, etc.
  if (/^log\d+$/.test(label)) {
    return <Log logId={parseInt(label.slice(3), 10)} />;
  }

  // Those of the external scripts are script-<id>.
  const Window = label.startsWith('script-') ? ExternalScript : WINDOWS[label];
  return (
    <React.Suspense fallback={null}>
      <Window />
    </React.Suspense>
  );
}

export default function App() {
  const [mode] = useStore<ColorMode>('interface.mode');
  const mediaMode = useMediaQuery('(prefers-color-scheme: dark)');

  const systemMode = mediaMode ? 'dark' : 'light';
  const themeMode = mode === 'system' ? systemMode : mode;
  // Each mode has its own.
  const [themeId] = useStore<string>(`interface.themes.${themeMode}`);
  const theme = React.useMemo(
    () => createBosonTheme(themeMode, themeId),
    [themeMode, themeId]
  );

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline enableColorScheme />
      {/* Allows to move the window from its top, since there may not be a title bar. */}
      <Box
        data-tauri-drag-region
        sx={{ position: 'fixed', top: 0, width: '100%', height: 30, zIndex: 0 }}
      />
      <FeedbackProvider>
        <ErrorBoundary>
          <View />
        </ErrorBoundary>
      </FeedbackProvider>
    </ThemeProvider>
  );
}
