/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Signals.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  InputAdornment,
  Box,
  Stack,
  Table,
  TableBody,
  TableCell,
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
  Panel,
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
    <TableRow>
      <TableCell sx={{ color: 'text.secondary' }}>{name}</TableCell>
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
      <Box sx={{ display: 'flex', flexGrow: 1, minHeight: 0, px: 2, py: 1.5 }}>
        <Panel
          title='Signals'
          note={names.length > 0 && names.length}
          flush
          fill
        >
          {names.length > 0 ? (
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
                  <Row
                    key={name}
                    name={name}
                    state={interlocks.getState(name)}
                  />
                ))}
              </TableBody>
            </Table>
          ) : (
            <Typography color='textSecondary' sx={{ px: 2, pb: 1.5 }}>
              No signals found
            </Typography>
          )}
        </Panel>
      </Box>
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
