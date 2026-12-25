/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: LogFunction.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Box,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { Copy } from 'lucide-react';
import React from 'react';
import {
  BosonHeader,
  getValueColor,
  HeaderIconButton,
  Panel,
  SearchBox,
  SegmentedControl,
  WindowTitle,
} from 'renderer/components';
import { useFeedback } from 'renderer/hooks';
import { filterEvents, formatEvents, formatTime } from './events';
import { CATEGORIES, type Category, type NightEvent } from './EventTracker';
import useNightEvents from './useNightEvents';

const OPTIONS = { all: 'All', ...CATEGORIES };

const Row = React.memo(function Row({ event }: { event: NightEvent }) {
  const { date, category, text, detail, severity } = event;
  // They separate what was done in each field.
  const isConfiguration = text.startsWith('Configuration');

  return (
    <TableRow
      sx={[
        { '& td': { verticalAlign: 'top' } },
        isConfiguration && { bgcolor: 'action.selected' },
      ]}
    >
      <TableCell
        title={new Date(date).toISOString().slice(0, 10)}
        sx={{ color: 'text.secondary' }}
      >
        {formatTime(date)}
      </TableCell>
      <TableCell sx={{ color: 'text.secondary' }}>
        {CATEGORIES[category]}
      </TableCell>
      <TableCell
        sx={{ whiteSpace: 'nowrap', color: getValueColor(true, severity) }}
      >
        {text}
      </TableCell>
      <TableCell sx={{ width: '100%', overflowWrap: 'anywhere' }}>
        {detail}
      </TableCell>
    </TableRow>
  );
});

/** A summary of the night: fields, exposures, guiding, and changes in the instruments. */
export default function LogFunction() {
  const events = useNightEvents();
  const [category, setCategory] = React.useState<Category | 'all'>('all');
  const [search, setSearch] = React.useState('');
  const { showError } = useFeedback();
  const shown = filterEvents(events, category, search);

  const copy = () => {
    navigator.clipboard.writeText(formatEvents(shown)).catch(showError);
  };

  return (
    <Box
      component='main'
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        overflow: 'hidden',
      }}
    >
      <BosonHeader>
        <WindowTitle sx={{ flexGrow: 1 }}>Log function</WindowTitle>
        <HeaderIconButton
          Icon={Copy}
          label='Copy the events shown'
          onClick={copy}
        />
        <SearchBox
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder='Search events'
          expandedWidth={220}
        />
      </BosonHeader>
      <Box
        sx={{
          flexShrink: 0,
          px: 2,
          py: 1,
          borderBottom: 1,
          borderColor: 'divider',
        }}
      >
        <SegmentedControl
          label='Category'
          options={OPTIONS}
          value={category}
          onChange={(value) => setCategory(value as Category | 'all')}
        />
      </Box>
      <Box sx={{ display: 'flex', flexGrow: 1, minHeight: 0, px: 2, py: 1.5 }}>
        <Panel
          title='Events'
          note={shown.length > 0 && shown.length}
          flush
          fill
        >
          {shown.length > 0 ? (
            <Table stickyHeader>
              <TableHead>
                <TableRow>
                  <TableCell>UTC</TableCell>
                  <TableCell>System</TableCell>
                  <TableCell>Event</TableCell>
                  <TableCell>Details</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {shown.map((event) => (
                  <Row key={event.id} event={event} />
                ))}
              </TableBody>
            </Table>
          ) : (
            <Typography color='textSecondary' sx={{ px: 2, pb: 1.5 }}>
              {events.length > 0
                ? 'No events found'
                : 'Nothing has happened since boson connected'}
            </Typography>
          )}
        </Panel>
      </Box>
    </Box>
  );
}
