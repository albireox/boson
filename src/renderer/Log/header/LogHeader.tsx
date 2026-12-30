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
import ClearButton from './ClearButton';
import LogSearchBox from './LogSearchBox';
import LogTitle from './LogTitle';
import ModeButton from './ModeButton';
import NewTabButton from './NewTabButton';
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
      // They are cut before the title.
      sx={{ color: 'text.secondary', minWidth: 0, pl: 1, flexShrink: 10_000 }}
    >
      {Array.from(actors).join(', ')}
    </Typography>
  );
}

export interface LogHeaderProps {
  logId: number;
  /** The selected tab, to which everything else in the header applies. */
  tabId: number;
  onNewTab: () => void;
  onClearTab: () => void;
  /** Only if there are several tabs. */
  onClearAll?: () => void;
  viewportRef: React.RefObject<MessageViewportHandle | null>;
}

export default function LogHeader(props: LogHeaderProps) {
  const { logId, tabId, onNewTab, onClearTab, onClearAll, viewportRef } = props;

  const { config } = useLogConfig();
  const { actors } = config;

  return (
    <BosonHeader>
      <LogTitle logId={logId} />
      <ActorInfo actors={actors} />
      <NewTabButton onClick={onNewTab} />
      <Box sx={{ flexGrow: 1 }} />
      <ModeButton />
      <ActorButton />
      <ReplyCodeButton />
      <ResetButton />
      <Divider
        orientation='vertical'
        sx={{ height: 20, mx: '6px !important' }}
      />
      <WrapButton />
      <ToBottomButton viewportRef={viewportRef} />
      <ClearButton onClearTab={onClearTab} onClearAll={onClearAll} />
      {/* It gets narrower before the actors and the title are cut. */}
      <Box sx={{ pl: 0.5, minWidth: 110, flexShrink: 100_000_000 }}>
        <LogSearchBox key={tabId} />
      </Box>
    </BosonHeader>
  );
}
