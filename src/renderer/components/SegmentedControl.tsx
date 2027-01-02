/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: SegmentedControl.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { FormControlLabel, Radio, RadioGroup, Tooltip } from '@mui/material';

export interface SegmentedControlProps {
  label: string;
  /** The values and the text to show for each one. */
  options: Record<string, string>;
  /** The tooltips of the options that need one. */
  descriptions?: Record<string, string>;
  /** Those that cannot be selected now. */
  disabledOptions?: readonly string[];
  value: string;
  onChange: (value: string) => void;
}

/** A radio group in which the options are next to each other in a box. */
export default function SegmentedControl(props: SegmentedControlProps) {
  const { label, options, descriptions, value, onChange } = props;
  const { disabledOptions = [] } = props;

  return (
    <RadioGroup
      row
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      sx={{
        flexWrap: 'nowrap',
        gap: 0.25,
        p: 0.375,
        width: 'fit-content',
        border: 1,
        borderColor: 'divider',
        borderRadius: 1,
        bgcolor: 'background.default',
      }}
    >
      {Object.entries(options).map(([option, text]) => (
        <Tooltip key={option} title={descriptions?.[option]} describeChild>
          <FormControlLabel
            value={option}
            label={text}
            disabled={disabledOptions.includes(option)}
            // The button is not visible, but it is what receives the focus.
            control={<Radio sx={{ position: 'absolute', opacity: 0 }} />}
            slotProps={{ typography: { variant: 'button' } }}
            sx={[
              {
                position: 'relative',
                m: 0,
                px: 1.5,
                py: 0.375,
                borderRadius: 0.75,
                color: 'text.secondary',
                '&:hover': { color: 'text.primary' },
                '&.Mui-disabled': { color: 'text.disabled' },
                '&:has(.Mui-focusVisible)': {
                  outline: 2,
                  outlineColor: 'text.secondary',
                },
              },
              option === value && {
                color: 'text.primary',
                bgcolor: 'action.selected',
              },
            ]}
          />
        </Tooltip>
      ))}
    </RadioGroup>
  );
}
