/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: PreloadedDesign.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Button, Stack, Typography } from '@mui/material';
import React from 'react';
import { StatusBadge } from 'renderer/components';
import { useFeedback, useIsExposing, useKeywords } from 'renderer/hooks';
import { getNumber } from 'renderer/keywords';

/** The design that has been preloaded, if any, and the buttons to load or clear it. */
export default function PreloadedDesign() {
  const keywords = useKeywords([
    'jaeger.design_preloaded',
    'jaeger.preloaded_is_cloned',
  ]);
  const design = getNumber(keywords['jaeger.design_preloaded']) ?? 0;
  const cloned = Boolean(keywords['jaeger.preloaded_is_cloned']?.values[0]);

  const [isLoading, setIsLoading] = React.useState(false);
  const exposing = useIsExposing();
  const { confirm, send } = useFeedback();

  if (design <= 0) return null;

  const load = async () => {
    if (exposing) {
      const accepted = await confirm({
        title: 'An exposure is running',
        message: 'Do you want to load the preloaded design anyway?',
        accept: 'Load',
      });
      if (!accepted) return;
    }
    setIsLoading(true);
    await send('jaeger configuration load --from-preloaded', {
      showFailure: true,
    });
    setIsLoading(false);
  };

  return (
    <Stack
      direction='row'
      spacing={1}
      sx={{
        alignItems: 'center',
        pt: 1.25,
        borderTop: 1,
        borderColor: 'divider',
      }}
    >
      <Typography variant='body1'>
        Design {design} has been preloaded
      </Typography>
      {cloned && <StatusBadge text='Cloned' color='warning' />}
      <Stack
        direction='row'
        spacing={1}
        sx={{ flexGrow: 1, justifyContent: 'flex-end' }}
      >
        <Button
          disabled={isLoading}
          onClick={() =>
            void send('jaeger configuration preload --clear', {
              showFailure: true,
            })
          }
        >
          Clear
        </Button>
        <Button
          variant='contained'
          loading={isLoading}
          onClick={() => void load()}
        >
          Load preloaded
        </Button>
      </Stack>
    </Stack>
  );
}
