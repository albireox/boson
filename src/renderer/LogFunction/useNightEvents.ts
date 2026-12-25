/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: useNightEvents.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';
import { watchReplies } from 'renderer/api';
import EventTracker, { type NightEvent } from './EventTracker';

const MAX_EVENTS = 2000;

/** The events in all the replies that boson has kept, newest first. */
export default function useNightEvents() {
  const [events, setEvents] = React.useState<readonly NightEvent[]>([]);

  React.useEffect(() => {
    const tracker = new EventTracker();
    return watchReplies({
      onReplies: (replies) => {
        const added = tracker.read(replies).toReversed();
        if (added.length === 0) return;
        setEvents((current) => [...added, ...current].slice(0, MAX_EVENTS));
      },
      onClear: () => setEvents([]),
    });
  }, []);

  return events;
}
