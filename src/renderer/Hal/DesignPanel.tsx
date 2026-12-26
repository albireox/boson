/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: DesignPanel.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Button, Stack, TextField, Tooltip, Typography } from '@mui/material';
import { ListPlus } from 'lucide-react';
import React from 'react';
import { StatusBadge } from 'renderer/components';
import {
  formatLoadedId,
  getConfigurationId,
  NOT_APPLICABLE,
} from 'renderer/fpsStatus';
import {
  useFeedback,
  useIsCurrent,
  useIsExposing,
  useKeyword,
} from 'renderer/hooks';
import { getLoadDesignCommand } from './commands';
import PreloadedDesign from './PreloadedDesign';
import Section from './Section';

export default function DesignPanel() {
  const configuration = useKeyword('jaeger.configuration_loaded');
  const design = formatLoadedId(configuration, 'design');
  const designId = /^\d+$/.test(design) ? design : '';
  const cloned = Boolean(configuration?.values[9]);
  const current = useIsCurrent()(configuration);

  // What the user is typing, discarded when a new configuration is loaded.
  const [draft, setDraft] = React.useState<{
    id: number | undefined;
    text: string;
  } | null>(null);
  const editing = draft !== null && draft.id === configuration?.id;
  const value = editing ? draft.text : designId;
  const loadsNext = value.trim() === '';

  const [running, setRunning] = React.useState<'load' | 'preload' | null>(null);
  const [failed, setFailed] = React.useState(false);
  const exposing = useIsExposing();
  const { confirm, send, showError } = useFeedback();

  const run = async (name: 'load' | 'preload', command: string) => {
    setRunning(name);
    setFailed(false);
    setFailed(!(await send(command)));
    setRunning(null);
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
        message: `Do you want to load ${loadsNext ? 'the next design in the queue' : `design ${value.trim()}`} anyway?`,
        accept: 'Load',
      });
      if (!accepted) return;
    }
    await run('load', command);
  };

  const color = failed
    ? 'error.main'
    : configuration && !current && !editing
      ? 'text.disabled'
      : getConfigurationId(configuration) === undefined
        ? 'warning.main'
        : 'text.primary';

  return (
    <Section
      title='Design'
      controls={
        <>
          <Stack
            direction='row'
            spacing={1}
            onBlur={({ currentTarget, target, relatedTarget }) => {
              // Not when going to the button, or to another window.
              if (currentTarget.contains(relatedTarget)) return;
              if (document.activeElement === target) return;
              setDraft(null);
            }}
          >
            <TextField
              value={value}
              // Not a value, so that the button loads the next design.
              placeholder={
                design === NOT_APPLICABLE ? NOT_APPLICABLE : undefined
              }
              onChange={(event) =>
                setDraft({ id: configuration?.id, text: event.target.value })
              }
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !running) void load();
              }}
              slotProps={{
                htmlInput: { 'aria-label': 'Design', inputMode: 'numeric' },
              }}
              sx={{ width: 90, '& input': { color } }}
            />
            <Tooltip
              title={loadsNext ? 'Load the next design in the queue' : ''}
            >
              <span>
                <Button
                  variant={editing ? 'contained' : 'outlined'}
                  disabled={running !== null}
                  loading={running === 'load'}
                  // Keep the focus in the input, which otherwise would lose what was typed.
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => void load()}
                >
                  Load
                </Button>
              </span>
            </Tooltip>
          </Stack>
          <Typography
            variant='caption'
            sx={{ color: current ? 'text.secondary' : 'text.disabled' }}
          >
            Config. {formatLoadedId(configuration, 'configuration')} · Field{' '}
            {formatLoadedId(configuration, 'field')}
          </Typography>
          {cloned && (
            <StatusBadge
              text='Cloned'
              color={current ? 'warning' : undefined}
            />
          )}
        </>
      }
      actions={
        <Tooltip title='Preload the next design in the queue'>
          <span>
            <Button
              startIcon={<ListPlus size={16} />}
              disabled={running !== null}
              loading={running === 'preload'}
              loadingPosition='start'
              onClick={() =>
                void run('preload', 'jaeger configuration preload')
              }
            >
              Preload next
            </Button>
          </span>
        </Tooltip>
      }
    >
      <PreloadedDesign />
    </Section>
  );
}
