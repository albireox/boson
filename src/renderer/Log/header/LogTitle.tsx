/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-30
 *  @Filename: LogTitle.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { ButtonBase } from '@mui/material';
import React from 'react';
import { store } from 'renderer/api';
import { WindowTitle } from 'renderer/components';
import { useStore } from 'renderer/hooks';
import NameEditor from './NameEditor';

/** The title of the window. Click on it to change it. */
export default function LogTitle({ logId }: { logId: number }) {
  // The back-end also uses it, for the title of the window in the system.
  const key = `log.names.${logId}`;
  const [name] = useStore<string | undefined>(key);
  const [isEditing, setIsEditing] = React.useState(false);

  const defaultName = `Log ${logId}`;

  const rename = (newName: string | null) => {
    if (newName === (name ?? null)) return;
    if (newName === null) store.delete(key);
    else store.set(key, newName);
  };

  if (isEditing) {
    return (
      <WindowTitle sx={{ minWidth: 60 }}>
        <NameEditor
          label='Name of the window'
          name={name ?? null}
          defaultName={defaultName}
          onRename={rename}
          onClose={() => setIsEditing(false)}
          sx={{ width: 200, maxWidth: '100%' }}
        />
      </WindowTitle>
    );
  }

  return (
    // The one by default is short and is never cut.
    <WindowTitle sx={name ? { minWidth: 60 } : { flexShrink: 0 }}>
      <ButtonBase
        title={name ? `${name} (${defaultName})` : 'Click to rename'}
        onClick={() => setIsEditing(true)}
        sx={{
          display: 'block',
          maxWidth: '100%',
          font: 'inherit',
          letterSpacing: 'inherit',
          cursor: 'text',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }}
      >
        {name ?? defaultName}
      </ButtonBase>
    </WindowTitle>
  );
}
