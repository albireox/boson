/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-26
 *  @Filename: StartupStatus.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from '@mui/material';
import { Copy } from 'lucide-react';
import React from 'react';
import {
  BosonHeader,
  CommandButton,
  getValueColor,
  HeaderIconButton,
  ObservatoryWindow,
  Panel,
  WindowContent,
  WindowTitle,
} from 'renderer/components';
import { getPositioners } from 'renderer/Fps/positioners';
import {
  useFeedback,
  useIsCurrent,
  useKeywordHistory,
  useKeywords,
} from 'renderer/hooks';
import {
  formatStatus,
  getStatus,
  STATUS_KEYWORDS,
  UPDATE_COMMANDS,
} from './status';

const TITLE = 'Startup status';

function Status() {
  const keywords = useKeywords(STATUS_KEYWORDS);
  const lists = useKeywords([
    'jaeger.manually_disabled',
    'jaeger.permanently_disabled',
  ]);
  const statuses = useKeywordHistory('jaeger.positioner_status');
  const isCurrent = useIsCurrent();
  const { showError } = useFeedback();

  const count = keywords['jaeger.n_positioners'];
  const positioners = React.useMemo(
    () => getPositioners({ statuses, count, disabled: Object.values(lists) }),
    [statuses, count, lists]
  );
  const groups = getStatus(keywords, positioners);

  const copy = () => {
    navigator.clipboard
      .writeText(formatStatus(groups, new Date()))
      .catch(showError);
  };

  return (
    <>
      <BosonHeader>
        <WindowTitle sx={{ flexGrow: 1 }}>{TITLE}</WindowTitle>
        <HeaderIconButton Icon={Copy} label='Copy as text' onClick={copy} />
        <CommandButton
          variant='contained'
          command={UPDATE_COMMANDS}
          tooltip={UPDATE_COMMANDS.join(', ')}
        >
          Update
        </CommandButton>
      </BosonHeader>
      <WindowContent sx={{ px: 2, py: 1.5 }}>
        <Panel title='Status' flush>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>System</TableCell>
                <TableCell />
                <TableCell>Value</TableCell>
                <TableCell>Expected</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {groups.flatMap(({ title, rows }) =>
                rows.map((row, index) => (
                  <TableRow key={`${title} ${row.label}`}>
                    <TableCell sx={{ color: 'text.secondary' }}>
                      {index === 0 ? title : ''}
                    </TableCell>
                    <TableCell
                      sx={{ color: 'text.secondary', whiteSpace: 'nowrap' }}
                    >
                      {row.label}
                    </TableCell>
                    <TableCell
                      sx={{
                        color: getValueColor(
                          row.keywords.every(isCurrent),
                          row.severity
                        ),
                        overflowWrap: 'anywhere',
                      }}
                    >
                      {row.text}
                    </TableCell>
                    <TableCell
                      sx={{ color: 'text.secondary', whiteSpace: 'nowrap' }}
                    >
                      {row.expected}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </Panel>
      </WindowContent>
    </>
  );
}

/** What to check at APO at the start of the night. */
export default function StartupStatus() {
  return (
    <ObservatoryWindow title={TITLE} observatory='APO'>
      <Status />
    </ObservatoryWindow>
  );
}
