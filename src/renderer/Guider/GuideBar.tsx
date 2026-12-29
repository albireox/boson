/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: GuideBar.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Button,
  InputAdornment,
  Stack,
  TextField,
  Tooltip,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import { Camera, Play, Square } from 'lucide-react';
import React from 'react';
import { CommandButton, StatusBadge } from 'renderer/components';
import type { Keyword } from 'renderer/api';
import {
  useFeedback,
  useGfaExposure,
  useIsCurrent,
  useKeywords,
  useStore,
} from 'renderer/hooks';
import { areCamerasBusy } from 'renderer/gfaExposure';
import { isGuiding, isIdle, type Limits } from 'renderer/guiderStatus';
import { getNumber } from 'renderer/keywords';
import { getExposeCommand, getGuideCommand, STOP_COMMAND } from './commands';
import {
  type Badge,
  describeFit,
  describeStatus,
  getFieldOffset,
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

/** The state of the guider, and the buttons to expose and to guide. Always visible. */
export default function GuideBar() {
  const {
    'cherno.guider_status': lastStatus,
    'cherno.acquisition_valid': acquisitionValid,
    'cherno.guide_rms': guideRms,
    'cherno.astrometry_fit': astrometryFit,
    'cherno.offset': offset,
    'fliswarm.exposure_state': lastExposureState,
  } = useKeywords([
    'cherno.guider_status',
    'cherno.acquisition_valid',
    'cherno.guide_rms',
    'cherno.astrometry_fit',
    'cherno.offset',
    'fliswarm.exposure_state',
  ]);
  const { send } = useFeedback();
  const isCurrent = useIsCurrent();
  // With an old one it would not be possible to stop, or to start again.
  const status = isCurrent(lastStatus) ? lastStatus : undefined;
  const exposure = useGfaExposure();
  const exposureState = isCurrent(lastExposureState)
    ? lastExposureState
    : undefined;
  const getColor = (keyword: Keyword | undefined, badge: Badge) => ({
    ...badge,
    color: isCurrent(keyword) ? badge.color : undefined,
  });

  const [defaultTime] = useStore<number>('guider.exposureTime');
  // What the user typed, instead of the default. Kept if the window is reloaded.
  const [typedTime, setTypedTime] = React.useState(() =>
    sessionStorage.getItem(EXPOSURE_TIME_KEY)
  );
  const exposureTime = typedTime ?? `${defaultTime}`;
  const isValid = (parseNumber(exposureTime) ?? 0) > 0;

  // Until the guider reports that it has started, or the command fails.
  const statusId = status?.id ?? 0;
  const [startedAt, setStartedAt] = React.useState<number | null>(null);
  const isStarting = startedAt === statusId;

  const guiding = isGuiding(status);
  const [limits] = useStore<{ rms: Limits; fwhm: Limits }>('guider.limits');
  const { solved, rms, fwhm } = describeFit(
    acquisitionValid,
    guideRms,
    astrometryFit,
    limits
  );
  const numSolved = getNumber(astrometryFit, 1);
  const fieldOffset = getFieldOffset(offset);
  const { text, color } = describeStatus(status);

  const guide = async () => {
    setStartedAt(statusId);
    await send(getGuideCommand(exposureTime), { showFailure: true });
    setStartedAt(null);
  };

  return (
    <Stack
      direction='row'
      spacing={1.5}
      component='section'
      aria-label='Guide'
      sx={{
        flexShrink: 0,
        alignItems: 'center',
        // Enough for two rows of badges, so that the images do not move.
        minHeight: 68,
        px: 2,
        py: 1,
        borderBottom: 1,
        borderColor: guiding ? 'success.main' : 'divider',
        bgcolor: guiding
          ? (theme) => alpha(theme.palette.success.main, 0.1)
          : undefined,
      }}
    >
      <Stack
        direction='row'
        useFlexGap
        spacing={0.75}
        sx={{ flexGrow: 1, flexWrap: 'wrap', minWidth: 0 }}
      >
        <BadgeWithTooltip
          badge={{ text: guiding ? `Guiding: ${text}` : text, color }}
          title='Status of the guider'
        />
        {acquisitionValid && (
          <BadgeWithTooltip
            badge={getColor(
              acquisitionValid,
              solved
                ? {
                    text:
                      numSolved === undefined
                        ? 'Solved'
                        : `Solved ${numSolved}/6`,
                    color: 'success',
                  }
                : { text: 'Not solved', color: 'error' }
            )}
            title='Whether the last iteration was successful, and with how many cameras'
          />
        )}
        {rms && (
          <BadgeWithTooltip
            badge={getColor(guideRms, rms)}
            title='RMS of the last fit'
          />
        )}
        {fwhm && (
          <BadgeWithTooltip
            badge={getColor(astrometryFit, fwhm)}
            title='FWHM of the last fit'
          />
        )}
        {fieldOffset && (
          <BadgeWithTooltip
            badge={getColor(offset, {
              text: `Offset ${fieldOffset}`,
              color: 'warning',
            })}
            title='Offset in RA, declination, and position angle added with cherno offset'
          />
        )}
      </Stack>
      {/* The input has a label above, so align it with the buttons. */}
      <Stack
        direction='row'
        spacing={1.5}
        sx={{ flexShrink: 0, alignItems: 'flex-end' }}
      >
        <TextField
          label='Exposure time'
          value={exposureTime}
          onChange={(event) => {
            setTypedTime(event.target.value);
            sessionStorage.setItem(EXPOSURE_TIME_KEY, event.target.value);
          }}
          error={!isValid}
          disabled={guiding}
          sx={{ width: 100, flexShrink: 0 }}
          slotProps={{
            input: {
              endAdornment: <InputAdornment position='end'>s</InputAdornment>,
            },
          }}
        />
        <Stack direction='row' spacing={1} sx={{ flexShrink: 0 }}>
          <CommandButton
            tooltip='Take a single exposure, without guiding'
            startIcon={<Camera size={15} />}
            command={getExposeCommand(exposureTime)}
            disabled={
              guiding || areCamerasBusy(exposure, exposureState) || !isValid
            }
          >
            Expose
          </CommandButton>
          <Button
            variant='contained'
            startIcon={<Play size={14} />}
            disabled={guiding || isStarting || !isValid}
            onClick={() => void guide()}
          >
            Guide
          </Button>
          {/* Also if the status is not known, since it must always be possible to stop. */}
          <Button
            variant='contained'
            color='error'
            startIcon={<Square size={14} />}
            disabled={isIdle(status)}
            onClick={() => void send(STOP_COMMAND, { showFailure: true })}
          >
            Stop
          </Button>
        </Stack>
      </Stack>
    </Stack>
  );
}
