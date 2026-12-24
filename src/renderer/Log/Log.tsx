/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-11
 *  @Filename: Log.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Stack } from '@mui/material';
import * as React from 'react';
import { useStore } from 'renderer/hooks';
import { store } from 'renderer/api';
import type { ViewportRefType } from '.';

import CommandInput from './CommandInput';
import LogConfigContext, {
  type ConfigIface,
  createLogConfig,
  defaultLogConfig,
} from './Context';
import LogHeader from './Header/LogHeader';
import { useReceiveReplies } from './replies';
import MessageViewport from './Viewports/MessageViewport';

interface StoredConfigIface {
  actors: string[];
  codes: string[];
}

function parseStoredConfig(sConfig?: StoredConfigIface) {
  if (!sConfig) return {};

  return {
    actors: new Set(sConfig.actors),
    codes: new Set(sConfig.codes),
  };
}

export interface LogProps {
  logId: number;
}

export default function Log(props: LogProps) {
  const { logId } = props;

  useReceiveReplies();

  const [saveState] = useStore<boolean>('log.saveState');
  const [storedConfig] = useStore<StoredConfigIface | undefined>(
    `log.config.${logId}`
  );

  const [wrap] = useStore<boolean>('log.wrap');
  const [highlightCommands] = useStore<string>('log.highlightCommands');

  const initialConfig = {
    ...defaultLogConfig,
    ...parseStoredConfig(storedConfig),
    wrap,
  };

  const [config, setConfig] = React.useState<ConfigIface>(initialConfig);

  const logConfig = createLogConfig(config, setConfig);

  const viewportRef = React.useRef<ViewportRefType>(null);

  React.useEffect(() => {
    // We want the active windows to change their highlighting if
    // highlightCommands changes.
    setConfig((current) => ({ ...current, highlightCommands }));
  }, [highlightCommands]);

  React.useEffect(() => {
    if (!saveState) return;

    const toStoreConfig = {
      actors: Array.from(config.actors),
      codes: Array.from(config.codes),
    };

    store.set(`log.config.${logId}`, toStoreConfig);
  }, [saveState, config, logId]);

  return (
    <Box
      component='main'
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        width: '100%',
        overflow: 'hidden',
      }}
    >
      <LogConfigContext.Provider value={logConfig}>
        <LogHeader logId={logId} viewportRef={viewportRef} />
        <Stack
          direction='column'
          spacing={1.5}
          sx={{
            flexGrow: 1,
            minHeight: 0,
            px: 2,
            pt: 1,
            pb: 2,
            overflow: 'hidden',
          }}
        >
          <MessageViewport ref={viewportRef} />
          <CommandInput viewportRef={viewportRef} />
        </Stack>
      </LogConfigContext.Provider>
    </Box>
  );
}
