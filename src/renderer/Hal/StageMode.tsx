/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: StageMode.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Tooltip } from '@mui/material';
import { SegmentedControl } from 'renderer/components';

interface StageModeProps {
  selected: string[];
  /** Receives `['auto']`, or an empty list for all the stages. */
  onChange: (values: string[]) => void;
  autoMode?: boolean;
  disabled?: boolean;
}

/**
 * Whether HAL runs all the stages or decides which ones. None of the options is selected
 * if the user has chosen some of them.
 */
export default function StageMode(props: StageModeProps) {
  const { selected, onChange, autoMode, disabled } = props;
  const value = selected.includes('auto')
    ? 'auto'
    : selected.length === 0
      ? 'all'
      : '';

  return (
    <Tooltip title='The stages to run. Click on them to choose only some'>
      <span inert={disabled} style={{ opacity: disabled ? 0.5 : 1 }}>
        <SegmentedControl
          label='Stages to run'
          options={
            autoMode ? { auto: 'Auto', all: 'All' } : { all: 'All stages' }
          }
          value={value}
          onChange={(mode) => onChange([mode])}
        />
      </span>
    </Tooltip>
  );
}
