/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Section.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, ButtonBase, Collapse, Typography } from '@mui/material';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { showAllContents } from 'renderer/api';
import { Value } from 'renderer/components';
import { useStore } from 'renderer/hooks';
import type { Summary } from '../status';
import { LABEL_WIDTH } from './Row';

interface SectionProps {
  title: string;
  /** The name of the section in the configuration. */
  name: 'shutter' | 'collimator' | 'calbox' | 'telemetry';
  summary: Summary;
  current: boolean;
  /** Without margins around the contents, for tables. */
  flush?: boolean;
  children: React.ReactNode;
}

/** A device with its state, and its controls or details, which can be hidden. */
export default function Section(props: SectionProps) {
  const { title, name, summary, current, flush, children } = props;
  const [expanded, setExpanded] = useStore<boolean>(`apogee.${name}.expanded`);
  const Icon = expanded ? ChevronDown : ChevronRight;
  const handleToggle = () => {
    if (!expanded) showAllContents().catch(console.error);
    setExpanded(!expanded);
  };

  return (
    <Box sx={{ borderTop: 1, borderColor: 'divider' }}>
      <ButtonBase
        aria-label={`${expanded ? 'Hide' : 'Show'} ${title.toLowerCase()}`}
        aria-expanded={expanded}
        onClick={handleToggle}
        sx={{
          display: 'grid',
          gridTemplateColumns: `${LABEL_WIDTH}px minmax(0, 1fr) 14px`,
          columnGap: 1,
          alignItems: 'center',
          width: '100%',
          minHeight: 34,
          px: 2,
          py: 0.5,
          textAlign: 'left',
          '&:hover': { bgcolor: 'action.hover' },
        }}
      >
        <Typography variant='body2' noWrap>
          {title}
        </Typography>
        <Value current={current} severity={summary.severity}>
          {summary.text}
        </Value>
        <Icon size={14} />
      </ButtonBase>

      {/* Kept mounted so that a running command still disables its buttons. */}
      <Collapse in={expanded} timeout={0}>
        <Box
          sx={
            flush
              ? {}
              : { display: 'grid', rowGap: 0.75, px: 2, pt: 0.5, pb: 1.25 }
          }
        >
          {children}
        </Box>
      </Collapse>
    </Box>
  );
}
