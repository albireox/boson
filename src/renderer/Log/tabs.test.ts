/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: tabs.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import type { Reply, ReplyCode } from 'renderer/api';
import {
  addTab,
  addToHistory,
  clearTabs,
  closeTab,
  createTabs,
  getTabLabel,
  getTabsWithErrors,
  type LogTabs,
  selectNextTab,
  toStoredLog,
  updateTab,
} from './tabs';

function create(count: number): LogTabs {
  let state = createTabs(undefined, {});
  for (let i = 1; i < count; i += 1) state = addTab(state, {});
  return state;
}

const getIds = ({ tabs }: LogTabs) => tabs.map((tab) => tab.id);

describe('tabs of the log', () => {
  it('has a tab by default', () => {
    const { tabs, selected } = createTabs(undefined, { wrap: true });
    expect(tabs).toHaveLength(1);
    expect(selected).toBe(tabs[0].id);
    expect(tabs[0].config.wrap).toBe(true);
    expect([...tabs[0].config.codes]).toEqual(['i', 'w', 'e']);
  });

  it('reads what the versions without tabs saved', () => {
    const { tabs } = createTabs({ actors: ['hal'], codes: ['e'] }, {});
    expect(tabs).toHaveLength(1);
    expect([...tabs[0].config.actors]).toEqual(['hal']);
    expect([...tabs[0].config.codes]).toEqual(['e']);
  });

  it('clears one tab or all of them', () => {
    const getCleared = ({ tabs }: LogTabs) => tabs.map((tab) => tab.clearedId);
    let state = create(3);
    expect(getCleared(state)).toEqual([0, 0, 0]);
    state = clearTabs(state, state.tabs[1].id, 10);
    expect(getCleared(state)).toEqual([0, 10, 0]);
    expect(toStoredLog(state)).toEqual(toStoredLog(create(3)));
    // A new tab shows everything.
    expect(getCleared(addTab(state, {}))).toEqual([0, 10, 0, 0]);
    expect(getCleared(clearTabs(state, null, 20))).toEqual([20, 20, 20]);
  });

  it('has a history of commands in each tab', () => {
    const getHistory = ({ tabs }: LogTabs) => tabs.map((tab) => tab.history);
    let state = create(2);
    const [first, second] = getIds(state);
    state = addToHistory(state, first, 'hal status');
    state = addToHistory(state, second, 'tcc status');
    state = addToHistory(state, first, 'hal ping');
    state = addToHistory(state, first, 'hal ping');
    expect(getHistory(state)).toEqual([
      ['hal ping', 'hal status'],
      ['tcc status'],
    ]);
    expect(toStoredLog(state)).toEqual(toStoredLog(create(2)));

    // A new tab can have the ID of one that was closed, but not its history.
    state = addTab(closeTab(state, second), {});
    expect(getIds(state)).toEqual([first, second]);
    expect(getHistory(state)[1]).toEqual([]);
  });

  it('saves the tabs', () => {
    let state = createTabs({ actors: ['hal'], codes: ['e'] }, {});
    // The same as without tabs.
    expect(toStoredLog(state)).toEqual({
      name: null,
      actors: ['hal'],
      codes: ['e'],
      mode: 'all',
    });

    state = addTab(state, {});
    state = updateTab(state, state.selected, (tab) => ({
      ...tab,
      name: 'Errors',
      config: { ...tab.config, mode: 'commands' },
    }));
    const stored = toStoredLog(state);
    expect(stored).toMatchObject({ actors: ['hal'], selected: 1 });
    const restored = createTabs(stored, {});
    expect(restored.tabs).toEqual(state.tabs);
    expect(restored.selected).toBe(state.selected);
  });

  it('shows everything if the saved mode is missing or not known', () => {
    const getMode = (mode?: string) =>
      createTabs({ actors: [], codes: [], mode }, {}).tabs[0].config.mode;
    expect(getMode()).toBe('all');
    expect(getMode('other')).toBe('all');
    expect(getMode('commandsAndReplies')).toBe('commandsAndReplies');
  });

  it('ignores a selected tab that does not exist', () => {
    const { tabs, selected } = createTabs(
      { actors: [], codes: [], selected: 7 },
      {}
    );
    expect(selected).toBe(tabs[0].id);
  });

  it('selects the new tabs, with different IDs', () => {
    let state = create(3);
    expect(state.selected).toBe(2);
    state = addTab(closeTab(state, 1), {});
    expect(getIds(state)).toEqual([0, 2, 3]);
    expect(state.selected).toBe(3);
  });

  it('selects other tab when one is closed', () => {
    const state = { ...create(3), selected: 1 };
    expect(closeTab(state, 1)).toMatchObject({ selected: 2 });
    expect(closeTab(state, 0)).toMatchObject({ selected: 1 });
    expect(closeTab({ ...state, selected: 2 }, 2)).toMatchObject({
      selected: 1,
    });
  });

  it('does not close the last tab', () => {
    const state = create(1);
    expect(closeTab(state, 0)).toBe(state);
  });

  it('goes from the last tab to the first one', () => {
    const state = create(3);
    expect(selectNextTab(state, 1).selected).toBe(0);
    expect(selectNextTab(state, -1).selected).toBe(1);
    expect(selectNextTab({ ...state, selected: 0 }, -1).selected).toBe(2);
  });

  it('uses the actors and the mode as the label', () => {
    const get = (
      actors: string[],
      name: string | null = null,
      mode?: string
    ) => {
      const [tab] = createTabs({ name, actors, codes: [], mode }, {}).tabs;
      return getTabLabel(tab);
    };
    expect(get([])).toBe('All actors');
    expect(get(['hal', 'tcc'])).toBe('hal, tcc');
    expect(get(['hal', 'tcc', 'boss', 'mcp'])).toBe('hal, tcc +2');
    expect(get(['hal'], 'Night')).toBe('Night');
    expect(get([], null, 'commands')).toBe('Commands');
    expect(get(['hal'], null, 'commands')).toBe('hal (commands)');
    expect(get(['hal'], 'Night', 'commands')).toBe('Night');
  });

  it('finds the tabs with errors', () => {
    const reply = (code: ReplyCode, sender = 'hal', internal = false) =>
      ({ id: 1, date: 1, code, sender, internal, text: 'abc' }) as Reply;
    const tab = (actors: string[], codes = ['i', 'e']) => ({ actors, codes });
    const { tabs } = createTabs(
      {
        ...tab([]),
        tabs: [tab([]), tab(['hal']), tab(['tcc']), tab([], ['i'])],
      },
      {}
    );
    const get = (...replies: Reply[]) =>
      getTabsWithErrors(tabs, replies, false);

    expect(get()).toEqual([]);
    expect(get(reply('i'), reply('w'), reply(':'))).toEqual([]);
    expect(get(reply('i'), reply('e'))).toEqual([0, 1]);
    // Those that failed are also errors.
    expect(get(reply('f', 'tcc'))).toEqual([0, 2]);
    expect(get(reply('!', 'tcc'), reply('e'))).toEqual([0, 1, 2]);
    // It is hidden in the log.
    expect(get(reply('f', 'hal', true))).toEqual([]);
    expect(getTabsWithErrors(tabs, [reply('f', 'hal', true)], true)).toEqual([
      0, 1,
    ]);
  });
});
