/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: AxesSelector.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { ToggleButton, ToggleButtonGroup, Tooltip } from '@mui/material';
import React from 'react';
import { useFeedback, useKeyword } from 'renderer/hooks';
import { getStrings } from 'renderer/keywords';

const AXES = { ra: 'RA', dec: 'Dec', rot: 'Rot', focus: 'Focus' };
/** Wait for other changes before sending the command, in milliseconds. */
const DELAY = 2000;

/** Selects the axes to which the guider applies corrections. */
export default function AxesSelector() {
  const { send } = useFeedback();
  const enabledAxes = useKeyword('cherno.enabled_axes');
  const enabled = getStrings(enabledAxes);
  /** What the user has selected, until the guider confirms it. */
  const [selected, setSelected] = React.useState<string[] | null>(null);

  const sendAxes = React.useEffectEvent(async (axes: string[]) => {
    const hasChanged =
      axes.length !== enabled.length ||
      axes.some((axis) => !enabled.includes(axis));
    if (hasChanged) await send(`cherno set axes ${axes.join(' ')}`);
    // Unless the user has changed them again.
    setSelected((current) => (current === axes ? null : current));
  });

  React.useEffect(() => {
    if (!selected) return undefined;
    const timeout = setTimeout(() => void sendAxes(selected), DELAY);
    return () => clearTimeout(timeout);
  }, [selected]);

  return (
    <Tooltip title='Axes to which the corrections are applied'>
      <ToggleButtonGroup
        aria-label='Enabled axes'
        disabled={!enabledAxes}
        value={selected ?? enabled}
        onChange={(_, axes: string[]) => setSelected(axes)}
      >
        {Object.entries(AXES).map(([axis, label]) => (
          <ToggleButton key={axis} value={axis}>
            {label}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
    </Tooltip>
  );
}
