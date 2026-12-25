/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-23
 *  @Filename: replies.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';
import { type Reply, store, watchReplies } from 'renderer/api';
import { useStore } from 'renderer/hooks';
import { createFilter } from './filter';
import { useLogConfig } from './useLogConfig';
import ReplyStore from './ReplyStore';

// Shared by all the components in the window. Created when the log is first shown.
let replyStore: ReplyStore | undefined;

function getReplyStore() {
  replyStore ??= new ReplyStore(store.get<number>('log.maxMessages'));
  return replyStore;
}

/** Receives replies while the component is mounted. */
export function useReceiveReplies() {
  React.useEffect(() => {
    const replies = getReplyStore();
    return watchReplies({
      onReplies: (newReplies) => replies.add(newReplies),
      onClear: () => replies.clear(),
    });
  }, []);
}

/** The names of the actors that have sent any reply. */
export function useActors() {
  const replies = getReplyStore();
  return React.useSyncExternalStore(replies.subscribe, () => replies.actors);
}

/**
 * The replies that match the configuration of the log. They are not updated while the tab
 * is not active, so that only one has to follow the new replies.
 */
export function useFilteredReplies(isActive: boolean) {
  const { config } = useLogConfig();
  const [showInternal] = useStore<boolean>('log.showInternal');
  const [filtered, setFiltered] = React.useState<Reply[]>([]);

  const { codes, actors, searchText, searchShowMatched, searchUseRegEx } =
    config;
  const filter = React.useMemo(
    () =>
      createFilter(
        { codes, actors, searchText, searchShowMatched, searchUseRegEx },
        showInternal
      ),
    [codes, actors, searchText, searchShowMatched, searchUseRegEx, showInternal]
  );

  // Before painting, so that a tab does not show the old ones when it is selected.
  React.useLayoutEffect(() => {
    if (!isActive) return undefined;
    const replies = getReplyStore();

    const update = (added: Reply[] | null) => {
      if (added === null) {
        setFiltered(replies.replies.filter(filter));
        return;
      }
      const newFiltered = added.filter(filter);
      if (newFiltered.length > 0) {
        setFiltered((current) => current.concat(newFiltered));
      }
    };

    update(null);
    return replies.subscribe(update);
  }, [filter, isActive]);

  return filtered;
}
