/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: tabs.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Reply } from 'renderer/api';
import { createFilter, getLevel } from './filter';
import { defaultLogConfig, type LogConfig } from './LogConfigContext';
import { MODE_LABELS, toMode } from './modes';

export interface LogTab {
  /** Only valid while the window is open. */
  id: number;
  /** Set by the user. Without one the label depends on the actors and the mode. */
  name: string | null;
  config: LogConfig;
  /**
   * The last reply when it was cleared, which hides it and those before. It is not saved, so
   * they are shown again if the window is opened again.
   */
  clearedId: number;
  /** The commands sent from the tab, newest first. They are not saved either. */
  history: readonly string[];
}

/** The tabs of a log window. There is always at least one. */
export interface LogTabs {
  tabs: LogTab[];
  selected: number;
}

interface StoredTab {
  name?: string | null;
  actors: string[];
  codes: string[];
  /** Missing in the versions that did not have modes. */
  mode?: string;
}

/**
 * What is saved for each window. `actors`, `codes`, and `mode` are those of the first tab, as in the
 * versions that did not have tabs. The rest only exists if there are several.
 */
export interface StoredLog extends StoredTab {
  tabs?: StoredTab[];
  /** The position of the selected one. */
  selected?: number;
}

/** `options` are those that are the same in all the new tabs. */
export function createTabs(
  stored: StoredLog | undefined,
  options: Partial<LogConfig>
): LogTabs {
  const storedTabs = stored?.tabs?.length ? stored.tabs : [stored];
  const tabs = storedTabs.map((tab, id) => ({
    id,
    name: tab?.name ?? null,
    clearedId: 0,
    history: [],
    config: {
      ...defaultLogConfig,
      ...options,
      ...(tab && {
        actors: new Set(tab.actors),
        codes: new Set(tab.codes),
        mode: toMode(tab.mode),
      }),
    },
  }));
  return { tabs, selected: tabs[stored?.selected ?? 0]?.id ?? 0 };
}

export function toStoredLog({ tabs, selected }: LogTabs): StoredLog {
  const storedTabs = tabs.map(({ name, config }) => ({
    name,
    actors: Array.from(config.actors),
    codes: Array.from(config.codes),
    mode: config.mode,
  }));
  return {
    ...storedTabs[0],
    ...(tabs.length > 1 && {
      tabs: storedTabs,
      selected: tabs.findIndex((tab) => tab.id === selected),
    }),
  };
}

/** Adds a tab at the end, and selects it. */
export function addTab(
  { tabs }: LogTabs,
  options: Partial<LogConfig>
): LogTabs {
  const id = Math.max(...tabs.map((tab) => tab.id)) + 1;
  const config = { ...defaultLogConfig, ...options };
  const tab = { id, name: null, config, clearedId: 0, history: [] };
  return { tabs: [...tabs, tab], selected: id };
}

/** Removes a tab, except if it is the only one. If it was selected, selects the next one. */
export function closeTab(state: LogTabs, id: number): LogTabs {
  const index = state.tabs.findIndex((tab) => tab.id === id);
  if (index === -1 || state.tabs.length === 1) return state;

  const tabs = state.tabs.filter((tab) => tab.id !== id);
  const next = tabs[Math.min(index, tabs.length - 1)];
  return { tabs, selected: state.selected === id ? next.id : state.selected };
}

/** Selects the tab that is some positions after the current one, or before if negative. */
export function selectNextTab(state: LogTabs, step: number): LogTabs {
  const { tabs, selected } = state;
  const index = tabs.findIndex((tab) => tab.id === selected) + step;
  return { ...state, selected: tabs.at(index % tabs.length)?.id ?? selected };
}

export function updateTab(
  state: LogTabs,
  id: number,
  update: (tab: LogTab) => LogTab
): LogTabs {
  return {
    ...state,
    tabs: state.tabs.map((tab) => (tab.id === id ? update(tab) : tab)),
  };
}

/** Adds a command to the history of a tab, unless it is the same as the last one. */
export function addToHistory(
  state: LogTabs,
  id: number,
  command: string
): LogTabs {
  return updateTab(state, id, (tab) =>
    tab.history[0] === command
      ? tab
      : { ...tab, history: [command, ...tab.history] }
  );
}

/** Hides the replies up to `lastId` in one tab, or in all of them if `id` is `null`. */
export function clearTabs(
  state: LogTabs,
  id: number | null,
  lastId: number
): LogTabs {
  return {
    ...state,
    tabs: state.tabs.map((tab) =>
      id === null || tab.id === id ? { ...tab, clearedId: lastId } : tab
    ),
  };
}

/** The tabs in which a reply that is an error would be shown. */
export function getTabsWithErrors(
  tabs: readonly LogTab[],
  replies: readonly Reply[],
  showInternal: boolean
) {
  const errors = replies.filter((reply) => getLevel(reply.code) === 'e');
  if (errors.length === 0) return [];
  return tabs
    .filter(({ config }) => errors.some(createFilter(config, showInternal)))
    .map((tab) => tab.id);
}

/** The number of actors in the label of a tab. */
const MAX_ACTORS = 2;

export function getTabLabel({ name, config }: LogTab) {
  if (name) return name;
  const actors = Array.from(config.actors);
  const mode = config.mode === 'all' ? null : MODE_LABELS[config.mode];
  if (actors.length === 0) return mode ?? 'All actors';
  const others = actors.length - MAX_ACTORS;
  const text = actors.slice(0, MAX_ACTORS).join(', ');
  const label = others > 0 ? `${text} +${others}` : text;
  return mode ? `${label} (${mode.toLowerCase()})` : label;
}
