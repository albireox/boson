/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: useKeywordHistory.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';
import { getKeywordHistory, type Keyword } from 'renderer/api';
import useConnectionStatus from './useConnectionStatus';
import { useKeywordListener } from './useKeywords';

/** Several hundred values can arrive at almost the same time. */
const UPDATE_INTERVAL = 200;

/** The values that the back-end keeps of a keyword. See `getKeywordHistory`. */
export default function useKeywordHistory(name: string) {
  const status = useConnectionStatus();
  const [history, setHistory] = React.useState<readonly Keyword[]>([]);

  const request = React.useRef(0);
  const timer = React.useRef<number | null>(null);

  const update = React.useCallback(() => {
    if (timer.current !== null) return;
    timer.current = window.setTimeout(() => {
      timer.current = null;
      const current = ++request.current;
      getKeywordHistory(name)
        .then((keywords) => {
          if (current === request.current) setHistory(keywords);
        })
        .catch(console.error);
    }, UPDATE_INTERVAL);
  }, [name]);

  useKeywordListener([name], update);

  // It is emptied when connecting to other server.
  React.useEffect(update, [
    update,
    status?.observatory,
    status?.host,
    status?.port,
    status?.connectedAt,
  ]);

  React.useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
      timer.current = null;
      request.current += 1;
    },
    [name]
  );

  return history;
}
