/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: ResetZoomButton.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { RotateCcw } from 'lucide-react';
import HeaderIconButton from './HeaderIconButton';

/** Over the top right corner of something that is zoomed. See `usePanZoom`. */
export default function ResetZoomButton({ onClick }: { onClick: () => void }) {
  return (
    <HeaderIconButton
      Icon={RotateCcw}
      label='Reset the zoom'
      onClick={onClick}
      sx={{
        position: 'absolute',
        top: 8,
        right: 8,
        border: 1,
        borderColor: 'divider',
        bgcolor: 'background.paper',
        '&:hover': { bgcolor: 'background.paper', color: 'text.primary' },
      }}
    />
  );
}
