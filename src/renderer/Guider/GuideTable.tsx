/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: GuideTable.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tooltip,
} from '@mui/material';
import { getValueColor, Panel } from 'renderer/components';
import { useIsCurrent, useKeywords } from 'renderer/hooks';
import { getNumber } from 'renderer/keywords';
import { getGuideRows } from './logic';
import useEnabledAxes from './useEnabledAxes';

const COLUMNS = {
  Measured: 'Value measured by the guider in the last fit',
  Applied: 'Correction applied in the last iteration, after the PID',
  PID: 'K, Ti, and Td of the PID loop',
  Correct: 'Whether the guider corrects this axis',
};

/** The last measurements and corrections of each axis, and which ones are corrected. */
export default function GuideTable() {
  const keywords = useKeywords([
    'cherno.astrometry_fit',
    'cherno.correction_applied',
    'cherno.focus_fit',
    'cherno.pid_ra',
    'cherno.pid_dec',
    'cherno.pid_rot',
    'cherno.pid_focus',
  ]);
  const { axes, toggle, isKnown } = useEnabledAxes();
  const isCurrent = useIsCurrent()(keywords['cherno.astrometry_fit']);
  const r2 = getNumber(keywords['cherno.focus_fit'], 5);

  return (
    <Panel
      title='Corrections'
      flush
      note={
        r2 !== undefined &&
        r2 !== -999 && (
          <Tooltip title='The focus is not corrected if the fit is poor'>
            <span>Focus fit R² {r2.toFixed(2)}</span>
          </Tooltip>
        )
      }
    >
      <Table>
        <TableHead>
          <TableRow>
            <TableCell>Axis</TableCell>
            {Object.entries(COLUMNS).map(([name, description]) => (
              <TableCell key={name} align='right'>
                <Tooltip title={description}>
                  <span>{name}</span>
                </Tooltip>
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {getGuideRows(keywords).map(
            ({ axis, label, unit, measured, applied, pid }) => (
              <TableRow key={label}>
                <TableCell sx={{ color: 'text.secondary' }}>{label}</TableCell>
                <TableCell
                  align='right'
                  sx={{ color: getValueColor(isCurrent), whiteSpace: 'nowrap' }}
                >
                  {measured}
                  {measured !== '-' && unit}
                </TableCell>
                <TableCell
                  align='right'
                  sx={{ color: getValueColor(isCurrent), whiteSpace: 'nowrap' }}
                >
                  {applied}
                  {applied !== '-' && unit}
                </TableCell>
                <TableCell
                  align='right'
                  sx={{ color: 'text.secondary', whiteSpace: 'nowrap' }}
                >
                  {pid.join(' | ')}
                </TableCell>
                <TableCell align='right' sx={{ py: 0 }}>
                  {axis && (
                    <Switch
                      checked={axes.includes(axis)}
                      disabled={!isKnown}
                      onChange={() => toggle(axis)}
                      slotProps={{
                        input: { 'aria-label': `Correct ${label}` },
                      }}
                      sx={{ verticalAlign: 'middle' }}
                    />
                  )}
                </TableCell>
              </TableRow>
            )
          )}
        </TableBody>
      </Table>
    </Panel>
  );
}
