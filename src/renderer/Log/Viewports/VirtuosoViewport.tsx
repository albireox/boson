/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2023-01-14
 *  @Filename: VirtuosoViewport.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { useTheme } from '@mui/material';
import React from 'react';
import { Virtuoso, type VirtuosoHandle } from 'react-virtuoso';
import type { Reply } from 'renderer/api';
import { useLogConfig } from '../hooks';
import Message from './Message';

interface VirtuosoViewportProps {
  data: Reply[];
  ref?: React.Ref<VirtuosoHandle>;
  onIsScrolling?: (scrolling: boolean) => void;
  onIsAtBottomState?: (atBottom: boolean) => void;
}

export default function VirtuosoViewport(props: VirtuosoViewportProps) {
  const { data, ref, onIsScrolling, onIsAtBottomState } = props;

  const theme = useTheme();
  const { config } = useLogConfig();

  return (
    <Virtuoso
      ref={ref}
      style={{
        height: '100%',
        width: '100%',
        overflowX: 'auto',
        overflowY: 'auto',
      }}
      data={data}
      computeItemKey={(_, reply) => reply.id}
      overscan={1000}
      itemContent={(_, reply) => (
        <Message
          reply={reply}
          theme={theme}
          searchText={config.searchText}
          searchUseRegEx={config.searchUseRegEx}
          wrap={config.wrap}
          highlightCommands={config.highlightCommands}
        />
      )}
      followOutput='auto'
      alignToBottom
      atBottomThreshold={100}
      increaseViewportBy={400}
      isScrolling={onIsScrolling}
      atBottomStateChange={onIsAtBottomState}
    />
  );
}
