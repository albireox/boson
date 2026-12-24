/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: PreloadedBanner.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Button, Paper, Stack, Typography } from '@mui/material';
import { X } from 'lucide-react';
import { HeaderIconButton } from 'renderer/components';
import { useFeedback, useIsExposing, useKeywords } from 'renderer/hooks';
import { getNumber } from 'renderer/keywords';

export default function PreloadedBanner() {
  const keywords = useKeywords([
    'jaeger.design_preloaded',
    'jaeger.preloaded_is_cloned',
  ]);
  const design = getNumber(keywords['jaeger.design_preloaded']) ?? 0;
  const cloned = Boolean(keywords['jaeger.preloaded_is_cloned']?.values[0]);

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
    await send('jaeger configuration load --from-preloaded');
  };

  return (
    <Paper variant='outlined' sx={{ flexShrink: 0, px: 2, py: 1 }}>
      <Stack direction='row' spacing={1} sx={{ alignItems: 'center' }}>
        <Typography variant='body1' sx={{ flexGrow: 1 }}>
          Design {design}
          {cloned && ' (CLONED)'} has been preloaded.
        </Typography>
        <Button size='small' onClick={() => void load()}>
          Load
        </Button>
        <HeaderIconButton
          Icon={X}
          label='Clear preloaded design'
          onClick={() => void send('jaeger configuration preload --clear')}
        />
      </Stack>
    </Paper>
  );
}
