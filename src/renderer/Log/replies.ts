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
import { getTabsWithErrors, type LogTabs } from './tabs';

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
export function useSeenActors() {
  const replies = getReplyStore();
  return React.useSyncExternalStore(replies.subscribe, () => replies.actors);
}

/** The identifier of the last reply received, or 0 if there are none. */
export function getLastReplyId() {
  return getReplyStore().replies.at(-1)?.id ?? 0;
}

/**
 * The tabs that have received errors since the last time that they were selected, and a
 * function to forget them.
 */
export function useTabsWithErrors({ tabs, selected }: LogTabs) {
  const [showInternal] = useStore<boolean>('log.showInternal');
  const [marked, setMarked] = React.useState<ReadonlySet<number>>(new Set());
  const lastId = React.useRef(0);
  // The replies from before the window was opened are not new.
  const [openedAt] = React.useState(Date.now);

  if (marked.has(selected)) {
    setMarked(new Set([...marked].filter((id) => id !== selected)));
  }

  React.useEffect(() => {
    const allReplies = getReplyStore();
    const hidden = tabs.filter((tab) => tab.id !== selected);

    return allReplies.subscribe(() => {
      if (allReplies.replies.length === 0) {
        setMarked(new Set());
        return;
      }
      const added = allReplies
        .getAfter(lastId.current)
        .filter((reply) => reply.date >= openedAt);
      lastId.current = allReplies.replies.at(-1)?.id ?? lastId.current;

      const ids = getTabsWithErrors(hidden, added, showInternal);
      if (ids.length === 0) return;
      setMarked((current) =>
        ids.every((id) => current.has(id))
          ? current
          : new Set([...current, ...ids])
      );
    });
  }, [tabs, selected, showInternal, openedAt]);

  const clearErrors = () => setMarked(new Set());

  return { withErrors: marked, clearErrors };
}

/**
 * The replies that match the configuration of the log. They are not updated while the tab
 * is not active, so that only one has to follow the new replies. Those up to `clearedId`
 * are not included.
 */
export function useFilteredReplies(isActive: boolean, clearedId: number) {
  const { config } = useLogConfig();
  const [showInternal] = useStore<boolean>('log.showInternal');
  const [filtered, setFiltered] = React.useState<Reply[]>([]);

  const { mode, codes, actors } = config;
  const { searchText, searchShowMatched, searchUseRegEx } = config;
  const filter = React.useMemo(
    () =>
      createFilter(
        { mode, codes, actors, searchText, searchShowMatched, searchUseRegEx },
        showInternal
      ),
    [
      mode,
      codes,
      actors,
      searchText,
      searchShowMatched,
      searchUseRegEx,
      showInternal,
    ]
  );

  // Before painting, so that a tab does not show the old ones when it is selected.
  React.useLayoutEffect(() => {
    if (!isActive) return undefined;
    const replies = getReplyStore();

    const update = (added: Reply[] | null) => {
      if (added === null) {
        setFiltered(replies.getAfter(clearedId).filter(filter));
        return;
      }
      const newFiltered = added.filter(filter);
      if (newFiltered.length > 0) {
        setFiltered((current) => current.concat(newFiltered));
      }
    };

    update(null);
    return replies.subscribe(update);
  }, [filter, isActive, clearedId]);

  return filtered;
}
