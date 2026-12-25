/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Signals.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  InputAdornment,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { RefreshCw, X } from 'lucide-react';
import React from 'react';
import {
  BosonHeader,
  CommandIconButton,
  HeaderIconButton,
  ObservatoryWindow,
  SearchBox,
  ToneSwatch,
  WindowTitle,
} from 'renderer/components';
import {
  getAddress,
  getDescription,
  searchSignals,
  type State,
  STATUS_COMMAND,
  useInterlocks,
} from 'renderer/plc';

function getStatus(state: State) {
  if (state === undefined) return { text: 'Unknown', tone: 'unknown' } as const;
  return state
    ? ({ text: 'True', tone: 'success' } as const)
    : ({ text: 'False', tone: 'off' } as const);
}

/** There are about 500, so they are only rendered again if they change. */
const Row = React.memo(function Row({
  name,
  state,
}: {
  name: string;
  state: State;
}) {
  const { text, tone } = getStatus(state);
  return (
    <TableRow hover>
      <TableCell>{name}</TableCell>
      <TableCell>
        <Stack direction='row' spacing={0.75} sx={{ alignItems: 'center' }}>
          <ToneSwatch tone={tone} />
          <span>{text}</span>
        </Stack>
      </TableCell>
      <TableCell>
        <Typography variant='body2' color='textSecondary'>
          {getDescription(name)}
        </Typography>
      </TableCell>
      <TableCell sx={{ whiteSpace: 'nowrap', color: 'text.secondary' }}>
        {getAddress(name) ?? 'Calculated'}
      </TableCell>
    </TableRow>
  );
});

function SignalsView() {
  const interlocks = useInterlocks();
  const [searchText, setSearchText] = React.useState('');
  const names = searchSignals(searchText);

  return (
    <>
      <BosonHeader>
        <WindowTitle sx={{ flexGrow: 1 }}>Signals</WindowTitle>
        <Typography variant='caption' color='textSecondary' noWrap>
          {names.length}
        </Typography>
        <CommandIconButton
          Icon={RefreshCw}
          label='Update the status'
          runningLabel='Updating the status'
          command={STATUS_COMMAND}
        />
        <SearchBox
          autoFocus
          value={searchText}
          onChange={(event) => setSearchText(event.target.value)}
          placeholder='Search signals'
          defaultWidth={200}
          expandedWidth={240}
          endAdornment={
            searchText && (
              <InputAdornment position='end'>
                <HeaderIconButton
                  Icon={X}
                  label='Clear search'
                  tooltip={false}
                  onClick={() => setSearchText('')}
                  sx={{ p: 0.25 }}
                />
              </InputAdornment>
            )
          }
        />
      </BosonHeader>
      {names.length > 0 ? (
        <TableContainer sx={{ flexGrow: 1, minHeight: 0 }}>
          <Table stickyHeader>
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>State</TableCell>
                <TableCell>Description</TableCell>
                <TableCell>Keyword, bit</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {names.map((name) => (
                <Row key={name} name={name} state={interlocks.getState(name)} />
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      ) : (
        <Typography color='textSecondary' sx={{ p: 3, textAlign: 'center' }}>
          No signals found
        </Typography>
      )}
    </>
  );
}

/** All the signals of the interlocks at APO, in alphabetical order. */
export default function Signals() {
  return (
    <ObservatoryWindow title='Signals' observatory='APO'>
      <SignalsView />
    </ObservatoryWindow>
  );
}
