/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Section.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  alpha,
  Box,
  Paper,
  Stack,
  type Theme,
  Typography,
} from '@mui/material';
import { useStore } from 'renderer/hooks';

/** So that the controls of all the sections start at the same position. */
const TITLE_WIDTH = 112;
/** Between the title, the controls, and the buttons. */
const SPACING = 1.25;

interface SectionProps {
  title: string;
  /** The background if the user wants colours. */
  color?: 'error' | 'info' | 'warning' | 'success';
  /** Highlights it, in green. */
  running?: boolean;
  /** The controls cannot be used while the auto-pilot is running. */
  locked?: boolean;
  /** Between the title and the actions. */
  controls?: React.ReactNode;
  /** More controls, in a second row. */
  moreControls?: React.ReactNode;
  /** The buttons, at the right. */
  actions?: React.ReactNode;
  /** The stages and progress, below the controls. */
  children?: React.ReactNode;
}

/**
 * A part of the window, with its title, controls, and buttons in a single row. What is below
 * starts at the same position as the controls.
 */
export default function Section(props: SectionProps) {
  const { title, color, running, locked = false } = props;
  const [useColours] = useStore<boolean>('hal.useColours');
  const ownColor = useColours ? color : undefined;
  // With a different colour for each macro it stays while it is running, only with another
  // border, and the auto-pilot, which does not have one, is as intense as the others.
  const tint = ownColor ?? (running && 'success');
  const opacity = useColours ? 0.1 : 0.05;
  const dimmed = { opacity: locked ? 0.5 : 1 };
  const below = {
    ml: (theme: Theme) => `calc(${TITLE_WIDTH}px + ${theme.spacing(SPACING)})`,
    '&:not(:empty)': { mt: SPACING },
  };

  return (
    <Paper
      component='section'
      aria-label={title}
      variant='outlined'
      sx={{
        flexShrink: 0,
        px: 2,
        py: 1.25,
        borderColor: running
          ? (theme) => alpha(theme.palette.success.main, 0.5)
          : 'divider',
        bgcolor: tint
          ? (theme) => alpha(theme.palette[tint].main, opacity)
          : 'background.paper',
      }}
    >
      <Stack
        direction='row'
        spacing={SPACING}
        inert={locked}
        sx={{ alignItems: 'center', ...dimmed }}
      >
        <Typography
          variant='h6'
          component='h2'
          noWrap
          sx={{ width: TITLE_WIDTH, flexShrink: 0 }}
        >
          {title}
        </Typography>
        <Stack
          direction='row'
          useFlexGap
          spacing={SPACING}
          sx={{
            flexGrow: 1,
            flexWrap: 'wrap',
            alignItems: 'center',
            minWidth: 0,
          }}
        >
          {props.controls}
        </Stack>
        <Stack
          direction='row'
          spacing={1}
          sx={{
            flexShrink: 0,
            // If the controls of a macro need two rows, for example because there are more
            // buttons while it is running, the button to stop it does not move.
            alignSelf: props.children ? 'flex-start' : 'center',
          }}
        >
          {props.actions}
        </Stack>
      </Stack>
      {props.moreControls && (
        <Stack
          direction='row'
          useFlexGap
          spacing={SPACING}
          inert={locked}
          sx={{ flexWrap: 'wrap', alignItems: 'center', ...below, ...dimmed }}
        >
          {props.moreControls}
        </Stack>
      )}
      {/* Not dimmed, since the auto-pilot also runs the stages of the macros. */}
      <Box inert={locked} sx={below}>
        {props.children}
      </Box>
    </Paper>
  );
}
