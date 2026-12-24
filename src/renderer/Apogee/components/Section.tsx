/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Section.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Collapse, IconButton, Typography } from '@mui/material';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { useStore } from 'renderer/hooks';
import type { Summary } from '../status';
import { LABEL_WIDTH } from './Row';
import Value from './Value';

interface SectionProps {
  title: string;
  /** The name of the section in the configuration. */
  name: 'shutter' | 'collimator' | 'calbox' | 'telemetry';
  summary: Summary;
  current: boolean;
  children: React.ReactNode;
}

/** A device with its state, and its controls or details, which can be hidden. */
export default function Section(props: SectionProps) {
  const { title, name, summary, current, children } = props;
  const [expanded, setExpanded] = useStore<boolean>(`apogee.${name}.expanded`);
  const Icon = expanded ? ChevronDown : ChevronRight;

  return (
    <Box sx={{ borderTop: 1, borderColor: 'divider', py: 0.5 }}>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: `${LABEL_WIDTH}px minmax(0, 1fr)`,
          columnGap: 1,
          alignItems: 'center',
          minHeight: 30,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.25 }}>
          <IconButton
            aria-label={`${expanded ? 'Hide' : 'Show'} ${title.toLowerCase()}`}
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
            sx={{ p: 0.25, ml: -0.5 }}
          >
            <Icon size={14} />
          </IconButton>
          <Typography variant='overline' color='text.secondary' noWrap>
            {title}
          </Typography>
        </Box>
        <Value current={current} severity={summary.severity}>
          {summary.text}
        </Value>
      </Box>

      {/* Kept mounted so that a running command still disables its buttons. */}
      <Collapse in={expanded} timeout={0}>
        <Box sx={{ pt: 0.5, pb: 0.5 }}>{children}</Box>
      </Collapse>
    </Box>
  );
}
