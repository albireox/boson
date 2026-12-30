/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: LogTabBar.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, IconButton, Tab, Tabs } from '@mui/material';
import { CircleAlert, X } from 'lucide-react';
import React from 'react';
import { MODE_LABELS } from '../modes';
import { getTabLabel, type LogTab } from '../tabs';
import NameEditor from './NameEditor';

interface LogTabBarProps {
  tabs: readonly LogTab[];
  selected: number;
  /** Those that have errors that the user has not seen. */
  withErrors: ReadonlySet<number>;
  onSelect: (id: number) => void;
  onClose: (id: number) => void;
  onRename: (id: number, name: string | null) => void;
}

/** The tabs of the window, if there are several. Click on the selected one to rename it. */
export default function LogTabBar(props: LogTabBarProps) {
  const { tabs, selected, withErrors } = props;
  const { onSelect, onClose, onRename } = props;
  /** The tab that is being renamed. */
  const [renaming, setRenaming] = React.useState<number | null>(null);
  // It can be closed with the keyboard, and a new one could have the same ID.
  if (renaming !== null && !tabs.some((tab) => tab.id === renaming)) {
    setRenaming(null);
  }
  const editorRef = React.useRef<HTMLInputElement>(null);

  // The keyboard shortcuts can select other tab without taking the focus from the editor.
  React.useEffect(() => editorRef.current?.blur(), [selected]);

  return (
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
                    <CircleAlert size={13} role='img' aria-label='New errors' />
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
                  {renaming === tab.id ? (
                    <NameEditor
                      ref={editorRef}
                      label='Name of the tab'
                      name={tab.name}
                      defaultName={getTabLabel({ ...tab, name: null })}
                      onRename={(name) => onRename(tab.id, name)}
                      onClose={() => setRenaming(null)}
                      sx={{ width: 160 }}
                    />
                  ) : (
                    label
                  )}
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
                sx={{ p: 0.25 }}
              >
                <X size={13} />
              </IconButton>
            }
            onClick={() => {
              // Otherwise this click selects it.
              if (tab.id === selected) setRenaming(tab.id);
            }}
            onKeyDown={(event: React.KeyboardEvent<HTMLElement>) => {
              // Not those of the editor.
              if (event.target !== event.currentTarget) return;
              if (event.key === 'Delete') onClose(tab.id);
              else if (event.key === 'F2') setRenaming(tab.id);
            }}
            sx={{ pr: 1 }}
          />
        );
      })}
    </Tabs>
  );
}
