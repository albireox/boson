/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-28
 *  @Filename: GfaFocusSweep.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// Changes the focus of the secondary, measures the FWHM with the guide cameras in each
// position, and finds the best one. Based on Focus Sweep, a script of STUI, and copied from
// boson-scripts, where it was only for LCO.

import { Box } from '@mui/material';
import type { Script } from 'boson-script';
import React from 'react';
import { Field, Panel, Value } from 'renderer/components';
import { getSecFocusKeyword } from 'renderer/FocusPlot/focus';
import { useIsCurrent, useKeywords, useObservatory } from 'renderer/hooks';
import ScriptWindow from 'renderer/scripts/ScriptWindow';
import { getFwhm } from './fit';
import runSweep, {
  FOCUS_DATA,
  getFocus,
  GUIDER_STATUS,
  isGuiderIdle,
  RUNNING_MACROS,
  type SweepOptions,
} from './sweep';

const NO_VALUES: readonly unknown[] = [];

function Status() {
  const secFocusName = getSecFocusKeyword(useObservatory());
  const isCurrent = useIsCurrent();
  const keywords = useKeywords([secFocusName, GUIDER_STATUS, FOCUS_DATA]);
  const getValues = (name: keyof typeof keywords) =>
    keywords[name]?.values ?? NO_VALUES;

  const focus = getFocus(getValues(secFocusName));
  const isIdle = isGuiderIdle(getValues(GUIDER_STATUS));
  const data = getValues(FOCUS_DATA);
  const fwhm = getFwhm(data);
  return (
    <Panel title='Status'>
      <Field label='Focus'>
        <Value current={isCurrent(keywords[secFocusName])}>
          {focus === undefined ? '?' : `${focus.toFixed(1)} µm`}
        </Value>
      </Field>
      <Field label='Guider'>
        <Value current={isCurrent(keywords[GUIDER_STATUS])}>
          {isIdle === undefined ? 'Unknown' : isIdle ? 'Idle' : 'Running'}
        </Value>
      </Field>
      <Field label='Last FWHM'>
        <Value current={isCurrent(keywords[FOCUS_DATA])}>
          {fwhm === undefined
            ? '?'
            : `${fwhm.toFixed(2)} arcsec (exposure ${String(data[0])})`}
        </Value>
      </Field>
    </Panel>
  );
}

const PARAMETERS = {
  offset: {
    label: 'Centre, from the current focus',
    default: 0,
    min: -500,
    max: 500,
    unit: 'µm',
  },
  points: { label: 'Positions', default: 5, min: 5, max: 15, integer: true },
  step: { label: 'Step', default: 50, min: 10, max: 200, unit: 'µm' },
  exposureTime: {
    label: 'Exposure time',
    default: 5,
    // The guider does not accept less.
    min: 1,
    max: 30,
    unit: 's',
  },
  exposures: {
    label: 'Exposures in each position',
    default: 1,
    min: 1,
    max: 10,
    integer: true,
  },
  mixed: {
    label: 'Mixed order (0 to go from low to high)',
    default: 0,
    min: 0,
    max: 1,
    integer: true,
  },
  useBest: {
    label: 'Go to the best focus (0 to go back)',
    default: 1,
    min: 0,
    max: 1,
    integer: true,
  },
} satisfies Script['parameters'];

function getScript(observatory: string): Script {
  return {
    keywords: [
      getSecFocusKeyword(observatory),
      GUIDER_STATUS,
      FOCUS_DATA,
      RUNNING_MACROS,
    ],
    parameters: PARAMETERS,
    View: Status,
    // The window checks the parameters, which are all numbers.
    run: (context, options) =>
      runSweep(context, observatory, options as unknown as SweepOptions),
  };
}

/** Finds the focus of the secondary mirror with the best FWHM in the guide cameras. */
export default function GfaFocusSweep() {
  const observatory = useObservatory();
  const script = React.useMemo(() => getScript(observatory), [observatory]);

  return (
    <Box
      component='main'
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        overflow: 'hidden',
      }}
    >
      <ScriptWindow name='GFA focus sweep' script={script} hasDryRun={false} />
    </Box>
  );
}
