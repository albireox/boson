/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: DesignPanel.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Box,
  Chip,
  CircularProgress,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { RefreshCw } from 'lucide-react';
import React from 'react';
import { HeaderIconButton } from 'renderer/components';
import { useFeedback, useIsExposing, useKeyword } from 'renderer/hooks';
import { getString } from 'renderer/keywords';
import { getLoadDesignCommand } from './commands';

export default function DesignPanel() {
  const configuration = useKeyword('jaeger.configuration_loaded');
  const configurationId = getString(configuration, 0);
  const designId = getString(configuration, 1);
  const fieldId = getString(configuration, 2);
  const cloned = Boolean(configuration?.values[9]);

  // What the user is typing, discarded when a new configuration is loaded.
  const [draft, setDraft] = React.useState<{
    id: number | undefined;
    text: string;
  } | null>(null);
  const editing = draft !== null && draft.id === configuration?.id;
  const value = editing ? draft.text : (designId ?? '');

  const [loading, setLoading] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const exposing = useIsExposing();
  const { confirm, send, showError } = useFeedback();

  const run = async (command: string) => {
    setLoading(true);
    setFailed(false);
    setFailed(!(await send(command)));
    setLoading(false);
  };

  const load = async () => {
    const command = getLoadDesignCommand(value);
    if (!command) {
      showError('The design must be a number. Nothing has been sent.');
      return;
    }
    if (exposing) {
      const accepted = await confirm({
        title: 'An exposure is running',
        message: `Do you want to load design ${value.trim()} anyway?`,
        accept: 'Load',
      });
      if (!accepted) return;
    }
    await run(command);
  };

  const color = failed
    ? 'error.main'
    : configurationId === undefined || Number(configurationId) < 0
      ? 'warning.main'
      : 'text.primary';

  return (
    <Stack
      direction='row'
      spacing={2}
      sx={{ alignItems: 'flex-end', flexShrink: 0 }}
    >
      <TextField
        label='Design'
        value={value}
        placeholder='—'
        onChange={(event) =>
          setDraft({ id: configuration?.id, text: event.target.value })
        }
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !loading) void load();
        }}
        onBlur={() => setDraft(null)}
        slotProps={{ htmlInput: { inputMode: 'numeric' } }}
        sx={{ width: 130, '& input': { color } }}
      />
      <Stack sx={{ flexGrow: 1, minWidth: 0 }}>
        <Typography variant='caption' color='text.secondary'>
          Configuration {configurationId ?? '—'}
        </Typography>
        <Typography variant='caption' color='text.secondary'>
          Field {fieldId ?? '—'}
        </Typography>
      </Stack>
      {cloned && <Chip label='Cloned' color='warning' />}
      <Box sx={{ display: 'flex', justifyContent: 'center', width: 32 }}>
        {loading ? (
          <CircularProgress size={20} color='inherit' />
        ) : (
          <HeaderIconButton
            Icon={RefreshCw}
            label='Preload from queue'
            onClick={() => void run('jaeger configuration preload')}
          />
        )}
      </Box>
    </Stack>
  );
}
