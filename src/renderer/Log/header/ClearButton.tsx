/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-26
 *  @Filename: ClearButton.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Menu, MenuItem } from '@mui/material';
import { Eraser } from 'lucide-react';
import React from 'react';
import { HeaderIconButton } from 'renderer/components';

interface ClearButtonProps {
  onClearTab: () => void;
  /** Only if there are several tabs. */
  onClearAll?: () => void;
}

/** Clears the log, or asks whether to clear only the tab if there are several. */
export default function ClearButton(props: ClearButtonProps) {
  const { onClearTab, onClearAll } = props;
  const [anchorEl, setAnchorEl] = React.useState<HTMLElement | null>(null);

  const select = (clear: () => void) => {
    setAnchorEl(null);
    clear();
  };

  return (
    <>
      <HeaderIconButton
        label='Clear this log'
        Icon={Eraser}
        tooltip={anchorEl === null}
        onClick={(event) =>
          onClearAll ? setAnchorEl(event.currentTarget) : onClearTab()
        }
      />
      {onClearAll && (
        <Menu
          open={anchorEl !== null}
          anchorEl={anchorEl}
          onClose={() => setAnchorEl(null)}
        >
          <MenuItem onClick={() => select(onClearTab)}>Clear this tab</MenuItem>
          <MenuItem onClick={() => select(onClearAll)}>
            Clear all the tabs in this window
          </MenuItem>
        </Menu>
      )}
    </>
  );
}
