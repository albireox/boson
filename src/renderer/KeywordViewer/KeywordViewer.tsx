/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: KeywordViewer.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Box,
  InputAdornment,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TableSortLabel,
  Typography,
} from '@mui/material';
import { Check, Copy, X } from 'lucide-react';
import React from 'react';
import {
  BosonHeader,
  getValueColor,
  HeaderIconButton,
  Panel,
  SearchBox,
  WindowTitle,
} from 'renderer/components';
import { useCopy, useIsCurrent } from 'renderer/hooks';
import { toUtc } from 'renderer/tcc';
import {
  type Column,
  formatValue,
  formatValues,
  getDate,
  getVisibleRows,
  type Order,
  type Row,
  selectColumn,
} from './rows';
import useAllKeywords from './useAllKeywords';

const COLUMNS: { column?: Column; text: string; width?: number }[] = [
  { column: 'actor', text: 'Actor', width: 105 },
  { column: 'name', text: 'Keyword', width: 215 },
  { text: 'Values' },
  { column: 'date', text: 'Last seen (UTC)', width: 170 },
];

interface KeywordRowProps {
  row: Row;
  current: boolean;
}

/** There can be many, so they are only rendered again if they change. */
const KeywordRow = React.memo(function KeywordRow({
  row,
  current,
}: KeywordRowProps) {
  const { keyword, actor, name } = row;
  const date = getDate(keyword);
  const [isCopied, copy] = useCopy(formatValues(keyword));
  const copyLabel = isCopied ? 'Copied' : 'Copy the value';
  return (
    <TableRow
      sx={{
        verticalAlign: 'top',
        '& .MuiIconButton-root': { opacity: isCopied ? 1 : 0 },
        '&:hover .MuiIconButton-root, & .MuiIconButton-root:focus-visible': {
          opacity: 1,
        },
      }}
    >
      <TableCell sx={{ color: 'text.secondary' }}>{actor}</TableCell>
      <TableCell sx={{ color: 'text.secondary' }}>{name}</TableCell>
      <TableCell
        sx={{ position: 'relative', pr: 4, color: getValueColor(current) }}
      >
        {keyword.values.length === 0 && '-'}
        {keyword.values.map((value, index) => (
          <React.Fragment key={index}>
            {index > 0 && (
              <Box component='span' sx={{ color: 'text.secondary' }}>
                {' | '}
              </Box>
            )}
            {formatValue(value)}
          </React.Fragment>
        ))}
        {keyword.values.length > 0 && (
          <HeaderIconButton
            Icon={isCopied ? Check : Copy}
            label={copyLabel}
            // There is one in each row, so use the tooltip of the system.
            tooltip={false}
            title={copyLabel}
            onClick={copy}
            sx={{ position: 'absolute', top: 3, right: 4, p: 0.25 }}
          />
        )}
      </TableCell>
      <TableCell sx={{ whiteSpace: 'nowrap', color: 'text.secondary' }}>
        {date === undefined ? '?' : toUtc(date / 1000)}
      </TableCell>
    </TableRow>
  );
});

/** The last values of all the keywords that boson has received. */
export default function KeywordViewer() {
  const allRows = useAllKeywords();
  const isCurrent = useIsCurrent();
  const [searchText, setSearchText] = React.useState('');
  const [order, setOrder] = React.useState<Order>({
    column: 'actor',
    isDescending: false,
  });
  const rows = React.useMemo(
    () => getVisibleRows(allRows, searchText, order),
    [allRows, searchText, order]
  );
  const direction = order.isDescending ? 'desc' : 'asc';

  return (
    <Box
      component='main'
      sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}
    >
      <BosonHeader>
        <WindowTitle sx={{ flexGrow: 1 }}>Keywords</WindowTitle>
        <SearchBox
          autoFocus
          value={searchText}
          onChange={(event) => setSearchText(event.target.value)}
          placeholder='Search keywords'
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
          title='Keywords'
          note={rows.length > 0 && rows.length}
          flush
          fill
        >
          {rows.length > 0 ? (
            <Table
              stickyHeader
              sx={{ tableLayout: 'fixed', overflowWrap: 'anywhere' }}
            >
              <TableHead>
                <TableRow>
                  {COLUMNS.map(({ column, text, width }) => {
                    const isSelected = order.column === column;
                    return (
                      <TableCell
                        key={text}
                        sx={{ width }}
                        sortDirection={isSelected ? direction : false}
                      >
                        {column ? (
                          <TableSortLabel
                            active={isSelected}
                            direction={isSelected ? direction : 'asc'}
                            onClick={() =>
                              setOrder(selectColumn(order, column))
                            }
                          >
                            {text}
                          </TableSortLabel>
                        ) : (
                          text
                        )}
                      </TableCell>
                    );
                  })}
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((row) => (
                  <KeywordRow
                    key={row.keyword.name}
                    row={row}
                    current={isCurrent(row.keyword)}
                  />
                ))}
              </TableBody>
            </Table>
          ) : (
            <Typography
              variant='body2'
              color='textSecondary'
              sx={{ px: 2, pb: 1.5 }}
            >
              {allRows.size > 0
                ? 'No keywords found'
                : 'No keywords received yet'}
            </Typography>
          )}
        </Panel>
      </Box>
    </Box>
  );
}
