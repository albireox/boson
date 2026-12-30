/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-11
 *  @Filename: Log.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Stack } from '@mui/material';
import * as React from 'react';
import { store } from 'renderer/api';
import { useStore } from 'renderer/hooks';
import { isMac } from 'renderer/platform';

import CommandInput from './CommandInput';
import LogConfigContext, {
  createLogConfig,
  type LogConfig,
} from './LogConfigContext';
import LogHeader from './header/LogHeader';
import LogTabBar from './header/LogTabBar';
import {
  getLastReplyId,
  useReceiveReplies,
  useTabsWithErrors,
} from './replies';
import { getTabShortcut } from './shortcuts';
import {
  addTab,
  addToHistory,
  clearTabs,
  closeTab,
  createTabs,
  selectNextTab,
  type StoredLog,
  toStoredLog,
  updateTab,
} from './tabs';
import MessageViewport, {
  type MessageViewportHandle,
} from './viewports/MessageViewport';

/** The options of the preferences used in the new tabs. */
function getOptions(): Partial<LogConfig> {
  return {
    wrap: store.get<boolean>('log.wrap'),
    highlightCommands: store.get<string>('log.highlightCommands'),
  };
}

/** The tabs of the window, which are saved, and the keyboard shortcuts to change them. */
function useTabs(logId: number) {
  const key = `log.config.${logId}`;
  const [saveState] = useStore<boolean>('log.saveState');
  const [highlightCommands] = useStore<string>('log.highlightCommands');

  const [state, setState] = React.useState(() =>
    createTabs(store.get<StoredLog | undefined>(key), getOptions())
  );

  React.useEffect(() => {
    // We want the active windows to change their highlighting if
    // highlightCommands changes.
    setState((current) => ({
      ...current,
      tabs: current.tabs.map((tab) => ({
        ...tab,
        config: { ...tab.config, highlightCommands },
      })),
    }));
  }, [highlightCommands]);

  React.useEffect(() => {
    if (saveState) store.set(key, toStoredLog(state));
  }, [saveState, state, key]);

  const add = React.useCallback(
    () => setState((current) => addTab(current, getOptions())),
    []
  );

  const hasSeveral = state.tabs.length > 1;

  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const shortcut = getTabShortcut(event, isMac);
      if (shortcut === null) return;
      // In macOS the menu then closes the window. Not if the key is still pressed after
      // closing the rest of the tabs.
      if (shortcut === 'close' && !hasSeveral && !event.repeat) return;

      event.preventDefault();
      if (shortcut === 'next' || shortcut === 'previous') {
        const step = shortcut === 'next' ? 1 : -1;
        setState((current) => selectNextTab(current, step));
      } else if (event.repeat) {
        // Only one for each time that it is pressed.
      } else if (shortcut === 'new') add();
      else setState((current) => closeTab(current, current.selected));
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [add, hasSeveral]);

  return { ...state, setState, add };
}

export interface LogProps {
  logId: number;
}

export default function Log(props: LogProps) {
  const { logId } = props;

  useReceiveReplies();

  const { tabs, selected, setState, add } = useTabs(logId);

  const { withErrors, clearErrors } = useTabsWithErrors({ tabs, selected });

  const clear = (id: number | null) => {
    const lastId = getLastReplyId();
    setState((current) => clearTabs(current, id, lastId));
    if (id === null) clearErrors();
  };

  // Of the selected tab.
  const viewportRef = React.useRef<MessageViewportHandle>(null);

  const contexts = tabs.map((tab) =>
    createLogConfig(tab.config, (action) =>
      setState((current) =>
        updateTab(current, tab.id, (last) => ({
          ...last,
          config: typeof action === 'function' ? action(last.config) : action,
        }))
      )
    )
  );
  const selectedIndex = tabs.findIndex((tab) => tab.id === selected);

  return (
    <Box
      component='main'
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        width: '100%',
        overflow: 'hidden',
      }}
    >
      <LogConfigContext.Provider value={contexts[selectedIndex]}>
        <LogHeader
          logId={logId}
          tabId={selected}
          onNewTab={add}
          onClearTab={() => clear(selected)}
          onClearAll={tabs.length > 1 ? () => clear(null) : undefined}
          viewportRef={viewportRef}
        />
      </LogConfigContext.Provider>
      {tabs.length > 1 && (
        <LogTabBar
          tabs={tabs}
          selected={selected}
          withErrors={withErrors}
          onSelect={(id) =>
            setState((current) => ({ ...current, selected: id }))
          }
          onClose={(id) => setState((current) => closeTab(current, id))}
          onRename={(id, name) =>
            setState((current) =>
              updateTab(current, id, (tab) => ({ ...tab, name }))
            )
          }
        />
      )}
      <Stack
        direction='column'
        spacing={1.5}
        sx={{
          flexGrow: 1,
          minHeight: 0,
          px: 2,
          pt: 1,
          pb: 2,
          overflow: 'hidden',
        }}
      >
        <Box sx={{ position: 'relative', flexGrow: 1, minHeight: 0 }}>
          {tabs.map((tab, index) => (
            <LogConfigContext.Provider key={tab.id} value={contexts[index]}>
              <MessageViewport
                ref={tab.id === selected ? viewportRef : undefined}
                isActive={tab.id === selected}
                clearedId={tab.clearedId}
              />
            </LogConfigContext.Provider>
          ))}
        </Box>
        <CommandInput
          tabId={selected}
          history={tabs[selectedIndex].history}
          onSend={(command) =>
            setState((current) => addToHistory(current, selected, command))
          }
          viewportRef={viewportRef}
        />
      </Stack>
    </Box>
  );
}
