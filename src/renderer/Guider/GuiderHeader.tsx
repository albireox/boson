/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: GuiderHeader.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Divider, LinearProgress, Typography } from '@mui/material';
import {
  Contrast,
  ExternalLink,
  Maximize,
  Palette,
  RotateCcw,
  SunDim,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import React from 'react';
import { openInDs9 } from 'renderer/api';
import {
  BosonHeader,
  BosonIconMenu,
  type BosonIconMenuProps,
  BosonMenuItem,
  HeaderIconButton,
} from 'renderer/components';
import {
  useFeedback,
  useKeyword,
  useKeywordListener,
  useStore,
} from 'renderer/hooks';
import type { Js9FrameHandle } from 'renderer/Js9';
import { type Exposure, getExposureNumber, updateExposure } from './logic';

// These are the names used by JS9.
const LIMITS = ['zscale', 'dataminmax'];
const SCALES = [
  'linear',
  'log',
  'histeq',
  'power',
  'sqrt',
  'squared',
  'asinh',
  'sinh',
];
const COLORMAPS = [
  'grey',
  'heat',
  'cool',
  'viridis',
  'magma',
  'red',
  'green',
  'blue',
];

interface OptionMenuProps extends Omit<BosonIconMenuProps, 'children'> {
  param: string;
  options: string[];
}

/** A menu to change a value of the configuration. */
function OptionMenu({ param, options, ...rest }: OptionMenuProps) {
  const [value, setValue] = useStore<string>(param);
  return (
    <BosonIconMenu {...rest}>
      {options.map((option) => (
        <BosonMenuItem
          key={option}
          text={option}
          checked={option === value}
          onSelect={setValue}
        />
      ))}
    </BosonIconMenu>
  );
}

function ExposureNumber() {
  const number = getExposureNumber(useKeyword('fliswarm.filename_bundle'));
  return (
    <Typography variant='button' noWrap>
      Exposure{' '}
      <Box component='span' sx={{ color: 'text.secondary' }}>
        #{number ?? '?'}
      </Box>
    </Typography>
  );
}

function ExposureProgress() {
  const [exposure, setExposure] = React.useState<Exposure>({ phase: 'idle' });
  const [now, setNow] = React.useState(0);
  const isIntegrating = exposure.phase === 'integrating';

  useKeywordListener(['fliswarm.exposure_state'], (keyword) => {
    setNow(Date.now());
    setExposure((current) => updateExposure(current, keyword));
  });

  React.useEffect(() => {
    if (!isIntegrating) return undefined;
    const interval = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(interval);
  }, [isIntegrating]);

  if (exposure.phase !== 'integrating') {
    return exposure.phase === 'reading' ? (
      <LinearProgress aria-label='Reading' />
    ) : null;
  }

  const elapsed = (now - exposure.start) / 1000;
  return (
    <LinearProgress
      aria-label='Exposing'
      variant='determinate'
      value={Math.max(0, Math.min(100, (elapsed / exposure.duration) * 100))}
    />
  );
}

export interface GuiderHeaderProps {
  onZoom: (direction: Parameters<Js9FrameHandle['zoom']>[0]) => void;
  onReset: () => void;
  /** The image of the selected camera, if there is one. */
  selectedPath: string | null;
}

export default function GuiderHeader(props: GuiderHeaderProps) {
  const { onZoom, onReset, selectedPath } = props;
  const { showError } = useFeedback();

  const handleDs9 = () => {
    if (selectedPath) openInDs9(selectedPath).catch(showError);
    else showError('Select an image to open it in DS9');
  };

  return (
    <BosonHeader>
      <ExposureNumber />
      <Box sx={{ flexGrow: 1, px: 3 }}>
        <ExposureProgress />
      </Box>
      <HeaderIconButton
        Icon={Maximize}
        label='Zoom to fit'
        onClick={() => onZoom('toFit')}
      />
      <HeaderIconButton
        Icon={ZoomOut}
        label='Zoom out'
        onClick={() => onZoom('out')}
      />
      <HeaderIconButton
        Icon={ZoomIn}
        label='Zoom in'
        onClick={() => onZoom('in')}
      />
      <HeaderIconButton
        Icon={RotateCcw}
        label='Reset the images'
        onClick={onReset}
      />
      <Divider orientation='vertical' sx={{ height: 20 }} />
      <OptionMenu
        name='limits'
        label='Limits'
        Icon={SunDim}
        param='guider.scalelim'
        options={LIMITS}
      />
      <OptionMenu
        name='scale'
        label='Scale'
        Icon={Contrast}
        param='guider.scale'
        options={SCALES}
      />
      <OptionMenu
        name='colormap'
        label='Colour map'
        Icon={Palette}
        param='guider.colormap'
        options={COLORMAPS}
      />
      <Divider orientation='vertical' sx={{ height: 20 }} />
      <HeaderIconButton
        Icon={ExternalLink}
        label='Open in DS9'
        onClick={handleDs9}
      />
    </BosonHeader>
  );
}
