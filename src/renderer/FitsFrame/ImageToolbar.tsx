/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: ImageToolbar.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Divider, Stack } from '@mui/material';
import {
  COLORMAPS,
  type ColormapName,
  getColor,
  LIMITS,
  SCALES,
} from 'fits-viewer';
import {
  Contrast,
  Palette,
  RotateCcw,
  SunDim,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  BosonIconMenu,
  type BosonIconMenuProps,
  BosonMenuItem,
  HeaderIconButton,
} from 'renderer/components';
import { useStore } from 'renderer/hooks';

function getGradient(colormap: ColormapName) {
  const colors = Array.from(
    { length: 17 },
    (_, i) => `rgb(${getColor(colormap, i / 16).join(' ')})`
  );
  return `linear-gradient(to right, ${colors.join(', ')})`;
}

function ColormapPreview({ colormap }: { colormap: ColormapName }) {
  return (
    <Box
      component='span'
      sx={{
        display: 'inline-block',
        width: 56,
        height: 10,
        mr: 1.5,
        borderRadius: 0.5,
        background: getGradient(colormap),
      }}
    />
  );
}

interface OptionMenuProps<T> extends Omit<BosonIconMenuProps, 'children'> {
  param: string;
  options: readonly T[];
  getPreview?: (option: T) => React.ReactNode;
}

/** A menu to change a value of the configuration. */
function OptionMenu<T extends string>(props: OptionMenuProps<T>) {
  const { param, options, getPreview, ...rest } = props;
  const [value, setValue] = useStore<string>(param);
  return (
    <BosonIconMenu {...rest}>
      {options.map((option) => (
        <BosonMenuItem
          key={option}
          text={option}
          preview={getPreview?.(option)}
          checked={option === value}
          onSelect={setValue}
        />
      ))}
    </BosonIconMenu>
  );
}

export interface ImageToolbarProps {
  onZoom: (direction: 'in' | 'out') => void;
  onReset: () => void;
  /** The section of the configuration with the options. */
  section?: 'guider' | 'fvc';
}

/** The buttons that change how all the images, or the selected one, are shown. */
export default function ImageToolbar(props: ImageToolbarProps) {
  const { onZoom, onReset, section = 'guider' } = props;
  return (
    <Stack direction='row' sx={{ alignItems: 'center', flexShrink: 0 }}>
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
        label='Reset the zoom and contrast'
        onClick={onReset}
      />
      <Divider orientation='vertical' sx={{ height: 20, mx: 1 }} />
      <OptionMenu
        name='limits'
        label='Limits'
        Icon={SunDim}
        param={`${section}.scalelim`}
        options={LIMITS}
      />
      <OptionMenu
        name='scale'
        label='Scale'
        Icon={Contrast}
        param={`${section}.scale`}
        options={SCALES}
      />
      <OptionMenu
        name='colormap'
        label='Colour map'
        Icon={Palette}
        param={`${section}.colormap`}
        options={COLORMAPS}
        getPreview={(option) => <ColormapPreview colormap={option} />}
      />
    </Stack>
  );
}
