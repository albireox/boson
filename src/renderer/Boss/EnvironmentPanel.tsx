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
import { useIsCurrent } from 'renderer/hooks';
import type { Reading } from './environment';

interface EnvironmentPanelProps {
  readings: readonly Reading[];
  /** The names of what is out of range. Missing if it is not known. */
  problems: readonly string[] | undefined;
  /** Whether any of the problems is an error. */
  isError?: boolean;
}

export default function EnvironmentPanel(props: EnvironmentPanelProps) {
  const { readings, problems, isError = false } = props;
  const isCurrent = useIsCurrent();

  return (
    <Panel
      title='Environment'
      flush
      actions={
        !problems ? (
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
          {readings.map(({ label, unit, values }) => (
            <TableRow key={label}>
              <TableCell sx={{ color: 'text.secondary' }}>{label}</TableCell>
              {values.map(({ text, severity, keyword }, index) => (
                <TableCell
                  key={index}
                  // Those of the spectrograph do not belong to any camera.
                  align='right'
                  colSpan={values.length === 1 ? 2 : 1}
                  sx={{ color: getValueColor(isCurrent(keyword), severity) }}
                >
                  {text}
                </TableCell>
              ))}
              <TableCell sx={{ color: 'text.secondary', whiteSpace: 'nowrap' }}>
                {unit}
              </TableCell>
            </TableRow>
          ))}
          {problems && problems.length > 0 && (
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
