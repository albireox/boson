/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: ExposureStatus.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, LinearProgress } from '@mui/material';
import React from 'react';
import {
  useIsCurrent,
  useKeywordListener,
  useKeywords,
  useNow,
} from 'renderer/hooks';
import { getDitherPosition, getDitherState, getExposureText } from '../status';
import { initialUtrState, utrReducer } from '../utr';
import { toNumber } from '../values';
import Row from './Row';
import Value from './Value';

/** The exposure, its reads, and the dither. */
export default function ExposureStatus() {
  const keywords = useKeywords([
    'apogee.exposureState',
    'apogee.utrReadTime',
    'apogee.ditherPosition',
    'apogee.ditherIndexer',
    'apogee.ditherLimitSwitch',
  ]);
  const isCurrent = useIsCurrent();

  const [{ read }, dispatch] = React.useReducer(utrReducer, initialUtrState);
  useKeywordListener(['apogee.exposureState', 'apogee.utrReadState'], dispatch);

  const exposure = keywords['apogee.exposureState'];
  const readTime = keywords['apogee.utrReadTime'];
  const position = keywords['apogee.ditherPosition'];
  const indexer = keywords['apogee.ditherIndexer'];
  const limits = keywords['apogee.ditherLimitSwitch'];

  const duration = toNumber(readTime?.values[0]) ?? 0;
  const timed = read?.state.toLowerCase() === 'reading' && duration > 0;
  const now = useNow(timed ? 100 : null);
  const elapsed = timed
    ? Math.min(duration, Math.max(0, (now - read.keyword.date) / 1000))
    : 0;

  const pixels = getDitherPosition(position?.values, indexer?.values);
  const state = getDitherState(indexer?.values, limits?.values);

  return (
    <>
      <Row label='Exp status'>
        <Value current={isCurrent(exposure)}>
          {getExposureText(exposure?.values)}
        </Value>
      </Row>

      <Row label='UTR read'>
        <Value current={isCurrent(read?.keyword)}>
          {read
            ? `${read.state} ${read.readNum} of ${read.nReads}${
                timed ? `: ${Math.floor(duration)} sec` : ''
              }`
            : '?'}
        </Value>
        {timed && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <LinearProgress
              variant='determinate'
              aria-label='Read progress'
              value={(elapsed / duration) * 100}
              sx={{
                width: 72,
                '& .MuiLinearProgress-bar': { transition: 'none' },
              }}
            />
            <Value current={isCurrent(readTime)}>
              {elapsed.toFixed(1)} sec
            </Value>
          </Box>
        )}
      </Row>

      <Row label='Dither'>
        <Value current={isCurrent(position)} severity={pixels.severity}>
          {pixels.text}
        </Value>
        <Value
          current={isCurrent(indexer) && isCurrent(limits)}
          severity={state.severity}
        >
          {state.text}
        </Value>
      </Row>
    </>
  );
}
