/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Causes.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { ButtonBase, Stack, Typography } from '@mui/material';
import { ToneSwatch } from 'renderer/components';
import { type Cause, getDescription, type State } from 'renderer/plc';

interface EntryProps {
  name: string;
  state: State;
  /** Whether it is something wrong. */
  isProblem?: boolean;
  /** It cannot be opened if it is missing. */
  onClick?: () => void;
}

/** A bit or a result, with its description. */
export function Entry({ name, state, isProblem, onClick }: EntryProps) {
  const getTone = () => {
    if (state === undefined) return 'unknown';
    if (isProblem) return 'error';
    return state ? 'success' : 'off';
  };

  return (
    <ButtonBase
      disabled={!onClick}
      onClick={onClick}
      sx={{
        width: '100%',
        minWidth: 0,
        justifyContent: 'flex-start',
        gap: 1,
        px: 1,
        py: 0.375,
        borderRadius: 0.5,
        textAlign: 'left',
        '&:hover': { bgcolor: 'action.hover' },
      }}
    >
      <ToneSwatch tone={getTone()} />
      <Typography variant='value' sx={{ flexShrink: 0 }}>
        {name}
      </Typography>
      <Typography variant='body2' color='textSecondary' noWrap>
        {getDescription(name)}
      </Typography>
    </ButtonBase>
  );
}

interface CausesProps {
  causes: Cause[];
  onOpen: (path: string[]) => void;
}

/** What prevents something, or could prevent it if its state is not known. */
export default function Causes({ causes, onOpen }: CausesProps) {
  return (
    <Stack sx={{ mx: -1, maxHeight: 176, overflowY: 'auto' }}>
      {causes.map(({ name, state, path }) => (
        <Entry
          key={name}
          name={name}
          state={state}
          isProblem
          onClick={() => onOpen(path.length > 0 ? path : [name])}
        />
      ))}
    </Stack>
  );
}
