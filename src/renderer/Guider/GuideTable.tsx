/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: GuideTable.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tooltip,
} from '@mui/material';
import { useKeywords } from 'renderer/hooks';
import { getGuideRows } from './logic';
import OffsetInput from './OffsetInput';

const COLUMNS = {
  Measured: 'Value measured by the guider in the last fit',
  Applied: 'Correction applied in the last iteration, after the PID',
  PID: 'Proportional, integral, and derivative terms of the PID',
  Offset: 'Offset the axis manually, in arcsec, or in µm for the focus',
};

/** The last measurements and corrections, and the inputs to offset the telescope. */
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

  return (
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
        {getGuideRows(keywords).map(({ axis, measured, applied, pid }) => (
          <TableRow key={axis}>
            <TableCell>{axis}</TableCell>
            <TableCell align='right'>{measured ?? '-'}</TableCell>
            <TableCell align='right'>{applied ?? '-'}</TableCell>
            <TableCell align='right'>{pid.join(' | ')}</TableCell>
            <TableCell align='right' sx={{ width: 170, height: 45 }}>
              <OffsetInput axis={axis} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
