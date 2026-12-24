/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-23
 *  @Filename: LogHeader.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Divider, Typography } from '@mui/material';
import React from 'react';
import { BosonHeader } from 'renderer/components';
import type { MessageViewportHandle } from '../viewports/MessageViewport';
import { useLogConfig } from '../useLogConfig';
import ActorButton from './ActorButton';
import LogSearchBox from './LogSearchBox';
import ReplyCodeButton from './ReplyCodeButton';
import ResetButton from './ResetButton';
import ToBottomButton from './ToBottomButton';
import WrapButton from './WrapButton';

interface ActorInfoProps {
  actors: Set<string>;
}

function ActorInfo(props: ActorInfoProps) {
  const { actors } = props;

  if (actors.size === 0) return null;

  return (
    <Typography
      variant='caption'
      noWrap
      sx={{ color: 'text.secondary', minWidth: 0, pl: 1 }}
    >
      {Array.from(actors).join(', ')}
    </Typography>
  );
}

export interface LogHeaderProps {
  logId: number;
  viewportRef: React.RefObject<MessageViewportHandle | null>;
}

export default function LogHeader(props: LogHeaderProps) {
  const { logId, viewportRef } = props;

  const { config } = useLogConfig();
  const { actors } = config;

  return (
    <BosonHeader>
      <Typography variant='h3' component='h1' noWrap sx={{ flexShrink: 0 }}>
        Log {logId}
      </Typography>
      <ActorInfo actors={actors} />
      <Box sx={{ flexGrow: 1 }} />
      <ActorButton />
      <ReplyCodeButton />
      <ResetButton />
      <Divider
        orientation='vertical'
        sx={{ height: 20, mx: '6px !important' }}
      />
      <WrapButton />
      <ToBottomButton viewportRef={viewportRef} />
      <Box sx={{ pl: 0.5, minWidth: 0 }}>
        <LogSearchBox />
      </Box>
    </BosonHeader>
  );
}
