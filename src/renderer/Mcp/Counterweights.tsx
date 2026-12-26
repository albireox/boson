/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Counterweights.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Stack, Typography } from '@mui/material';
import { Panel, Value } from 'renderer/components';
import { getToneColor } from 'renderer/components/ToneSwatch';
import { isProblem } from 'renderer/components/tones';
import { type Counterweight, MAX_COUNTERWEIGHT } from './status';

interface CounterweightsProps {
  counterweights: readonly Counterweight[];
}

export default function Counterweights(props: CounterweightsProps) {
  const { counterweights } = props;
  const limits = counterweights.filter(({ tone }) => isProblem(tone));

  return (
    <Panel
      title='Counterweights'
      note={limits.map(({ id, text }) => `${id}: ${text}`).join(', ')}
    >
      <Stack spacing={0.5}>
        {counterweights.map(({ id, position, tone, text }) => (
          <Stack
            key={id}
            direction='row'
            spacing={1.25}
            title={`Counterweight ${id}: ${text}`}
            sx={{ alignItems: 'center' }}
          >
            <Typography variant='body2' color='textSecondary'>
              {id}
            </Typography>
            <Box
              sx={{
                position: 'relative',
                flexGrow: 1,
                height: 8,
                border: 1,
                borderColor: 'divider',
                borderRadius: 1,
                bgcolor: 'background.default',
              }}
            >
              {position !== undefined && (
                <Box
                  sx={(theme) => ({
                    position: 'absolute',
                    top: -4,
                    left: `${(Math.min(Math.max(position / MAX_COUNTERWEIGHT, 0), 1) * 100).toFixed(1)}%`,
                    width: 5,
                    height: 14,
                    ml: '-2.5px',
                    borderRadius: 0.5,
                    bgcolor: isProblem(tone)
                      ? getToneColor(theme, tone)
                      : 'text.primary',
                  })}
                />
              )}
            </Box>
            <Value
              severity={isProblem(tone) ? tone : undefined}
              sx={{ width: 34, textAlign: 'right' }}
            >
              {position ?? '?'}
            </Value>
          </Stack>
        ))}
      </Stack>
    </Panel>
  );
}
