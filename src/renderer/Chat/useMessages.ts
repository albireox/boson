/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: useMessages.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';
import { getKeywordHistory, type Keyword, notifyMessage } from 'renderer/api';
import {
  useConnectionStatus,
  useKeywordListener,
  useStore,
} from 'renderer/hooks';
import { parseMessages } from './messages';

/**
 * All the messages since boson started, oldest first. Notifies of the new ones of other
 * users.
 */
export default function useMessages() {
  const status = useConnectionStatus();
  const user = status?.user ?? '';
  const [notifications] = useStore<boolean>('chat.notifications');

  const [history, setHistory] = React.useState<Keyword[]>([]);

  const request = React.useRef(0);
  const lastId = React.useRef(0);
  const [openedAt] = React.useState(() => Date.now());

  const onHistory = React.useEffectEvent((keywords: Keyword[]) => {
    setHistory(keywords);

    const added = keywords.filter((keyword) => keyword.id > lastId.current);
    lastId.current = Math.max(lastId.current, keywords.at(-1)?.id ?? 0);
    if (!notifications) return;

    for (const message of parseMessages(
      added.filter((keyword) => keyword.date >= openedAt),
      user
    )) {
      if (!message.mine) {
        notifyMessage(message.author, message.text).catch(console.error);
      }
    }
  });

  // The live values are only used to know when to read the history, since they include
  // copies of old messages that the hub sends when asked for the last one.
  const refresh = React.useCallback(() => {
    const current = ++request.current;
    queueMicrotask(() => {
      if (current !== request.current) return;
      getKeywordHistory('msg.msg')
        .then((keywords) => {
          if (current === request.current) onHistory(keywords);
        })
        .catch(console.error);
    });
  }, []);

  useKeywordListener(['msg.msg'], refresh);

  // The history is emptied when connecting to other server.
  React.useEffect(refresh, [
    refresh,
    status?.host,
    status?.port,
    status?.connectedAt,
  ]);

  return React.useMemo(() => parseMessages(history, user), [history, user]);
}
