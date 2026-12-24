/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: ExposeRow.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, InputAdornment, Stack, TextField, Tooltip } from '@mui/material';
import { Camera } from 'lucide-react';
import React from 'react';
import {
  CommandButton,
  CommandIconButton,
  StatusBadge,
} from 'renderer/components';
import { useKeywords } from 'renderer/hooks';
import AxesSelector from './AxesSelector';
import {
  areCamerasBusy,
  type Badge,
  describeFit,
  describeStatus,
  isGuiding,
  parseNumber,
} from './logic';

const EXPOSURE_TIME_KEY = 'exposureTime';

function BadgeWithTooltip({ badge, title }: { badge: Badge; title: string }) {
  return (
    <Tooltip title={title}>
      <span>
        <StatusBadge {...badge} />
      </span>
    </Tooltip>
  );
}

/** The state of the guider, and the buttons to expose and to guide. */
export default function ExposeRow() {
  const {
    'cherno.guider_status': status,
    'cherno.acquisition_valid': acquisitionValid,
    'cherno.guide_rms': guideRms,
    'cherno.astrometry_fit': astrometryFit,
    'fliswarm.exposure_state': exposureState,
  } = useKeywords([
    'cherno.guider_status',
    'cherno.acquisition_valid',
    'cherno.guide_rms',
    'cherno.astrometry_fit',
    'fliswarm.exposure_state',
  ]);

  // The window reloads itself periodically, and that must not change it.
  const [exposureTime, setExposureTime] = React.useState(
    () => sessionStorage.getItem(EXPOSURE_TIME_KEY) ?? '15'
  );
  const isValid = (parseNumber(exposureTime) ?? 0) > 0;

  const { solved, rms, fwhm } = describeFit(
    acquisitionValid,
    guideRms,
    astrometryFit
  );
  const guiding = isGuiding(status);

  return (
    <Stack direction='row' spacing={1.5} sx={{ alignItems: 'center' }}>
      <AxesSelector />
      <Stack direction='row' spacing={0.5}>
        <BadgeWithTooltip
          badge={describeStatus(status)}
          title='Status of the guider'
        />
        {acquisitionValid && (
          <BadgeWithTooltip
            badge={
              solved
                ? { text: 'Solved', color: 'success' }
                : { text: 'Not solved', color: 'error' }
            }
            title='Whether the last iteration was successful'
          />
        )}
        {rms && <BadgeWithTooltip badge={rms} title='RMS of the last fit' />}
        {fwhm && <BadgeWithTooltip badge={fwhm} title='FWHM of the last fit' />}
      </Stack>
      <Box sx={{ flexGrow: 1 }} />
      <TextField
        value={exposureTime}
        onChange={(event) => {
          setExposureTime(event.target.value);
          sessionStorage.setItem(EXPOSURE_TIME_KEY, event.target.value);
        }}
        error={!isValid}
        sx={{ width: 100 }}
        slotProps={{
          htmlInput: { 'aria-label': 'Exposure time' },
          input: {
            endAdornment: <InputAdornment position='end'>s</InputAdornment>,
          },
        }}
      />
      <CommandIconButton
        Icon={Camera}
        label='Take a single exposure'
        command={`fliswarm talk -c gfa expose ${exposureTime}`}
        disabled={areCamerasBusy(exposureState) || !isValid}
      />
      <CommandButton
        variant='contained'
        command={`cherno guide -t ${exposureTime}`}
        abortCommand='cherno stop'
        isRunning={guiding}
        runningTooltip='Stop guiding'
        // It must always be possible to stop.
        disabled={!guiding && !isValid}
      >
        Guide
      </CommandButton>
    </Stack>
  );
}
