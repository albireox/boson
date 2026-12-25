/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: EnvironmentPanel.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from '@mui/material';
import { getValueColor, Panel, StatusBadge } from 'renderer/components';
import { useIsCurrent, useKeywords } from 'renderer/hooks';
import {
  ENVIRONMENT_KEYWORDS,
  getProblems,
  getProblemSeverity,
  getReadings,
} from './environment';

export default function EnvironmentPanel() {
  const keywords = useKeywords(ENVIRONMENT_KEYWORDS);
  const isCurrent = useIsCurrent();

  const problems = getProblems(keywords['boss.camCheck']);
  const isError = problems?.some(
    (name) => getProblemSeverity(name) === 'error'
  );
  const isKnown = isCurrent(keywords['boss.camCheck']);

  return (
    <Panel
      title='Environment'
      flush
      actions={
        !problems || !isKnown ? (
          <StatusBadge text='Not checked' />
        ) : problems.length === 0 ? (
          <StatusBadge text='In range' color='success' />
        ) : (
          <StatusBadge
            text={`${problems.length} out of range`}
            color={isError ? 'error' : 'warning'}
          />
        )
      }
    >
      <Table>
        <TableHead>
          <TableRow>
            <TableCell />
            <TableCell align='right'>Red</TableCell>
            <TableCell align='right'>Blue</TableCell>
            <TableCell />
          </TableRow>
        </TableHead>
        <TableBody>
          {getReadings(keywords).map(({ label, unit, values }) => (
            <TableRow key={label}>
              <TableCell sx={{ color: 'text.secondary' }}>{label}</TableCell>
              {values.map(({ text, severity, keyword }, index) => (
                <TableCell
                  key={index}
                  // Those of the spectrograph do not belong to any camera.
                  align={values.length === 1 ? 'center' : 'right'}
                  colSpan={values.length === 1 ? 2 : 1}
                  sx={{ color: getValueColor(isCurrent(keyword), severity) }}
                >
                  {text}
                </TableCell>
              ))}
              <TableCell sx={{ color: 'text.secondary' }}>{unit}</TableCell>
            </TableRow>
          ))}
          {isKnown && problems && problems.length > 0 && (
            <TableRow>
              <TableCell
                colSpan={4}
                sx={{
                  color: isError ? 'error.main' : 'warning.main',
                  overflowWrap: 'anywhere',
                }}
              >
                Out of range: {problems.join(', ')}
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </Panel>
  );
}
