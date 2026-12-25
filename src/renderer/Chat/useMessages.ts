/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: useMessages.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';
import { getKeywordHistory, type Keyword } from 'renderer/api';
import { useConnectionStatus, useKeywordListener } from 'renderer/hooks';
import { parseMessages } from './messages';

/** All the messages since boson started, oldest first. */
export default function useMessages() {
  const status = useConnectionStatus();
  const user = status?.user ?? '';
  const [history, setHistory] = React.useState<Keyword[]>([]);

  const request = React.useRef(0);

  // The live values are only used to know when to read the history, since they include
  // copies of old messages that the hub sends when asked for the last one.
  const refresh = React.useCallback(() => {
    const current = ++request.current;
    queueMicrotask(() => {
      if (current !== request.current) return;
      getKeywordHistory('msg.msg')
        .then((keywords) => {
          if (current === request.current) setHistory(keywords);
        })
        .catch(console.error);
    });
  }, []);

  useKeywordListener(['msg.msg'], refresh);

  // The history is emptied when connecting to other server.
  React.useEffect(refresh, [
    refresh,
    status?.observatory,
    status?.host,
    status?.port,
    status?.connectedAt,
  ]);

  return React.useMemo(() => parseMessages(history, user), [history, user]);
}
