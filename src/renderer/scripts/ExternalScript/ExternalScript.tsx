/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: ExternalScript.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Alert, Box } from '@mui/material';
import { getCurrentWindow } from '@tauri-apps/api/window';
import type { Script } from 'boson-script';
import React from 'react';
import { getScriptInfo, type ScriptInfo } from 'renderer/api';
import { BosonHeader, WindowTitle } from 'renderer/components';
import ScriptWindow from 'renderer/scripts/ScriptWindow';
import { type Settings, useSettings } from 'renderer/scripts/settings';
import loadScript from './loadScript';

const NO_SETTINGS: Settings = {};

interface LoadedScript {
  info: ScriptInfo;
  script: Script;
}

/** The window of an external script. See `packages/boson-script`. */
export default function ExternalScript() {
  const [loaded, setLoaded] = React.useState<LoadedScript | null>(null);
  const [error, setError] = React.useState('');
  const { label } = getCurrentWindow();
  const settings = useSettings(label, loaded?.info.settings ?? NO_SETTINGS);

  React.useEffect(() => {
    getScriptInfo()
      .then(async (info) => {
        setLoaded({ info, script: await loadScript(label, info) });
      })
      .catch((reason: unknown) => {
        setError(reason instanceof Error ? reason.message : String(reason));
      });
  }, [label]);

  return (
    <Box
      component='main'
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        overflow: 'hidden',
      }}
    >
      {loaded ? (
        <ScriptWindow
          name={loaded.info.name}
          observatories={loaded.info.observatories}
          script={loaded.script}
          settings={settings}
        />
      ) : (
        <>
          <BosonHeader>
            <WindowTitle>External script</WindowTitle>
          </BosonHeader>
          {error && (
            <Alert severity='error' sx={{ m: 2 }}>
              The script could not be loaded: {error}
            </Alert>
          )}
        </>
      )}
    </Box>
  );
}
