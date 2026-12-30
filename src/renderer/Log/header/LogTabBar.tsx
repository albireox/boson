/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: LogTabBar.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Box,
  IconButton,
  OutlinedInput,
  Popover,
  Tab,
  Tabs,
} from '@mui/material';
import { CircleAlert, X } from 'lucide-react';
import React from 'react';
import { MODE_LABELS } from '../modes';
import { getTabLabel, type LogTab } from '../tabs';

interface RenameProps {
  tab: LogTab;
  anchorEl: HTMLElement;
  onRename: (name: string | null) => void;
  onClose: () => void;
}

function Rename({ tab, anchorEl, onRename, onClose }: RenameProps) {
  const [value, setValue] = React.useState(tab.name ?? '');
  return (
    <Popover
      open
      anchorEl={anchorEl}
      onClose={onClose}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
    >
      <OutlinedInput
        autoFocus
        value={value}
        // Without a name it is the one that depends on the actors.
        placeholder={getTabLabel({ ...tab, name: null })}
        slotProps={{ input: { 'aria-label': 'Name of the tab' } }}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== 'Enter') return;
          onRename(value.trim() || null);
          onClose();
        }}
        sx={{ m: 1, width: 200 }}
      />
    </Popover>
  );
}

interface LogTabBarProps {
  tabs: readonly LogTab[];
  selected: number;
  /** Those that have errors that the user has not seen. */
  withErrors: ReadonlySet<number>;
  onSelect: (id: number) => void;
  onClose: (id: number) => void;
  onRename: (id: number, name: string | null) => void;
}

/** The tabs of the window, if there are several. Double-click on one to rename it. */
export default function LogTabBar(props: LogTabBarProps) {
  const { tabs, selected, withErrors } = props;
  const { onSelect, onClose, onRename } = props;
  const [renaming, setRenaming] = React.useState<{
    id: number;
    anchorEl: HTMLElement;
  } | null>(null);
  const renamingTab = tabs.find((tab) => tab.id === renaming?.id);

  return (
    <>
      <Tabs
        aria-label='Tabs of the log'
        variant='scrollable'
        scrollButtons='auto'
        value={selected}
        onChange={(_, id: number) => onSelect(id)}
        sx={{ flexShrink: 0, borderBottom: 1, borderColor: 'divider' }}
      >
        {tabs.map((tab) => {
          const label = getTabLabel(tab);
          const hasErrors = withErrors.has(tab.id);
          const actors = Array.from(tab.config.actors).join(', ');
          return (
            <Tab
              key={tab.id}
              value={tab.id}
              // It has a button inside.
              component='div'
              title={
                [
                  actors,
                  tab.config.mode !== 'all' && MODE_LABELS[tab.config.mode],
                  hasErrors && 'New errors',
                ]
                  .filter(Boolean)
                  .join('\n') || undefined
              }
              label={
                <Box
                  component='span'
                  sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}
                >
                  {hasErrors && (
                    <Box
                      component='span'
                      sx={{ display: 'flex', color: 'error.main' }}
                    >
                      <CircleAlert
                        size={13}
                        role='img'
                        aria-label='New errors'
                      />
                    </Box>
                  )}
                  <Box
                    component='span'
                    sx={{
                      maxWidth: 160,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {label}
                  </Box>
                </Box>
              }
              iconPosition='end'
              icon={
                <IconButton
                  component='span'
                  tabIndex={-1}
                  aria-label={`Close ${label}`}
                  onClick={(event: React.MouseEvent) => {
                    event.stopPropagation();
                    onClose(tab.id);
                  }}
                  onDoubleClick={(event: React.MouseEvent) =>
                    event.stopPropagation()
                  }
                  sx={{ p: 0.25 }}
                >
                  <X size={13} />
                </IconButton>
              }
              onDoubleClick={(event: React.MouseEvent<HTMLElement>) =>
                setRenaming({ id: tab.id, anchorEl: event.currentTarget })
              }
              onKeyDown={(event: React.KeyboardEvent<HTMLElement>) => {
                if (event.key === 'Delete') onClose(tab.id);
                else if (event.key === 'F2') {
                  setRenaming({ id: tab.id, anchorEl: event.currentTarget });
                }
              }}
              sx={{ pr: 1 }}
            />
          );
        })}
      </Tabs>
      {renaming && renamingTab && (
        <Rename
          key={renaming.id}
          tab={renamingTab}
          anchorEl={renaming.anchorEl}
          onRename={(name) => onRename(renaming.id, name)}
          onClose={() => setRenaming(null)}
        />
      )}
    </>
  );
}
