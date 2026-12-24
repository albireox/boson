/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Header.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, LinearProgress, Stack, Typography } from '@mui/material';
import {
  Aperture,
  CircleDot,
  Contrast,
  Maximize,
  Palette,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import React from 'react';
import type { Keyword } from 'renderer/api';
import {
  BosonHeader,
  BosonIconMenu,
  BosonMenuItem,
  HeaderIconButton,
} from 'renderer/Components';
import { useKeywordListener, useStore } from 'renderer/hooks';
import { getExposureNumber, NO_EXPOSURE, updateExposure } from './values';

function Progress() {
  const [exposure, setExposure] = React.useState(NO_EXPOSURE);
  const [now, setNow] = React.useState(() => Date.now());

  useKeywordListener(['fliswarm.exposure_state'], (keyword) =>
    setExposure((previous) => updateExposure(previous, keyword))
  );

  const integrating = exposure.phase === 'integrating';
  React.useEffect(() => {
    if (!integrating) return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(timer);
  }, [integrating]);

  const elapsed = Math.max(0, now - exposure.start) / 1000;

  return (
    <Box sx={{ flexGrow: 1, minWidth: 0 }}>
      {exposure.phase !== 'idle' && (
        <LinearProgress
          aria-label='Exposure progress'
          variant={
            integrating && exposure.seenIdle && exposure.duration > 0
              ? 'determinate'
              : 'indeterminate'
          }
          value={Math.min(100, (elapsed / exposure.duration) * 100) || 0}
        />
      )}
    </Box>
  );
}

interface OptionMenuProps {
  storeKey: string;
  label: string;
  Icon: typeof Palette;
  options: string[];
}

function OptionMenu({ storeKey, label, Icon, options }: OptionMenuProps) {
  const [value, setValue] = useStore<string>(storeKey);

  return (
    <BosonIconMenu name={storeKey} label={label} Icon={Icon}>
      {options.map((option) => (
        <BosonMenuItem
          key={option}
          text={option}
          checked={value === option}
          onSelect={setValue}
        />
      ))}
    </BosonIconMenu>
  );
}

interface HeaderProps {
  bundle: Keyword | undefined;
  onZoom: (direction: 'in' | 'out' | 'toFit') => void;
  onReset: () => void;
  onOpenInDS9: () => void;
}

export default function Header(props: HeaderProps) {
  const number = getExposureNumber(props.bundle);

  return (
    <BosonHeader>
      {number !== 0 && (
        <Typography variant='caption' noWrap sx={{ flexShrink: 0 }}>
          <Box component='span' sx={{ display: { xs: 'none', sm: 'inline' } }}>
            Exposure{' '}
          </Box>
          #{number ?? '?'}
        </Typography>
      )}
      <Progress />
      <Stack direction='row'>
        <HeaderIconButton
          Icon={Maximize}
          label='Zoom to fit'
          onClick={() => props.onZoom('toFit')}
        />
        <HeaderIconButton
          Icon={ZoomOut}
          label='Zoom out'
          onClick={() => props.onZoom('out')}
        />
        <HeaderIconButton
          Icon={ZoomIn}
          label='Zoom in'
          onClick={() => props.onZoom('in')}
        />
        <HeaderIconButton
          Icon={RotateCcw}
          label='Reset all'
          onClick={props.onReset}
        />
        <OptionMenu
          storeKey='guider.scalelim'
          label='Scale limits'
          Icon={CircleDot}
          options={['zscale', 'dataminmax']}
        />
        <OptionMenu
          storeKey='guider.scale'
          label='Scale'
          Icon={Contrast}
          options={[
            'linear',
            'log',
            'histeq',
            'power',
            'sqrt',
            'squared',
            'asinh',
            'sinh',
          ]}
        />
        <OptionMenu
          storeKey='guider.colormap'
          label='Colormap'
          Icon={Palette}
          options={[
            'grey',
            'heat',
            'cool',
            'viridis',
            'magma',
            'red',
            'green',
            'blue',
          ]}
        />
        <HeaderIconButton
          Icon={Aperture}
          label='Open in DS9'
          onClick={props.onOpenInDS9}
        />
      </Stack>
    </BosonHeader>
  );
}
