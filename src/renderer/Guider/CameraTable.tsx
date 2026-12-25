/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: CameraTable.tsx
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
import { getValueColor, Panel } from 'renderer/components';
import { useIsCurrent, useKeyword, useKeywordHistory } from 'renderer/hooks';
import { getCameraRows } from './logic';

const COLUMNS = {
  Stars: 'Number of valid sources',
  FWHM: 'Median FWHM of the sources',
  RMS: 'RMS of the camera in the last fit. Grey if it was not used in the fit',
};

/** What the guider found in the last image of each camera. */
export default function CameraTable() {
  const solutions = useKeywordHistory('cherno.camera_solution');
  const fwhms = useKeywordHistory('cherno.fwhm_camera');
  const rms = useKeyword('cherno.fit_rms_camera');
  const isCurrent = useIsCurrent()(solutions.at(-1));

  return (
    <Panel title='Cameras' flush>
      <Table>
        <TableHead>
          <TableRow>
            <TableCell>Camera</TableCell>
            <TableCell>Solution</TableCell>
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
          {getCameraRows(solutions, fwhms, rms).map((row) => (
            <TableRow key={row.camera}>
              <TableCell sx={{ color: 'text.secondary' }}>
                {row.camera.toUpperCase()}
              </TableCell>
              <TableCell
                sx={{
                  whiteSpace: 'nowrap',
                  color: getValueColor(
                    isCurrent && row.solved !== undefined,
                    row.solved ? 'normal' : 'error'
                  ),
                }}
              >
                {row.solved === undefined
                  ? '-'
                  : row.solved
                    ? row.method || 'Solved'
                    : 'Not solved'}
              </TableCell>
              <TableCell align='right' sx={{ color: getValueColor(isCurrent) }}>
                {row.sources}
              </TableCell>
              <TableCell align='right' sx={{ color: getValueColor(isCurrent) }}>
                {row.fwhm}
                {row.fwhm !== '-' && '"'}
              </TableCell>
              <TableCell
                align='right'
                sx={{ color: getValueColor(isCurrent && row.isFitted) }}
              >
                {row.rms}
                {row.rms !== '-' && '"'}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Panel>
  );
}
