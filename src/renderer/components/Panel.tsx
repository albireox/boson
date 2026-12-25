/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Panel.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Box,
  ButtonBase,
  Collapse,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { showAllContents } from 'renderer/api';

/** The tables reach the borders of the panel, without a line after the last row. */
const FLUSH = {
  '& tr > :first-of-type': { pl: 2 },
  '& tr > :last-child': { pr: 2 },
  '& tbody > tr:last-of-type > td': { borderBottom: 0 },
} as const;

interface PanelProps {
  title: string;
  /** Next to the title, or at the right if there are no actions. */
  note?: React.ReactNode;
  /** Buttons at the right of the title. */
  actions?: React.ReactNode;
  /** Without margins around the contents, for tables. */
  flush?: boolean;
  /**
   * Use the height available in the window, and scroll the contents if they do not fit.
   * The header of a table with `stickyHeader` stays at the top.
   */
  fill?: boolean;
  /** Whether the contents are shown. They can only be hidden if there is `onToggle`. */
  expanded?: boolean;
  onToggle?: () => void;
  children: React.ReactNode;
}

/** A part of a window, in a box with a title. */
export default function Panel(props: PanelProps) {
  const { title, note, actions, flush, fill, expanded = true } = props;
  const { onToggle } = props;
  const Icon = expanded ? ChevronDown : ChevronRight;
  const handleToggle = () => {
    if (!expanded) showAllContents().catch(console.error);
    onToggle?.();
  };
  const heading = (
    <Typography variant='h6' component='h2' noWrap>
      {title}
    </Typography>
  );

  return (
    <Paper
      component='section'
      aria-label={title}
      variant='outlined'
      sx={[
        { minWidth: 0 },
        fill === true && {
          display: 'flex',
          flexDirection: 'column',
          flexGrow: 1,
          flexBasis: 0,
          minHeight: 0,
          overflow: 'hidden',
        },
      ]}
    >
      <Stack
        direction='row'
        sx={{
          flexShrink: 0,
          flexWrap: 'wrap',
          alignItems: 'center',
          columnGap: 1.5,
          rowGap: 0.5,
          minHeight: 38,
          px: 2,
          py: 0.5,
        }}
      >
        {onToggle ? (
          <ButtonBase
            aria-expanded={expanded}
            onClick={handleToggle}
            sx={{ gap: 0.5, ml: -0.5, borderRadius: 0.5 }}
          >
            <Icon size={14} />
            {heading}
          </ButtonBase>
        ) : (
          heading
        )}
        <Typography
          variant='caption'
          component='div'
          color='textSecondary'
          sx={{
            flexGrow: 1,
            minWidth: 0,
            textAlign: actions ? 'left' : 'right',
          }}
        >
          {note}
        </Typography>
        {actions}
      </Stack>
      {fill ? (
        <Box
          sx={[
            { flexGrow: 1, minHeight: 0, overflow: 'auto' },
            flush ? FLUSH : { px: 2, pb: 1.5 },
            { '& .MuiTableCell-stickyHeader': { bgcolor: 'background.paper' } },
          ]}
        >
          {props.children}
        </Box>
      ) : (
        <Collapse in={expanded} timeout={0} unmountOnExit>
          <Box
            sx={flush ? { overflowX: 'auto', ...FLUSH } : { px: 2, pb: 1.5 }}
          >
            {props.children}
          </Box>
        </Collapse>
      )}
    </Paper>
  );
}
