/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: FpsStatus.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box } from '@mui/material';
import { StatusBadge, type StatusColor } from 'renderer/components';
import type { FpsState } from 'renderer/fpsStatus';

const STATES: Record<FpsState, { text: string; color?: StatusColor }> = {
  locked: { text: 'FPS is locked', color: 'error' },
  moving: { text: 'FPS is moving', color: 'warning' },
  folded: { text: 'FPS is folded', color: 'success' },
  configured: { text: 'FPS is configured' },
};

export default function FpsStatus({ state }: { state: FpsState }) {
  return (
    <Box
      role='status'
      sx={{
        position: 'absolute',
        right: 16,
        bottom: 16,
        zIndex: 5,
        display: 'flex',
      }}
    >
      <StatusBadge {...STATES[state]} isFloating />
    </Box>
  );
}
