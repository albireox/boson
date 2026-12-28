/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-28
 *  @Filename: ThemePicker.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Box,
  FormControlLabel,
  Radio,
  RadioGroup,
  Stack,
  Typography,
} from '@mui/material';
import { useStore } from 'renderer/hooks';
import { getThemeId, type Mode, type Theme, THEMES } from 'renderer/theme';

const STATES = ['success', 'warning', 'error', 'info'] as const;

/** A window with a panel, as they look with the theme. */
function Preview({ colors }: Pick<Theme, 'colors'>) {
  return (
    <Box
      aria-hidden
      sx={{
        p: 1,
        border: `1px solid ${colors.border}`,
        borderRadius: 0.75,
        bgcolor: colors.background,
      }}
    >
      <Stack
        direction='row'
        spacing={0.75}
        sx={{
          alignItems: 'center',
          px: 1,
          py: 0.75,
          border: `1px solid ${colors.border}`,
          borderRadius: 0.5,
          bgcolor: colors.surface,
        }}
      >
        <Typography variant='value' sx={{ color: colors.text }}>
          Aa
        </Typography>
        <Typography
          variant='value'
          sx={{ flexGrow: 1, color: colors.textMuted }}
        >
          12
        </Typography>
        {STATES.map((state) => (
          <Box
            key={state}
            sx={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              bgcolor: colors[state],
            }}
          />
        ))}
      </Stack>
    </Box>
  );
}

interface ThemePickerProps {
  label: string;
  mode: Mode;
}

/** The themes of a mode, each one with its own colours. */
export default function ThemePicker({ label, mode }: ThemePickerProps) {
  const [value, setValue] = useStore<string>(`interface.themes.${mode}`);
  const selected = getThemeId(mode, value);

  return (
    <RadioGroup
      aria-label={label}
      value={selected}
      onChange={(event) => setValue(event.target.value)}
      sx={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))',
        gap: 1,
      }}
    >
      {Object.entries(THEMES[mode]).map(([id, { name, colors }]) => (
        <FormControlLabel
          key={id}
          value={id}
          // It is not visible, but it is what receives the focus.
          control={<Radio sx={{ position: 'absolute', opacity: 0 }} />}
          label={
            <>
              <Preview colors={colors} />
              <Typography variant='body2' noWrap sx={{ pt: 0.75, px: 0.25 }}>
                {name}
              </Typography>
            </>
          }
          disableTypography
          sx={[
            {
              display: 'block',
              position: 'relative',
              minWidth: 0,
              m: 0,
              p: 0.75,
              border: 1,
              borderColor: 'divider',
              borderRadius: 1,
              color: 'text.secondary',
              '&:hover': { color: 'text.primary' },
              '&:has(.Mui-focusVisible)': {
                outline: 2,
                outlineColor: 'text.secondary',
              },
            },
            id === selected && {
              borderColor: 'text.primary',
              color: 'text.primary',
              bgcolor: 'action.selected',
            },
          ]}
        />
      ))}
    </RadioGroup>
  );
}
