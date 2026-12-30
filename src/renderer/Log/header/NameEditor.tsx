/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-30
 *  @Filename: NameEditor.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { InputBase, type SxProps, type Theme } from '@mui/material';
import React from 'react';
import { parseName } from '../names';

const MAX_LENGTH = 60;

interface NameEditorProps {
  ref?: React.Ref<HTMLInputElement>;
  label: string;
  /** Set by the user, or `null` if it has the one by default. */
  name: string | null;
  defaultName: string;
  onRename: (name: string | null) => void;
  /** Called after renaming or cancelling. */
  onClose: () => void;
  sx?: SxProps<Theme>;
}

/**
 * Replaces a name while it is edited. It is saved with Enter, or when the input loses the
 * focus, and Escape cancels.
 */
export default function NameEditor(props: NameEditorProps) {
  const { ref, label, name, defaultName, onRename, onClose, sx } = props;
  const [value, setValue] = React.useState(name ?? defaultName);
  // Removing the input can also take the focus from it.
  const isClosed = React.useRef(false);

  const close = (save: boolean) => {
    if (isClosed.current) return;
    isClosed.current = true;
    if (save) onRename(parseName(value, defaultName));
    onClose();
  };

  return (
    <InputBase
      autoFocus
      inputRef={ref}
      value={value}
      placeholder={defaultName}
      slotProps={{ input: { 'aria-label': label, maxLength: MAX_LENGTH } }}
      onChange={(event) => setValue(event.target.value)}
      onFocus={(event) => {
        // Otherwise the tab also looks as if it had the focus.
        event.stopPropagation();
        event.target.select();
      }}
      onBlur={() => close(true)}
      onKeyDown={(event) => {
        // Some keys also do something in the tabs, but not those with modifiers, which are
        // the shortcuts of the window.
        if (!event.ctrlKey && !event.metaKey) event.stopPropagation();
        if (event.nativeEvent.isComposing) return;
        if (event.key === 'Enter') close(true);
        else if (event.key === 'Escape') close(false);
      }}
      sx={[
        {
          font: 'inherit',
          letterSpacing: 'inherit',
          color: 'text.primary',
          borderBottom: 1,
          borderColor: 'text.secondary',
          '& input': { p: 0, height: 'auto' },
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    />
  );
}
