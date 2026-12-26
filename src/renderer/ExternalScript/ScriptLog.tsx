/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: ScriptLog.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Typography } from '@mui/material';
import React from 'react';
import { Panel } from 'renderer/components';
import type { ScriptMessage } from './ScriptRunner';

const COLORS = {
  message: 'text.primary',
  command: 'text.secondary',
  error: 'error.main',
} as const;

/** The messages of a script, and the commands that it has sent. */
export default function ScriptLog(props: {
  messages: readonly ScriptMessage[];
}) {
  const { messages } = props;
  const end = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' });
  }, [messages]);

  return (
    <Panel title='Log' note='UTC' fill>
      <Box role='log'>
        {messages.map(({ id, date, text, kind }) => (
          <Typography
            key={id}
            variant='value'
            component='div'
            sx={{ color: COLORS[kind], overflowWrap: 'anywhere' }}
          >
            {new Date(date).toISOString().slice(11, 19)}{' '}
            {kind === 'command' ? `> ${text}` : text}
          </Typography>
        ))}
        <div ref={end} />
      </Box>
    </Panel>
  );
}
